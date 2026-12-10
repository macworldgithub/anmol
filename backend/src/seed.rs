//! Loads the demo data from `seed/*.json` (exported from the front end's fake `seed.ts`, see `seed/export.mjs`).
//! Every file is parsed into its typed model first, so a bad seed fails loudly instead of storing junk.

use std::path::Path;

use bson::{Document, doc};
use serde::{Serialize, de::DeserializeOwned};

use crate::{auth, db, models::*, state::AppState};

const COLLECTIONS: &[&str] = &[
    "users",
    "credentials",
    "sessions",
    "locations",
    "rooms",
    "picklists",
    "lead_forms",
    "leads",
    "bookings",
    "events",
    "contacts",
    "accounts",
    "tasks",
    "notes",
    "payments",
    "activities",
    "documents",
    "discussions",
    "messages",
    "notifications",
    "custom_fields",
    "custom_field_categories",
    "settings_records",
    "venue_settings",
    "recent_views",
    "drafts",
    "counters",
    "login_attempts",
    // Not seeded, but a reset restarts the id counters, so old rows would clash with new ids.
    "menu_selections",
    "sidebar_filters",
    "saved_reports",
    "files",
    "fs.files",
    "fs.chunks",
];

fn read<T: DeserializeOwned>(dir: &Path, name: &str) -> anyhow::Result<Vec<T>> {
    let p = dir.join(format!("{name}.json"));
    if !p.exists() {
        return Ok(vec![]);
    }
    let text = std::fs::read_to_string(&p)?;
    serde_json::from_str(&text).map_err(|e| anyhow::anyhow!("{}: {e}", p.display()))
}

async fn load<T: DeserializeOwned + Serialize + Send + Sync>(
    st: &AppState,
    dir: &Path,
    name: &str,
) -> anyhow::Result<usize> {
    let rows: Vec<T> = read(dir, name)?;
    let coll = st.db.collection::<T>(name);
    if coll.estimated_document_count().await? > 0 {
        tracing::info!("{name}: already has data, skipped");
        return Ok(0);
    }
    if !rows.is_empty() {
        coll.insert_many(&rows).await?;
    }
    // Next id after the highest seeded one.
    let max = st
        .db
        .collection::<Document>(name)
        .find_one(doc! {})
        .sort(doc! { "id": -1 })
        .await?
        .and_then(|d| d.get_i64("id").ok())
        .unwrap_or(0);
    db::bump_counter(&st.db, name, max).await?;
    Ok(rows.len())
}

#[derive(serde::Deserialize)]
struct SeedUser {
    #[serde(flatten)]
    user: User,
    password: String,
}

pub async fn run(st: &AppState, dir: &Path, reset: bool) -> anyhow::Result<()> {
    if reset {
        for c in COLLECTIONS {
            st.db.collection::<Document>(c).drop().await?;
        }
        db::ensure_indexes(&st.db).await?;
        tracing::info!("dropped all collections");
    }
    // users + credentials
    let users: Vec<SeedUser> = read(dir, "users")?;
    let ucoll = st.db.collection::<User>("users");
    if ucoll.estimated_document_count().await? == 0 && !users.is_empty() {
        for u in &users {
            ucoll.insert_one(&u.user).await?;
            st.db
                .collection::<Document>("credentials")
                .insert_one(doc! { "user_id": u.user.id, "password_hash": auth::hash_password(&u.password)? })
                .await?;
        }
        db::bump_counter(
            &st.db,
            "users",
            users.iter().map(|u| u.user.id).max().unwrap_or(0),
        )
        .await?;
        tracing::info!("users: {}", users.len());
    }
    macro_rules! typed {
        ($($t:ty => $n:literal),* $(,)?) => {$(
            let n = load::<$t>(st, dir, $n).await?;
            if n > 0 { tracing::info!("{}: {}", $n, n); }
        )*};
    }
    typed!(
        Location => "locations", Room => "rooms", PicklistItem => "picklists", LeadForm => "lead_forms",
        Account => "accounts", Contact => "contacts", Booking => "bookings", Event => "events", Lead => "leads",
        Task => "tasks", Note => "notes", Payment => "payments", Activity => "activities", EventDocument => "documents",
        Discussion => "discussions", Message => "messages", Notification => "notifications",
        CustomField => "custom_fields", CustomFieldCategory => "custom_field_categories",
        crate::routes::settings::SettingsRecord => "settings_records",
    );
    let venue: Vec<Document> = read(dir, "venue_settings")?;
    let vcoll = st.db.collection::<Document>("venue_settings");
    if vcoll.estimated_document_count().await? == 0 && !venue.is_empty() {
        vcoll.insert_many(&venue).await?;
    }
    let rv: Vec<RecentView> = read(dir, "recent_views")?;
    let rcoll = st.db.collection::<RecentView>("recent_views");
    if rcoll.estimated_document_count().await? == 0 && !rv.is_empty() {
        rcoll.insert_many(&rv).await?;
    }
    tracing::info!("seed complete");
    Ok(())
}
