//! Bookings: a booking groups one or more events. Its financial totals are computed from its events.

use axum::{
    Json, Router,
    extract::{Path, State},
    http::StatusCode,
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
        .route("/bookings", get(list).post(create))
        .route(
            "/bookings/{id}",
            get(show).put(update).patch(update).delete(remove),
        )
        .route("/bookings/{id}/copy", post(copy))
}

#[derive(Debug, Default, Serialize, Deserialize, Clone)]
pub struct Totals {
    pub booking_deposit: i64,
    pub total_deposit: i64,
    pub total_rental_fee: i64,
    pub total_forecast: i64,
    pub total_food_and_beverage_min: i64,
    pub total_actual_amount: i64,
    pub grand_total: i64,
    pub expected_guests: i64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct EventLine {
    pub id: i64,
    pub name: String,
    pub status: Status,
    pub event_date: String,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub guest_count: Option<i32>,
    pub actual_amount: i64,
    pub event_style: EventStyle,
    pub room_ids: Vec<i64>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct BookingView {
    #[serde(flatten)]
    pub booking: Booking,
    pub contact: Option<Ref>,
    pub account: Option<Ref>,
    pub owner: Option<Ref>,
    pub events: Vec<EventLine>,
    pub totals: Totals,
}

pub fn totals(b: &Booking, events: &[Event]) -> Totals {
    let live = || events.iter().filter(|e| e.fields.status != Status::Lost);
    Totals {
        booking_deposit: b.fields.booking_deposit,
        total_deposit: b.fields.booking_deposit
            + live().map(|e| e.fields.deposit_amount).sum::<i64>(),
        total_rental_fee: live().map(|e| e.fields.rental_fee).sum(),
        total_forecast: live()
            .map(|e| e.fields.grand_total.max(e.fields.actual_amount))
            .sum(),
        total_food_and_beverage_min: live().map(|e| e.fields.food_and_beverage_min).sum(),
        total_actual_amount: live().map(|e| e.fields.actual_amount).sum(),
        grand_total: live().map(|e| e.fields.grand_total).sum(),
        expected_guests: live()
            .filter_map(|e| e.fields.guest_count)
            .map(i64::from)
            .sum(),
    }
}

pub async fn views(st: &AppState, bookings: Vec<Booking>) -> AppResult<Vec<BookingView>> {
    let ids: Vec<i64> = bookings.iter().map(|b| b.id).collect();
    let events: Vec<Event> = if ids.is_empty() {
        vec![]
    } else {
        find_all(
            &st.db,
            "events",
            doc! { "booking_id": { "$in": ids }, "deleted_at": null },
            doc! { "event_date": 1, "start_time": 1 },
        )
        .await?
    };
    let contacts = names(
        st,
        "contacts",
        bookings.iter().filter_map(|b| b.fields.contact_id),
        true,
    )
    .await?;
    let accounts = names(
        st,
        "accounts",
        bookings.iter().filter_map(|b| b.fields.account_id),
        false,
    )
    .await?;
    let users = names(
        st,
        "users",
        bookings.iter().filter_map(|b| b.fields.owned_by),
        true,
    )
    .await?;
    Ok(bookings
        .into_iter()
        .map(|b| {
            let mine: Vec<Event> = events
                .iter()
                .filter(|e| e.fields.booking_id == Some(b.id))
                .cloned()
                .collect();
            BookingView {
                contact: reference(&contacts, b.fields.contact_id),
                account: reference(&accounts, b.fields.account_id),
                owner: reference(&users, b.fields.owned_by),
                totals: totals(&b, &mine),
                events: mine
                    .into_iter()
                    .map(|e| EventLine {
                        id: e.id,
                        name: e.fields.name,
                        status: e.fields.status,
                        event_date: e.fields.event_date,
                        start_time: e.fields.start_time,
                        end_time: e.fields.end_time,
                        guest_count: e.fields.guest_count,
                        actual_amount: e.fields.actual_amount,
                        event_style: e.fields.event_style,
                        room_ids: e.fields.room_ids,
                    })
                    .collect(),
                booking: b,
            }
        })
        .collect())
}

/// Keep a booking's start/end dates equal to the span of its events.
pub async fn sync_dates(st: &AppState, booking_id: i64) -> AppResult<()> {
    let evs: Vec<Event> = find_all(
        &st.db,
        "events",
        doc! { "booking_id": booking_id, "deleted_at": null },
        doc! { "event_date": 1 },
    )
    .await?;
    // The booking's date range is its own (set on the booking form); it widens to cover its events but never
    // shrinks on its own. A booking with no dates yet takes its events' span.
    if let (Some(first), Some(last)) = (evs.first(), evs.last()) {
        let b = st
            .db
            .collection::<Document>("bookings")
            .find_one(doc! { "id": booking_id })
            .await?;
        let cur = |k: &str| {
            b.as_ref()
                .and_then(|d| d.get_str(k).ok())
                .map(str::to_owned)
        };
        let start = match cur("start_date") {
            Some(s) if s <= first.fields.event_date => s,
            _ => first.fields.event_date.clone(),
        };
        let end = match cur("end_date") {
            Some(e) if e >= last.fields.event_date => e,
            _ => last.fields.event_date.clone(),
        };
        st.db
            .collection::<Document>("bookings")
            .update_one(
                doc! { "id": booking_id },
                doc! { "$set": { "start_date": start, "end_date": end } },
            )
            .await?;
    }
    Ok(())
}

async fn list(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<ListQuery>,
) -> AppResult<Json<Page<BookingView>>> {
    let mut f = doc! { "deleted_at": null };
    match q.view.as_deref() {
        None | Some("upcoming") => {
            if q.date_from.is_none() && q.date.is_none() {
                f.insert("start_date", doc! { "$gte": st.today() });
            }
        }
        Some("all") | Some("range") => {}
        Some(v) => return Err(AppError::BadRequest(format!("Unknown view: {v}"))),
    }
    q.date_range(&mut f, "start_date")?;
    q.statuses(&mut f);
    q.owners(&mut f);
    if let Some(c) = q.contact_id {
        f.insert("contact_id", c);
    }
    if let Some(a) = q.account_id {
        f.insert("account_id", a);
    }
    if let Some(s) = q.q() {
        f.insert("name", crate::db::contains(s));
    }
    let p = q.paging();
    let sort = p.sort(
        &["start_date", "name", "status", "created_at"],
        doc! { "start_date": 1, "id": 1 },
    );
    let page = paginate(
        &st.db.collection::<Booking>("bookings"),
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
) -> AppResult<Json<BookingView>> {
    let b: Booking = fetch(&st, "bookings", id).await?;
    viewed(&st, u.id(), Kind::Booking, id, &b.fields.name).await?;
    Ok(Json(views(&st, vec![b]).await?.remove(0)))
}

async fn check_refs(st: &AppState, f: &BookingFields) -> AppResult<()> {
    must_exist(
        st,
        "contacts",
        "contact_id",
        &f.contact_id.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    must_exist(
        st,
        "accounts",
        "account_id",
        &f.account_id.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    must_exist(
        st,
        "users",
        "owned_by",
        &f.owned_by.into_iter().collect::<Vec<_>>(),
    )
    .await
}

async fn create(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(mut f): Json<BookingFields>,
) -> AppResult<(StatusCode, Json<BookingView>)> {
    if f.owned_by.is_none() {
        f.owned_by = Some(u.id());
    }
    if f.account_id.is_none()
        && let Some(c) = f.contact_id
    {
        f.account_id = fetch::<Contact>(&st, "contacts", c)
            .await?
            .fields
            .account_id;
    }
    f.validate()?;
    check_refs(&st, &f).await?;
    let b = Booking {
        id: next_id(&st.db, "bookings").await?,
        fields: f,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "bookings", &b).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Booking,
        b.id,
        "created",
        "created this booking",
        vec![],
    )
    .await?;
    Ok((
        StatusCode::CREATED,
        Json(views(&st, vec![b]).await?.remove(0)),
    ))
}

async fn update(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(f): Json<BookingFields>,
) -> AppResult<Json<BookingView>> {
    let before: Booking = fetch(&st, "bookings", id).await?;
    f.validate()?;
    check_refs(&st, &f).await?;
    let mut after = before.clone();
    after.fields = f;
    after.meta.touch(Some(u.id()));
    replace(&st, "bookings", id, &after).await?;
    activity::log_update(&st, &u, Kind::Booking, id, &before.fields, &after.fields).await?;
    Ok(Json(views(&st, vec![after]).await?.remove(0)))
}

/// Deleting a booking deletes its events too (the live app asks first; the client confirms).
async fn remove(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let _b: Booking = fetch(&st, "bookings", id).await?;
    let evs: Vec<Event> = find_all(
        &st.db,
        "events",
        doc! { "booking_id": id, "deleted_at": null },
        doc! {},
    )
    .await?;
    if evs.iter().any(|e| e.fields.status == Status::Closed) && !u.user.role.is_admin() {
        return Err(AppError::Forbidden(
            "This booking has closed events and is only editable by administrators.".into(),
        ));
    }
    for e in evs {
        soft_delete(&st, "events", e.id, u.id()).await?;
        activity::log(
            &st,
            Some(&u),
            Kind::Event,
            e.id,
            "deleted",
            "deleted with its booking",
            vec![],
        )
        .await?;
    }
    soft_delete(&st, "bookings", id, u.id()).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Booking,
        id,
        "deleted",
        "deleted this booking",
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn copy(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<(StatusCode, Json<BookingView>)> {
    let src: Booking = fetch(&st, "bookings", id).await?;
    let mut f = src.fields.clone();
    f.name = format!("Copy of {}", src.fields.name);
    f.status = Status::Prospect;
    let b = Booking {
        id: next_id(&st.db, "bookings").await?,
        fields: f,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "bookings", &b).await?;
    let evs: Vec<Event> = find_all(
        &st.db,
        "events",
        doc! { "booking_id": id, "deleted_at": null },
        doc! { "event_date": 1 },
    )
    .await?;
    for e in evs {
        let mut ef = e.fields.clone();
        ef.booking_id = Some(b.id);
        ef.status = Status::Prospect;
        ef.lead_id = None;
        let ne = Event {
            id: next_id(&st.db, "events").await?,
            fields: ef,
            meta: Meta::new(Some(u.id())),
        };
        insert(&st, "events", &ne).await?;
        activity::log(
            &st,
            Some(&u),
            Kind::Event,
            ne.id,
            "copied",
            format!("copied from event #{}", e.id),
            vec![],
        )
        .await?;
    }
    activity::log(
        &st,
        Some(&u),
        Kind::Booking,
        b.id,
        "copied",
        format!("copied from booking #{id}"),
        vec![],
    )
    .await?;
    Ok((
        StatusCode::CREATED,
        Json(views(&st, vec![b]).await?.remove(0)),
    ))
}
