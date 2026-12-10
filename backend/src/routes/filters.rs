//! Saved filter favourites ("Favorites > Save current filters as…" in the filter drawers), per user and page.

use axum::{
    Json, Router,
    extract::{Path, State},
    http::StatusCode,
    routing::{delete, get},
};
use axum_extra::extract::Query;
use bson::doc;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::{
    auth::CurrentUser,
    db::{find_all, next_id},
    error::{AppError, AppResult},
    models::ts,
    state::AppState,
};

const PAGES: &[&str] = &["calendar", "events", "bookings", "leads", "tasks"];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SavedFilter {
    pub id: i64,
    pub user_id: i64,
    pub page: String,
    pub name: String,
    /// Section title -> the keys the user unchecked (empty means everything is shown).
    pub filters: serde_json::Value,
    #[serde(with = "ts")]
    pub created_at: DateTime<Utc>,
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/sidebar_filters", get(list).post(create))
        .route("/sidebar_filters/{id}", delete(remove))
}

#[derive(Deserialize)]
struct PageQuery {
    page: String,
}

fn check_page(p: &str) -> AppResult<()> {
    if PAGES.contains(&p) {
        Ok(())
    } else {
        Err(AppError::field("page", "is not a page with filters"))
    }
}

async fn list(
    State(st): State<AppState>,
    u: CurrentUser,
    Query(q): Query<PageQuery>,
) -> AppResult<Json<Vec<SavedFilter>>> {
    check_page(&q.page)?;
    Ok(Json(
        find_all(
            &st.db,
            "sidebar_filters",
            doc! { "user_id": u.id(), "page": &q.page },
            doc! { "name": 1, "id": 1 },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
struct NewFilter {
    page: String,
    name: String,
    #[serde(default)]
    filters: serde_json::Value,
}

async fn create(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(n): Json<NewFilter>,
) -> AppResult<(StatusCode, Json<SavedFilter>)> {
    check_page(&n.page)?;
    let name = n.name.trim();
    if name.is_empty() {
        return Err(AppError::field("name", "can't be blank"));
    }
    if name.chars().count() > 80 {
        return Err(AppError::field(
            "name",
            "is too long (maximum is 80 characters)",
        ));
    }
    if !n.filters.is_object() && !n.filters.is_null() {
        return Err(AppError::field("filters", "must be an object"));
    }
    if serde_json::to_vec(&n.filters).map(|v| v.len()).unwrap_or(0) > 16 * 1024 {
        return Err(AppError::TooLarge("Filters are too large.".into()));
    }
    let coll = st.db.collection::<SavedFilter>("sidebar_filters");
    if coll
        .count_documents(doc! { "user_id": u.id(), "page": &n.page, "name": name })
        .await?
        > 0
    {
        return Err(AppError::field("name", "has already been taken"));
    }
    let f = SavedFilter {
        id: next_id(&st.db, "sidebar_filters").await?,
        user_id: u.id(),
        page: n.page,
        name: name.to_string(),
        filters: if n.filters.is_null() {
            serde_json::json!({})
        } else {
            n.filters
        },
        created_at: Utc::now(),
    };
    coll.insert_one(&f).await?;
    Ok((StatusCode::CREATED, Json(f)))
}

async fn remove(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let r = st
        .db
        .collection::<SavedFilter>("sidebar_filters")
        .delete_one(doc! { "id": id, "user_id": u.id() })
        .await?;
    if r.deleted_count == 0 {
        return Err(AppError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}
