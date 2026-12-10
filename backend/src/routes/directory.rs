//! Directory: contacts and accounts. Creating is open to every user; editing and deleting need a
//! directory editor role (the reference user is sent back with "You don't have permission…").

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
        .route("/contacts", get(list_contacts).post(create_contact))
        .route(
            "/contacts/{id}",
            get(show_contact)
                .put(update_contact)
                .patch(update_contact)
                .delete(remove_contact),
        )
        .route("/contacts/{id}/star", post(star_contact))
        .route("/accounts", get(list_accounts).post(create_account))
        .route(
            "/accounts/{id}",
            get(show_account)
                .put(update_account)
                .patch(update_account)
                .delete(remove_account),
        )
}

/* ---------------- contacts ---------------- */

#[derive(Debug, Serialize, Deserialize)]
pub struct ContactView {
    #[serde(flatten)]
    pub contact: Contact,
    pub account: Option<Ref>,
    pub owner: Option<Ref>,
    pub events_count: u64,
    pub bookings_count: u64,
}

async fn contact_views(st: &AppState, cs: Vec<Contact>) -> AppResult<Vec<ContactView>> {
    let accounts = names(
        st,
        "accounts",
        cs.iter().filter_map(|c| c.fields.account_id),
        false,
    )
    .await?;
    let users = names(
        st,
        "users",
        cs.iter().filter_map(|c| c.fields.owned_by),
        true,
    )
    .await?;
    // One query per collection for the whole page (a query per contact is slow against a remote database).
    let cids: Vec<i64> = cs.iter().map(|c| c.id).collect();
    let mut ev_n: std::collections::HashMap<i64, u64> = Default::default();
    let mut bk_n: std::collections::HashMap<i64, u64> = Default::default();
    if !cids.is_empty() {
        let evs: Vec<Event> = find_all(
            &st.db,
            "events",
            doc! { "contact_ids": { "$in": cids.clone() }, "deleted_at": null },
            doc! {},
        )
        .await?;
        for e in &evs {
            let mut seen = std::collections::HashSet::new();
            for id in &e.fields.contact_ids {
                if seen.insert(*id) {
                    *ev_n.entry(*id).or_default() += 1;
                }
            }
        }
        let bks: Vec<Booking> = find_all(
            &st.db,
            "bookings",
            doc! { "contact_id": { "$in": cids }, "deleted_at": null },
            doc! {},
        )
        .await?;
        for b in &bks {
            if let Some(id) = b.fields.contact_id {
                *bk_n.entry(id).or_default() += 1;
            }
        }
    }
    let mut out = Vec::with_capacity(cs.len());
    for c in cs {
        let events_count = ev_n.get(&c.id).copied().unwrap_or(0);
        let bookings_count = bk_n.get(&c.id).copied().unwrap_or(0);
        out.push(ContactView {
            account: reference(&accounts, c.fields.account_id),
            owner: reference(&users, c.fields.owned_by),
            events_count,
            bookings_count,
            contact: c,
        });
    }
    Ok(out)
}

async fn list_contacts(
    State(st): State<AppState>,
    u: CurrentUser,
    Query(q): Query<ListQuery>,
) -> AppResult<Json<Page<ContactView>>> {
    let mut f = doc! { "deleted_at": null };
    let mut sort = doc! { "last_name": 1, "first_name": 1, "id": 1 };
    match q.view.as_deref().unwrap_or("all") {
        "recent" => sort = doc! { "updated_at": -1, "id": -1 },
        "my" => {
            f.insert("owned_by", u.id());
        }
        "all" => {}
        v => return Err(AppError::BadRequest(format!("Unknown view: {v}"))),
    }
    if let Some(a) = q.account_id {
        f.insert("account_id", a);
    }
    if let Some(s) = q.q() {
        let rx = crate::db::contains(s);
        f.insert(
            "$or",
            vec![
                doc! { "first_name": rx.clone() },
                doc! { "last_name": rx.clone() },
                doc! { "email_addresses.address": rx.clone() },
                doc! { "phone_numbers.number": rx },
            ],
        );
    }
    let p = q.paging();
    let sort = p.sort(
        &["last_name", "first_name", "created_at", "updated_at"],
        sort,
    );
    let page = paginate(
        &st.db.collection::<Contact>("contacts"),
        f,
        sort,
        p.page(),
        p.per_page(20),
    )
    .await?;
    Ok(Json(Page {
        results: contact_views(&st, page.results).await?,
        total: page.total,
        page: page.page,
        per_page: page.per_page,
        total_pages: page.total_pages,
    }))
}

async fn show_contact(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<ContactView>> {
    let c: Contact = fetch(&st, "contacts", id).await?;
    viewed(&st, u.id(), Kind::Contact, id, &c.fields.name()).await?;
    Ok(Json(contact_views(&st, vec![c]).await?.remove(0)))
}

/// The New Contact form can create the account inline ("Change Account" → new account).
#[derive(Deserialize)]
struct ContactInput {
    #[serde(flatten)]
    fields: ContactFields,
    #[serde(default)]
    account: Option<AccountFields>,
}

async fn create_contact(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(inp): Json<ContactInput>,
) -> AppResult<(StatusCode, Json<ContactView>)> {
    let mut f = inp.fields;
    if f.owned_by.is_none() {
        f.owned_by = Some(u.id());
    }
    f.validate()?;
    if let Some(mut af) = inp.account.filter(|a| !a.name.trim().is_empty()) {
        if af.owned_by.is_none() {
            af.owned_by = f.owned_by;
        }
        af.validate()?;
        let a = Account {
            id: next_id(&st.db, "accounts").await?,
            fields: af,
            meta: Meta::new(Some(u.id())),
        };
        insert(&st, "accounts", &a).await?;
        activity::log(
            &st,
            Some(&u),
            Kind::Account,
            a.id,
            "created",
            "created this account",
            vec![],
        )
        .await?;
        f.account_id = Some(a.id);
    }
    if f.account_id.is_none() {
        // Every contact belongs to an account; like the live app, make one named after the person.
        let a = Account {
            id: next_id(&st.db, "accounts").await?,
            fields: AccountFields {
                name: f.name(),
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
            "created this account",
            vec![],
        )
        .await?;
        f.account_id = Some(a.id);
    }
    must_exist(
        &st,
        "accounts",
        "account_id",
        &f.account_id.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    must_exist(
        &st,
        "users",
        "owned_by",
        &f.owned_by.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    let c = Contact {
        id: next_id(&st.db, "contacts").await?,
        fields: f,
        starred: false,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "contacts", &c).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Contact,
        c.id,
        "created",
        "created this contact",
        vec![],
    )
    .await?;
    Ok((
        StatusCode::CREATED,
        Json(contact_views(&st, vec![c]).await?.remove(0)),
    ))
}

async fn update_contact(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(inp): Json<ContactInput>,
) -> AppResult<Json<ContactView>> {
    u.require_directory_editor()?;
    let before: Contact = fetch(&st, "contacts", id).await?;
    inp.fields.validate()?;
    must_exist(
        &st,
        "accounts",
        "account_id",
        &inp.fields.account_id.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    let mut after = before.clone();
    after.fields = inp.fields;
    after.meta.touch(Some(u.id()));
    replace(&st, "contacts", id, &after).await?;
    activity::log_update(&st, &u, Kind::Contact, id, &before.fields, &after.fields).await?;
    Ok(Json(contact_views(&st, vec![after]).await?.remove(0)))
}

async fn star_contact(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<ContactView>> {
    let mut c: Contact = fetch(&st, "contacts", id).await?;
    c.starred = !c.starred;
    st.db
        .collection::<Document>("contacts")
        .update_one(doc! { "id": id }, doc! { "$set": { "starred": c.starred } })
        .await?;
    let _ = u;
    Ok(Json(contact_views(&st, vec![c]).await?.remove(0)))
}

async fn remove_contact(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    u.require_directory_editor()?;
    let n = st
        .db
        .collection::<Document>("events")
        .count_documents(doc! { "contact_ids": id, "deleted_at": null })
        .await?;
    if n > 0 {
        return Err(AppError::Conflict(format!(
            "This contact is on {n} event(s) and can't be deleted."
        )));
    }
    soft_delete(&st, "contacts", id, u.id()).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Contact,
        id,
        "deleted",
        "deleted this contact",
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

/* ---------------- accounts ---------------- */

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Revenue {
    pub primary_events: u64,
    pub ytd_revenue: i64,
    pub all_time_revenue: i64,
    pub forecasted_revenue: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AccountView {
    #[serde(flatten)]
    pub account: Account,
    pub owner: Option<Ref>,
    pub contacts: Vec<Ref>,
    pub primary_contact: Option<Ref>,
    pub revenue: Revenue,
}

/// Revenue from the events of the account's contacts: closed/definite events in the past count as revenue,
/// future events that aren't lost count as forecast.
fn revenue_of<'a>(today: &str, evs: impl Iterator<Item = &'a Event>) -> Revenue {
    let year = &today[..4];
    let mut r = Revenue::default();
    for e in evs {
        r.primary_events += 1;
        let won = matches!(e.fields.status, Status::Closed | Status::Definite);
        if e.fields.event_date.as_str() < today || e.fields.status == Status::Closed {
            if won {
                r.all_time_revenue += e.fields.actual_amount;
                if e.fields.event_date.starts_with(year) {
                    r.ytd_revenue += e.fields.actual_amount;
                }
            }
        } else if e.fields.status != Status::Lost {
            r.forecasted_revenue += e.fields.grand_total.max(e.fields.actual_amount);
        }
    }
    r
}

async fn account_views(
    st: &AppState,
    accs: Vec<Account>,
    with_revenue: bool,
) -> AppResult<Vec<AccountView>> {
    let users = names(
        st,
        "users",
        accs.iter().filter_map(|a| a.fields.owned_by),
        true,
    )
    .await?;
    let ids: Vec<i64> = accs.iter().map(|a| a.id).collect();
    let contacts: Vec<Contact> = if ids.is_empty() {
        vec![]
    } else {
        find_all(
            &st.db,
            "contacts",
            doc! { "account_id": { "$in": ids }, "deleted_at": null },
            doc! { "id": 1 },
        )
        .await?
    };
    // Events of all these contacts in one query; each account's revenue is computed from them.
    let all_cids: Vec<i64> = contacts.iter().map(|c| c.id).collect();
    let events: Vec<Event> = if with_revenue && !all_cids.is_empty() {
        find_all(
            &st.db,
            "events",
            doc! { "contact_ids": { "$in": all_cids }, "deleted_at": null },
            doc! {},
        )
        .await?
    } else {
        vec![]
    };
    let today = st.today();
    let mut out = Vec::with_capacity(accs.len());
    for a in accs {
        let mine: Vec<&Contact> = contacts
            .iter()
            .filter(|c| c.fields.account_id == Some(a.id))
            .collect();
        let cids: Vec<i64> = mine.iter().map(|c| c.id).collect();
        let primary = mine
            .iter()
            .find(|c| c.fields.primary)
            .or(mine.first())
            .map(|c| Ref {
                id: c.id,
                name: c.fields.name(),
            });
        out.push(AccountView {
            owner: reference(&users, a.fields.owned_by),
            contacts: mine
                .iter()
                .map(|c| Ref {
                    id: c.id,
                    name: c.fields.name(),
                })
                .collect(),
            primary_contact: primary,
            revenue: if with_revenue {
                revenue_of(
                    &today,
                    events
                        .iter()
                        .filter(|e| e.fields.contact_ids.iter().any(|id| cids.contains(id))),
                )
            } else {
                Revenue::default()
            },
            account: a,
        });
    }
    Ok(out)
}

async fn list_accounts(
    State(st): State<AppState>,
    u: CurrentUser,
    Query(q): Query<ListQuery>,
) -> AppResult<Json<Page<AccountView>>> {
    let mut f = doc! { "deleted_at": null };
    let mut sort = doc! { "name": 1, "id": 1 };
    match q.view.as_deref().unwrap_or("all") {
        "recent" => sort = doc! { "updated_at": -1, "id": -1 },
        "my" => {
            f.insert("owned_by", u.id());
        }
        "all" => {}
        v => return Err(AppError::BadRequest(format!("Unknown view: {v}"))),
    }
    if let Some(s) = q.q() {
        let rx = crate::db::contains(s);
        f.insert(
            "$or",
            vec![doc! { "name": rx.clone() }, doc! { "websites.url": rx }],
        );
    }
    let p = q.paging();
    let sort = p.sort(&["name", "created_at", "updated_at"], sort);
    let page = paginate(
        &st.db.collection::<Account>("accounts"),
        f,
        sort,
        p.page(),
        p.per_page(16),
    )
    .await?;
    Ok(Json(Page {
        results: account_views(&st, page.results, q.with_revenue).await?,
        total: page.total,
        page: page.page,
        per_page: page.per_page,
        total_pages: page.total_pages,
    }))
}

async fn show_account(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<AccountView>> {
    let a: Account = fetch(&st, "accounts", id).await?;
    viewed(&st, u.id(), Kind::Account, id, &a.fields.name).await?;
    Ok(Json(account_views(&st, vec![a], true).await?.remove(0)))
}

async fn create_account(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(mut f): Json<AccountFields>,
) -> AppResult<(StatusCode, Json<AccountView>)> {
    if f.owned_by.is_none() {
        f.owned_by = Some(u.id());
    }
    f.validate()?;
    must_exist(
        &st,
        "users",
        "owned_by",
        &f.owned_by.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    let a = Account {
        id: next_id(&st.db, "accounts").await?,
        fields: f,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "accounts", &a).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Account,
        a.id,
        "created",
        "created this account",
        vec![],
    )
    .await?;
    Ok((
        StatusCode::CREATED,
        Json(account_views(&st, vec![a], true).await?.remove(0)),
    ))
}

async fn update_account(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(f): Json<AccountFields>,
) -> AppResult<Json<AccountView>> {
    u.require_directory_editor()?;
    let before: Account = fetch(&st, "accounts", id).await?;
    f.validate()?;
    let mut after = before.clone();
    after.fields = f;
    after.meta.touch(Some(u.id()));
    replace(&st, "accounts", id, &after).await?;
    activity::log_update(&st, &u, Kind::Account, id, &before.fields, &after.fields).await?;
    Ok(Json(account_views(&st, vec![after], true).await?.remove(0)))
}

async fn remove_account(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    u.require_directory_editor()?;
    let n = st
        .db
        .collection::<Document>("contacts")
        .count_documents(doc! { "account_id": id, "deleted_at": null })
        .await?;
    if n > 0 {
        return Err(AppError::Conflict(format!(
            "This account still has {n} contact(s)."
        )));
    }
    soft_delete(&st, "accounts", id, u.id()).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Account,
        id,
        "deleted",
        "deleted this account",
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}
