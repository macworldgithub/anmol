//! Runtime configuration, read from the environment (and `.env` in development).

use std::{env, path::PathBuf};

#[derive(Clone, Debug)]
pub struct Config {
    pub mongodb_uri: String,
    pub db_name: String,
    pub host: String,
    pub port: u16,
    /// Built front end (`app/dist`). When set, the API also serves the SPA.
    pub static_dir: Option<PathBuf>,
    /// Send the session cookie with `Secure` (turn on behind HTTPS).
    pub cookie_secure: bool,
    /// Extra allowed CORS origin for development (Vite on :5173 uses the proxy, so this is usually empty).
    pub cors_origin: Option<String>,
    /// Session lifetime in hours.
    pub session_hours: i64,
    /// Largest accepted upload, in bytes.
    pub max_upload_bytes: usize,
    /// Venue time zone (IANA name), used for "today" and for grouping timestamps by day.
    pub venue_tz: chrono_tz::Tz,
}

impl Config {
    pub fn from_env() -> Self {
        let get = |k: &str| env::var(k).ok().filter(|v| !v.trim().is_empty());
        Self {
            mongodb_uri: get("MONGODB_URI").unwrap_or_else(|| "mongodb://127.0.0.1:27017".into()),
            db_name: get("MONGODB_DB").unwrap_or_else(|| "eventdesk".into()),
            host: get("HOST").unwrap_or_else(|| "127.0.0.1".into()),
            port: get("PORT").and_then(|p| p.parse().ok()).unwrap_or(8080),
            static_dir: get("STATIC_DIR").map(PathBuf::from),
            cookie_secure: get("COOKIE_SECURE")
                .is_some_and(|v| v == "1" || v.eq_ignore_ascii_case("true")),
            cors_origin: get("CORS_ORIGIN"),
            session_hours: get("SESSION_HOURS")
                .and_then(|p| p.parse().ok())
                .unwrap_or(24 * 14),
            max_upload_bytes: get("MAX_UPLOAD_MB")
                .and_then(|p| p.parse::<usize>().ok())
                .unwrap_or(25)
                * 1024
                * 1024,
            venue_tz: get("VENUE_TZ")
                .and_then(|t| t.parse().ok())
                .unwrap_or(chrono_tz::America::Chicago),
        }
    }
}
