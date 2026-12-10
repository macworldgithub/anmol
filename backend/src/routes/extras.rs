//! Event documents, discussions, attached files (GridFS), the calendar feed and the dashboard.

use std::collections::BTreeMap;

use axum::{
    Json, Router,
    body::Body,
    extract::{Multipart, Path, State},
    http::{StatusCode, header},
    response::Response,
    routing::{delete, get, post},
};
use axum_extra::extract::Query;
use bson::{Document, doc, oid::ObjectId};
use chrono::{Datelike, Duration, NaiveDate, Utc};
use futures::{AsyncReadExt, AsyncWriteExt};
use serde::{Deserialize, Serialize};

use super::common::*;
use crate::{
    activity,
    auth::CurrentUser,
    db::{Page, find_all, next_id, paginate},
    error::{AppError, AppResult, Errors},
    models::*,
    state::AppState,
};

pub fn router() -> Router<AppState> {
    let mut r = Router::new()
        .route(
            "/events/{id}/documents",
            get(list_documents).post(create_document),
        )
        .route("/documents/{id}", delete(delete_document))
        .route("/documents/{id}/share", post(toggle_share))
        .route(
            "/discussions",
            get(list_discussions).post(create_discussion),
        )
        .route("/discussions/{id}", get(show_discussion))
        .route("/discussions/{id}/messages", post(reply))
        .route("/discussions/{id}/star", post(star))
        .route("/discussions/{id}/archive", post(archive))
        .route("/files/{id}", get(download).delete(delete_file))
        .route("/calendar", get(calendar))
        .route("/dashboard", get(dashboard));
    for (path, kind) in [
        ("leads", Kind::Lead),
        ("bookings", Kind::Booking),
        ("events", Kind::Event),
        ("contacts", Kind::Contact),
        ("accounts", Kind::Account),
    ] {
        r = r
            .route(
                &format!("/{path}/{{id}}/discussions"),
                get(move |st, u, p, q| discussions_for(st, u, p, q, kind)),
            )
            .route(
                &format!("/{path}/{{id}}/files"),
                get(move |st, u, p| list_files(st, u, p, kind))
                    .post(move |st, u, p, m| upload(st, u, p, m, kind))
                    // Files may be larger than JSON bodies; the outer RequestBodyLimitLayer caps them at MAX_UPLOAD_MB.
                    .layer(axum::extract::DefaultBodyLimit::disable()),
            );
    }
    r
}

/* ---------------- documents ---------------- */

async fn list_documents(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<Vec<EventDocument>>> {
    fetch::<Event>(&st, "events", id).await?;
    Ok(Json(
        find_all(
            &st.db,
            "documents",
            doc! { "event_id": id, "deleted_at": null },
            doc! { "name": 1 },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
struct NewDoc {
    name: String,
    #[serde(default)]
    template_id: Option<i64>,
}

async fn create_document(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(n): Json<NewDoc>,
) -> AppResult<(StatusCode, Json<EventDocument>)> {
    fetch::<Event>(&st, "events", id).await?;
    let mut e = Errors::default();
    e.blank("name", &n.name);
    e.max_len("name", &n.name, 200);
    e.finish()?;
    let d = EventDocument {
        id: next_id(&st.db, "documents").await?,
        event_id: id,
        template_id: n.template_id,
        name: n.name.trim().into(),
        signed: false,
        versions: 0,
        shared: false,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "documents", &d).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Event,
        id,
        "document_added",
        format!("created the document {}", d.name),
        vec![],
    )
    .await?;
    Ok((StatusCode::CREATED, Json(d)))
}

async fn toggle_share(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<EventDocument>> {
    let mut d: EventDocument = fetch(&st, "documents", id).await?;
    d.shared = !d.shared;
    d.meta.touch(Some(u.id()));
    replace(&st, "documents", id, &d).await?;
    let what = if d.shared { "shared" } else { "unshared" };
    activity::log(
        &st,
        Some(&u),
        Kind::Event,
        d.event_id,
        "document_shared",
        format!("{what} the document {}", d.name),
        vec![],
    )
    .await?;
    Ok(Json(d))
}

async fn delete_document(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let d: EventDocument = fetch(&st, "documents", id).await?;
    soft_delete(&st, "documents", id, u.id()).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Event,
        d.event_id,
        "document_deleted",
        format!("deleted the document {}", d.name),
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

/* ---------------- discussions ---------------- */

#[derive(Deserialize, Default)]
struct DiscussionQuery {
    folder: Option<String>,
    audience: Option<String>,
    q: Option<String>,
    page: Option<u64>,
    per_page: Option<u64>,
}

fn folder_filter(u: &CurrentUser, folder: &str) -> AppResult<Document> {
    Ok(match folder {
        "inbox" => doc! { "state": "sent", "archived_by": { "$ne": u.id() } },
        "priority" => doc! { "starred_by": u.id(), "archived_by": { "$ne": u.id() } },
        "drafts" => doc! { "state": "draft", "created_by": u.id() },
        "sent" => doc! { "state": "sent", "created_by": u.id() },
        "archived" => doc! { "archived_by": u.id() },
        "pending" => doc! { "state": "pending" },
        f => return Err(AppError::BadRequest(format!("Unknown folder: {f}"))),
    })
}

/// Discussion Center. Only discussions on records the user can see; the demo venue shows the inbox empty for
/// the reference user until something is sent to them, like the live page.
async fn list_discussions(
    State(st): State<AppState>,
    u: CurrentUser,
    Query(q): Query<DiscussionQuery>,
) -> AppResult<Json<Page<Discussion>>> {
    let mut f = folder_filter(&u, q.folder.as_deref().unwrap_or("inbox"))?;
    f.insert("deleted_at", bson::Bson::Null);
    if q.folder.as_deref().unwrap_or("inbox") == "inbox" {
        f.insert("participants", u.name());
    }
    if let Some(s) = q.q.as_deref().filter(|s| !s.trim().is_empty()) {
        f.insert("subject", crate::db::contains(s));
    }
    let page = paginate(
        &st.db.collection::<Discussion>("discussions"),
        f,
        doc! { "last_message_at": -1, "id": -1 },
        q.page.unwrap_or(1).max(1),
        q.per_page.unwrap_or(20).clamp(1, 100),
    )
    .await?;
    Ok(Json(page))
}

async fn discussions_for(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
    Query(q): Query<DiscussionQuery>,
    kind: Kind,
) -> AppResult<Json<Vec<Discussion>>> {
    let mut f = doc! { "subject_type": kind.as_str(), "subject_id": id, "deleted_at": null };
    match q.audience.as_deref() {
        Some("guest") | Some("staff") => {
            f.insert("audience", q.audience.clone());
            f.insert("state", "sent");
        }
        Some("pending") => {
            f.insert("state", "pending");
        }
        Some("drafts") => {
            f.insert("state", "draft");
        }
        _ => {}
    }
    if let Some(s) = q.q.as_deref().filter(|s| !s.trim().is_empty()) {
        f.insert("subject", crate::db::contains(s));
    }
    Ok(Json(
        find_all(&st.db, "discussions", f, doc! { "last_message_at": -1 }).await?,
    ))
}

#[derive(Serialize)]
struct DiscussionView {
    #[serde(flatten)]
    discussion: Discussion,
    messages: Vec<Message>,
}

async fn show_discussion(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<DiscussionView>> {
    let d: Discussion = fetch(&st, "discussions", id).await?;
    st.db
        .collection::<Document>("discussions")
        .update_one(
            doc! { "id": id },
            doc! { "$addToSet": { "read_by": u.id() } },
        )
        .await?;
    let messages = find_all(
        &st.db,
        "messages",
        doc! { "discussion_id": id },
        doc! { "created_at": 1, "id": 1 },
    )
    .await?;
    Ok(Json(DiscussionView {
        discussion: d,
        messages,
    }))
}

#[derive(Deserialize)]
struct NewDiscussion {
    subject: String,
    body: String,
    #[serde(default = "guest")]
    audience: String,
    #[serde(default)]
    subject_type: Option<Kind>,
    #[serde(default)]
    subject_id: Option<i64>,
    #[serde(default)]
    participants: Vec<String>,
    /// draft or sent
    #[serde(default = "sent")]
    state: String,
}
fn guest() -> String {
    "guest".into()
}
fn sent() -> String {
    "sent".into()
}

fn preview(s: &str) -> String {
    let t: String = s.split_whitespace().collect::<Vec<_>>().join(" ");
    if t.chars().count() > 80 {
        format!("{}...", t.chars().take(77).collect::<String>())
    } else {
        t
    }
}

/// New message thread. Emails are not sent: the message is stored (outbox stub, see BACKEND_TASKS B5.4).
async fn create_discussion(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(n): Json<NewDiscussion>,
) -> AppResult<(StatusCode, Json<Discussion>)> {
    let mut e = Errors::default();
    e.blank("subject", &n.subject);
    e.max_len("subject", &n.subject, 255);
    e.blank("body", &n.body);
    e.max_len("body", &n.body, 50_000);
    if !["guest", "staff"].contains(&n.audience.as_str()) {
        e.add("audience", "is not included in the list");
    }
    if !["draft", "sent", "pending"].contains(&n.state.as_str()) {
        e.add("state", "is not included in the list");
    }
    e.finish()?;
    if let (Some(k), Some(id)) = (n.subject_type, n.subject_id) {
        st.db
            .collection::<Document>(k.collection())
            .find_one(doc! { "id": id, "deleted_at": null })
            .await?
            .ok_or_else(|| {
                AppError::field("subject_id", "refers to a record that does not exist")
            })?;
    }
    let now = Utc::now();
    let mut participants = n.participants;
    if !participants.contains(&u.name()) {
        participants.insert(0, u.name());
    }
    let d = Discussion {
        id: next_id(&st.db, "discussions").await?,
        subject: n.subject.trim().into(),
        audience: n.audience,
        subject_type: n.subject_type,
        subject_id: n.subject_id,
        participants,
        starred_by: vec![],
        archived_by: vec![],
        read_by: vec![u.id()],
        state: n.state,
        automated: false,
        message_count: 1,
        last_preview: preview(&n.body),
        last_message_at: now,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "discussions", &d).await?;
    let m = Message {
        id: next_id(&st.db, "messages").await?,
        discussion_id: d.id,
        author_id: Some(u.id()),
        author_name: u.name(),
        body: n.body,
        created_at: now,
    };
    insert(&st, "messages", &m).await?;
    if let (Some(k), Some(id)) = (d.subject_type, d.subject_id) {
        activity::log(
            &st,
            Some(&u),
            k,
            id,
            "discussion_added",
            format!("started the discussion \"{}\"", d.subject),
            vec![],
        )
        .await?;
    }
    Ok((StatusCode::CREATED, Json(d)))
}

#[derive(Deserialize)]
struct Reply {
    body: String,
}

async fn reply(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(r): Json<Reply>,
) -> AppResult<(StatusCode, Json<Message>)> {
    let _d: Discussion = fetch(&st, "discussions", id).await?;
    let mut e = Errors::default();
    e.blank("body", &r.body);
    e.max_len("body", &r.body, 50_000);
    e.finish()?;
    let now = Utc::now();
    let m = Message {
        id: next_id(&st.db, "messages").await?,
        discussion_id: id,
        author_id: Some(u.id()),
        author_name: u.name(),
        body: r.body,
        created_at: now,
    };
    insert(&st, "messages", &m).await?;
    st.db
        .collection::<Document>("discussions")
        .update_one(
            doc! { "id": id },
            doc! { "$inc": { "message_count": 1 }, "$set": { "last_preview": preview(&m.body), "last_message_at": crate::models::ts::now_string(), "read_by": [u.id()], "state": "sent" }, "$pull": { "archived_by": u.id() } },
        )
        .await?;
    Ok((StatusCode::CREATED, Json(m)))
}

async fn toggle_member(
    st: &AppState,
    u: &CurrentUser,
    id: i64,
    field: &str,
) -> AppResult<Json<Discussion>> {
    let d: Discussion = fetch(st, "discussions", id).await?;
    let on = match field {
        "starred_by" => d.starred_by.contains(&u.id()),
        _ => d.archived_by.contains(&u.id()),
    };
    let upd = if on {
        doc! { "$pull": { field: u.id() } }
    } else {
        doc! { "$addToSet": { field: u.id() } }
    };
    st.db
        .collection::<Document>("discussions")
        .update_one(doc! { "id": id }, upd)
        .await?;
    Ok(Json(fetch(st, "discussions", id).await?))
}

async fn star(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<Discussion>> {
    toggle_member(&st, &u, id, "starred_by").await
}
async fn archive(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<Discussion>> {
    toggle_member(&st, &u, id, "archived_by").await
}

/* ---------------- attached files (GridFS) ---------------- */

#[derive(Debug, Serialize, Deserialize)]
pub struct FileRecord {
    pub id: i64,
    pub gridfs_id: ObjectId,
    pub attachable_type: Kind,
    pub attachable_id: i64,
    pub filename: String,
    pub content_type: String,
    pub size: i64,
    #[serde(flatten)]
    pub meta: Meta,
}

/// Checks the leading bytes of binary formats against the declared type, so e.g. an HTML file can't be stored as a PNG.
/// Text and Office types are accepted as declared (they are always served as downloads with `nosniff`).
fn content_matches(ct: &str, b: &[u8]) -> bool {
    match ct {
        "application/pdf" => b.starts_with(b"%PDF-"),
        "image/png" => b.starts_with(b"\x89PNG\r\n\x1a\n"),
        "image/jpeg" => b.starts_with(&[0xFF, 0xD8, 0xFF]),
        "image/gif" => b.starts_with(b"GIF87a") || b.starts_with(b"GIF89a"),
        "image/webp" => b.len() >= 12 && &b[0..4] == b"RIFF" && &b[8..12] == b"WEBP",
        "text/plain" | "text/csv" => std::str::from_utf8(b).is_ok(),
        _ => true,
    }
}

const ALLOWED: &[&str] = &[
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
    "text/plain",
    "text/csv",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

fn safe_name(s: &str) -> String {
    let base = s.rsplit(['/', '\\']).next().unwrap_or("file");
    let clean: String = base
        .chars()
        .filter(|c| !c.is_control() && !matches!(c, '"' | '<' | '>' | ':' | '|' | '?' | '*'))
        .take(200)
        .collect();
    if clean.trim().is_empty() {
        "file".into()
    } else {
        clean
    }
}

async fn list_files(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
    kind: Kind,
) -> AppResult<Json<Vec<FileRecord>>> {
    Ok(Json(
        find_all(
            &st.db,
            "files",
            doc! { "attachable_type": kind.as_str(), "attachable_id": id, "deleted_at": null },
            doc! { "created_at": -1 },
        )
        .await?,
    ))
}

async fn upload(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    mut mp: Multipart,
    kind: Kind,
) -> AppResult<(StatusCode, Json<Vec<FileRecord>>)> {
    st.db
        .collection::<Document>(kind.collection())
        .find_one(doc! { "id": id, "deleted_at": null })
        .await?
        .ok_or(AppError::NotFound)?;
    let bucket = st.db.gridfs_bucket(None);
    let mut saved = vec![];
    while let Some(field) = mp
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(e.to_string()))?
    {
        let Some(name) = field.file_name().map(safe_name) else {
            continue;
        };
        let ct = field
            .content_type()
            .unwrap_or("application/octet-stream")
            .to_string();
        if !ALLOWED.contains(&ct.as_str()) {
            return Err(AppError::field("file", "type is not allowed"));
        }
        let bytes = field
            .bytes()
            .await
            .map_err(|e| AppError::TooLarge(e.to_string()))?;
        if bytes.len() > st.cfg.max_upload_bytes {
            return Err(AppError::TooLarge("File is too large.".into()));
        }
        if !content_matches(&ct, &bytes) {
            return Err(AppError::field("file", "content does not match its type"));
        }
        let mut up = bucket.open_upload_stream(&name).await?;
        up.write_all(&bytes)
            .await
            .map_err(|e| AppError::Internal(e.into()))?;
        up.close().await.map_err(|e| AppError::Internal(e.into()))?;
        let gid = up
            .id()
            .as_object_id()
            .ok_or_else(|| AppError::Internal(anyhow::anyhow!("gridfs id")))?;
        let f = FileRecord {
            id: next_id(&st.db, "files").await?,
            gridfs_id: gid,
            attachable_type: kind,
            attachable_id: id,
            filename: name,
            content_type: ct,
            size: bytes.len() as i64,
            meta: Meta::new(Some(u.id())),
        };
        insert(&st, "files", &f).await?;
        activity::log(
            &st,
            Some(&u),
            kind,
            id,
            "file_attached",
            format!("attached the file {}", f.filename),
            vec![],
        )
        .await?;
        saved.push(f);
    }
    if saved.is_empty() {
        return Err(AppError::field("file", "can't be blank"));
    }
    Ok((StatusCode::CREATED, Json(saved)))
}

async fn download(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    let f: FileRecord = fetch(&st, "files", id).await?;
    let mut stream = st
        .db
        .gridfs_bucket(None)
        .open_download_stream(f.gridfs_id.into())
        .await?;
    let mut buf = Vec::with_capacity(f.size as usize);
    stream
        .read_to_end(&mut buf)
        .await
        .map_err(|e| AppError::Internal(e.into()))?;
    let disp = format!("attachment; filename=\"{}\"", f.filename.replace('"', ""));
    Response::builder()
        .header(header::CONTENT_TYPE, f.content_type)
        .header(header::CONTENT_DISPOSITION, disp)
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
        .body(Body::from(buf))
        .map_err(|e| AppError::Internal(e.into()))
}

async fn delete_file(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let f: FileRecord = fetch(&st, "files", id).await?;
    soft_delete(&st, "files", id, u.id()).await?;
    activity::log(
        &st,
        Some(&u),
        f.attachable_type,
        f.attachable_id,
        "file_deleted",
        format!("deleted the file {}", f.filename),
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

/* ---------------- calendar ---------------- */

#[derive(Deserialize)]
struct CalQuery {
    from: String,
    to: String,
    #[serde(default, alias = "status[]")]
    status: Vec<String>,
    #[serde(default, alias = "event_style[]")]
    event_style: Vec<String>,
    #[serde(default, alias = "room_id[]")]
    room_id: Vec<i64>,
    #[serde(default, alias = "owned_by[]")]
    owned_by: Vec<i64>,
    q: Option<String>,
}

#[derive(Serialize)]
struct CalEvent {
    id: i64,
    name: String,
    status: Status,
    event_date: String,
    start_time: Option<String>,
    end_time: Option<String>,
    event_style: EventStyle,
    room_ids: Vec<i64>,
    guest_count: Option<i32>,
    owned_by: Option<i64>,
    contact: Option<Ref>,
}

#[derive(Serialize)]
struct CalendarFeed {
    events: Vec<CalEvent>,
    holidays: Vec<Holiday>,
    blocked_dates: Vec<String>,
}

async fn calendar(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<CalQuery>,
) -> AppResult<Json<CalendarFeed>> {
    let (Ok(from), Ok(to)) = (
        NaiveDate::parse_from_str(&q.from, "%Y-%m-%d"),
        NaiveDate::parse_from_str(&q.to, "%Y-%m-%d"),
    ) else {
        return Err(AppError::BadRequest(
            "from and to must be YYYY-MM-DD".into(),
        ));
    };
    if to < from || (to - from).num_days() > 400 {
        return Err(AppError::BadRequest("Range must be 0 to 400 days.".into()));
    }
    let mut f = doc! { "deleted_at": null, "event_date": { "$gte": &q.from, "$lte": &q.to } };
    if !q.status.is_empty() {
        f.insert("status", doc! { "$in": q.status.clone() });
    }
    if !q.event_style.is_empty() {
        f.insert("event_style", doc! { "$in": q.event_style.clone() });
    }
    if !q.room_id.is_empty() {
        f.insert("room_ids", doc! { "$in": q.room_id.clone() });
    }
    if !q.owned_by.is_empty() {
        f.insert("owned_by", doc! { "$in": q.owned_by.clone() });
    }
    if let Some(s) = q.q.as_deref().filter(|s| !s.trim().is_empty()) {
        f.insert("name", crate::db::contains(s));
    }
    let evs: Vec<Event> = find_all(
        &st.db,
        "events",
        f,
        doc! { "event_date": 1, "start_time": 1, "id": 1 },
    )
    .await?;
    let contacts = names(
        &st,
        "contacts",
        evs.iter()
            .filter_map(|e| e.fields.contact_ids.first().copied()),
        true,
    )
    .await?;
    let cal = st
        .db
        .collection::<Document>("venue_settings")
        .find_one(doc! { "_id": "calendar" })
        .await?
        .unwrap_or_default();
    let in_range = |d: &str| d >= q.from.as_str() && d <= q.to.as_str();
    Ok(Json(CalendarFeed {
        events: evs
            .into_iter()
            .map(|e| CalEvent {
                contact: reference(&contacts, e.fields.contact_ids.first().copied()),
                id: e.id,
                name: e.fields.name,
                status: e.fields.status,
                event_date: e.fields.event_date,
                start_time: e.fields.start_time,
                end_time: e.fields.end_time,
                event_style: e.fields.event_style,
                room_ids: e.fields.room_ids,
                guest_count: e.fields.guest_count,
                owned_by: e.fields.owned_by,
            })
            .collect(),
        holidays: cal
            .get_array("holidays")
            .map(|a| {
                a.iter()
                    .filter_map(|h| bson::from_bson::<Holiday>(h.clone()).ok())
                    .filter(|h| in_range(&h.date))
                    .collect()
            })
            .unwrap_or_default(),
        blocked_dates: cal
            .get_array("blocked_dates")
            .map(|a| {
                a.iter()
                    .filter_map(|h| h.as_str().map(String::from))
                    .filter(|d| in_range(d))
                    .collect()
            })
            .unwrap_or_default(),
    }))
}

/* ---------------- dashboard ---------------- */

fn num(b: &bson::Bson) -> Option<i64> {
    match b {
        bson::Bson::Int32(v) => Some(i64::from(*v)),
        bson::Bson::Int64(v) => Some(*v),
        bson::Bson::Double(v) => Some(v.round() as i64),
        _ => None,
    }
}

#[derive(Deserialize)]
struct DashQuery {
    /// 7d, 30d, 6m
    leads_range: Option<String>,
    events_range: Option<String>,
}

#[derive(Serialize)]
struct Series {
    labels: Vec<String>,
    counts: Vec<i64>,
}

fn days_of(range: &str) -> AppResult<i64> {
    Ok(match range {
        "7d" => 7,
        "30d" => 30,
        "6m" => 182,
        r => return Err(AppError::BadRequest(format!("Unknown range: {r}"))),
    })
}

/// Buckets: one per day for 7/30 days, one per month for 6 months.
fn series(dates: &[NaiveDate], start: NaiveDate, days: i64) -> Series {
    if days <= 31 {
        let labels = (0..days)
            .map(|i| start + Duration::days(i))
            .collect::<Vec<_>>();
        Series {
            counts: labels
                .iter()
                .map(|d| dates.iter().filter(|x| *x == d).count() as i64)
                .collect(),
            labels: labels
                .iter()
                .map(|d| {
                    if days == 7 {
                        d.format("%a").to_string()
                    } else {
                        d.format("%b %-d").to_string()
                    }
                })
                .collect(),
        }
    } else {
        let mut months: Vec<(i32, u32)> = vec![];
        let mut d = start;
        while d < start + Duration::days(days) {
            if months.last() != Some(&(d.year(), d.month())) {
                months.push((d.year(), d.month()));
            }
            d += Duration::days(1);
        }
        Series {
            counts: months
                .iter()
                .map(|(y, m)| {
                    dates
                        .iter()
                        .filter(|x| x.year() == *y && x.month() == *m)
                        .count() as i64
                })
                .collect(),
            labels: months
                .iter()
                .map(|(y, m)| {
                    NaiveDate::from_ymd_opt(*y, *m, 1)
                        .unwrap()
                        .format("%b")
                        .to_string()
                })
                .collect(),
        }
    }
}

async fn dashboard(
    State(st): State<AppState>,
    u: CurrentUser,
    Query(q): Query<DashQuery>,
) -> AppResult<Json<serde_json::Value>> {
    let today = NaiveDate::parse_from_str(&st.today(), "%Y-%m-%d")
        .map_err(|e| AppError::Internal(e.into()))?;
    let iso = |d: NaiveDate| d.format("%Y-%m-%d").to_string();

    // Incoming leads: every lead submitted in the N full days before today (any status: converted ones count too).
    let ld = days_of(q.leads_range.as_deref().unwrap_or("7d"))?;
    let lstart = today - Duration::days(ld);
    let leads: Vec<Lead> = find_all(
        &st.db,
        "leads",
        doc! { "submitted_at": { "$gte": st.day_bounds(lstart).0, "$lt": st.day_bounds(today).0 } },
        doc! { "submitted_at": -1 },
    )
    .await?;
    let ldates: Vec<NaiveDate> = leads
        .iter()
        .map(|l| st.local_date(l.submitted_at))
        .collect();
    let lead_ids: Vec<i64> = leads.iter().map(|l| l.id).collect();
    let from_leads: Vec<Event> = find_all(
        &st.db,
        "events",
        doc! { "deleted_at": null, "lead_id": { "$in": lead_ids } },
        doc! {},
    )
    .await?;
    let forecast_from_leads: i64 = from_leads
        .iter()
        .filter(|e| e.fields.status != Status::Lost)
        .map(|e| e.fields.grand_total.max(e.fields.actual_amount))
        .sum();

    // Upcoming events: next N days starting tomorrow, definite or closed.
    let ed = days_of(q.events_range.as_deref().unwrap_or("7d"))?;
    let estart = today + Duration::days(1);
    let eend = today + Duration::days(ed);
    let upcoming: Vec<Event> = find_all(&st.db, "events", doc! { "deleted_at": null, "status": { "$in": ["definite", "closed"] }, "event_date": { "$gte": iso(estart), "$lte": iso(eend) } }, doc! { "event_date": 1 }).await?;
    let edates: Vec<NaiveDate> = upcoming
        .iter()
        .filter_map(|e| NaiveDate::parse_from_str(&e.fields.event_date, "%Y-%m-%d").ok())
        .collect();

    // Events in the next 7 days panel (all statuses but lost).
    let next7: Vec<Event> = find_all(&st.db, "events", doc! { "deleted_at": null, "status": { "$ne": "lost" }, "event_date": { "$gte": iso(estart), "$lte": iso(today + Duration::days(7)) } }, doc! { "event_date": 1, "start_time": 1 }).await?;
    let next7 = super::events::views(&st, next7).await?;

    // New leads: not converted and never opened by anyone (no activity besides creation).
    let fresh: Vec<Lead> = find_all(&st.db, "leads", doc! { "deleted_at": null, "status": "open", "submitted_at": { "$gte": st.day_bounds(today).0 } }, doc! { "submitted_at": -1 }).await?;

    // Sales goal for the month containing today.
    let goals = st
        .db
        .collection::<Document>("venue_settings")
        .find_one(doc! { "_id": "sales_goals" })
        .await?
        .unwrap_or_default();
    let goal = goals.get_array("company").ok().and_then(|a| {
        a.iter()
            .filter_map(|g| g.as_document())
            .find(|g| {
                g.get_str("start").is_ok_and(|s| s <= iso(today).as_str())
                    && g.get_str("end").is_ok_and(|e| e >= iso(today).as_str())
            })
            .cloned()
    });
    let sales_goal = match goal {
        Some(g) => {
            let (s, e) = (
                g.get_str("start").unwrap_or_default().to_string(),
                g.get_str("end").unwrap_or_default().to_string(),
            );
            let won: Vec<Event> = find_all(&st.db, "events", doc! { "deleted_at": null, "status": { "$in": ["definite", "closed"] }, "event_date": { "$gte": &s, "$lte": &e } }, doc! {}).await?;
            serde_json::json!({ "start": s, "end": e, "goal": g.get("goal").and_then(num).unwrap_or(0), "actual": won.iter().map(|e| e.fields.actual_amount).sum::<i64>() })
        }
        None => serde_json::Value::Null,
    };

    // Mini calendar: per-day counts by status for the current month and the next.
    let mstart = NaiveDate::from_ymd_opt(today.year(), today.month(), 1).unwrap();
    let mend = (mstart + Duration::days(62)).with_day(1).unwrap() - Duration::days(1);
    let month_events: Vec<Event> = find_all(&st.db, "events", doc! { "deleted_at": null, "event_date": { "$gte": iso(mstart - Duration::days(7)), "$lte": iso(mend + Duration::days(7)) } }, doc! {}).await?;
    let mut mini: BTreeMap<String, BTreeMap<&'static str, i64>> = BTreeMap::new();
    for e in &month_events {
        *mini
            .entry(e.fields.event_date.clone())
            .or_default()
            .entry(e.fields.status.as_str())
            .or_default() += 1;
    }

    // My tasks
    let week_end = iso(today + Duration::days(6));
    let my_week: Vec<Task> = find_all(&st.db, "tasks", doc! { "deleted_at": null, "completed_at": null, "assigned_to": u.id(), "due_date": { "$gte": iso(today), "$lte": &week_end } }, doc! { "due_date": 1 }).await?;
    let my_overdue: Vec<Task> = find_all(&st.db, "tasks", doc! { "deleted_at": null, "completed_at": null, "assigned_to": u.id(), "due_date": { "$lt": iso(today) } }, doc! { "due_date": 1 }).await?;

    Ok(Json(serde_json::json!({
        "today": iso(today),
        "incoming_leads": { "series": series(&ldates, lstart, ld), "total": leads.len(), "events_from_leads": from_leads.len(), "forecasted_revenue": forecast_from_leads },
        "upcoming_events": { "series": series(&edates, estart, ed), "total": upcoming.len(), "expected_revenue": upcoming.iter().map(|e| e.fields.actual_amount).sum::<i64>() },
        "new_leads": super::leads::views(&st, fresh).await?,
        "events_next_7_days": next7,
        "sales_goal": sales_goal,
        "mini_calendar": mini,
        "my_tasks_this_week": my_week,
        "my_overdue_tasks": my_overdue,
    })))
}
