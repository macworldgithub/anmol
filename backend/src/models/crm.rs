//! Leads, bookings, events, contacts and accounts.

use serde::{Deserialize, Serialize};

use super::*;
use crate::error::Errors;

/* ---------------- Lead ---------------- */

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum LeadStatus {
    /// "Not Converted" view
    #[default]
    Open,
    ConvertedContact,
    ConvertedBooking,
    TurnedDown,
}

/// What a user (or the public lead form) can edit on a lead.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct LeadFields {
    pub first_name: String,
    pub last_name: String,
    pub company: String,
    pub email_address: String,
    pub email_opt_in: bool,
    pub phone_number: String,
    pub phone_number_extension: String,
    pub location_id: Option<i64>,
    pub event_style: EventStyle,
    pub event_date: Option<String>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    /// "Nature of Event"
    pub event_description: String,
    pub guest_count: Option<i32>,
    pub offsite_address: Option<Address>,
    pub delivery_instructions: String,
    pub selected_lead_sources: Vec<SelectedLeadSource>,
    pub referral_source_id: Option<i64>,
    pub referral_source_other: String,
    pub owned_by: Option<i64>,
    pub managing_user_ids: Vec<i64>,
    pub contact_preference: String,
    pub additional_information: String,
}

impl LeadFields {
    pub fn validate(&self) -> crate::error::AppResult<()> {
        let mut e = Errors::default();
        e.blank("first_name", &self.first_name);
        e.blank("last_name", &self.last_name);
        e.blank("email_address", &self.email_address);
        if !self.email_address.trim().is_empty() && !looks_like_email(&self.email_address) {
            e.add("email_address", "is invalid");
        }
        for (f, v) in [
            ("first_name", &self.first_name),
            ("last_name", &self.last_name),
            ("company", &self.company),
        ] {
            e.max_len(f, v, 255);
        }
        e.max_len(
            "additional_information",
            &self.additional_information,
            20_000,
        );
        check_date_times(
            &mut e,
            self.event_date.as_deref(),
            self.start_time.as_deref(),
            self.end_time.as_deref(),
        );
        if self.guest_count.is_some_and(|g| g < 0) {
            e.add("guest_count", "must be greater than or equal to 0");
        }
        e.finish()
    }
    pub fn name(&self) -> String {
        format!("{} {}", self.first_name.trim(), self.last_name.trim())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Lead {
    pub id: i64,
    #[serde(flatten)]
    pub fields: LeadFields,
    pub status: LeadStatus,
    #[serde(default)]
    pub lead_form_id: Option<i64>,
    #[serde(with = "ts")]
    pub submitted_at: chrono::DateTime<chrono::Utc>,
    #[serde(default)]
    pub turned_down_reason: String,
    #[serde(default)]
    pub converted_contact_id: Option<i64>,
    #[serde(default)]
    pub converted_booking_id: Option<i64>,
    #[serde(default)]
    pub converted_event_id: Option<i64>,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- Booking ---------------- */

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct BookingFields {
    pub name: String,
    pub status: Status,
    pub location_id: Option<i64>,
    pub account_id: Option<i64>,
    pub contact_id: Option<i64>,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub owned_by: Option<i64>,
    pub managing_user_ids: Vec<i64>,
    pub selected_lead_sources: Vec<SelectedLeadSource>,
    /// Booking-level deposit (the event deposits are added on top in the financial totals).
    pub booking_deposit: i64,
    pub description: String,
    pub custom_field_values: Vec<CustomFieldValue>,
}

impl BookingFields {
    pub fn validate(&self) -> crate::error::AppResult<()> {
        let mut e = Errors::default();
        e.blank("name", &self.name);
        e.max_len("name", &self.name, 255);
        for (f, v) in [
            ("start_date", &self.start_date),
            ("end_date", &self.end_date),
        ] {
            if v.as_deref().is_some_and(|d| !valid_date(d)) {
                e.add(f, "is not a valid date");
            }
        }
        if let (Some(a), Some(b)) = (&self.start_date, &self.end_date)
            && b < a
        {
            e.add("end_date", "must be on or after the start date");
        }
        if self.booking_deposit < 0 {
            e.add("booking_deposit", "must be greater than or equal to 0");
        }
        e.finish()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Booking {
    pub id: i64,
    #[serde(flatten)]
    pub fields: BookingFields,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- Event ---------------- */

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct EventFields {
    pub name: String,
    pub booking_id: Option<i64>,
    pub location_id: Option<i64>,
    pub event_date: String,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub setup_time: Option<String>,
    pub teardown_time: Option<String>,
    pub status: Status,
    pub lost_reason_id: Option<i64>,
    pub lost_reason_details: String,
    pub event_style: EventStyle,
    /// "Area(s)": the rooms held for this event.
    pub room_ids: Vec<i64>,
    pub offsite_venue_id: Option<i64>,
    pub offsite_address: Option<Address>,
    pub delivery_instructions: String,
    pub contact_ids: Vec<i64>,
    pub guest_count: Option<i32>,
    pub guaranteed_guest_count: Option<i32>,
    pub meal_ids: Vec<i64>,
    pub event_type_id: Option<i64>,
    pub setup_type_id: Option<i64>,
    pub owned_by: Option<i64>,
    pub managing_user_ids: Vec<i64>,
    pub selected_lead_sources: Vec<SelectedLeadSource>,
    pub lead_id: Option<i64>,
    pub ticketed_event: bool,
    pub food_and_beverage_min: i64,
    pub rental_fee: i64,
    pub deposit_amount: i64,
    pub actual_amount: i64,
    pub grand_total: i64,
    pub amount_due: i64,
    pub price_per_person: i64,
    /// Check, Cash, Credit
    pub payment_type: String,
    pub custom_field_values: Vec<CustomFieldValue>,
    /// "Additional Information"
    pub description: String,
    pub is_public: bool,
}

impl EventFields {
    pub fn validate(&self) -> crate::error::AppResult<()> {
        self.errors().finish()
    }
    /// The field errors `validate` reports, for callers that add their own checks.
    pub fn errors(&self) -> Errors {
        let mut e = Errors::default();
        e.blank("name", &self.name);
        e.max_len("name", &self.name, 255);
        e.blank("event_date", &self.event_date);
        check_date_times(
            &mut e,
            Some(&self.event_date)
                .filter(|d| !d.is_empty())
                .map(|s| s.as_str()),
            self.start_time.as_deref(),
            self.end_time.as_deref(),
        );
        for (f, v) in [
            ("setup_time", &self.setup_time),
            ("teardown_time", &self.teardown_time),
        ] {
            if v.as_deref().is_some_and(|t| !valid_time(t)) {
                e.add(f, "is not a valid time");
            }
        }
        for (f, v) in [
            ("guest_count", self.guest_count),
            ("guaranteed_guest_count", self.guaranteed_guest_count),
        ] {
            if v.is_some_and(|g| g < 0) {
                e.add(f, "must be greater than or equal to 0");
            }
        }
        for (f, v) in [
            ("food_and_beverage_min", self.food_and_beverage_min),
            ("rental_fee", self.rental_fee),
            ("deposit_amount", self.deposit_amount),
            ("actual_amount", self.actual_amount),
            ("grand_total", self.grand_total),
            ("price_per_person", self.price_per_person),
        ] {
            if v < 0 {
                e.add(f, "must be greater than or equal to 0");
            }
        }
        if self.status == Status::Pending {
            e.add("status", "is not included in the list");
        }
        // The live form asks for a reason when an event is marked Lost.
        if self.status == Status::Lost && self.lost_reason_id.is_none() {
            e.add("lost_reason_id", "can't be blank");
        }
        e
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Event {
    pub id: i64,
    #[serde(flatten)]
    pub fields: EventFields,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- Contact ---------------- */

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct ContactFields {
    pub first_name: String,
    pub last_name: String,
    pub title: String,
    pub account_id: Option<i64>,
    /// "Is Primary Contact for Account?"
    pub primary: bool,
    /// Owner, Decision maker
    pub contact_type: String,
    pub phone_numbers: Vec<PhoneNumber>,
    pub email_addresses: Vec<EmailAddress>,
    pub email_opt_in: bool,
    pub websites: Vec<Website>,
    pub addresses: Vec<Address>,
    pub twitter_account: String,
    pub facebook_account: String,
    pub instagram_account: String,
    pub linkedin_account: String,
    pub lead_source: String,
    pub owned_by: Option<i64>,
    pub managing_user_ids: Vec<i64>,
    pub description: String,
    pub custom_field_values: Vec<CustomFieldValue>,
}

impl ContactFields {
    pub fn validate(&self) -> crate::error::AppResult<()> {
        let mut e = Errors::default();
        if self.first_name.trim().is_empty() && self.last_name.trim().is_empty() {
            e.add("first_name", "can't be blank");
        }
        for (f, v) in [
            ("first_name", &self.first_name),
            ("last_name", &self.last_name),
            ("title", &self.title),
        ] {
            e.max_len(f, v, 255);
        }
        for (i, m) in self.email_addresses.iter().enumerate() {
            if !m.address.trim().is_empty() && !looks_like_email(&m.address) {
                e.add(&format!("email_addresses.{i}.address"), "is invalid");
            }
        }
        e.finish()
    }
    pub fn name(&self) -> String {
        format!("{} {}", self.first_name.trim(), self.last_name.trim())
            .trim()
            .to_string()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Contact {
    pub id: i64,
    #[serde(flatten)]
    pub fields: ContactFields,
    #[serde(default)]
    pub starred: bool,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- Account ---------------- */

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct AccountFields {
    pub name: String,
    pub phone_numbers: Vec<PhoneNumber>,
    pub websites: Vec<Website>,
    pub addresses: Vec<Address>,
    pub market_segment: String,
    pub lead_source: String,
    pub owned_by: Option<i64>,
    pub managing_user_ids: Vec<i64>,
    pub description: String,
    pub custom_field_values: Vec<CustomFieldValue>,
}

impl AccountFields {
    pub fn validate(&self) -> crate::error::AppResult<()> {
        let mut e = Errors::default();
        e.blank("name", &self.name);
        e.max_len("name", &self.name, 255);
        e.finish()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Account {
    pub id: i64,
    #[serde(flatten)]
    pub fields: AccountFields,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- helpers ---------------- */

pub fn looks_like_email(s: &str) -> bool {
    static RE: once_cell::sync::Lazy<regex::Regex> =
        once_cell::sync::Lazy::new(|| regex::Regex::new(r"^[^@\s]+@[^@\s]+\.[^@\s]+$").unwrap());
    RE.is_match(s.trim())
}

fn check_date_times(e: &mut Errors, date: Option<&str>, start: Option<&str>, end: Option<&str>) {
    if date.is_some_and(|d| !valid_date(d)) {
        e.add("event_date", "is not a valid date");
    }
    if start.is_some_and(|t| !valid_time(t)) {
        e.add("start_time", "is not a valid time");
    }
    if end.is_some_and(|t| !valid_time(t)) {
        e.add("end_time", "is not a valid time");
    }
}
