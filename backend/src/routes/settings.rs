//! Settings: users, locations and rooms, picklists, custom fields, generic catalog lists (menus, items,
//! automations, templates, folders, …) and config documents (Direct Book, notifications, sales goals).
//! Everyone can read; changes need an admin or junior admin.

use axum::{
    Json, Router,
    extract::{Path, State},
    http::StatusCode,
    routing::{get, post, put},
};
use axum_extra::extract::Query;
use bson::{Document, doc};
use serde::{Deserialize, Serialize};

use super::common::*;
use crate::{
    activity,
    auth::{self, CurrentUser},
    db::{find_all, next_id},
    error::{AppError, AppResult, Errors},
    models::*,
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/settings/users", get(list_users).post(create_user))
        .route("/settings/users/{id}", put(update_user))
        .route("/settings/users/{id}/deactivate", post(deactivate_user))
        .route("/settings/locations", get(list_locations))
        .route("/settings/locations/{id}", put(update_location))
        .route("/settings/rooms", get(list_rooms).post(create_room))
        .route("/settings/rooms/order", post(order_rooms))
        .route("/settings/rooms/{id}", put(update_room).delete(delete_room))
        .route(
            "/settings/picklists/{kind}",
            get(list_picklist).post(create_pick),
        )
        .route("/settings/picklists/{kind}/order", post(order_picks))
        .route(
            "/settings/picklists/{kind}/{id}",
            put(update_pick).delete(delete_pick),
        )
        .route(
            "/settings/custom_fields",
            get(list_fields).post(create_field),
        )
        .route("/settings/custom_fields/order", post(order_fields))
        .route("/settings/custom_fields/{id}", put(update_field))
        .route("/settings/custom_fields/{id}/retire", post(retire_field))
        .route(
            "/settings/custom_field_categories",
            get(list_cats).post(create_cat),
        )
        .route("/settings/custom_field_categories/order", post(order_cats))
        .route(
            "/settings/custom_field_categories/{id}",
            put(update_cat).delete(delete_cat),
        )
        .route(
            "/settings/records/{section}",
            get(list_records).post(create_record),
        )
        .route("/settings/records/{section}/order", post(order_records))
        .route(
            "/settings/records/{section}/{id}",
            put(update_record).delete(delete_record),
        )
        .route("/settings/config/{key}", get(get_config).put(put_config))
}

/// Catalog sections stored in `settings_records`.
pub const SECTIONS: &[&str] = &[
    "automation",
    "picklist_category",
    "menu",
    "menu_package",
    "menu_item",
    "line_item_category",
    "file_folder",
    "library_file",
    "email_template",
    "template_document",
    "template_category",
    "discussion_group",
    "billing_detail",
    "promo_code",
    "direct_book_form",
    "public_listing",
    // Serviceware calculator (see `crate::serviceware`): templates with "(X)" lines and the rules that count them.
    "ware_template",
    "ware_rule",
    // Catering calculator (see `crate::catering`): the Excel's food table and the rules for what it does not say.
    "food_item",
    "food_rule",
    // Equipment counts (see `crate::equipment`): the menu rows' (X) pieces with their rules, and the station /
    // server / table rules.
    "equipment_row",
    "equipment_unit",
];
/// Config documents stored in `venue_settings` under these ids.
pub const CONFIG_KEYS: &[&str] = &[
    "direct_book",
    "direct_book_hours",
    "direct_book_capacity",
    "blackout_dates",
    "notifications",
    "sales_goals",
    "calendar",
    "public_listing",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SettingsRecord {
    pub id: i64,
    pub section: String,
    pub name: String,
    pub position: i32,
    pub active: bool,
    /// Section-specific fields (e.g. an automation's trigger and timing, a file's folder).
    #[serde(default)]
    pub data: serde_json::Value,
    #[serde(flatten)]
    pub meta: Meta,
}

#[derive(Deserialize)]
struct Order {
    ids: Vec<i64>,
}

async fn reorder(st: &AppState, coll: &str, extra: Document, ids: &[i64]) -> AppResult<StatusCode> {
    for (i, id) in ids.iter().enumerate() {
        let mut f = extra.clone();
        f.insert("id", *id);
        st.db
            .collection::<Document>(coll)
            .update_one(f, doc! { "$set": { "position": i as i32 + 1 } })
            .await?;
    }
    Ok(StatusCode::NO_CONTENT)
}

async fn next_position(st: &AppState, coll: &str, f: Document) -> AppResult<i32> {
    let last = st
        .db
        .collection::<Document>(coll)
        .find_one(f)
        .sort(doc! { "position": -1 })
        .await?;
    Ok(last.and_then(|d| d.get_i32("position").ok()).unwrap_or(0) + 1)
}

fn name_ok(name: &str) -> AppResult<()> {
    let mut e = Errors::default();
    e.blank("name", name);
    e.max_len("name", name, 255);
    e.finish()
}

/* ---------------- users ---------------- */

#[derive(Deserialize, Default)]
struct UserQuery {
    role: Option<String>,
    location: Option<i64>,
    q: Option<String>,
    #[serde(default)]
    include_inactive: bool,
}

#[derive(Serialize)]
struct UserRow {
    #[serde(flatten)]
    user: User,
    name: String,
}

async fn list_users(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<UserQuery>,
) -> AppResult<Json<Vec<UserRow>>> {
    let mut f = doc! { "deleted_at": null };
    if !q.include_inactive {
        f.insert("active", true);
    }
    if let Some(r) = q.role.filter(|r| !r.is_empty() && r != "All Roles") {
        f.insert("role", r);
    }
    if let Some(l) = q.location {
        f.insert("location_ids", l);
    }
    if let Some(s) = q.q.as_deref().filter(|s| !s.trim().is_empty()) {
        let rx = crate::db::contains(s);
        f.insert(
            "$or",
            vec![
                doc! { "first_name": rx.clone() },
                doc! { "last_name": rx.clone() },
                doc! { "email": rx },
            ],
        );
    }
    let users: Vec<User> =
        find_all(&st.db, "users", f, doc! { "first_name": 1, "last_name": 1 }).await?;
    Ok(Json(
        users
            .into_iter()
            .map(|u| UserRow {
                name: u.name(),
                user: u,
            })
            .collect(),
    ))
}

#[derive(Deserialize)]
struct UserInput {
    #[serde(flatten)]
    fields: UserFields,
    role: Role,
    #[serde(default)]
    location_ids: Vec<i64>,
    /// Required when creating.
    #[serde(default)]
    password: Option<String>,
}

fn check_user(f: &UserFields) -> AppResult<()> {
    let mut e = Errors::default();
    e.blank("first_name", &f.first_name);
    e.blank("last_name", &f.last_name);
    if !looks_like_email(&f.email) {
        e.add("email", "is invalid");
    }
    e.finish()
}

async fn create_user(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(mut i): Json<UserInput>,
) -> AppResult<(StatusCode, Json<User>)> {
    u.require_settings_admin()?;
    check_user(&i.fields)?;
    let pw = i.password.clone().unwrap_or_default();
    if let Some(m) = crate::auth::password_problem(&pw) {
        return Err(AppError::field("password", m));
    }
    i.fields.email = i.fields.email.trim().to_lowercase();
    if st
        .db
        .collection::<Document>("users")
        .count_documents(doc! { "email": &i.fields.email })
        .await?
        > 0
    {
        return Err(AppError::field("email", "has already been taken"));
    }
    must_exist(&st, "locations", "location_ids", &i.location_ids).await?;
    let user = User {
        id: next_id(&st.db, "users").await?,
        fields: i.fields,
        role: i.role,
        location_ids: if i.location_ids.is_empty() {
            vec![1]
        } else {
            i.location_ids
        },
        preferences: Preferences::default(),
        avatar_file_id: None,
        avatar_color: "#c8c7c3".into(),
        active: true,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "users", &user).await?;
    st.db
        .collection::<Document>("credentials")
        .insert_one(doc! { "user_id": user.id, "password_hash": auth::hash_password(&pw)? })
        .await?;
    activity::log(
        &st,
        Some(&u),
        Kind::User,
        user.id,
        "created",
        "created this user",
        vec![],
    )
    .await?;
    Ok((StatusCode::CREATED, Json(user)))
}

async fn update_user(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(mut i): Json<UserInput>,
) -> AppResult<Json<User>> {
    u.require_settings_admin()?;
    check_user(&i.fields)?;
    // checked before anything is saved, so a refused password leaves the user unchanged
    if let Some(m) = i
        .password
        .as_deref()
        .filter(|p| !p.is_empty())
        .and_then(crate::auth::password_problem)
    {
        return Err(AppError::field("password", m));
    }
    i.fields.email = i.fields.email.trim().to_lowercase();
    if st
        .db
        .collection::<Document>("users")
        .count_documents(doc! { "email": &i.fields.email, "id": { "$ne": id } })
        .await?
        > 0
    {
        return Err(AppError::field("email", "has already been taken"));
    }
    let before: User = fetch(&st, "users", id).await?;
    if before.role.is_admin() && !i.role.is_admin() && id == u.id() {
        return Err(AppError::field(
            "role",
            "you can't remove your own admin role",
        ));
    }
    let mut after = before.clone();
    after.fields = i.fields;
    after.role = i.role;
    after.location_ids = i.location_ids;
    after.meta.touch(Some(u.id()));
    replace(&st, "users", id, &after).await?;
    if let Some(pw) = i.password.filter(|p| !p.is_empty()) {
        st.db
            .collection::<Document>("credentials")
            .update_one(
                doc! { "user_id": id },
                doc! { "$set": { "password_hash": auth::hash_password(&pw)? } },
            )
            .upsert(true)
            .await?;
    }
    activity::log_update(&st, &u, Kind::User, id, &before.fields, &after.fields).await?;
    Ok(Json(after))
}

async fn deactivate_user(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    if id == u.id() {
        return Err(AppError::Conflict("You can't deactivate yourself.".into()));
    }
    let r = st
        .db
        .collection::<Document>("users")
        .update_one(doc! { "id": id }, doc! { "$set": { "active": false } })
        .await?;
    if r.matched_count == 0 {
        return Err(AppError::NotFound);
    }
    st.db
        .collection::<Document>("sessions")
        .delete_many(doc! { "user_id": id })
        .await?;
    activity::log(
        &st,
        Some(&u),
        Kind::User,
        id,
        "deactivated",
        "deactivated this user",
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

/* ---------------- locations, rooms ---------------- */

async fn list_locations(
    State(st): State<AppState>,
    _u: CurrentUser,
) -> AppResult<Json<Vec<Location>>> {
    Ok(Json(
        find_all(
            &st.db,
            "locations",
            doc! { "deleted_at": null },
            doc! { "id": 1 },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
struct LocationInput {
    name: String,
    #[serde(default)]
    company: String,
    #[serde(default)]
    address: Address,
    #[serde(default)]
    phone: String,
}

async fn update_location(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(i): Json<LocationInput>,
) -> AppResult<Json<Location>> {
    u.require_settings_admin()?;
    name_ok(&i.name)?;
    let mut l: Location = fetch(&st, "locations", id).await?;
    l.name = i.name.trim().into();
    l.company = i.company;
    l.address = i.address;
    l.phone = i.phone;
    l.meta.touch(Some(u.id()));
    replace(&st, "locations", id, &l).await?;
    Ok(Json(l))
}

async fn list_rooms(State(st): State<AppState>, _u: CurrentUser) -> AppResult<Json<Vec<Room>>> {
    Ok(Json(
        find_all(
            &st.db,
            "rooms",
            doc! { "deleted_at": null },
            doc! { "position": 1 },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
struct RoomInput {
    name: String,
    #[serde(default = "one")]
    location_id: i64,
    #[serde(default)]
    capacity: Option<i32>,
}
fn one() -> i64 {
    1
}

async fn create_room(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(i): Json<RoomInput>,
) -> AppResult<(StatusCode, Json<Room>)> {
    u.require_settings_admin()?;
    name_ok(&i.name)?;
    must_exist(&st, "locations", "location_id", &[i.location_id]).await?;
    let r = Room {
        id: next_id(&st.db, "rooms").await?,
        location_id: i.location_id,
        name: i.name.trim().into(),
        capacity: i.capacity,
        position: next_position(&st, "rooms", doc! { "pseudo": false }).await?,
        pseudo: false,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "rooms", &r).await?;
    Ok((StatusCode::CREATED, Json(r)))
}

async fn update_room(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(i): Json<RoomInput>,
) -> AppResult<Json<Room>> {
    u.require_settings_admin()?;
    name_ok(&i.name)?;
    let mut r: Room = fetch(&st, "rooms", id).await?;
    r.name = i.name.trim().into();
    r.capacity = i.capacity;
    r.meta.touch(Some(u.id()));
    replace(&st, "rooms", id, &r).await?;
    Ok(Json(r))
}

async fn delete_room(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    let n = st
        .db
        .collection::<Document>("events")
        .count_documents(
            doc! { "room_ids": id, "deleted_at": null, "event_date": { "$gte": st.today() } },
        )
        .await?;
    if n > 0 {
        return Err(AppError::Conflict(format!(
            "This room is held by {n} upcoming event(s)."
        )));
    }
    soft_delete(&st, "rooms", id, u.id()).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn order_rooms(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(o): Json<Order>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    reorder(&st, "rooms", doc! {}, &o.ids).await
}

/* ---------------- picklists ---------------- */

fn kind_ok(kind: &str) -> AppResult<()> {
    if PICKLIST_KINDS.contains(&kind) {
        Ok(())
    } else {
        Err(AppError::NotFound)
    }
}

#[derive(Deserialize)]
struct PickInput {
    name: String,
    #[serde(default)]
    group: String,
    #[serde(default = "yes")]
    active: bool,
}
fn yes() -> bool {
    true
}

async fn list_picklist(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(kind): Path<String>,
) -> AppResult<Json<Vec<PicklistItem>>> {
    kind_ok(&kind)?;
    Ok(Json(
        find_all(
            &st.db,
            "picklists",
            doc! { "kind": &kind, "deleted_at": null },
            doc! { "group": 1, "position": 1 },
        )
        .await?,
    ))
}

async fn create_pick(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(kind): Path<String>,
    Json(i): Json<PickInput>,
) -> AppResult<(StatusCode, Json<PicklistItem>)> {
    u.require_settings_admin()?;
    kind_ok(&kind)?;
    name_ok(&i.name)?;
    if st
        .db
        .collection::<Document>("picklists")
        .count_documents(
            doc! { "kind": &kind, "group": &i.group, "name": i.name.trim(), "deleted_at": null },
        )
        .await?
        > 0
    {
        return Err(AppError::field("name", "has already been taken"));
    }
    let p = PicklistItem {
        id: next_id(&st.db, "picklists").await?,
        kind: kind.clone(),
        name: i.name.trim().into(),
        position: next_position(&st, "picklists", doc! { "kind": &kind }).await?,
        group: i.group,
        active: i.active,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "picklists", &p).await?;
    Ok((StatusCode::CREATED, Json(p)))
}

async fn update_pick(
    State(st): State<AppState>,
    u: CurrentUser,
    Path((kind, id)): Path<(String, i64)>,
    Json(i): Json<PickInput>,
) -> AppResult<Json<PicklistItem>> {
    u.require_settings_admin()?;
    kind_ok(&kind)?;
    name_ok(&i.name)?;
    let mut p: PicklistItem = fetch(&st, "picklists", id).await?;
    if p.kind != kind {
        return Err(AppError::NotFound);
    }
    p.name = i.name.trim().into();
    p.group = i.group;
    p.active = i.active;
    p.meta.touch(Some(u.id()));
    replace(&st, "picklists", id, &p).await?;
    Ok(Json(p))
}

async fn delete_pick(
    State(st): State<AppState>,
    u: CurrentUser,
    Path((kind, id)): Path<(String, i64)>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    kind_ok(&kind)?;
    soft_delete(&st, "picklists", id, u.id()).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn order_picks(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(kind): Path<String>,
    Json(o): Json<Order>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    kind_ok(&kind)?;
    reorder(&st, "picklists", doc! { "kind": kind }, &o.ids).await
}

/* ---------------- custom fields ---------------- */

const RECORD_TYPES: &[&str] = &["lead", "event", "booking", "account", "contact", "location"];
const FIELD_TYPES: &[&str] = &[
    "text",
    "textarea",
    "rich_text",
    "date",
    "time",
    "number",
    "currency",
    "select",
    "multi_select",
    "checkbox",
];

#[derive(Deserialize, Default)]
struct FieldQuery {
    record_type: Option<String>,
    #[serde(default)]
    include_retired: bool,
}

async fn list_fields(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<FieldQuery>,
) -> AppResult<Json<Vec<CustomField>>> {
    let mut f = doc! { "deleted_at": null };
    if let Some(t) = q.record_type {
        f.insert("record_type", t);
    }
    if !q.include_retired {
        f.insert("retired", false);
    }
    Ok(Json(
        find_all(
            &st.db,
            "custom_fields",
            f,
            doc! { "category_id": 1, "position": 1 },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
struct FieldInput {
    record_type: String,
    #[serde(default)]
    category_id: Option<i64>,
    name: String,
    field_type: String,
    #[serde(default)]
    options: Vec<String>,
}

fn check_field(i: &FieldInput) -> AppResult<()> {
    let mut e = Errors::default();
    e.blank("name", &i.name);
    if !RECORD_TYPES.contains(&i.record_type.as_str()) {
        e.add("record_type", "is not included in the list");
    }
    if !FIELD_TYPES.contains(&i.field_type.as_str()) {
        e.add("field_type", "is not included in the list");
    }
    if matches!(i.field_type.as_str(), "select" | "multi_select")
        && i.options.iter().all(|o| o.trim().is_empty())
    {
        e.add("options", "needs at least one value");
    }
    e.finish()
}

async fn create_field(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(i): Json<FieldInput>,
) -> AppResult<(StatusCode, Json<CustomField>)> {
    u.require_settings_admin()?;
    check_field(&i)?;
    if let Some(c) = i.category_id {
        must_exist(&st, "custom_field_categories", "category_id", &[c]).await?;
    }
    let f = CustomField {
        id: next_id(&st.db, "custom_fields").await?,
        position: next_position(
            &st,
            "custom_fields",
            doc! { "record_type": &i.record_type, "category_id": i.category_id },
        )
        .await?,
        record_type: i.record_type,
        category_id: i.category_id,
        name: i.name.trim().into(),
        field_type: i.field_type,
        options: i
            .options
            .into_iter()
            .map(|o| o.trim().to_string())
            .filter(|o| !o.is_empty())
            .collect(),
        retired: false,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "custom_fields", &f).await?;
    Ok((StatusCode::CREATED, Json(f)))
}

async fn update_field(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(i): Json<FieldInput>,
) -> AppResult<Json<CustomField>> {
    u.require_settings_admin()?;
    check_field(&i)?;
    let mut f: CustomField = fetch(&st, "custom_fields", id).await?;
    f.category_id = i.category_id;
    f.name = i.name.trim().into();
    f.field_type = i.field_type;
    f.options = i.options;
    f.meta.touch(Some(u.id()));
    replace(&st, "custom_fields", id, &f).await?;
    Ok(Json(f))
}

async fn retire_field(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<CustomField>> {
    u.require_settings_admin()?;
    let mut f: CustomField = fetch(&st, "custom_fields", id).await?;
    f.retired = !f.retired;
    f.meta.touch(Some(u.id()));
    replace(&st, "custom_fields", id, &f).await?;
    Ok(Json(f))
}

async fn order_fields(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(o): Json<Order>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    reorder(&st, "custom_fields", doc! {}, &o.ids).await
}

#[derive(Deserialize)]
struct CatInput {
    record_type: String,
    name: String,
}

async fn list_cats(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<FieldQuery>,
) -> AppResult<Json<Vec<CustomFieldCategory>>> {
    let mut f = doc! { "deleted_at": null };
    if let Some(t) = q.record_type {
        f.insert("record_type", t);
    }
    Ok(Json(
        find_all(&st.db, "custom_field_categories", f, doc! { "position": 1 }).await?,
    ))
}

async fn create_cat(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(i): Json<CatInput>,
) -> AppResult<(StatusCode, Json<CustomFieldCategory>)> {
    u.require_settings_admin()?;
    name_ok(&i.name)?;
    if !RECORD_TYPES.contains(&i.record_type.as_str()) {
        return Err(AppError::field(
            "record_type",
            "is not included in the list",
        ));
    }
    let c = CustomFieldCategory {
        id: next_id(&st.db, "custom_field_categories").await?,
        position: next_position(
            &st,
            "custom_field_categories",
            doc! { "record_type": &i.record_type },
        )
        .await?,
        record_type: i.record_type,
        name: i.name.trim().into(),
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "custom_field_categories", &c).await?;
    Ok((StatusCode::CREATED, Json(c)))
}

async fn update_cat(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(i): Json<CatInput>,
) -> AppResult<Json<CustomFieldCategory>> {
    u.require_settings_admin()?;
    name_ok(&i.name)?;
    let mut c: CustomFieldCategory = fetch(&st, "custom_field_categories", id).await?;
    c.name = i.name.trim().into();
    c.meta.touch(Some(u.id()));
    replace(&st, "custom_field_categories", id, &c).await?;
    Ok(Json(c))
}

async fn delete_cat(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    if st
        .db
        .collection::<Document>("custom_fields")
        .count_documents(doc! { "category_id": id, "deleted_at": null, "retired": false })
        .await?
        > 0
    {
        return Err(AppError::Conflict(
            "Move or retire this category's fields first.".into(),
        ));
    }
    soft_delete(&st, "custom_field_categories", id, u.id()).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn order_cats(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(o): Json<Order>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    reorder(&st, "custom_field_categories", doc! {}, &o.ids).await
}

/* ---------------- catalog records ---------------- */

fn section_ok(s: &str) -> AppResult<()> {
    if SECTIONS.contains(&s) {
        Ok(())
    } else {
        Err(AppError::NotFound)
    }
}

#[derive(Deserialize, Default)]
struct RecordQuery {
    q: Option<String>,
    #[serde(default)]
    include_inactive: bool,
    /// Filter on a data field, e.g. `folder=General` for library files.
    folder: Option<String>,
}

async fn list_records(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(section): Path<String>,
    Query(q): Query<RecordQuery>,
) -> AppResult<Json<Vec<SettingsRecord>>> {
    section_ok(&section)?;
    let mut f = doc! { "section": &section, "deleted_at": null };
    if !q.include_inactive {
        f.insert("active", true);
    }
    if let Some(s) = q.q.as_deref().filter(|s| !s.trim().is_empty()) {
        f.insert("name", crate::db::contains(s));
    }
    if let Some(folder) = q.folder {
        f.insert("data.folder", folder);
    }
    Ok(Json(
        find_all(
            &st.db,
            "settings_records",
            f,
            doc! { "position": 1, "id": 1 },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
struct RecordInput {
    name: String,
    #[serde(default = "yes")]
    active: bool,
    #[serde(default)]
    data: serde_json::Value,
}

fn check_record(i: &RecordInput) -> AppResult<()> {
    name_ok(&i.name)?;
    if !(i.data.is_object() || i.data.is_null()) {
        return Err(AppError::field("data", "must be an object"));
    }
    if serde_json::to_vec(&i.data).map(|v| v.len()).unwrap_or(0) > 128 * 1024 {
        return Err(AppError::field("data", "is too large"));
    }
    Ok(())
}

/// Serviceware templates and count rules, and the catering food table and rules, must be readable by their
/// calculators, so their `data` is checked here.
fn check_ware(section: &str, data: &serde_json::Value) -> AppResult<()> {
    use crate::serviceware::{Per, Rule, Template};
    let unreadable =
        |e: serde_json::Error| AppError::field("data", &format!("can't be read ({e})"));
    let mut e = Errors::default();
    match section {
        "ware_template" => {
            let t: Template = serde_json::from_value(data.clone()).map_err(unreadable)?;
            if t.style.trim().is_empty() {
                e.add("style", "can't be blank");
            }
            if t.ware.trim().is_empty() {
                e.add("ware", "can't be blank");
            }
            if t.lines.trim().is_empty() {
                e.add("lines", "can't be blank");
            }
            e.max_len("style", &t.style, 200);
            e.max_len("item", &t.item, 200);
            e.max_len("lines", &t.lines, 20_000);
            if t.sauces > 20 {
                e.add("sauces", "must be 20 or fewer");
            }
        }
        "ware_rule" => {
            let r: Rule = serde_json::from_value(data.clone()).map_err(unreadable)?;
            let unit = r.kind.trim().eq_ignore_ascii_case("unit");
            if !unit && !r.kind.trim().eq_ignore_ascii_case("piece") {
                e.add("kind", "must be piece or unit");
            }
            if !unit && r.piece.trim().is_empty() {
                e.add("piece", "can't be blank");
            }
            if !unit && r.per == Per::Piece && r.of.trim().is_empty() {
                e.add("of", "can't be blank when counting per another piece");
            }
            if r.every.is_nan() || r.every <= 0.0 {
                e.add("every", "must be greater than 0");
            }
            if r.times.is_nan() || r.times < 0.0 {
                e.add("times", "can't be negative");
            }
            if r.extra < 0 {
                e.add("extra", "can't be negative");
            }
            if r.min < 0 {
                e.add("min", "can't be negative");
            }
            for (f, v) in [
                ("piece", &r.piece),
                ("style", &r.style),
                ("item", &r.item),
                ("of", &r.of),
            ] {
                e.max_len(f, v, 200);
            }
        }
        "food_item" => {
            let f: crate::catering::FoodItem =
                serde_json::from_value(data.clone()).map_err(unreadable)?;
            if f.item.trim().is_empty() {
                e.add("item", "can't be blank");
            }
            e.max_len("item", &f.item, 200);
            for p in std::iter::once(&f.part).chain(f.components.iter()) {
                if p.portion.is_some_and(|x| !x.is_finite() || x < 0.0) {
                    e.add("portion", "can't be negative");
                }
                if p.capacity.is_some_and(|x| !x.is_finite() || x <= 0.0) {
                    e.add("capacity", "must be greater than 0");
                }
                if !p.per_bread.is_finite()
                    || p.per_bread < 0.0
                    || !p.meat_per_tray.is_finite()
                    || p.meat_per_tray < 0.0
                {
                    e.add("per_bread", "can't be negative");
                }
            }
            if f.components.len() > 60 {
                e.add("components", "must be 60 or fewer");
            }
        }
        "equipment_row" => {
            let r: crate::equipment::Row =
                serde_json::from_value(data.clone()).map_err(unreadable)?;
            if r.row.trim().is_empty() {
                e.add("row", "can't be blank");
            }
            for (f, v) in [("list", &r.list), ("row", &r.row), ("unit", &r.unit)] {
                e.max_len(f, v, 200);
            }
            if r.pieces.len() > 200 {
                e.add("pieces", "must be 200 or fewer");
            }
            for p in &r.pieces {
                if !["fixed", "per_unit", "per_guest", "bands", "none"].contains(&p.kind.as_str()) {
                    e.add(
                        "pieces",
                        "kind must be fixed, per_unit, per_guest, bands or none",
                    );
                }
                let bad = |x: Option<f64>| x.is_some_and(|v| !v.is_finite() || v < 0.0);
                if bad(p.fixed)
                    || bad(p.per_unit)
                    || bad(p.per_guest)
                    || bad(p.round)
                    || p.steps.iter().any(|v| !v.is_finite() || *v < 0.0)
                {
                    e.add("pieces", "numbers can't be negative");
                }
                e.max_len("pieces", &p.text, 300);
            }
        }
        "equipment_unit" => {
            let u: crate::equipment::Unit =
                serde_json::from_value(data.clone()).map_err(unreadable)?;
            if !["stations", "per_guests", "guests", "steps"].contains(&u.kind.as_str()) {
                e.add("kind", "must be stations, per_guests, guests or steps");
            }
            if u.kind == "per_guests" && !u.guests_per.is_some_and(|d| d.is_finite() && d > 0.0) {
                e.add("guests_per", "must be greater than 0");
            }
        }
        "food_rule" => {
            let r: crate::catering::Rules =
                serde_json::from_value(data.clone()).map_err(unreadable)?;
            if !(r.small_max > 0.0 && r.small_max <= r.medium_max && r.medium_max < 1.0) {
                e.add("medium_max", "must be between small_max and 1");
            }
            for (f, v) in [
                ("insert_per_ft", r.insert_per_ft),
                ("vacuum_per_ft", r.vacuum_per_ft),
                ("oz_per_gallon", r.oz_per_gallon),
            ] {
                if !v.is_finite() || v <= 0.0 {
                    e.add(f, "must be greater than 0");
                }
            }
            if r.round_pieces == 0 {
                e.add("round_pieces", "must be at least 1");
            }
        }
        _ => {}
    }
    e.finish()
}

async fn create_record(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(section): Path<String>,
    Json(i): Json<RecordInput>,
) -> AppResult<(StatusCode, Json<SettingsRecord>)> {
    u.require_settings_admin()?;
    section_ok(&section)?;
    check_record(&i)?;
    check_ware(
        &section,
        if i.data.is_null() {
            &serde_json::Value::Null
        } else {
            &i.data
        },
    )?;
    let r = SettingsRecord {
        id: next_id(&st.db, "settings_records").await?,
        position: next_position(&st, "settings_records", doc! { "section": &section }).await?,
        section,
        name: i.name.trim().into(),
        active: i.active,
        data: if i.data.is_null() {
            serde_json::json!({})
        } else {
            i.data
        },
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "settings_records", &r).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Settings,
        r.id,
        "created",
        format!("created {} \"{}\"", r.section.replace('_', " "), r.name),
        vec![],
    )
    .await?;
    Ok((StatusCode::CREATED, Json(r)))
}

async fn update_record(
    State(st): State<AppState>,
    u: CurrentUser,
    Path((section, id)): Path<(String, i64)>,
    Json(i): Json<RecordInput>,
) -> AppResult<Json<SettingsRecord>> {
    u.require_settings_admin()?;
    section_ok(&section)?;
    check_record(&i)?;
    let before: SettingsRecord = fetch(&st, "settings_records", id).await?;
    if before.section != section {
        return Err(AppError::NotFound);
    }
    check_ware(
        &section,
        if i.data.is_null() {
            &before.data
        } else {
            &i.data
        },
    )?;
    let mut after = before.clone();
    after.name = i.name.trim().into();
    after.active = i.active;
    if !i.data.is_null() {
        after.data = i.data;
    }
    after.meta.touch(Some(u.id()));
    replace(&st, "settings_records", id, &after).await?;
    activity::log_update(&st, &u, Kind::Settings, id, &before, &after).await?;
    Ok(Json(after))
}

async fn delete_record(
    State(st): State<AppState>,
    u: CurrentUser,
    Path((section, id)): Path<(String, i64)>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    section_ok(&section)?;
    let r: SettingsRecord = fetch(&st, "settings_records", id).await?;
    if r.section != section {
        return Err(AppError::NotFound);
    }
    soft_delete(&st, "settings_records", id, u.id()).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn order_records(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(section): Path<String>,
    Json(o): Json<Order>,
) -> AppResult<StatusCode> {
    u.require_settings_admin()?;
    section_ok(&section)?;
    reorder(&st, "settings_records", doc! { "section": section }, &o.ids).await
}

/* ---------------- config documents ---------------- */

async fn get_config(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(key): Path<String>,
) -> AppResult<Json<serde_json::Value>> {
    if !CONFIG_KEYS.contains(&key.as_str()) {
        return Err(AppError::NotFound);
    }
    let d = st
        .db
        .collection::<Document>("venue_settings")
        .find_one(doc! { "_id": &key })
        .await?
        .unwrap_or_else(|| doc! { "_id": &key });
    Ok(Json(
        serde_json::to_value(bson::Bson::Document(d).into_relaxed_extjson())
            .map_err(anyhow::Error::from)?,
    ))
}

async fn put_config(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(key): Path<String>,
    Json(v): Json<serde_json::Value>,
) -> AppResult<Json<serde_json::Value>> {
    u.require_settings_admin()?;
    if !CONFIG_KEYS.contains(&key.as_str()) {
        return Err(AppError::NotFound);
    }
    let serde_json::Value::Object(mut m) = v else {
        return Err(AppError::BadRequest(
            "Settings must be a JSON object.".into(),
        ));
    };
    if serde_json::to_vec(&m).map(|b| b.len()).unwrap_or(0) > 256 * 1024 {
        return Err(AppError::TooLarge("Settings are too large.".into()));
    }
    m.remove("_id");
    // Keys starting with `$` would be read as operators; reject them anywhere in the document.
    fn bad_keys(v: &serde_json::Value) -> bool {
        match v {
            serde_json::Value::Object(o) => o
                .iter()
                .any(|(k, v)| k.starts_with('$') || k.contains('.') || bad_keys(v)),
            serde_json::Value::Array(a) => a.iter().any(bad_keys),
            _ => false,
        }
    }
    if bad_keys(&serde_json::Value::Object(m.clone())) {
        return Err(AppError::BadRequest(
            "Setting names can't start with $ or contain dots.".into(),
        ));
    }
    let mut d = bson::to_document(&m)?;
    d.insert("_id", &key);
    st.db
        .collection::<Document>("venue_settings")
        .replace_one(doc! { "_id": &key }, d.clone())
        .upsert(true)
        .await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Settings,
        0,
        "updated",
        format!("updated {} settings", key.replace('_', " ")),
        vec![],
    )
    .await?;
    Ok(Json(
        serde_json::to_value(bson::Bson::Document(d).into_relaxed_extjson())
            .map_err(anyhow::Error::from)?,
    ))
}
