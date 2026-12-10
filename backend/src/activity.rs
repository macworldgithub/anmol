//! Writes the Log tab: every create / update / delete records who did what, with a field diff.

use bson::doc;
use chrono::Utc;
use serde::Serialize;
use serde_json::Value;

use crate::{
    auth::CurrentUser,
    db::next_id,
    error::AppResult,
    models::{Activity, Change, Kind},
    state::AppState,
};

/// Fields that change on every save and say nothing to a reader.
const IGNORED: &[&str] = &[
    "updated_at",
    "updated_by",
    "created_at",
    "created_by",
    "_id",
];

pub fn diff<T: Serialize>(before: &T, after: &T) -> Vec<Change> {
    let (Ok(Value::Object(a)), Ok(Value::Object(b))) =
        (serde_json::to_value(before), serde_json::to_value(after))
    else {
        return vec![];
    };
    let mut keys: Vec<&String> = a.keys().chain(b.keys()).collect();
    keys.sort();
    keys.dedup();
    keys.into_iter()
        .filter(|k| !IGNORED.contains(&k.as_str()))
        .filter_map(|k| {
            let (x, y) = (
                a.get(k).cloned().unwrap_or(Value::Null),
                b.get(k).cloned().unwrap_or(Value::Null),
            );
            (x != y).then(|| Change {
                field: k.clone(),
                from: x,
                to: y,
            })
        })
        .collect()
}

pub fn humanize(field: &str) -> String {
    let s = field.replace('_', " ");
    let mut c = s.chars();
    c.next()
        .map(|f| f.to_uppercase().collect::<String>() + c.as_str())
        .unwrap_or_default()
}

pub async fn log(
    st: &AppState,
    who: Option<&CurrentUser>,
    kind: Kind,
    id: i64,
    action: &str,
    summary: impl Into<String>,
    changes: Vec<Change>,
) -> AppResult<()> {
    let a = Activity {
        id: next_id(&st.db, "activities").await?,
        subject_type: kind,
        subject_id: id,
        action: action.into(),
        summary: summary.into(),
        changes,
        actor_id: who.map(|u| u.id()),
        actor_name: who.map(|u| u.name()).unwrap_or_else(|| "System".into()),
        created_at: Utc::now(),
    };
    st.db
        .collection::<Activity>("activities")
        .insert_one(a)
        .await?;
    Ok(())
}

/// Log an update; status changes get their own line so "Status History" can list them.
pub async fn log_update<T: Serialize>(
    st: &AppState,
    who: &CurrentUser,
    kind: Kind,
    id: i64,
    before: &T,
    after: &T,
) -> AppResult<()> {
    let changes = diff(before, after);
    if changes.is_empty() {
        return Ok(());
    }
    if let Some(c) = changes.iter().find(|c| c.field == "status") {
        let label = |v: &Value| v.as_str().map(humanize).unwrap_or_default();
        log(
            st,
            Some(who),
            kind,
            id,
            "status_changed",
            format!("changed status from {} to {}", label(&c.from), label(&c.to)),
            vec![c.clone()],
        )
        .await?;
    }
    let rest: Vec<Change> = changes
        .into_iter()
        .filter(|c| c.field != "status")
        .collect();
    if !rest.is_empty() {
        let names = rest
            .iter()
            .map(|c| humanize(&c.field))
            .collect::<Vec<_>>()
            .join(", ");
        log(
            st,
            Some(who),
            kind,
            id,
            "updated",
            format!("updated {names}"),
            rest,
        )
        .await?;
    }
    Ok(())
}

pub async fn list(
    st: &AppState,
    kind: Kind,
    id: i64,
    only_status: bool,
) -> AppResult<Vec<Activity>> {
    let mut f = doc! { "subject_type": kind.as_str(), "subject_id": id };
    if only_status {
        f.insert("action", doc! { "$in": ["status_changed", "created"] });
    }
    crate::db::find_all(&st.db, "activities", f, doc! { "created_at": -1, "id": -1 }).await
}
