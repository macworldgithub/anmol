//! MongoDB access: connection, numeric ids, indexes, and list/paging helpers.

use std::time::Duration;

use bson::{Document, doc};
use futures::TryStreamExt;
use mongodb::{
    Client, Collection, Database, IndexModel,
    options::{ClientOptions, FindOneAndUpdateOptions, FindOptions, IndexOptions, ReturnDocument},
};
use serde::{Deserialize, Serialize, de::DeserializeOwned};

use crate::error::{AppError, AppResult};

pub async fn connect(uri: &str, db_name: &str) -> anyhow::Result<Database> {
    let mut opts = ClientOptions::parse(uri).await?;
    opts.app_name = Some("eventdesk-api".into());
    opts.server_selection_timeout = Some(Duration::from_secs(5));
    let client = Client::with_options(opts)?;
    let db = client.database(db_name);
    db.run_command(doc! { "ping": 1 }).await?;
    Ok(db)
}

/// Allocate the next integer id for a collection. URLs use integers (`/events/1009`), like the live app.
pub async fn next_id(db: &Database, name: &str) -> AppResult<i64> {
    let opts = FindOneAndUpdateOptions::builder()
        .upsert(true)
        .return_document(ReturnDocument::After)
        .build();
    let d = db
        .collection::<Document>("counters")
        .find_one_and_update(doc! { "_id": name }, doc! { "$inc": { "seq": 1_i64 } })
        .with_options(opts)
        .await?
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("counter {name} missing")))?;
    Ok(d.get_i64("seq")
        .unwrap_or_else(|_| d.get_i32("seq").map(i64::from).unwrap_or(0)))
}

/// Make sure a counter is at least `min` (used after seeding with fixed ids).
pub async fn bump_counter(db: &Database, name: &str, min: i64) -> AppResult<()> {
    db.collection::<Document>("counters")
        .update_one(doc! { "_id": name }, doc! { "$max": { "seq": min } })
        .upsert(true)
        .await?;
    Ok(())
}

pub async fn find_by_id<T: DeserializeOwned + Send + Sync>(
    db: &Database,
    coll: &str,
    id: i64,
) -> AppResult<T> {
    db.collection::<T>(coll)
        .find_one(doc! { "id": id, "deleted_at": null })
        .await?
        .ok_or(AppError::NotFound)
}

pub async fn find_all<T: DeserializeOwned + Send + Sync>(
    db: &Database,
    coll: &str,
    filter: Document,
    sort: Document,
) -> AppResult<Vec<T>> {
    let opts = FindOptions::builder().sort(sort).build();
    Ok(db
        .collection::<T>(coll)
        .find(filter)
        .with_options(opts)
        .await?
        .try_collect()
        .await?)
}

#[derive(Debug, Default, Deserialize, Clone)]
pub struct PageParams {
    pub page: Option<u64>,
    pub per_page: Option<u64>,
    pub sort_by: Option<String>,
    pub sort_direction: Option<String>,
    pub q: Option<String>,
}

impl PageParams {
    pub fn page(&self) -> u64 {
        self.page.unwrap_or(1).max(1)
    }
    pub fn per_page(&self, default: u64) -> u64 {
        self.per_page.unwrap_or(default).clamp(1, 500)
    }
    pub fn desc(&self) -> bool {
        self.sort_direction
            .as_deref()
            .is_some_and(|d| d.eq_ignore_ascii_case("desc"))
    }
    /// Sort document from a whitelist of sortable fields, so callers can't sort on arbitrary keys.
    pub fn sort(&self, allowed: &[&str], default: Document) -> Document {
        match self.sort_by.as_deref() {
            Some(f) if allowed.contains(&f) => {
                let dir = if self.desc() { -1 } else { 1 };
                doc! { f: dir, "id": dir }
            }
            _ => default,
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Page<T> {
    pub results: Vec<T>,
    pub total: u64,
    pub page: u64,
    pub per_page: u64,
    pub total_pages: u64,
}

pub async fn paginate<T: DeserializeOwned + Send + Sync>(
    coll: &Collection<T>,
    filter: Document,
    sort: Document,
    page: u64,
    per_page: u64,
) -> AppResult<Page<T>> {
    let total = coll.count_documents(filter.clone()).await?;
    let opts = FindOptions::builder()
        .sort(sort)
        .skip((page - 1) * per_page)
        .limit(per_page as i64)
        .build();
    let results = coll
        .find(filter)
        .with_options(opts)
        .await?
        .try_collect()
        .await?;
    Ok(Page {
        results,
        total,
        page,
        per_page,
        total_pages: total.div_ceil(per_page).max(1),
    })
}

/// Escape user text for a case-insensitive "contains" regex.
pub fn contains(q: &str) -> Document {
    doc! { "$regex": regex::escape(q.trim()), "$options": "i" }
}

pub async fn ensure_indexes(db: &Database) -> anyhow::Result<()> {
    let unique = |keys: Document| {
        IndexModel::builder()
            .keys(keys)
            .options(IndexOptions::builder().unique(true).build())
            .build()
    };
    let plain = |keys: Document| IndexModel::builder().keys(keys).build();
    for coll in [
        "users",
        "leads",
        "bookings",
        "events",
        "contacts",
        "accounts",
        "tasks",
        "notes",
        "payments",
        "activities",
        "locations",
        "rooms",
        "picklists",
        "lead_forms",
        "documents",
        "discussions",
        "messages",
        "notifications",
        "custom_fields",
        "custom_field_categories",
        "menus",
        "menu_items",
        "menu_selections",
        "sidebar_filters",
        "files",
        "email_templates",
        "saved_reports",
        "settings_records",
    ] {
        db.collection::<Document>(coll)
            .create_index(unique(doc! { "id": 1 }))
            .await?;
    }
    let c = |n: &str| db.collection::<Document>(n);
    c("users").create_index(unique(doc! { "email": 1 })).await?;
    c("credentials")
        .create_index(unique(doc! { "user_id": 1 }))
        .await?;
    c("sessions")
        .create_index(unique(doc! { "token_hash": 1 }))
        .await?;
    c("sessions")
        .create_index(
            IndexModel::builder()
                .keys(doc! { "expires_at": 1 })
                .options(
                    IndexOptions::builder()
                        .expire_after(Duration::from_secs(0))
                        .build(),
                )
                .build(),
        )
        .await?;
    c("events")
        .create_indexes([
            plain(doc! { "event_date": 1, "start_time": 1 }),
            plain(doc! { "booking_id": 1 }),
            plain(doc! { "contact_ids": 1 }),
            plain(doc! { "status": 1 }),
            plain(doc! { "owned_by": 1 }),
        ])
        .await?;
    c("bookings")
        .create_indexes([
            plain(doc! { "start_date": 1 }),
            plain(doc! { "account_id": 1 }),
            plain(doc! { "contact_id": 1 }),
        ])
        .await?;
    c("leads")
        .create_indexes([
            plain(doc! { "submitted_at": -1 }),
            plain(doc! { "status": 1 }),
        ])
        .await?;
    c("contacts")
        .create_indexes([
            plain(doc! { "account_id": 1 }),
            plain(doc! { "last_name": 1, "first_name": 1 }),
        ])
        .await?;
    c("tasks")
        .create_index(plain(doc! { "assigned_to": 1, "due_date": 1 }))
        .await?;
    c("notes")
        .create_index(plain(doc! { "notable_type": 1, "notable_id": 1 }))
        .await?;
    c("activities")
        .create_index(plain(
            doc! { "subject_type": 1, "subject_id": 1, "created_at": -1 },
        ))
        .await?;
    c("payments")
        .create_index(plain(doc! { "payable_type": 1, "payable_id": 1 }))
        .await?;
    c("recent_views")
        .create_index(unique(doc! { "user_id": 1, "kind": 1, "record_id": 1 }))
        .await?;
    c("drafts")
        .create_index(unique(doc! { "user_id": 1, "key": 1 }))
        .await?;
    c("menu_selections")
        .create_index(plain(doc! { "event_id": 1 }))
        .await?;
    c("sidebar_filters")
        .create_index(unique(doc! { "user_id": 1, "page": 1, "name": 1 }))
        .await?;
    c("login_attempts")
        .create_index(
            IndexModel::builder()
                .keys(doc! { "at": 1 })
                .options(
                    IndexOptions::builder()
                        .expire_after(Duration::from_secs(900))
                        .build(),
                )
                .build(),
        )
        .await?;
    Ok(())
}
