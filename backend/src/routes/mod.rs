//! HTTP routes. Everything lives under `/api/v1`; the built SPA is served for every other path.

pub mod bookings;
pub mod common;
pub mod directory;
pub mod docs;
pub mod events;
pub mod extras;
pub mod filters;
pub mod leads;
pub mod lookups;
pub mod menus;
pub mod related;
pub mod reports;
pub mod session;
pub mod settings;

use axum::{
    Json, Router,
    extract::State,
    http::{HeaderValue, Method, header},
    routing::get,
};
use bson::doc;
use tower_http::{
    compression::CompressionLayer,
    cors::CorsLayer,
    limit::RequestBodyLimitLayer,
    services::{ServeDir, ServeFile},
    set_header::SetResponseHeaderLayer,
    trace::TraceLayer,
};

use crate::{error::AppResult, state::AppState};

async fn health(State(st): State<AppState>) -> AppResult<Json<serde_json::Value>> {
    st.db.run_command(doc! { "ping": 1 }).await?;
    Ok(Json(
        serde_json::json!({ "status": "ok", "database": "ok", "version": env!("CARGO_PKG_VERSION") }),
    ))
}

pub fn api() -> Router<AppState> {
    Router::new()
        .route("/health", get(health))
        .merge(docs::router())
        .merge(session::public_router())
        .merge(leads::public_router())
        .merge(session::router())
        .merge(lookups::router())
        .merge(leads::router())
        .merge(bookings::router())
        .merge(events::router())
        .merge(directory::router())
        .merge(related::router())
        .merge(extras::router())
        .merge(filters::router())
        .merge(menus::router())
        .merge(settings::router())
        .merge(reports::router())
        .fallback(|| async { crate::error::AppError::NotFound })
}

/// Largest JSON request body accepted.
pub const JSON_LIMIT: usize = 1024 * 1024;
/// The SPA only loads its own scripts and talks to its own API. Inline styles are needed for React `style` props.
const CSP: &str = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; \
    font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'";

pub fn app(st: AppState) -> Router {
    let mut cors = CorsLayer::new()
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
        ])
        .allow_headers([
            header::CONTENT_TYPE,
            header::HeaderName::from_static(crate::auth::CSRF_HEADER),
        ])
        .allow_credentials(true);
    if let Some(o) = st
        .cfg
        .cors_origin
        .as_deref()
        .and_then(|o| o.parse::<HeaderValue>().ok())
    {
        cors = cors.allow_origin(o);
    }
    let mut r = Router::new().nest("/api/v1", api());
    if let Some(dir) = st.cfg.static_dir.clone() {
        // SPA: real files first, otherwise index.html so client-side routes like /events/1009 load.
        let index = dir.join("index.html");
        r = r.fallback_service(ServeDir::new(dir).fallback(ServeFile::new(index)));
    }
    // JSON bodies are small; only the file upload routes take up to MAX_UPLOAD_MB (see extras::router).
    r.layer(axum::extract::DefaultBodyLimit::max(JSON_LIMIT))
        .layer(RequestBodyLimitLayer::new(
            st.cfg.max_upload_bytes + 64 * 1024,
        ))
        .layer(CompressionLayer::new())
        .layer(SetResponseHeaderLayer::if_not_present(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::if_not_present(
            header::X_FRAME_OPTIONS,
            HeaderValue::from_static("SAMEORIGIN"),
        ))
        .layer(SetResponseHeaderLayer::if_not_present(
            header::CONTENT_SECURITY_POLICY,
            HeaderValue::from_static(CSP),
        ))
        .layer(SetResponseHeaderLayer::if_not_present(
            header::REFERRER_POLICY,
            HeaderValue::from_static("strict-origin-when-cross-origin"),
        ))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(st)
}
