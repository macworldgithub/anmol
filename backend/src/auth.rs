//! Sessions: an HttpOnly cookie holds a random token; MongoDB stores only its SHA-256 hash.
//! State-changing requests must also send the session's CSRF token in `X-CSRF-Token`.

use argon2::{
    Argon2,
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString, rand_core::OsRng},
};
use axum::{
    extract::FromRequestParts,
    http::{Method, request::Parts},
};
use axum_extra::extract::CookieJar;
use bson::doc;
use chrono::{Duration, Utc};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::{
    error::{AppError, AppResult},
    models::User,
    state::AppState,
};

pub const COOKIE: &str = "ed_session";
pub const CSRF_HEADER: &str = "x-csrf-token";

#[derive(Debug, Serialize, Deserialize)]
pub struct Session {
    pub token_hash: String,
    pub user_id: i64,
    pub csrf: String,
    pub expires_at: bson::DateTime,
    pub created_at: bson::DateTime,
}

pub fn random_token() -> String {
    let mut b = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut b);
    hex::encode(b)
}

pub fn hash_token(t: &str) -> String {
    hex::encode(Sha256::digest(t.as_bytes()))
}

pub fn hash_password(pw: &str) -> AppResult<String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(pw.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| AppError::Internal(anyhow::anyhow!("hash: {e}")))
}

/// The password rule the forms state (as on Tripleseat): 12-32 characters and at least two of upper case letters,
/// lower case letters, numbers and symbols. Returns the field message when `pw` breaks it.
pub fn password_problem(pw: &str) -> Option<&'static str> {
    let n = pw.chars().count();
    if n < 12 {
        return Some("is too short (minimum is 12 characters)");
    }
    if n > 32 {
        return Some("is too long (maximum is 32 characters)");
    }
    let kinds = [
        pw.chars().any(|c| c.is_uppercase()),
        pw.chars().any(|c| c.is_lowercase()),
        pw.chars().any(|c| c.is_ascii_digit()),
        pw.chars().any(|c| !c.is_alphanumeric()),
    ];
    if kinds.iter().filter(|k| **k).count() < 2 {
        return Some(
            "must include at least two types of characters (upper case letters, lower case letters, numbers, or symbols)",
        );
    }
    None
}

pub fn verify_password(pw: &str, hash: &str) -> bool {
    PasswordHash::new(hash)
        .is_ok_and(|h| Argon2::default().verify_password(pw.as_bytes(), &h).is_ok())
}

/// Create a session and return (cookie token, csrf token).
pub async fn start_session(st: &AppState, user_id: i64) -> AppResult<(String, String)> {
    let token = random_token();
    let csrf = random_token();
    let now = Utc::now();
    let s = Session {
        token_hash: hash_token(&token),
        user_id,
        csrf: csrf.clone(),
        expires_at: bson::DateTime::from_chrono(now + Duration::hours(st.cfg.session_hours)),
        created_at: bson::DateTime::from_chrono(now),
    };
    st.db
        .collection::<Session>("sessions")
        .insert_one(s)
        .await?;
    Ok((token, csrf))
}

/// The signed-in user. Rejects with 401 when there is no valid session, and with 403 when a
/// state-changing request lacks the CSRF header.
pub struct CurrentUser {
    pub user: User,
    pub csrf: String,
    pub token_hash: String,
}

impl CurrentUser {
    pub fn id(&self) -> i64 {
        self.user.id
    }
    pub fn name(&self) -> String {
        self.user.name()
    }
    pub fn require_settings_admin(&self) -> AppResult<()> {
        if self.user.role.can_manage_settings() {
            Ok(())
        } else {
            Err(AppError::forbidden())
        }
    }
    pub fn require_directory_editor(&self) -> AppResult<()> {
        if self.user.role.can_edit_directory() {
            Ok(())
        } else {
            Err(AppError::forbidden())
        }
    }
}

impl FromRequestParts<AppState> for CurrentUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, st: &AppState) -> Result<Self, Self::Rejection> {
        let jar = CookieJar::from_headers(&parts.headers);
        let token = jar
            .get(COOKIE)
            .map(|c| c.value().to_string())
            .ok_or(AppError::Unauthorized)?;
        let th = hash_token(&token);
        let s = st
            .db
            .collection::<Session>("sessions")
            .find_one(doc! { "token_hash": &th, "expires_at": { "$gt": bson::DateTime::now() } })
            .await?
            .ok_or(AppError::Unauthorized)?;
        if !matches!(parts.method, Method::GET | Method::HEAD | Method::OPTIONS) {
            let sent = parts
                .headers
                .get(CSRF_HEADER)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("");
            if !constant_eq(sent.as_bytes(), s.csrf.as_bytes()) {
                return Err(AppError::Forbidden("Invalid or missing CSRF token.".into()));
            }
        }
        let user = st
            .db
            .collection::<User>("users")
            .find_one(doc! { "id": s.user_id, "active": true, "deleted_at": null })
            .await?
            .ok_or(AppError::Unauthorized)?;
        Ok(Self {
            user,
            csrf: s.csrf,
            token_hash: th,
        })
    }
}

fn constant_eq(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}
