//! Events: list (Today / Next 7 Days / Later groups are date ranges), detail, create, edit, copy, delete,
//! status history, room conflicts.

use axum::{
    Json, Router,
    extract::{Path, State},
    routing::{get, post},
};
use axum_extra::extract::Query;
use bson::{Document, doc};
use serde::{Deserialize, Serialize};

use super::common::*;
use crate::{
    activity,
    auth::CurrentUser,
    db::{Page, find_all, next_id, paginate},
    error::{AppError, AppResult},
    models::*,
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/events", get(list).post(create))
        .route(
            "/events/{id}",
            get(show).put(update).patch(update).delete(remove),
        )
        .route("/events/{id}/copy", post(copy))
        .route("/events/{id}/status", post(set_status))
        .route("/events/{id}/conflicts", get(conflicts))
}

#[derive(Debug, Serialize, Deserialize)]
pub struct EventView {
    #[serde(flatten)]
    pub event: Event,
    pub booking: Option<Ref>,
    pub contact: Option<Ref>,
    pub account: Option<Ref>,
    pub owner: Option<Ref>,
    pub rooms: Vec<Ref>,
    pub event_style_label: String,
    /// The money comes from the event's menu, as in Tripleseat once there is a document: Deposit, Actual Amount,
    /// Grand Total and Amount Due are worked out and locked on the edit form.
    #[serde(default)]
    pub money_locked: bool,
}

pub async fn views(st: &AppState, events: Vec<Event>) -> AppResult<Vec<EventView>> {
    let bookings = names(
        st,
        "bookings",
        events.iter().filter_map(|e| e.fields.booking_id),
        false,
    )
    .await?;
    let contacts = names(
        st,
        "contacts",
        events
            .iter()
            .filter_map(|e| e.fields.contact_ids.first().copied()),
        true,
    )
    .await?;
    let users = names(
        st,
        "users",
        events.iter().filter_map(|e| e.fields.owned_by),
        true,
    )
    .await?;
    let rooms = names(
        st,
        "rooms",
        events.iter().flat_map(|e| e.fields.room_ids.clone()),
        false,
    )
    .await?;
    // account comes from the first contact
    let cids: Vec<i64> = events
        .iter()
        .filter_map(|e| e.fields.contact_ids.first().copied())
        .collect();
    let cdocs: Vec<Document> = if cids.is_empty() {
        vec![]
    } else {
        find_all(&st.db, "contacts", doc! { "id": { "$in": cids } }, doc! {}).await?
    };
    let acc_of: std::collections::HashMap<i64, i64> = cdocs
        .iter()
        .filter_map(|d| Some((d.get_i64("id").ok()?, d.get_i64("account_id").ok()?)))
        .collect();
    let accounts = names(st, "accounts", acc_of.values().copied(), false).await?;
    let eids: Vec<i64> = events.iter().map(|e| e.id).collect();
    let locked: std::collections::HashSet<i64> = if eids.is_empty() {
        Default::default()
    } else {
        st.db
            .collection::<Document>("event_money")
            .distinct("event_id", doc! { "event_id": { "$in": eids } })
            .await?
            .iter()
            .filter_map(super::menus::bson_int)
            .collect()
    };
    Ok(events
        .into_iter()
        .map(|e| {
            let c = e.fields.contact_ids.first().copied();
            EventView {
                booking: reference(&bookings, e.fields.booking_id),
                contact: reference(&contacts, c),
                account: reference(&accounts, c.and_then(|c| acc_of.get(&c).copied())),
                owner: reference(&users, e.fields.owned_by),
                rooms: e
                    .fields
                    .room_ids
                    .iter()
                    .filter_map(|r| reference(&rooms, Some(*r)))
                    .collect(),
                event_style_label: e.fields.event_style.label().into(),
                money_locked: locked.contains(&e.id),
                event: e,
            }
        })
        .collect())
}

pub fn filter(st: &AppState, q: &ListQuery) -> AppResult<Document> {
    let mut f = doc! { "deleted_at": null };
    match q.view.as_deref() {
        None | Some("upcoming") => {
            if q.date_from.is_none() && q.date.is_none() {
                f.insert("event_date", doc! { "$gte": st.today() });
            }
        }
        Some("all") | Some("range") => {}
        Some(v) => return Err(AppError::BadRequest(format!("Unknown view: {v}"))),
    }
    q.date_range(&mut f, "event_date")?;
    q.statuses(&mut f);
    q.styles(&mut f);
    q.owners(&mut f);
    if !q.room_id.is_empty() {
        f.insert("room_ids", doc! { "$in": q.room_id.clone() });
    }
    if let Some(b) = q.booking_id {
        f.insert("booking_id", b);
    }
    if let Some(c) = q.contact_id {
        f.insert("contact_ids", c);
    }
    if let Some(s) = q.q() {
        f.insert("name", crate::db::contains(s));
    }
    Ok(f)
}

async fn list(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<ListQuery>,
) -> AppResult<Json<Page<EventView>>> {
    let mut f = filter(&st, &q)?;
    if let Some(a) = q.account_id {
        let ids: Vec<i64> =
            find_all::<Document>(&st.db, "contacts", doc! { "account_id": a }, doc! {})
                .await?
                .iter()
                .filter_map(|d| d.get_i64("id").ok())
                .collect();
        f.insert("contact_ids", doc! { "$in": ids });
    }
    let p = q.paging();
    let sort = p.sort(
        &[
            "event_date",
            "name",
            "status",
            "guest_count",
            "actual_amount",
            "created_at",
        ],
        doc! { "event_date": 1, "start_time": 1, "id": 1 },
    );
    let page = paginate(
        &st.db.collection::<Event>("events"),
        f,
        sort,
        p.page(),
        p.per_page(12),
    )
    .await?;
    Ok(Json(Page {
        results: views(&st, page.results).await?,
        total: page.total,
        page: page.page,
        per_page: page.per_page,
        total_pages: page.total_pages,
    }))
}

async fn show(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<EventView>> {
    let e: Event = fetch(&st, "events", id).await?;
    viewed(&st, u.id(), Kind::Event, id, &e.fields.name).await?;
    Ok(Json(views(&st, vec![e]).await?.remove(0)))
}

#[derive(Debug, Deserialize)]
pub struct EventInput {
    #[serde(flatten)]
    pub fields: EventFields,
    /// When no booking is chosen, a new booking with this name is created (the live form's "Booking" box).
    #[serde(default)]
    pub booking_name: Option<String>,
}

async fn check_refs(st: &AppState, f: &EventFields) -> AppResult<()> {
    must_exist(st, "contacts", "contact_ids", &f.contact_ids).await?;
    must_exist(st, "rooms", "room_ids", &f.room_ids).await?;
    must_exist(
        st,
        "users",
        "owned_by",
        &f.owned_by.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    if let Some(b) = f.booking_id {
        must_exist(st, "bookings", "booking_id", &[b]).await?;
    }
    if let Some(r) = f.lost_reason_id {
        let n = st
            .db
            .collection::<Document>("picklists")
            .count_documents(doc! { "id": r, "kind": "lost_reason", "deleted_at": null })
            .await?;
        if n == 0 {
            return Err(AppError::field(
                "lost_reason_id",
                "refers to a record that does not exist",
            ));
        }
    }
    Ok(())
}

/// Values the form adds with "+ Add New Value" (Style of Service and other list fields) become options of
/// their custom field, so the next event can pick them too (the live app does the same).
async fn learn_options(st: &AppState, f: &EventFields) -> AppResult<()> {
    let fields = st.db.collection::<CustomField>("custom_fields");
    for v in &f.custom_field_values {
        let values: Vec<String> = match &v.value {
            serde_json::Value::Array(a) => a
                .iter()
                .filter_map(|x| x.as_str())
                .map(|x| x.split_whitespace().collect::<Vec<_>>().join(" "))
                .filter(|x| !x.is_empty() && x.chars().count() <= 100)
                .collect(),
            _ => continue,
        };
        if values.is_empty() {
            continue;
        }
        let Some(cf) = fields
            .find_one(doc! { "id": v.custom_field_id, "record_type": "event", "deleted_at": null })
            .await?
        else {
            continue;
        };
        if cf.field_type != "multi_select" && cf.field_type != "select" {
            continue;
        }
        let new: Vec<String> = values
            .into_iter()
            .filter(|x| !cf.options.iter().any(|o| o.eq_ignore_ascii_case(x)))
            .collect();
        if !new.is_empty() {
            fields
                .update_one(
                    doc! { "id": cf.id },
                    doc! { "$push": { "options": { "$each": new } } },
                )
                .await?;
        }
    }
    Ok(())
}

pub async fn insert_event(
    st: &AppState,
    u: &CurrentUser,
    mut fields: EventFields,
    booking_name: Option<String>,
) -> AppResult<Event> {
    if fields.owned_by.is_none() {
        fields.owned_by = Some(u.id());
    }
    fields.validate()?;
    check_refs(st, &fields).await?;
    learn_options(st, &fields).await?;
    if fields.booking_id.is_none() {
        let contact = match fields.contact_ids.first() {
            Some(c) => Some(fetch::<Contact>(st, "contacts", *c).await?),
            None => None,
        };
        let b = Booking {
            id: next_id(&st.db, "bookings").await?,
            fields: BookingFields {
                name: booking_name
                    .filter(|n| !n.trim().is_empty())
                    .unwrap_or_else(|| fields.name.clone()),
                status: fields.status,
                location_id: fields.location_id,
                account_id: contact.as_ref().and_then(|c| c.fields.account_id),
                contact_id: contact.as_ref().map(|c| c.id),
                start_date: Some(fields.event_date.clone()),
                end_date: Some(fields.event_date.clone()),
                owned_by: fields.owned_by,
                managing_user_ids: fields.managing_user_ids.clone(),
                selected_lead_sources: fields.selected_lead_sources.clone(),
                ..Default::default()
            },
            meta: Meta::new(Some(u.id())),
        };
        insert(st, "bookings", &b).await?;
        activity::log(
            st,
            Some(u),
            Kind::Booking,
            b.id,
            "created",
            "created this booking",
            vec![],
        )
        .await?;
        fields.booking_id = Some(b.id);
    }
    let e = Event {
        id: next_id(&st.db, "events").await?,
        fields,
        meta: Meta::new(Some(u.id())),
    };
    insert(st, "events", &e).await?;
    activity::log(
        st,
        Some(u),
        Kind::Event,
        e.id,
        "created",
        "created this event",
        vec![],
    )
    .await?;
    if let Some(b) = e.fields.booking_id {
        super::bookings::sync_dates(st, b).await?;
    }
    Ok(e)
}

/// Custom fields the client's Tripleseat requires on every event ("... must be filled out"), when the venue has them.
const REQUIRED_EVENT_FIELDS: [&str; 4] = [
    "Offsite Location Name",
    "Offsite Location Address",
    "Offsite Location Contact",
    "Offsite Location Phone",
];

/// Everything Tripleseat refuses an event for, checked by the event form (create and edit) so an incomplete event is
/// never saved: name, date, times, a room for On-Premise ("At least one room must be selected"), the required
/// Offsite Location fields, a contact and the contact's account. Lead conversion and Copy don't check; the sync then
/// holds such an event back until it is fixed.
async fn check_form(st: &AppState, f: &EventFields) -> AppResult<()> {
    let mut e = f.errors();
    let blank = |v: &Option<String>| v.as_deref().is_none_or(|t| t.trim().is_empty());
    if blank(&f.start_time) {
        e.add("start_time", "can't be blank");
    }
    // Pick-Up and Drop-Off have one time only
    if !matches!(f.event_style, EventStyle::Pickup | EventStyle::Dropoff) && blank(&f.end_time) {
        e.add("end_time", "can't be blank");
    }
    if matches!(
        f.event_style,
        EventStyle::Onpremise | EventStyle::Largeparty
    ) && f.room_ids.is_empty()
    {
        e.add("room_ids", "must have at least one room selected");
    }
    let required: Vec<CustomField> = find_all(
        &st.db,
        "custom_fields",
        doc! { "record_type": "event", "name": { "$in": REQUIRED_EVENT_FIELDS.to_vec() }, "retired": { "$ne": true }, "deleted_at": null },
        doc! { "position": 1 },
    )
    .await?;
    let has_street = f
        .offsite_address
        .as_ref()
        .is_some_and(|a| !a.address1.trim().is_empty());
    for c in required {
        let filled = f
            .custom_field_values
            .iter()
            .filter(|v| v.custom_field_id == c.id)
            .any(|v| match &v.value {
                serde_json::Value::String(s) => !s.trim().is_empty(),
                serde_json::Value::Array(a) => !a.is_empty(),
                serde_json::Value::Null => false,
                _ => true,
            });
        // the off-site Street Address also counts as the location address (the sync copies it there)
        if !filled && !(c.name == "Offsite Location Address" && has_street) {
            e.add(&c.name, "must be filled out");
        }
    }
    match f.contact_ids.first() {
        None => {
            e.add("account", "must be selected");
            e.add("contact_ids", "must be selected");
        }
        Some(&id) => {
            let c: Option<Contact> = st
                .db
                .collection("contacts")
                .find_one(doc! { "id": id, "deleted_at": null })
                .await?;
            if c.is_some_and(|c| c.fields.account_id.is_none()) {
                e.add("account", "must be selected");
            }
        }
    }
    e.finish()
}

async fn create(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(inp): Json<EventInput>,
) -> AppResult<(axum::http::StatusCode, Json<EventView>)> {
    check_form(&st, &inp.fields).await?;
    let e = insert_event(&st, &u, inp.fields, inp.booking_name).await?;
    Ok((
        axum::http::StatusCode::CREATED,
        Json(views(&st, vec![e]).await?.remove(0)),
    ))
}

/// The live app locks closed events for everyone but administrators.
fn check_lock(u: &CurrentUser, e: &Event) -> AppResult<()> {
    if e.fields.status == Status::Closed && !u.user.role.is_admin() {
        return Err(AppError::Forbidden(
            "This event is closed and is only editable by administrators.".into(),
        ));
    }
    Ok(())
}

async fn update(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(inp): Json<EventInput>,
) -> AppResult<Json<EventView>> {
    let before: Event = fetch(&st, "events", id).await?;
    check_lock(&u, &before)?;
    let mut fields = inp.fields;
    if fields.booking_id.is_none() {
        fields.booking_id = before.fields.booking_id;
    }
    // Worked out from the menu (locked on the form, as in Tripleseat): what was typed does not count
    let locked = super::menus::money_locked(&st, id).await?;
    if locked {
        fields.deposit_amount = before.fields.deposit_amount;
        fields.actual_amount = before.fields.actual_amount;
        fields.grand_total = before.fields.grand_total;
        fields.amount_due = before.fields.amount_due;
    }
    check_form(&st, &fields).await?;
    check_refs(&st, &fields).await?;
    learn_options(&st, &fields).await?;
    let mut after = before.clone();
    after.fields = fields;
    after.meta.touch(Some(u.id()));
    replace(&st, "events", id, &after).await?;
    if locked {
        super::menus::refresh_money(&st, id).await?;
    }
    activity::log_update(&st, &u, Kind::Event, id, &before.fields, &after.fields).await?;
    for b in [before.fields.booking_id, after.fields.booking_id]
        .into_iter()
        .flatten()
    {
        super::bookings::sync_dates(&st, b).await?;
    }
    Ok(Json(views(&st, vec![after]).await?.remove(0)))
}

#[derive(Deserialize)]
struct StatusInput {
    status: Status,
    #[serde(default)]
    lost_reason_id: Option<i64>,
    #[serde(default)]
    lost_reason_details: String,
}

async fn set_status(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(s): Json<StatusInput>,
) -> AppResult<Json<EventView>> {
    let before: Event = fetch(&st, "events", id).await?;
    check_lock(&u, &before)?;
    let mut after = before.clone();
    after.fields.status = s.status;
    if s.status == Status::Lost {
        after.fields.lost_reason_id = s.lost_reason_id;
        after.fields.lost_reason_details = s.lost_reason_details;
    }
    after.fields.validate()?;
    after.meta.touch(Some(u.id()));
    replace(&st, "events", id, &after).await?;
    activity::log_update(&st, &u, Kind::Event, id, &before.fields, &after.fields).await?;
    Ok(Json(views(&st, vec![after]).await?.remove(0)))
}

#[derive(Deserialize, Default)]
struct CopyInput {
    #[serde(default)]
    event_date: Option<String>,
    /// Keep it in the same booking ("Copy this Event to this Booking") or make a new one.
    #[serde(default)]
    same_booking: bool,
}

async fn copy(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    body: Option<Json<CopyInput>>,
) -> AppResult<(axum::http::StatusCode, Json<EventView>)> {
    let c = body.map(|b| b.0).unwrap_or_default();
    let src: Event = fetch(&st, "events", id).await?;
    let mut f = src.fields.clone();
    f.name = format!("Copy of {}", src.fields.name);
    f.status = Status::Prospect;
    if let Some(d) = c.event_date {
        f.event_date = d;
    }
    if !c.same_booking {
        f.booking_id = None;
    }
    f.lead_id = None;
    let e = insert_event(&st, &u, f, None).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Event,
        e.id,
        "copied",
        format!("copied from event #{id}"),
        vec![],
    )
    .await?;
    Ok((
        axum::http::StatusCode::CREATED,
        Json(views(&st, vec![e]).await?.remove(0)),
    ))
}

async fn remove(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<axum::http::StatusCode> {
    let e: Event = fetch(&st, "events", id).await?;
    check_lock(&u, &e)?;
    soft_delete(&st, "events", id, u.id()).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Event,
        id,
        "deleted",
        "deleted this event",
        vec![],
    )
    .await?;
    if let Some(b) = e.fields.booking_id {
        super::bookings::sync_dates(&st, b).await?;
    }
    Ok(axum::http::StatusCode::NO_CONTENT)
}

/// Other events on the same day holding any of the same rooms, with overlapping times.
async fn conflicts(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<Vec<EventView>>> {
    let e: Event = fetch(&st, "events", id).await?;
    if e.fields.room_ids.is_empty() {
        return Ok(Json(vec![]));
    }
    let same_day: Vec<Event> = find_all(
        &st.db,
        "events",
        doc! { "event_date": &e.fields.event_date, "id": { "$ne": id }, "deleted_at": null, "room_ids": { "$in": e.fields.room_ids.clone() }, "status": { "$nin": ["lost"] } },
        doc! { "start_time": 1 },
    )
    .await?;
    let span = |x: &Event| {
        (
            x.fields
                .start_time
                .clone()
                .unwrap_or_else(|| "00:00".into()),
            x.fields.end_time.clone().unwrap_or_else(|| "23:59".into()),
        )
    };
    let (s, en) = span(&e);
    let hits = same_day
        .into_iter()
        .filter(|o| {
            let (os, oe) = span(o);
            os < en && s < oe
        })
        .collect();
    Ok(Json(views(&st, hits).await?))
}
