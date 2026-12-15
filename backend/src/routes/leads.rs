//! Leads: list views (Not Converted, Converted to Contacts, Converted to Bookings/Events, Turned Down, Deleted),
//! detail, create, edit, turn down, convert, restore, and the public lead form.

use std::collections::HashMap;

use axum::{
    Json, Router,
    extract::{Path, State},
    http::StatusCode,
    routing::{get, post},
};
use axum_extra::extract::Query;
use bson::{Document, doc};
use chrono::Utc;
use futures::TryStreamExt;
use serde::{Deserialize, Serialize};

use super::common::*;
use crate::{
    activity,
    auth::CurrentUser,
    db::{Page, next_id, paginate},
    error::{AppError, AppResult},
    models::*,
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/leads", get(list).post(create))
        .route(
            "/leads/{id}",
            get(show).put(update).patch(update).delete(remove),
        )
        .route("/leads/{id}/turn_down", post(turn_down))
        .route("/leads/{id}/restore", post(restore))
        .route("/leads/{id}/convert", post(convert))
}

/// Routes that need no session (the venue website's embedded lead form).
pub fn public_router() -> Router<AppState> {
    Router::new().route("/lead_forms/{key}/submit", post(public_submit))
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LeadView {
    #[serde(flatten)]
    pub lead: Lead,
    pub owner: Option<Ref>,
    pub lead_form: Option<Ref>,
    pub notes_count: i64,
    pub comments_count: i64,
    pub event_style_label: String,
}

async fn counts(
    st: &AppState,
    coll: &str,
    kind_field: &str,
    id_field: &str,
    sum_field: Option<&str>,
    ids: &[i64],
) -> AppResult<HashMap<i64, i64>> {
    let acc = match sum_field {
        Some(f) => doc! { "$sum": format!("${f}") },
        None => doc! { "$sum": 1 },
    };
    let pipeline = vec![
        doc! { "$match": { kind_field: "lead", id_field: { "$in": ids.to_vec() }, "deleted_at": null } },
        doc! { "$group": { "_id": format!("${id_field}"), "n": acc } },
    ];
    let mut out = HashMap::new();
    let mut cur = st
        .db
        .collection::<Document>(coll)
        .aggregate(pipeline)
        .await?;
    while let Some(d) = cur.try_next().await? {
        if let (Ok(id), n) = (
            d.get_i64("_id"),
            d.get("n")
                .and_then(|v| v.as_i64().or_else(|| v.as_i32().map(i64::from)))
                .unwrap_or(0),
        ) {
            out.insert(id, n);
        }
    }
    Ok(out)
}

pub async fn views(st: &AppState, leads: Vec<Lead>) -> AppResult<Vec<LeadView>> {
    let ids: Vec<i64> = leads.iter().map(|l| l.id).collect();
    let notes = counts(st, "notes", "notable_type", "notable_id", None, &ids).await?;
    let comments = counts(
        st,
        "discussions",
        "subject_type",
        "subject_id",
        Some("message_count"),
        &ids,
    )
    .await?;
    let users = names(
        st,
        "users",
        leads.iter().filter_map(|l| l.fields.owned_by),
        true,
    )
    .await?;
    let forms = names(
        st,
        "lead_forms",
        leads.iter().filter_map(|l| l.lead_form_id),
        false,
    )
    .await?;
    Ok(leads
        .into_iter()
        .map(|l| LeadView {
            owner: reference(&users, l.fields.owned_by),
            lead_form: reference(&forms, l.lead_form_id),
            notes_count: notes.get(&l.id).copied().unwrap_or(0),
            comments_count: comments.get(&l.id).copied().unwrap_or(0),
            event_style_label: l.fields.event_style.label().into(),
            lead: l,
        })
        .collect())
}

async fn list(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<ListQuery>,
) -> AppResult<Json<Page<LeadView>>> {
    let mut f = match q.view.as_deref().unwrap_or("not_converted") {
        "not_converted" => doc! { "status": "open", "deleted_at": null },
        "converted_contacts" => doc! { "status": "converted_contact", "deleted_at": null },
        "converted_bookings" => doc! { "status": "converted_booking", "deleted_at": null },
        "turned_down" => doc! { "status": "turned_down", "deleted_at": null },
        "deleted" => doc! { "deleted_at": { "$ne": null } },
        "all" => doc! { "deleted_at": null },
        v => return Err(AppError::BadRequest(format!("Unknown view: {v}"))),
    };
    // The date range filters the submission date by default ("Date Range Field" in the filters drawer).
    let field = match q.sort_by.as_deref() {
        Some("event_date") => "event_date",
        _ => "submitted_at",
    };
    if field == "submitted_at" {
        let mut r = Document::new();
        let day = |s: &str| {
            chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")
                .map_err(|_| AppError::BadRequest(format!("Invalid date: {s}")))
        };
        if let Some(d) = q.date_from.as_deref().filter(|d| !d.is_empty()) {
            r.insert("$gte", st.day_bounds(day(d)?).0);
        }
        if let Some(d) = q.date_to.as_deref().filter(|d| !d.is_empty()) {
            r.insert("$lt", st.day_bounds(day(d)?).1);
        }
        if !r.is_empty() {
            f.insert("submitted_at", r);
        }
    } else {
        q.date_range(&mut f, "event_date")?;
    }
    q.styles(&mut f);
    q.owners(&mut f);
    if !q.lead_sources.is_empty() {
        f.insert(
            "selected_lead_sources.lead_source_id",
            doc! { "$in": q.lead_sources.clone() },
        );
    }
    if !q.lead_form_ids.is_empty() {
        f.insert("lead_form_id", doc! { "$in": q.lead_form_ids.clone() });
    }
    if let Some(s) = q.q() {
        let rx = crate::db::contains(s);
        f.insert(
            "$or",
            vec![
                doc! { "first_name": rx.clone() },
                doc! { "last_name": rx.clone() },
                doc! { "email_address": rx.clone() },
                doc! { "company": rx },
            ],
        );
    }
    let p = q.paging();
    let sort = p.sort(
        &["submitted_at", "event_date", "last_name", "guest_count"],
        doc! { "submitted_at": -1, "id": -1 },
    );
    let page = paginate(
        &st.db.collection::<Lead>("leads"),
        f,
        sort,
        p.page(),
        p.per_page(20),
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

async fn find_any(st: &AppState, id: i64) -> AppResult<Lead> {
    st.db
        .collection::<Lead>("leads")
        .find_one(doc! { "id": id })
        .await?
        .ok_or(AppError::NotFound)
}

async fn show(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<LeadView>> {
    let l = find_any(&st, id).await?;
    viewed(&st, u.id(), Kind::Lead, id, &l.fields.name()).await?;
    Ok(Json(views(&st, vec![l]).await?.remove(0)))
}

async fn check_refs(st: &AppState, f: &LeadFields) -> AppResult<()> {
    must_exist(
        st,
        "users",
        "owned_by",
        &f.owned_by.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    must_exist(st, "users", "managing_user_ids", &f.managing_user_ids).await?;
    let src: Vec<i64> = f
        .selected_lead_sources
        .iter()
        .filter_map(|s| s.lead_source_id)
        .collect();
    must_exist(st, "picklists", "selected_lead_sources", &src).await
}

async fn create(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(mut f): Json<LeadFields>,
) -> AppResult<(StatusCode, Json<LeadView>)> {
    if f.owned_by.is_none() {
        f.owned_by = Some(u.id());
    }
    f.validate()?;
    check_refs(&st, &f).await?;
    let now = Utc::now();
    let l = Lead {
        id: next_id(&st.db, "leads").await?,
        fields: f,
        status: LeadStatus::Open,
        lead_form_id: None,
        submitted_at: now,
        turned_down_reason: String::new(),
        converted_contact_id: None,
        converted_booking_id: None,
        converted_event_id: None,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "leads", &l).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Lead,
        l.id,
        "created",
        "created this lead",
        vec![],
    )
    .await?;
    Ok((
        StatusCode::CREATED,
        Json(views(&st, vec![l]).await?.remove(0)),
    ))
}

async fn update(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(f): Json<LeadFields>,
) -> AppResult<Json<LeadView>> {
    let before: Lead = fetch(&st, "leads", id).await?;
    f.validate()?;
    check_refs(&st, &f).await?;
    let mut after = before.clone();
    after.fields = f;
    after.meta.touch(Some(u.id()));
    replace(&st, "leads", id, &after).await?;
    activity::log_update(&st, &u, Kind::Lead, id, &before.fields, &after.fields).await?;
    Ok(Json(views(&st, vec![after]).await?.remove(0)))
}

async fn remove(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    soft_delete(&st, "leads", id, u.id()).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Lead,
        id,
        "deleted",
        "deleted this lead",
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn restore(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<LeadView>> {
    let mut l = find_any(&st, id).await?;
    l.meta.deleted_at = None;
    if l.status == LeadStatus::TurnedDown {
        l.status = LeadStatus::Open;
        l.turned_down_reason.clear();
    }
    l.meta.touch(Some(u.id()));
    st.db
        .collection::<Lead>("leads")
        .replace_one(doc! { "id": id }, &l)
        .await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Lead,
        id,
        "restored",
        "restored this lead",
        vec![],
    )
    .await?;
    Ok(Json(views(&st, vec![l]).await?.remove(0)))
}

#[derive(Deserialize)]
struct TurnDown {
    #[serde(default)]
    reason: String,
}

async fn turn_down(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(t): Json<TurnDown>,
) -> AppResult<Json<LeadView>> {
    let mut l: Lead = fetch(&st, "leads", id).await?;
    if l.status != LeadStatus::Open {
        return Err(AppError::Conflict(
            "Only leads that are not converted can be turned down.".into(),
        ));
    }
    l.status = LeadStatus::TurnedDown;
    l.turned_down_reason = t.reason.trim().chars().take(2000).collect();
    l.meta.touch(Some(u.id()));
    replace(&st, "leads", id, &l).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Lead,
        id,
        "turned_down",
        "turned down this lead",
        vec![],
    )
    .await?;
    Ok(Json(views(&st, vec![l]).await?.remove(0)))
}

#[derive(Deserialize)]
struct ConvertInput {
    /// "contact" or "booking" (booking + event)
    to: String,
    /// Use an existing contact instead of creating one.
    #[serde(default)]
    contact_id: Option<i64>,
    #[serde(default)]
    account_id: Option<i64>,
    #[serde(default)]
    event_name: Option<String>,
}

#[derive(Serialize)]
struct ConvertResult {
    lead_id: i64,
    contact_id: i64,
    account_id: Option<i64>,
    booking_id: Option<i64>,
    event_id: Option<i64>,
}

/// "Convert this Lead": creates (or reuses) the contact and account, and for "booking" also the booking and event,
/// carrying over the event details the customer typed.
async fn convert(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(c): Json<ConvertInput>,
) -> AppResult<Json<serde_json::Value>> {
    let mut l: Lead = fetch(&st, "leads", id).await?;
    if l.status != LeadStatus::Open {
        return Err(AppError::Conflict(
            "This lead has already been converted or turned down.".into(),
        ));
    }
    if c.to != "contact" && c.to != "booking" {
        return Err(AppError::field("to", "must be contact or booking"));
    }
    let f = l.fields.clone();
    let (contact_id, account_id) = match c.contact_id {
        Some(cid) => {
            let ct: Contact = fetch(&st, "contacts", cid).await?;
            (cid, ct.fields.account_id)
        }
        None => {
            let account_id = match c.account_id {
                Some(a) => {
                    must_exist(&st, "accounts", "account_id", &[a]).await?;
                    a
                }
                None => {
                    let name = if f.company.trim().is_empty()
                        || f.company.trim().eq_ignore_ascii_case("na")
                    {
                        f.name()
                    } else {
                        f.company.trim().to_string()
                    };
                    let a = Account {
                        id: next_id(&st.db, "accounts").await?,
                        fields: AccountFields {
                            name,
                            owned_by: f.owned_by,
                            ..Default::default()
                        },
                        meta: Meta::new(Some(u.id())),
                    };
                    insert(&st, "accounts", &a).await?;
                    activity::log(
                        &st,
                        Some(&u),
                        Kind::Account,
                        a.id,
                        "created",
                        format!("created from lead #{id}"),
                        vec![],
                    )
                    .await?;
                    a.id
                }
            };
            let ct = Contact {
                id: next_id(&st.db, "contacts").await?,
                fields: ContactFields {
                    first_name: f.first_name.clone(),
                    last_name: f.last_name.clone(),
                    account_id: Some(account_id),
                    primary: true,
                    phone_numbers: if !f.phone_number.trim().is_empty() {
                        {
                            vec![PhoneNumber {
                                number: f.phone_number.clone(),
                                extension: f.phone_number_extension.clone(),
                                phone_number_type: "Main".into(),
                            }]
                        }
                    } else {
                        Default::default()
                    },
                    email_addresses: vec![EmailAddress {
                        address: f.email_address.clone(),
                    }],
                    email_opt_in: f.email_opt_in,
                    owned_by: f.owned_by,
                    ..Default::default()
                },
                starred: false,
                meta: Meta::new(Some(u.id())),
            };
            insert(&st, "contacts", &ct).await?;
            activity::log(
                &st,
                Some(&u),
                Kind::Contact,
                ct.id,
                "created",
                format!("created from lead #{id}"),
                vec![],
            )
            .await?;
            (ct.id, Some(account_id))
        }
    };
    let (mut booking_id, mut event_id) = (None, None);
    if c.to == "booking" {
        let Some(date) = f.event_date.clone() else {
            return Err(AppError::field(
                "event_date",
                "is needed to convert to a booking",
            ));
        };
        let name = c
            .event_name
            .filter(|n| !n.trim().is_empty())
            .unwrap_or_else(|| {
                if f.event_description.trim().is_empty() {
                    f.name()
                } else {
                    format!("{} - {}", f.name(), f.event_description.trim())
                }
            });
        let ef = EventFields {
            name: name.clone(),
            location_id: f.location_id,
            event_date: date,
            start_time: f.start_time.clone(),
            end_time: f.end_time.clone(),
            status: Status::Prospect,
            event_style: f.event_style,
            offsite_address: f.offsite_address.clone(),
            delivery_instructions: f.delivery_instructions.clone(),
            contact_ids: vec![contact_id],
            guest_count: f.guest_count,
            owned_by: f.owned_by,
            managing_user_ids: f.managing_user_ids.clone(),
            selected_lead_sources: f.selected_lead_sources.clone(),
            lead_id: Some(id),
            description: f.additional_information.clone(),
            ..Default::default()
        };
        let e = super::events::insert_event(&st, &u, ef, Some(name)).await?;
        booking_id = e.fields.booking_id;
        event_id = Some(e.id);
    }
    l.status = if c.to == "booking" {
        LeadStatus::ConvertedBooking
    } else {
        LeadStatus::ConvertedContact
    };
    l.converted_contact_id = Some(contact_id);
    l.converted_booking_id = booking_id;
    l.converted_event_id = event_id;
    l.meta.touch(Some(u.id()));
    replace(&st, "leads", id, &l).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Lead,
        id,
        "converted",
        format!("converted this lead to a {}", c.to),
        vec![],
    )
    .await?;
    Ok(Json(
        serde_json::to_value(ConvertResult {
            lead_id: id,
            contact_id,
            account_id,
            booking_id,
            event_id,
        })
        .map_err(anyhow::Error::from)?,
    ))
}

/// Public lead form submission. Fields a visitor can't set (owner, managers, status) are ignored.
#[derive(Deserialize)]
struct PublicLead {
    #[serde(flatten)]
    fields: LeadFields,
    /// Honeypot: real visitors leave it empty.
    #[serde(default)]
    website_url: String,
}

async fn public_submit(
    State(st): State<AppState>,
    Path(key): Path<String>,
    Json(p): Json<PublicLead>,
) -> AppResult<(StatusCode, Json<serde_json::Value>)> {
    let form: LeadForm = st
        .db
        .collection::<LeadForm>("lead_forms")
        .find_one(doc! { "public_key": &key, "active": true, "deleted_at": null })
        .await?
        .ok_or(AppError::NotFound)?;
    if !p.website_url.is_empty() {
        // Pretend success to bots.
        return Ok((StatusCode::CREATED, Json(serde_json::json!({ "ok": true }))));
    }
    let mut f = p.fields;
    f.managing_user_ids.clear();
    f.location_id = Some(form.location_id);
    // Round-robin owner for web leads (the lead form settings list who takes turns).
    f.owned_by = if form.round_robin_user_ids.is_empty() {
        None
    } else {
        let i = (form.next_owner_index as usize) % form.round_robin_user_ids.len();
        st.db
            .collection::<Document>("lead_forms")
            .update_one(
                doc! { "id": form.id },
                doc! { "$inc": { "next_owner_index": 1_i64 } },
            )
            .await?;
        Some(form.round_robin_user_ids[i])
    };
    f.validate()?;
    check_refs(&st, &f).await?;
    let l = Lead {
        id: next_id(&st.db, "leads").await?,
        fields: f,
        status: LeadStatus::Open,
        lead_form_id: Some(form.id),
        submitted_at: Utc::now(),
        turned_down_reason: String::new(),
        converted_contact_id: None,
        converted_booking_id: None,
        converted_event_id: None,
        meta: Meta::new(None),
    };
    insert(&st, "leads", &l).await?;
    activity::log(
        &st,
        None,
        Kind::Lead,
        l.id,
        "created",
        format!("submitted through {}", form.name),
        vec![],
    )
    .await?;
    if let Some(owner) = l.fields.owned_by {
        super::related::notify(
            &st,
            owner,
            format!("New lead: {}", l.fields.name()),
            format!("/leads/{}", l.id),
        )
        .await?;
    }
    Ok((
        StatusCode::CREATED,
        Json(serde_json::json!({ "ok": true, "id": l.id })),
    ))
}
