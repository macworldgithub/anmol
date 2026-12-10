//! One error type for every handler. The JSON shape is
//! `{ "error": { "code": "...", "message": "...", "fields": { "name": "can't be blank" } } }`.

use std::collections::BTreeMap;

use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

pub type AppResult<T> = Result<T, AppError>;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{0}")]
    BadRequest(String),
    #[error("You need to sign in before continuing.")]
    Unauthorized,
    #[error("{0}")]
    Forbidden(String),
    #[error("The record you were looking for could not be found.")]
    NotFound,
    #[error("{0}")]
    Conflict(String),
    #[error("Please correct the errors below.")]
    Validation(BTreeMap<String, String>),
    #[error("{0}")]
    TooLarge(String),
    #[error("Too many attempts. Please wait a moment and try again.")]
    TooManyRequests,
    #[error(transparent)]
    Internal(#[from] anyhow::Error),
}

impl AppError {
    pub fn forbidden() -> Self {
        Self::Forbidden("You don't have permission to complete that action.".into())
    }
    pub fn field(name: &str, msg: &str) -> Self {
        Self::Validation(BTreeMap::from([(name.to_string(), msg.to_string())]))
    }
    fn parts(&self) -> (StatusCode, &'static str) {
        match self {
            Self::BadRequest(_) => (StatusCode::BAD_REQUEST, "bad_request"),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "unauthorized"),
            Self::Forbidden(_) => (StatusCode::FORBIDDEN, "forbidden"),
            Self::NotFound => (StatusCode::NOT_FOUND, "not_found"),
            Self::Conflict(_) => (StatusCode::CONFLICT, "conflict"),
            Self::Validation(_) => (StatusCode::UNPROCESSABLE_ENTITY, "validation_failed"),
            Self::TooLarge(_) => (StatusCode::PAYLOAD_TOO_LARGE, "too_large"),
            Self::TooManyRequests => (StatusCode::TOO_MANY_REQUESTS, "too_many_requests"),
            Self::Internal(_) => (StatusCode::INTERNAL_SERVER_ERROR, "internal"),
        }
    }
}

impl From<mongodb::error::Error> for AppError {
    fn from(e: mongodb::error::Error) -> Self {
        Self::Internal(e.into())
    }
}
impl From<bson::ser::Error> for AppError {
    fn from(e: bson::ser::Error) -> Self {
        Self::Internal(e.into())
    }
}
impl From<bson::de::Error> for AppError {
    fn from(e: bson::de::Error) -> Self {
        Self::Internal(e.into())
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, code) = self.parts();
        let message = match &self {
            // Never leak internals to the client; log them instead.
            Self::Internal(e) => {
                tracing::error!(error = ?e, "internal error");
                "Something went wrong. Please try again.".to_string()
            }
            other => other.to_string(),
        };
        let fields = match &self {
            Self::Validation(f) => json!(f),
            _ => json!({}),
        };
        (
            status,
            Json(json!({ "error": { "code": code, "message": message, "fields": fields } })),
        )
            .into_response()
    }
}

/// Collects field errors while validating a form, like the live app's inline messages.
#[derive(Default)]
pub struct Errors(pub BTreeMap<String, String>);

impl Errors {
    pub fn add(&mut self, field: &str, msg: &str) {
        self.0
            .entry(field.to_string())
            .or_insert_with(|| msg.to_string());
    }
    pub fn blank(&mut self, field: &str, v: &str) {
        if v.trim().is_empty() {
            self.add(field, "can't be blank");
        }
    }
    pub fn max_len(&mut self, field: &str, v: &str, max: usize) {
        if v.chars().count() > max {
            self.add(field, &format!("is too long (maximum is {max} characters)"));
        }
    }
    pub fn finish(self) -> AppResult<()> {
        if self.0.is_empty() {
            Ok(())
        } else {
            Err(AppError::Validation(self.0))
        }
    }
}
