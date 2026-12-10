//! Records stored in MongoDB. JSON field names follow the live app's form names (`guest_count`,
//! `email_address`, `owned_by`, …). Money is integer cents. Dates are `YYYY-MM-DD`, times `HH:MM` (venue time),
//! timestamps RFC 3339 UTC with milliseconds (so they also sort as strings).

pub mod crm;
pub mod settings;
pub mod work;

pub use crm::*;
pub use settings::*;
pub use work::*;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// Fixed-width timestamps: `2026-12-08T16:44:00.000Z`.
pub mod ts {
    use chrono::{DateTime, Utc};
    use serde::{Deserialize, Deserializer, Serializer};
    const FMT: &str = "%Y-%m-%dT%H:%M:%S%.3fZ";
    pub fn serialize<S: Serializer>(d: &DateTime<Utc>, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(&d.format(FMT).to_string())
    }
    pub fn deserialize<'de, D: Deserializer<'de>>(d: D) -> Result<DateTime<Utc>, D::Error> {
        let s = String::deserialize(d)?;
        DateTime::parse_from_rfc3339(&s)
            .map(|d| d.with_timezone(&Utc))
            .map_err(serde::de::Error::custom)
    }
    pub mod opt {
        use super::*;
        pub fn serialize<S: Serializer>(
            d: &Option<DateTime<Utc>>,
            s: S,
        ) -> Result<S::Ok, S::Error> {
            match d {
                Some(d) => super::serialize(d, s),
                None => s.serialize_none(),
            }
        }
        pub fn deserialize<'de, D: Deserializer<'de>>(
            d: D,
        ) -> Result<Option<DateTime<Utc>>, D::Error> {
            let s: Option<String> = Option::deserialize(d)?;
            s.filter(|s| !s.is_empty())
                .map(|s| {
                    DateTime::parse_from_rfc3339(&s)
                        .map(|d| d.with_timezone(&Utc))
                        .map_err(serde::de::Error::custom)
                })
                .transpose()
        }
    }
    pub fn now_string() -> String {
        Utc::now().format(FMT).to_string()
    }
}

/// Bookkeeping fields every record carries.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Meta {
    #[serde(with = "ts")]
    pub created_at: DateTime<Utc>,
    #[serde(with = "ts")]
    pub updated_at: DateTime<Utc>,
    #[serde(default)]
    pub created_by: Option<i64>,
    #[serde(default)]
    pub updated_by: Option<i64>,
    #[serde(default, with = "ts::opt")]
    pub deleted_at: Option<DateTime<Utc>>,
}

impl Meta {
    pub fn new(by: Option<i64>) -> Self {
        let now = Utc::now();
        Self {
            created_at: now,
            updated_at: now,
            created_by: by,
            updated_by: by,
            deleted_at: None,
        }
    }
    pub fn touch(&mut self, by: Option<i64>) {
        self.updated_at = Utc::now();
        self.updated_by = by;
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct PhoneNumber {
    pub number: String,
    pub extension: String,
    /// Main, Mobile, Fax, Work, Home, Pager, Skype
    pub phone_number_type: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct EmailAddress {
    pub address: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Website {
    pub url: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Address {
    pub address1: String,
    pub address2: String,
    pub city: String,
    pub state: String,
    pub zip_code: String,
    pub country: String,
    /// Main, Work, Home, Other
    pub address_type: String,
}

impl Address {
    pub fn is_empty(&self) -> bool {
        [
            &self.address1,
            &self.address2,
            &self.city,
            &self.state,
            &self.zip_code,
        ]
        .iter()
        .all(|s| s.trim().is_empty())
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct SelectedLeadSource {
    pub lead_source_id: Option<i64>,
    pub lead_source_other: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct CustomFieldValue {
    pub custom_field_id: i64,
    /// Text, number, date or a list (multi-selects).
    pub value: serde_json::Value,
}

/// Event and booking status, in the order the live forms show it. Leads use `pending`.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Pending,
    #[default]
    Prospect,
    Tentative,
    Definite,
    Closed,
    Lost,
    Waitlist,
}

impl Status {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Pending => "pending",
            Self::Prospect => "prospect",
            Self::Tentative => "tentative",
            Self::Definite => "definite",
            Self::Closed => "closed",
            Self::Lost => "lost",
            Self::Waitlist => "waitlist",
        }
    }
    pub fn label(self) -> &'static str {
        match self {
            Self::Pending => "Pending",
            Self::Prospect => "Prospect",
            Self::Tentative => "Tentative",
            Self::Definite => "Definite",
            Self::Closed => "Closed",
            Self::Lost => "Lost",
            Self::Waitlist => "Waitlist",
        }
    }
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum EventStyle {
    #[default]
    Onpremise,
    Largeparty,
    Catering,
    Pickup,
    Dropoff,
}

impl EventStyle {
    pub fn label(self) -> &'static str {
        match self {
            Self::Onpremise => "On-Premise Event",
            Self::Largeparty => "Large Party Reservation",
            Self::Catering => "Full-Service Catering",
            Self::Pickup => "Pick-Up Catering",
            Self::Dropoff => "Drop-Off Catering",
        }
    }
    /// Pick-up and drop-off events have one time (no end time) and an offsite address.
    pub fn is_offsite(self) -> bool {
        matches!(self, Self::Pickup | Self::Dropoff | Self::Catering)
    }
}

/// `YYYY-MM-DD`
pub fn valid_date(s: &str) -> bool {
    chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok()
}
/// `HH:MM`, 24 hour
pub fn valid_time(s: &str) -> bool {
    chrono::NaiveTime::parse_from_str(s, "%H:%M").is_ok()
}
