//! Sign in / out, the current user, and My Profile.

use axum::{
    Json, Router,
    extract::State,
    http::StatusCode,
    routing::{get, post, put},
};
use axum_extra::extract::{
    CookieJar,
    cookie::{Cookie, SameSite},
};
use bson::{Document, doc};
use serde::{Deserialize, Serialize};

use crate::{
    activity,
    auth::{self, COOKIE, CurrentUser},
    error::{AppError, AppResult, Errors},
    models::*,
    state::AppState,
};

pub fn public_router() -> Router<AppState> {
    Router::new().route("/session", post(login))
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/session", get(me).delete(logout))
        .route("/profile", get(profile).put(update_profile))
        .route("/profile/password", put(change_password))
}

#[derive(Serialize)]
pub struct Me {
    pub id: i64,
    pub first_name: String,
    pub last_name: String,
    pub name: String,
    pub initials: String,
    pub email: String,
    pub title: String,
    pub role: Role,
    pub avatar_color: String,
    pub location_ids: Vec<i64>,
    pub preferences: Preferences,
    pub csrf_token: String,
}

fn me_of(u: &User, csrf: String) -> Me {
    Me {
        id: u.id,
        first_name: u.fields.first_name.clone(),
        last_name: u.fields.last_name.clone(),
        name: u.name(),
        initials: u.initials(),
        email: u.fields.email.clone(),
        title: u.fields.title.clone(),
        role: u.role,
        avatar_color: u.avatar_color.clone(),
        location_ids: u.location_ids.clone(),
        preferences: u.preferences.clone(),
        csrf_token: csrf,
    }
}

#[derive(Deserialize)]
struct Login {
    email: String,
    password: String,
}

/// Client IP when the server knows it (absent in in-process tests).
pub struct ClientIp(Option<String>);
impl<S: Send + Sync> axum::extract::FromRequestParts<S> for ClientIp {
    type Rejection = std::convert::Infallible;
    async fn from_request_parts(
        parts: &mut axum::http::request::Parts,
        _: &S,
    ) -> Result<Self, Self::Rejection> {
        Ok(ClientIp(
            parts
                .extensions
                .get::<axum::extract::ConnectInfo<std::net::SocketAddr>>()
                .map(|c| c.0.ip().to_string()),
        ))
    }
}

/// Failed sign-ins allowed per email, and per client IP, in the 15 minutes the attempts are kept.
const MAX_FAILS_PER_EMAIL: u64 = 10;
const MAX_FAILS_PER_IP: u64 = 50;

async fn login(
    State(st): State<AppState>,
    ClientIp(ip): ClientIp,
    jar: CookieJar,
    Json(l): Json<Login>,
) -> AppResult<(CookieJar, Json<Me>)> {
    let email = l.email.trim().to_lowercase();
    let attempts = st.db.collection::<Document>("login_attempts");
    if attempts.count_documents(doc! { "email": &email }).await? >= MAX_FAILS_PER_EMAIL {
        return Err(AppError::TooManyRequests);
    }
    if let Some(ip) = &ip
        && attempts.count_documents(doc! { "ip": ip }).await? >= MAX_FAILS_PER_IP
    {
        return Err(AppError::TooManyRequests);
    }
    let bad = || {
        AppError::Validation(std::collections::BTreeMap::from([(
            "email".to_string(),
            "Invalid email or password.".to_string(),
        )]))
    };
    let user = st
        .db
        .collection::<User>("users")
        .find_one(doc! { "email": &email, "active": true, "deleted_at": null })
        .await?;
    let hash = match &user {
        Some(u) => st
            .db
            .collection::<Document>("credentials")
            .find_one(doc! { "user_id": u.id })
            .await?
            .and_then(|d| d.get_str("password_hash").ok().map(String::from)),
        None => None,
    };
    let ok = match (&user, hash) {
        (Some(_), Some(h)) => auth::verify_password(&l.password, &h),
        _ => {
            // Same work either way, so response time doesn't reveal which emails exist.
            static DUMMY: once_cell::sync::Lazy<String> = once_cell::sync::Lazy::new(|| {
                auth::hash_password("not-a-real-password").unwrap_or_default()
            });
            let _ = auth::verify_password(&l.password, &DUMMY);
            false
        }
    };
    if !ok {
        attempts
            .insert_one(doc! { "email": &email, "ip": ip.clone(), "at": bson::DateTime::now() })
            .await?;
        return Err(bad());
    }
    let u = user.expect("checked");
    attempts.delete_many(doc! { "email": &email }).await?;
    let (token, csrf) = auth::start_session(&st, u.id).await?;
    let cookie = Cookie::build((COOKIE, token))
        .http_only(true)
        .same_site(SameSite::Lax)
        .secure(st.cfg.cookie_secure)
        .path("/")
        .max_age(time_dur(st.cfg.session_hours))
        .build();
    Ok((jar.add(cookie), Json(me_of(&u, csrf))))
}

fn time_dur(hours: i64) -> time::Duration {
    time::Duration::hours(hours)
}

async fn me(u: CurrentUser) -> Json<Me> {
    Json(me_of(&u.user, u.csrf.clone()))
}

async fn logout(
    State(st): State<AppState>,
    jar: CookieJar,
    u: CurrentUser,
) -> AppResult<(CookieJar, StatusCode)> {
    st.db
        .collection::<Document>("sessions")
        .delete_one(doc! { "token_hash": &u.token_hash })
        .await?;
    Ok((
        jar.remove(Cookie::build(COOKIE).path("/").build()),
        StatusCode::NO_CONTENT,
    ))
}

#[derive(Serialize, Deserialize)]
struct ProfileBody {
    #[serde(flatten)]
    fields: UserFields,
    #[serde(default)]
    preferences: Preferences,
}

async fn profile(u: CurrentUser) -> Json<ProfileBody> {
    Json(ProfileBody {
        fields: u.user.fields.clone(),
        preferences: u.user.preferences.clone(),
    })
}

async fn update_profile(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(b): Json<ProfileBody>,
) -> AppResult<Json<ProfileBody>> {
    let mut e = Errors::default();
    e.blank("first_name", &b.fields.first_name);
    e.blank("last_name", &b.fields.last_name);
    e.blank("email", &b.fields.email);
    if !looks_like_email(&b.fields.email) {
        e.add("email", "is invalid");
    }
    e.finish()?;
    let mut f = b.fields;
    f.email = f.email.trim().to_lowercase();
    if f.email != u.user.fields.email
        && st
            .db
            .collection::<Document>("users")
            .count_documents(doc! { "email": &f.email, "id": { "$ne": u.id() } })
            .await?
            > 0
    {
        return Err(AppError::field("email", "has already been taken"));
    }
    let mut after = u.user.clone();
    after.fields = f;
    after.preferences = b.preferences;
    after.meta.touch(Some(u.id()));
    crate::routes::common::replace(&st, "users", u.id(), &after).await?;
    activity::log_update(&st, &u, Kind::User, u.id(), &u.user.fields, &after.fields).await?;
    Ok(Json(ProfileBody {
        fields: after.fields,
        preferences: after.preferences,
    }))
}

#[derive(Deserialize)]
struct PasswordChange {
    current_password: String,
    password: String,
    password_confirmation: String,
}

async fn change_password(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(p): Json<PasswordChange>,
) -> AppResult<StatusCode> {
    let creds = st.db.collection::<Document>("credentials");
    let hash = creds
        .find_one(doc! { "user_id": u.id() })
        .await?
        .and_then(|d| d.get_str("password_hash").ok().map(String::from))
        .unwrap_or_default();
    let mut e = Errors::default();
    if !auth::verify_password(&p.current_password, &hash) {
        e.add("current_password", "is incorrect");
    }
    if p.password.chars().count() < 10 {
        e.add("password", "is too short (minimum is 10 characters)");
    }
    if p.password != p.password_confirmation {
        e.add("password_confirmation", "doesn't match Password");
    }
    e.finish()?;
    creds
        .update_one(
            doc! { "user_id": u.id() },
            doc! { "$set": { "password_hash": auth::hash_password(&p.password)? } },
        )
        .await?;
    // Sign out every other session.
    st.db
        .collection::<Document>("sessions")
        .delete_many(doc! { "user_id": u.id(), "token_hash": { "$ne": &u.token_hash } })
        .await?;
    activity::log(
        &st,
        Some(&u),
        Kind::User,
        u.id(),
        "password_changed",
        "changed their password",
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}
