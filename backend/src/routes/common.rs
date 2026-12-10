//! Shared pieces for the record routes: list filters, small summaries, save helpers.

use bson::{Document, doc};
use serde::{Deserialize, Serialize, de::DeserializeOwned};

use crate::{
    db::find_all,
    error::{AppError, AppResult},
    models::*,
    state::AppState,
};

/// Query string for the list pages. Arrays accept `status=a&status=b` and the live form's `status[]=a`.
#[derive(Debug, Default, Deserialize, Clone)]
pub struct ListQuery {
    pub view: Option<String>,
    pub q: Option<String>,
    pub date: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    #[serde(default, alias = "status[]")]
    pub status: Vec<String>,
    #[serde(default, alias = "event_style[]")]
    pub event_style: Vec<String>,
    #[serde(default, alias = "owned_by[]")]
    pub owned_by: Vec<i64>,
    #[serde(default, alias = "room_id[]")]
    pub room_id: Vec<i64>,
    #[serde(default, alias = "lead_sources[]")]
    pub lead_sources: Vec<i64>,
    #[serde(default, alias = "lead_form_ids[]")]
    pub lead_form_ids: Vec<i64>,
    pub booking_id: Option<i64>,
    pub contact_id: Option<i64>,
    pub account_id: Option<i64>,
    pub assigned_to: Option<i64>,
    pub page: Option<u64>,
    pub per_page: Option<u64>,
    pub sort_by: Option<String>,
    pub sort_direction: Option<String>,
    /// Accounts list: include computed revenue (one query per account).
    #[serde(default)]
    pub with_revenue: bool,
}

impl ListQuery {
    pub fn paging(&self) -> crate::db::PageParams {
        crate::db::PageParams {
            page: self.page,
            per_page: self.per_page,
            sort_by: self.sort_by.clone(),
            sort_direction: self.sort_direction.clone(),
            q: self.q.clone(),
        }
    }
    pub fn q(&self) -> Option<&str> {
        self.q.as_deref().map(str::trim).filter(|s| !s.is_empty())
    }
    /// Adds `field` between date_from and date_to (inclusive), and an exact `date` if given.
    pub fn date_range(&self, f: &mut Document, field: &str) -> AppResult<()> {
        let mut r = Document::new();
        for (op, v) in [("$gte", &self.date_from), ("$lte", &self.date_to)] {
            if let Some(d) = v.as_deref().filter(|d| !d.is_empty()) {
                if !valid_date(d) {
                    return Err(AppError::BadRequest(format!("Invalid date: {d}")));
                }
                r.insert(op, d);
            }
        }
        if let Some(d) = self.date.as_deref().filter(|d| !d.is_empty()) {
            if !valid_date(d) {
                return Err(AppError::BadRequest(format!("Invalid date: {d}")));
            }
            r.insert("$gte", d);
            r.insert("$lte", d);
        }
        if !r.is_empty() {
            f.insert(field, r);
        }
        Ok(())
    }
    pub fn statuses(&self, f: &mut Document) {
        if !self.status.is_empty() {
            f.insert(
                "status",
                doc! { "$in": self.status.iter().map(|s| s.to_lowercase()).collect::<Vec<_>>() },
            );
        }
    }
    pub fn styles(&self, f: &mut Document) {
        if !self.event_style.is_empty() {
            f.insert("event_style", doc! { "$in": self.event_style.clone() });
        }
    }
    pub fn owners(&self, f: &mut Document) {
        if !self.owned_by.is_empty() {
            f.insert("owned_by", doc! { "$in": self.owned_by.clone() });
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Ref {
    pub id: i64,
    pub name: String,
}

/// Load `id -> name` for a set of ids from one collection.
pub async fn names(
    st: &AppState,
    coll: &str,
    ids: impl IntoIterator<Item = i64>,
    contact_style: bool,
) -> AppResult<std::collections::HashMap<i64, String>> {
    let mut ids: Vec<i64> = ids.into_iter().collect();
    ids.sort_unstable();
    ids.dedup();
    if ids.is_empty() {
        return Ok(Default::default());
    }
    let docs: Vec<Document> =
        find_all(&st.db, coll, doc! { "id": { "$in": ids } }, doc! {}).await?;
    Ok(docs
        .into_iter()
        .filter_map(|d| {
            let id = d
                .get_i64("id")
                .ok()
                .or_else(|| d.get_i32("id").ok().map(i64::from))?;
            let name = if contact_style {
                format!(
                    "{} {}",
                    d.get_str("first_name").unwrap_or(""),
                    d.get_str("last_name").unwrap_or("")
                )
                .trim()
                .to_string()
            } else {
                d.get_str("name").unwrap_or("").to_string()
            };
            Some((id, name))
        })
        .collect())
}

pub fn reference(map: &std::collections::HashMap<i64, String>, id: Option<i64>) -> Option<Ref> {
    id.and_then(|id| {
        map.get(&id).map(|n| Ref {
            id,
            name: n.clone(),
        })
    })
}

pub async fn insert<T: Serialize + Send + Sync>(st: &AppState, coll: &str, v: &T) -> AppResult<()> {
    st.db.collection::<T>(coll).insert_one(v).await?;
    Ok(())
}

pub async fn replace<T: Serialize + Send + Sync>(
    st: &AppState,
    coll: &str,
    id: i64,
    v: &T,
) -> AppResult<()> {
    let r = st
        .db
        .collection::<T>(coll)
        .replace_one(doc! { "id": id, "deleted_at": null }, v)
        .await?;
    if r.matched_count == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub async fn soft_delete(st: &AppState, coll: &str, id: i64, by: i64) -> AppResult<()> {
    let now = crate::models::ts::now_string();
    let r = st
        .db
        .collection::<Document>(coll)
        .update_one(
            doc! { "id": id, "deleted_at": null },
            doc! { "$set": { "deleted_at": &now, "updated_at": &now, "updated_by": by } },
        )
        .await?;
    if r.matched_count == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub async fn fetch<T: DeserializeOwned + Send + Sync>(
    st: &AppState,
    coll: &str,
    id: i64,
) -> AppResult<T> {
    crate::db::find_by_id(&st.db, coll, id).await
}

/// Check that referenced records exist, so a form can't point at a missing contact or room.
pub async fn must_exist(st: &AppState, coll: &str, field: &str, ids: &[i64]) -> AppResult<()> {
    if ids.is_empty() {
        return Ok(());
    }
    let n = st
        .db
        .collection::<Document>(coll)
        .count_documents(doc! { "id": { "$in": ids.to_vec() }, "deleted_at": null })
        .await?;
    let mut uniq = ids.to_vec();
    uniq.sort_unstable();
    uniq.dedup();
    if n as usize != uniq.len() {
        return Err(AppError::field(
            field,
            "refers to a record that does not exist",
        ));
    }
    Ok(())
}

/// Record a "Recently Viewed" entry for the sidebar.
pub async fn viewed(st: &AppState, user_id: i64, kind: Kind, id: i64, name: &str) -> AppResult<()> {
    st.db
        .collection::<Document>("recent_views")
        .update_one(
            doc! { "user_id": user_id, "kind": kind.as_str(), "record_id": id },
            doc! { "$set": { "name": name, "viewed_at": crate::models::ts::now_string() } },
        )
        .upsert(true)
        .await?;
    Ok(())
}
