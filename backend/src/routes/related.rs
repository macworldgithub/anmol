//! Things attached to any record: notes, tasks, the activity log, payments; plus the sidebar's recently viewed list,
//! hover cards, global search, form autosave and notifications.

use axum::{
    Json, Router,
    extract::{Path, State},
    http::StatusCode,
    routing::{delete, get, post},
};
use axum_extra::extract::Query;
use bson::{Document, doc};
use chrono::Utc;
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

const KINDS: [(&str, Kind); 5] = [
    ("leads", Kind::Lead),
    ("bookings", Kind::Booking),
    ("events", Kind::Event),
    ("contacts", Kind::Contact),
    ("accounts", Kind::Account),
];

pub fn router() -> Router<AppState> {
    let mut r = Router::new()
        .route("/notes/{id}", delete(delete_note))
        .route("/tasks", get(list_tasks).post(create_task))
        .route(
            "/tasks/{id}",
            get(show_task)
                .put(update_task)
                .patch(update_task)
                .delete(delete_task),
        )
        .route("/tasks/{id}/complete", post(complete_task))
        .route("/tasks/{id}/reopen", post(reopen_task))
        .route("/payments/{id}", delete(delete_payment))
        .route("/recent_views", get(recent_views))
        .route("/data_popups/{kind}/{id}", get(data_popup))
        .route("/search", get(search))
        .route(
            "/draft_recovery",
            get(get_draft).put(save_draft).delete(drop_draft),
        )
        .route("/notifications", get(list_notifications))
        .route("/notifications/mark_all_read", post(mark_all_read));
    for (path, kind) in KINDS {
        r = r
            .route(
                &format!("/{path}/{{id}}/notes"),
                get(move |st, u, p| list_notes(st, u, p, kind))
                    .post(move |st, u, p, b| create_note(st, u, p, b, kind)),
            )
            .route(
                &format!("/{path}/{{id}}/tasks"),
                get(move |st, u, p| tasks_for(st, u, p, kind)),
            )
            .route(
                &format!("/{path}/{{id}}/activities"),
                get(move |st, u, p, q| activities(st, u, p, q, kind)),
            );
    }
    for (path, kind) in [("bookings", Kind::Booking), ("events", Kind::Event)] {
        r = r.route(
            &format!("/{path}/{{id}}/payments"),
            get(move |st, u, p, q| list_payments(st, u, p, q, kind))
                .post(move |st, u, p, b| create_payment(st, u, p, b, kind)),
        );
    }
    r
}

async fn subject_exists(st: &AppState, kind: Kind, id: i64) -> AppResult<String> {
    let d: Document = st
        .db
        .collection::<Document>(kind.collection())
        .find_one(doc! { "id": id, "deleted_at": null })
        .await?
        .ok_or(AppError::NotFound)?;
    Ok(d.get_str("name").map(String::from).unwrap_or_else(|_| {
        format!(
            "{} {}",
            d.get_str("first_name").unwrap_or(""),
            d.get_str("last_name").unwrap_or("")
        )
        .trim()
        .to_string()
    }))
}

/* ---------------- notes ---------------- */

#[derive(Serialize)]
struct NoteView {
    #[serde(flatten)]
    note: Note,
    author: Option<Ref>,
}

async fn list_notes(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
    kind: Kind,
) -> AppResult<Json<Vec<NoteView>>> {
    subject_exists(&st, kind, id).await?;
    let notes: Vec<Note> = find_all(
        &st.db,
        "notes",
        doc! { "notable_type": kind.as_str(), "notable_id": id, "deleted_at": null },
        doc! { "created_at": -1, "id": -1 },
    )
    .await?;
    let users = names(
        &st,
        "users",
        notes.iter().filter_map(|n| n.meta.created_by),
        true,
    )
    .await?;
    Ok(Json(
        notes
            .into_iter()
            .map(|n| NoteView {
                author: reference(&users, n.meta.created_by),
                note: n,
            })
            .collect(),
    ))
}

#[derive(Deserialize)]
struct NoteInput {
    body: String,
}

async fn create_note(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(n): Json<NoteInput>,
    kind: Kind,
) -> AppResult<(StatusCode, Json<Note>)> {
    subject_exists(&st, kind, id).await?;
    let mut e = crate::error::Errors::default();
    e.blank("body", &n.body);
    e.max_len("body", &n.body, 20_000);
    e.finish()?;
    let note = Note {
        id: next_id(&st.db, "notes").await?,
        body: n.body.trim().to_string(),
        notable_type: kind,
        notable_id: id,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "notes", &note).await?;
    activity::log(
        &st,
        Some(&u),
        kind,
        id,
        "note_added",
        "added a note",
        vec![],
    )
    .await?;
    Ok((StatusCode::CREATED, Json(note)))
}

async fn delete_note(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let n: Note = fetch(&st, "notes", id).await?;
    if n.meta.created_by != Some(u.id()) && !u.user.role.is_admin() {
        return Err(AppError::forbidden());
    }
    soft_delete(&st, "notes", id, u.id()).await?;
    activity::log(
        &st,
        Some(&u),
        n.notable_type,
        n.notable_id,
        "note_deleted",
        "deleted a note",
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

/* ---------------- tasks ---------------- */

#[derive(Serialize)]
struct TaskView {
    #[serde(flatten)]
    task: Task,
    assignee: Option<Ref>,
    subject: Option<Ref>,
    overdue: bool,
}

async fn task_views(st: &AppState, ts: Vec<Task>) -> AppResult<Vec<TaskView>> {
    let users = names(
        st,
        "users",
        ts.iter().filter_map(|t| t.fields.assigned_to),
        true,
    )
    .await?;
    let today = st.today();
    let mut out = vec![];
    for t in ts {
        let subject = match (t.fields.subject_type, t.fields.subject_id) {
            (Some(k), Some(id)) => subject_exists(st, k, id)
                .await
                .ok()
                .map(|name| Ref { id, name }),
            _ => None,
        };
        out.push(TaskView {
            assignee: reference(&users, t.fields.assigned_to),
            overdue: t.completed_at.is_none()
                && t.fields
                    .due_date
                    .as_deref()
                    .is_some_and(|d| d < today.as_str()),
            subject,
            task: t,
        });
    }
    Ok(out)
}

async fn list_tasks(
    State(st): State<AppState>,
    u: CurrentUser,
    Query(q): Query<ListQuery>,
) -> AppResult<Json<Page<TaskView>>> {
    let today = st.today();
    let mut f = match q.view.as_deref().unwrap_or("outstanding") {
        "outstanding" => {
            doc! { "completed_at": null, "deleted_at": null, "$or": [ { "due_date": null }, { "due_date": { "$gte": &today } } ] }
        }
        "overdue" => {
            doc! { "completed_at": null, "deleted_at": null, "due_date": { "$lt": &today } }
        }
        "open" => doc! { "completed_at": null, "deleted_at": null },
        "complete" => doc! { "completed_at": { "$ne": null }, "deleted_at": null },
        "deleted" => doc! { "deleted_at": { "$ne": null } },
        v => return Err(AppError::BadRequest(format!("Unknown view: {v}"))),
    };
    // "Assigned to": me by default, `assigned_to=0` for everyone.
    match q.assigned_to {
        Some(0) => {}
        Some(a) => {
            f.insert("assigned_to", a);
        }
        None => {
            f.insert("assigned_to", u.id());
        }
    }
    if q.date_from.is_some() || q.date_to.is_some() {
        q.date_range(&mut f, "due_date")?;
    }
    if let Some(s) = q.q() {
        f.insert("body", crate::db::contains(s));
    }
    let p = q.paging();
    let sort = p.sort(
        &["due_date", "priority", "created_at"],
        doc! { "due_date": 1, "id": 1 },
    );
    let page = paginate(
        &st.db.collection::<Task>("tasks"),
        f,
        sort,
        p.page(),
        p.per_page(50),
    )
    .await?;
    Ok(Json(Page {
        results: task_views(&st, page.results).await?,
        total: page.total,
        page: page.page,
        per_page: page.per_page,
        total_pages: page.total_pages,
    }))
}

async fn tasks_for(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
    kind: Kind,
) -> AppResult<Json<Vec<TaskView>>> {
    let ts: Vec<Task> = find_all(
        &st.db,
        "tasks",
        doc! { "subject_type": kind.as_str(), "subject_id": id, "deleted_at": null },
        doc! { "due_date": 1, "id": 1 },
    )
    .await?;
    Ok(Json(task_views(&st, ts).await?))
}

async fn show_task(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<TaskView>> {
    let t: Task = fetch(&st, "tasks", id).await?;
    Ok(Json(task_views(&st, vec![t]).await?.remove(0)))
}

async fn check_task(st: &AppState, f: &TaskFields) -> AppResult<()> {
    f.validate()?;
    must_exist(
        st,
        "users",
        "assigned_to",
        &f.assigned_to.into_iter().collect::<Vec<_>>(),
    )
    .await?;
    if let (Some(k), Some(id)) = (f.subject_type, f.subject_id) {
        subject_exists(st, k, id)
            .await
            .map_err(|_| AppError::field("subject_id", "refers to a record that does not exist"))?;
    }
    Ok(())
}

async fn create_task(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(mut f): Json<TaskFields>,
) -> AppResult<(StatusCode, Json<TaskView>)> {
    if f.assigned_to.is_none() {
        f.assigned_to = Some(u.id());
    }
    check_task(&st, &f).await?;
    let t = Task {
        id: next_id(&st.db, "tasks").await?,
        fields: f,
        completed_at: None,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "tasks", &t).await?;
    if let (Some(k), Some(id)) = (t.fields.subject_type, t.fields.subject_id) {
        activity::log(
            &st,
            Some(&u),
            k,
            id,
            "task_added",
            format!("added the task \"{}\"", t.fields.body),
            vec![],
        )
        .await?;
    }
    if let Some(a) = t.fields.assigned_to.filter(|a| *a != u.id()) {
        notify(
            &st,
            a,
            format!("{} assigned you a task: {}", u.name(), t.fields.body),
            "/tasks".into(),
        )
        .await?;
    }
    Ok((
        StatusCode::CREATED,
        Json(task_views(&st, vec![t]).await?.remove(0)),
    ))
}

async fn update_task(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(f): Json<TaskFields>,
) -> AppResult<Json<TaskView>> {
    let mut t: Task = fetch(&st, "tasks", id).await?;
    check_task(&st, &f).await?;
    t.fields = f;
    t.meta.touch(Some(u.id()));
    replace(&st, "tasks", id, &t).await?;
    Ok(Json(task_views(&st, vec![t]).await?.remove(0)))
}

async fn set_done(
    st: &AppState,
    u: &CurrentUser,
    id: i64,
    done: bool,
) -> AppResult<Json<TaskView>> {
    let mut t: Task = fetch(st, "tasks", id).await?;
    t.completed_at = done.then(Utc::now);
    t.meta.touch(Some(u.id()));
    replace(st, "tasks", id, &t).await?;
    if let (Some(k), Some(sid)) = (t.fields.subject_type, t.fields.subject_id) {
        let what = if done { "completed" } else { "reopened" };
        activity::log(
            st,
            Some(u),
            k,
            sid,
            &format!("task_{what}"),
            format!("{what} the task \"{}\"", t.fields.body),
            vec![],
        )
        .await?;
    }
    Ok(Json(task_views(st, vec![t]).await?.remove(0)))
}

async fn complete_task(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<TaskView>> {
    set_done(&st, &u, id, true).await
}
async fn reopen_task(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<TaskView>> {
    set_done(&st, &u, id, false).await
}
async fn delete_task(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    soft_delete(&st, "tasks", id, u.id()).await?;
    Ok(StatusCode::NO_CONTENT)
}

/* ---------------- activity log ---------------- */

#[derive(Deserialize)]
struct ActivityQuery {
    #[serde(default)]
    status_only: bool,
}

async fn activities(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
    Query(q): Query<ActivityQuery>,
    kind: Kind,
) -> AppResult<Json<Vec<Activity>>> {
    Ok(Json(activity::list(&st, kind, id, q.status_only).await?))
}

/* ---------------- payments ---------------- */

#[derive(Deserialize)]
struct PaymentQuery {
    #[serde(default)]
    include_deleted: bool,
}

#[derive(Serialize)]
struct PaymentList {
    payments: Vec<Payment>,
    grand_total: i64,
    paid: i64,
    total_outstanding: i64,
}

async fn grand_total(st: &AppState, kind: Kind, id: i64) -> AppResult<i64> {
    Ok(match kind {
        Kind::Event => fetch::<Event>(st, "events", id).await?.fields.grand_total,
        _ => {
            let evs: Vec<Event> = find_all(
                &st.db,
                "events",
                doc! { "booking_id": id, "deleted_at": null, "status": { "$ne": "lost" } },
                doc! {},
            )
            .await?;
            evs.iter().map(|e| e.fields.grand_total).sum()
        }
    })
}

async fn list_payments(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
    Query(q): Query<PaymentQuery>,
    kind: Kind,
) -> AppResult<Json<PaymentList>> {
    subject_exists(&st, kind, id).await?;
    let mut f = doc! { "payable_type": kind.as_str(), "payable_id": id };
    if !q.include_deleted {
        f.insert("deleted_at", bson::Bson::Null);
    }
    let payments: Vec<Payment> =
        find_all(&st.db, "payments", f, doc! { "created_at": 1, "id": 1 }).await?;
    let paid: i64 = payments
        .iter()
        .filter(|p| p.meta.deleted_at.is_none() && p.status == "Paid")
        .map(|p| p.fields.amount)
        .sum();
    let gt = grand_total(&st, kind, id).await?;
    Ok(Json(PaymentList {
        payments,
        grand_total: gt,
        paid,
        total_outstanding: (gt - paid).max(0),
    }))
}

async fn create_payment(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(f): Json<PaymentFields>,
    kind: Kind,
) -> AppResult<(StatusCode, Json<Payment>)> {
    subject_exists(&st, kind, id).await?;
    f.validate()?;
    let p = Payment {
        id: next_id(&st.db, "payments").await?,
        payable_type: kind,
        payable_id: id,
        fields: f,
        status: "Paid".into(),
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "payments", &p).await?;
    if kind == Kind::Event {
        super::menus::refresh_money(&st, id).await?; // Amount Due
    }
    activity::log(
        &st,
        Some(&u),
        kind,
        id,
        "payment_added",
        format!("added a payment of {}", money(p.fields.amount)),
        vec![],
    )
    .await?;
    Ok((StatusCode::CREATED, Json(p)))
}

async fn delete_payment(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let p: Payment = fetch(&st, "payments", id).await?;
    soft_delete(&st, "payments", id, u.id()).await?;
    if p.payable_type == Kind::Event {
        super::menus::refresh_money(&st, p.payable_id).await?; // Amount Due
    }
    activity::log(
        &st,
        Some(&u),
        p.payable_type,
        p.payable_id,
        "payment_deleted",
        format!("deleted a payment of {}", money(p.fields.amount)),
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub fn money(cents: i64) -> String {
    let neg = cents < 0;
    let c = cents.abs();
    let whole = (c / 100).to_string();
    let mut grouped = String::new();
    for (i, ch) in whole.chars().enumerate() {
        if i > 0 && (whole.len() - i).is_multiple_of(3) {
            grouped.push(',');
        }
        grouped.push(ch);
    }
    format!("{}${}.{:02}", if neg { "-" } else { "" }, grouped, c % 100)
}

/* ---------------- sidebar, hover cards, search ---------------- */

#[derive(Serialize)]
struct RecentItem {
    #[serde(rename = "type")]
    letter: &'static str,
    kind: Kind,
    id: i64,
    name: String,
    to: String,
}

async fn recent_views(
    State(st): State<AppState>,
    u: CurrentUser,
) -> AppResult<Json<Vec<RecentItem>>> {
    let opts = mongodb::options::FindOptions::builder()
        .sort(doc! { "viewed_at": -1 })
        .limit(30)
        .build();
    let rv: Vec<RecentView> = futures::TryStreamExt::try_collect(
        st.db
            .collection::<RecentView>("recent_views")
            .find(doc! { "user_id": u.id() })
            .with_options(opts)
            .await?,
    )
    .await?;
    // Deleted records drop out of the list; a renamed one shows its current name.
    let mut out = vec![];
    for r in rv {
        if out.len() == 7 {
            break;
        }
        let Ok(name) = subject_exists(&st, r.kind, r.record_id).await else {
            continue;
        };
        out.push(RecentItem {
            letter: r.kind.letter(),
            kind: r.kind,
            id: r.record_id,
            to: format!("/{}/{}", r.kind.collection(), r.record_id),
            name: if name.is_empty() { r.name } else { name },
        });
    }
    Ok(Json(out))
}

/// Small summary for the hover card shown over names in lists.
async fn data_popup(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path((kind, id)): Path<(String, i64)>,
) -> AppResult<Json<serde_json::Value>> {
    let k = Kind::parse(&kind).ok_or(AppError::NotFound)?;
    let d: Document = st
        .db
        .collection::<Document>(k.collection())
        .find_one(doc! { "id": id, "deleted_at": null })
        .await?
        .ok_or(AppError::NotFound)?;
    let pick = |keys: &[&str]| {
        let mut m = serde_json::Map::new();
        m.insert("kind".into(), k.as_str().into());
        for key in keys {
            if let Some(v) = d.get(*key) {
                m.insert(
                    (*key).into(),
                    serde_json::to_value(v.clone().into_relaxed_extjson()).unwrap_or_default(),
                );
            }
        }
        serde_json::Value::Object(m)
    };
    Ok(Json(match k {
        Kind::Event => pick(&[
            "id",
            "name",
            "status",
            "event_date",
            "start_time",
            "end_time",
            "guest_count",
            "event_style",
            "actual_amount",
            "room_ids",
        ]),
        Kind::Booking => pick(&[
            "id",
            "name",
            "status",
            "start_date",
            "end_date",
            "account_id",
            "contact_id",
        ]),
        Kind::Lead => pick(&[
            "id",
            "first_name",
            "last_name",
            "email_address",
            "phone_number",
            "event_date",
            "guest_count",
            "event_style",
            "status",
        ]),
        Kind::Contact => pick(&[
            "id",
            "first_name",
            "last_name",
            "title",
            "email_addresses",
            "phone_numbers",
            "account_id",
        ]),
        Kind::Account => pick(&["id", "name", "websites", "phone_numbers"]),
        _ => return Err(AppError::NotFound),
    }))
}

#[derive(Deserialize)]
struct SearchQuery {
    #[serde(default)]
    q: String,
}

#[derive(Serialize)]
struct SearchHit {
    kind: Kind,
    id: i64,
    name: String,
    detail: String,
    to: String,
}

/// Top-bar search across every record type (up to 10 of each).
async fn search(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(s): Query<SearchQuery>,
) -> AppResult<Json<Vec<SearchHit>>> {
    let q = s.q.trim();
    if q.len() < 2 {
        return Ok(Json(vec![]));
    }
    let rx = crate::db::contains(q);
    // A person matches on first name, last name, "first last" (each word in order) or email; phone numbers match too.
    let mut person = vec![
        doc! { "first_name": rx.clone() },
        doc! { "last_name": rx.clone() },
    ];
    if let Some((first, last)) = q.split_once(char::is_whitespace) {
        person.push(doc! { "first_name": crate::db::contains(first.trim()), "last_name": crate::db::contains(last.trim()) });
    }
    let with = |mut extra: Vec<Document>| {
        let mut v = person.clone();
        v.append(&mut extra);
        doc! { "$or": v }
    };
    let specs: [(Kind, Document, &str); 5] = [
        (Kind::Event, doc! { "name": rx.clone() }, "event_date"),
        (Kind::Booking, doc! { "name": rx.clone() }, "start_date"),
        (
            Kind::Lead,
            with(vec![
                doc! { "email_address": rx.clone() },
                doc! { "phone_number": rx.clone() },
                doc! { "company": rx.clone() },
            ]),
            "event_date",
        ),
        (
            Kind::Contact,
            with(vec![
                doc! { "email_addresses.address": rx.clone() },
                doc! { "phone_numbers.number": rx.clone() },
            ]),
            "title",
        ),
        (
            Kind::Account,
            doc! { "$or": [ { "name": rx.clone() }, { "phone_numbers.number": rx.clone() } ] },
            "market_segment",
        ),
    ];
    let mut out = vec![];
    for (k, mut f, detail) in specs {
        f.insert("deleted_at", bson::Bson::Null);
        let opts = mongodb::options::FindOptions::builder()
            .limit(10)
            .sort(doc! { "id": -1 })
            .build();
        let docs: Vec<Document> = futures::TryStreamExt::try_collect(
            st.db
                .collection::<Document>(k.collection())
                .find(f)
                .with_options(opts)
                .await?,
        )
        .await?;
        for d in docs {
            let id = d.get_i64("id").unwrap_or_default();
            let name = d.get_str("name").map(String::from).unwrap_or_else(|_| {
                format!(
                    "{} {}",
                    d.get_str("first_name").unwrap_or(""),
                    d.get_str("last_name").unwrap_or("")
                )
                .trim()
                .to_string()
            });
            out.push(SearchHit {
                kind: k,
                id,
                name,
                detail: d.get_str(detail).unwrap_or("").to_string(),
                to: format!("/{}/{}", k.collection(), id),
            });
        }
    }
    Ok(Json(out))
}

/* ---------------- form autosave (draft recovery) ---------------- */

#[derive(Deserialize)]
struct DraftKey {
    key: String,
}

#[derive(Deserialize)]
struct DraftBody {
    key: String,
    data: serde_json::Value,
}

fn check_key(k: &str) -> AppResult<()> {
    if k.is_empty() || k.len() > 200 || !k.starts_with('/') {
        return Err(AppError::field("key", "is invalid"));
    }
    Ok(())
}

async fn get_draft(
    State(st): State<AppState>,
    u: CurrentUser,
    Query(k): Query<DraftKey>,
) -> AppResult<Json<Option<Draft>>> {
    check_key(&k.key)?;
    Ok(Json(
        st.db
            .collection::<Draft>("drafts")
            .find_one(doc! { "user_id": u.id(), "key": &k.key })
            .await?,
    ))
}

async fn save_draft(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(b): Json<DraftBody>,
) -> AppResult<StatusCode> {
    check_key(&b.key)?;
    if serde_json::to_vec(&b.data).map(|v| v.len()).unwrap_or(0) > 256 * 1024 {
        return Err(AppError::TooLarge("Draft is too large.".into()));
    }
    let d = Draft {
        user_id: u.id(),
        key: b.key.clone(),
        data: b.data,
        updated_at: Utc::now(),
    };
    st.db
        .collection::<Draft>("drafts")
        .replace_one(doc! { "user_id": u.id(), "key": &b.key }, &d)
        .upsert(true)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn drop_draft(
    State(st): State<AppState>,
    u: CurrentUser,
    Query(k): Query<DraftKey>,
) -> AppResult<StatusCode> {
    st.db
        .collection::<Document>("drafts")
        .delete_one(doc! { "user_id": u.id(), "key": &k.key })
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

/* ---------------- notifications ---------------- */

pub async fn notify(st: &AppState, user_id: i64, text: String, link: String) -> AppResult<()> {
    let n = Notification {
        id: next_id(&st.db, "notifications").await?,
        user_id,
        text,
        link,
        read: false,
        created_at: Utc::now(),
    };
    insert(st, "notifications", &n).await
}

#[derive(Serialize)]
struct NotificationList {
    unread: u64,
    notifications: Vec<Notification>,
}

async fn list_notifications(
    State(st): State<AppState>,
    u: CurrentUser,
) -> AppResult<Json<NotificationList>> {
    let opts = mongodb::options::FindOptions::builder()
        .sort(doc! { "created_at": -1 })
        .limit(50)
        .build();
    let notifications = futures::TryStreamExt::try_collect(
        st.db
            .collection::<Notification>("notifications")
            .find(doc! { "user_id": u.id() })
            .with_options(opts)
            .await?,
    )
    .await?;
    let unread = st
        .db
        .collection::<Document>("notifications")
        .count_documents(doc! { "user_id": u.id(), "read": false })
        .await?;
    Ok(Json(NotificationList {
        unread,
        notifications,
    }))
}

async fn mark_all_read(State(st): State<AppState>, u: CurrentUser) -> AppResult<StatusCode> {
    st.db
        .collection::<Document>("notifications")
        .update_many(
            doc! { "user_id": u.id(), "read": false },
            doc! { "$set": { "read": true } },
        )
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
