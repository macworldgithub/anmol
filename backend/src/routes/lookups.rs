//! Reference data the forms and filters need: users, locations, rooms, picklists, lead forms, holidays.

use axum::{Json, Router, extract::State, routing::get};
use bson::doc;
use serde::Serialize;

use crate::{auth::CurrentUser, db::find_all, error::AppResult, models::*, state::AppState};

pub fn router() -> Router<AppState> {
    Router::new().route("/lookups", get(lookups))
}

#[derive(Serialize)]
pub struct UserRef {
    pub id: i64,
    pub name: String,
    pub initials: String,
    pub email: String,
    pub title: String,
    pub role: Role,
    pub avatar_color: String,
}

#[derive(Serialize)]
struct LeadFormRef {
    id: i64,
    name: String,
    location_id: i64,
}

#[derive(Serialize)]
struct Lookups {
    today: String,
    users: Vec<UserRef>,
    locations: Vec<Location>,
    rooms: Vec<Room>,
    picklists: Vec<PicklistItem>,
    lead_forms: Vec<LeadFormRef>,
    holidays: Vec<Holiday>,
    blocked_dates: Vec<String>,
    /// Active custom fields, so the forms can name their inputs and the detail pages can label stored values.
    custom_fields: Vec<CustomField>,
}

async fn lookups(State(st): State<AppState>, _u: CurrentUser) -> AppResult<Json<Lookups>> {
    let users: Vec<User> = find_all(
        &st.db,
        "users",
        doc! { "deleted_at": null },
        doc! { "first_name": 1, "last_name": 1 },
    )
    .await?;
    let forms: Vec<LeadForm> = find_all(
        &st.db,
        "lead_forms",
        doc! { "deleted_at": null },
        doc! { "name": 1 },
    )
    .await?;
    let hol: Option<bson::Document> = st
        .db
        .collection::<bson::Document>("venue_settings")
        .find_one(doc! { "_id": "calendar" })
        .await?;
    let holidays = hol
        .as_ref()
        .and_then(|d| d.get_array("holidays").ok())
        .map(|a| {
            a.iter()
                .filter_map(|h| bson::from_bson::<Holiday>(h.clone()).ok())
                .collect()
        })
        .unwrap_or_default();
    let blocked_dates = hol
        .as_ref()
        .and_then(|d| d.get_array("blocked_dates").ok())
        .map(|a| {
            a.iter()
                .filter_map(|h| h.as_str().map(String::from))
                .collect()
        })
        .unwrap_or_default();
    Ok(Json(Lookups {
        today: st.today(),
        users: users
            .iter()
            .filter(|u| u.active)
            .map(|u| UserRef {
                id: u.id,
                name: u.name(),
                initials: u.initials(),
                email: u.fields.email.clone(),
                title: u.fields.title.clone(),
                role: u.role,
                avatar_color: u.avatar_color.clone(),
            })
            .collect(),
        locations: find_all(
            &st.db,
            "locations",
            doc! { "deleted_at": null },
            doc! { "id": 1 },
        )
        .await?,
        rooms: find_all(
            &st.db,
            "rooms",
            doc! { "deleted_at": null },
            doc! { "position": 1 },
        )
        .await?,
        picklists: find_all(
            &st.db,
            "picklists",
            doc! { "deleted_at": null, "active": true },
            doc! { "kind": 1, "position": 1 },
        )
        .await?,
        custom_fields: find_all(
            &st.db,
            "custom_fields",
            doc! { "deleted_at": null, "retired": false },
            doc! { "record_type": 1, "position": 1 },
        )
        .await?,
        lead_forms: forms
            .into_iter()
            .map(|f| LeadFormRef {
                id: f.id,
                name: f.name,
                location_id: f.location_id,
            })
            .collect(),
        holidays,
        blocked_dates,
    }))
}
