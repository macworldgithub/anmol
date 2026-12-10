//! Users, locations, rooms, picklists, lead forms and other venue settings.

use serde::{Deserialize, Serialize};

use super::*;

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
pub enum Role {
    Admin,
    #[serde(rename = "Junior Admin")]
    JuniorAdmin,
    Marketing,
    #[default]
    #[serde(rename = "Sales Team")]
    SalesTeam,
    #[serde(rename = "Event Leads")]
    EventLeads,
}

impl Role {
    pub fn is_admin(self) -> bool {
        matches!(self, Self::Admin)
    }
    /// The reference user (Sales Team) may not edit contacts or accounts; the live app redirects with a flash.
    pub fn can_edit_directory(self) -> bool {
        matches!(self, Self::Admin | Self::JuniorAdmin)
    }
    pub fn can_manage_settings(self) -> bool {
        matches!(self, Self::Admin | Self::JuniorAdmin)
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Preferences {
    /// light, dark, system
    pub dark_mode_setting: String,
    pub calendar_month_view_event_title: String,
    pub calendar_timeline_views_event_title: String,
    pub cc_self_for_discussions: bool,
    pub include_email_body_in_response: bool,
    pub event_parts: Vec<String>,
    pub booking_parts: Vec<String>,
    pub lead_parts: Vec<String>,
    pub email_signature: String,
    pub out_of_office: bool,
    pub out_of_office_message: String,
    pub digest_emails: Vec<String>,
    /// In-app notification types the user wants (My Profile > Notifications).
    pub notify: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct UserFields {
    pub first_name: String,
    pub last_name: String,
    pub title: String,
    pub email: String,
    pub alternate_emails: Vec<EmailAddress>,
    pub phone_numbers: Vec<PhoneNumber>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct User {
    pub id: i64,
    #[serde(flatten)]
    pub fields: UserFields,
    pub role: Role,
    #[serde(default)]
    pub location_ids: Vec<i64>,
    #[serde(default)]
    pub preferences: Preferences,
    #[serde(default)]
    pub avatar_file_id: Option<i64>,
    /// Pink avatar colour in the top bar.
    #[serde(default)]
    pub avatar_color: String,
    pub active: bool,
    #[serde(flatten)]
    pub meta: Meta,
}

impl User {
    pub fn name(&self) -> String {
        format!("{} {}", self.fields.first_name, self.fields.last_name)
            .trim()
            .to_string()
    }
    pub fn initials(&self) -> String {
        self.name()
            .split_whitespace()
            .filter_map(|p| p.chars().next())
            .take(2)
            .collect::<String>()
            .to_uppercase()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Location {
    pub id: i64,
    pub name: String,
    pub company: String,
    #[serde(default)]
    pub address: Address,
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub time_zone: String,
    #[serde(flatten)]
    pub meta: Meta,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Room {
    pub id: i64,
    pub location_id: i64,
    pub name: String,
    #[serde(default)]
    pub capacity: Option<i32>,
    pub position: i32,
    /// Hidden from the event form's Area(s) list (pick-up / drop-off / full-service pseudo areas).
    #[serde(default)]
    pub pseudo: bool,
    #[serde(flatten)]
    pub meta: Meta,
}

/// One option in a venue picklist: event types, setup types, meal periods, lead sources, referral sources,
/// lost reasons, deposit types, contact types, market segments and style-of-service values.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PicklistItem {
    pub id: i64,
    pub kind: String,
    pub name: String,
    pub position: i32,
    #[serde(default)]
    pub group: String,
    pub active: bool,
    #[serde(flatten)]
    pub meta: Meta,
}

pub const PICKLIST_KINDS: &[&str] = &[
    "event_type",
    "setup_type",
    "meal_period",
    "lead_source",
    "referral_source",
    "lost_reason",
    "deposit_type",
    "contact_type",
    "market_segment",
    "service_style",
    "task_type",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LeadForm {
    pub id: i64,
    pub name: String,
    pub location_id: i64,
    /// Public key used by the embeddable form (`POST /api/v1/lead_forms/:public_key/submit`).
    pub public_key: String,
    pub active: bool,
    /// Owners assigned in turn ("round robin").
    #[serde(default)]
    pub round_robin_user_ids: Vec<i64>,
    #[serde(default)]
    pub next_owner_index: i64,
    #[serde(flatten)]
    pub meta: Meta,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomField {
    pub id: i64,
    /// lead, event, booking, account, contact, location
    pub record_type: String,
    pub category_id: Option<i64>,
    pub name: String,
    /// text, textarea, date, time, number, currency, select, multi_select, checkbox
    pub field_type: String,
    #[serde(default)]
    pub options: Vec<String>,
    pub position: i32,
    pub retired: bool,
    #[serde(flatten)]
    pub meta: Meta,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomFieldCategory {
    pub id: i64,
    pub record_type: String,
    pub name: String,
    pub position: i32,
    #[serde(flatten)]
    pub meta: Meta,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Holiday {
    pub date: String,
    pub name: String,
}
