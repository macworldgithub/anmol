use std::sync::Arc;

use mongodb::Database;

use crate::config::Config;

#[derive(Clone)]
pub struct AppState {
    pub db: Database,
    pub cfg: Arc<Config>,
}

impl AppState {
    /// Today's date at the venue (`YYYY-MM-DD`). `TODAY` overrides it, so demos and tests stay stable.
    pub fn today(&self) -> String {
        if let Ok(t) = std::env::var("TODAY")
            && crate::models::valid_date(&t)
        {
            return t;
        }
        chrono::Utc::now()
            .with_timezone(&self.cfg.venue_tz)
            .format("%Y-%m-%d")
            .to_string()
    }

    /// The venue-local calendar day of a UTC timestamp.
    pub fn local_date(&self, t: chrono::DateTime<chrono::Utc>) -> chrono::NaiveDate {
        t.with_timezone(&self.cfg.venue_tz).date_naive()
    }

    /// UTC timestamp strings bounding a venue-local day: `[start, end)`. They compare correctly with stored timestamps.
    pub fn day_bounds(&self, d: chrono::NaiveDate) -> (String, String) {
        use chrono::TimeZone;
        let at = |d: chrono::NaiveDate| {
            let local = d.and_hms_opt(0, 0, 0).expect("midnight");
            let utc = self
                .cfg
                .venue_tz
                .from_local_datetime(&local)
                .earliest()
                .map(|t| t.with_timezone(&chrono::Utc))
                .unwrap_or_else(|| local.and_utc());
            utc.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string()
        };
        (at(d), at(d + chrono::Duration::days(1)))
    }
}
