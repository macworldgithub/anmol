//! Tasks, notes, payments, activity log, documents, discussions, notifications, recent views and drafts.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use super::*;
use crate::error::Errors;

/// The kinds of record that notes, tasks, files and the activity log hang off.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Lead,
    Booking,
    Event,
    Contact,
    Account,
    Task,
    User,
    Settings,
}

impl Kind {
    pub fn collection(self) -> &'static str {
        match self {
            Self::Lead => "leads",
            Self::Booking => "bookings",
            Self::Event => "events",
            Self::Contact => "contacts",
            Self::Account => "accounts",
            Self::Task => "tasks",
            Self::User => "users",
            Self::Settings => "settings",
        }
    }
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Lead => "lead",
            Self::Booking => "booking",
            Self::Event => "event",
            Self::Contact => "contact",
            Self::Account => "account",
            Self::Task => "task",
            Self::User => "user",
            Self::Settings => "settings",
        }
    }
    /// Sidebar "Recently Viewed" letter.
    pub fn letter(self) -> &'static str {
        match self {
            Self::Lead => "L",
            Self::Booking => "B",
            Self::Event => "E",
            Self::Contact => "C",
            Self::Account => "A",
            _ => "",
        }
    }
    pub fn parse(s: &str) -> Option<Self> {
        Some(match s.trim_end_matches('s') {
            "lead" => Self::Lead,
            "booking" => Self::Booking,
            "event" => Self::Event,
            "contact" => Self::Contact,
            "account" => Self::Account,
            _ => return None,
        })
    }
}

/* ---------------- Task ---------------- */

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
pub enum Priority {
    High,
    #[default]
    Medium,
    Low,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct TaskFields {
    pub body: String,
    pub due_date: Option<String>,
    pub due_time: Option<String>,
    pub priority: Priority,
    pub assigned_to: Option<i64>,
    /// Event type the task is about (Tasks page filter).
    pub task_type: String,
    pub subject_type: Option<Kind>,
    pub subject_id: Option<i64>,
}

impl TaskFields {
    pub fn validate(&self) -> crate::error::AppResult<()> {
        let mut e = Errors::default();
        e.blank("body", &self.body);
        e.max_len("body", &self.body, 5000);
        if self.due_date.as_deref().is_some_and(|d| !valid_date(d)) {
            e.add("due_date", "is not a valid date");
        }
        if self.due_time.as_deref().is_some_and(|d| !valid_time(d)) {
            e.add("due_time", "is not a valid time");
        }
        if self.subject_type.is_some() != self.subject_id.is_some() {
            e.add("subject_id", "must name both the record type and id");
        }
        e.finish()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Task {
    pub id: i64,
    #[serde(flatten)]
    pub fields: TaskFields,
    #[serde(default, with = "ts::opt")]
    pub completed_at: Option<DateTime<Utc>>,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- Note ---------------- */

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Note {
    pub id: i64,
    pub body: String,
    pub notable_type: Kind,
    pub notable_id: i64,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- Payment ---------------- */

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct PaymentFields {
    pub amount: i64,
    /// Cash, Check, Credit Card, Bank Transfer, Other
    pub payment_method: String,
    pub reference: String,
    pub paid_on: Option<String>,
    pub description: String,
}

impl PaymentFields {
    pub fn validate(&self) -> crate::error::AppResult<()> {
        let mut e = Errors::default();
        if self.amount <= 0 {
            e.add("amount", "must be greater than 0");
        }
        e.blank("payment_method", &self.payment_method);
        if self.paid_on.as_deref().is_some_and(|d| !valid_date(d)) {
            e.add("paid_on", "is not a valid date");
        }
        e.finish()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Payment {
    pub id: i64,
    pub payable_type: Kind,
    pub payable_id: i64,
    #[serde(flatten)]
    pub fields: PaymentFields,
    /// Paid, Pending, Refunded
    pub status: String,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- Activity (Log tab, status history) ---------------- */

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Change {
    pub field: String,
    pub from: serde_json::Value,
    pub to: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Activity {
    pub id: i64,
    pub subject_type: Kind,
    pub subject_id: i64,
    /// created, updated, deleted, status_changed, converted, turned_down, note_added, payment_added, …
    pub action: String,
    /// Human text for the Log tab, e.g. "changed status from Definite to Closed".
    pub summary: String,
    #[serde(default)]
    pub changes: Vec<Change>,
    pub actor_id: Option<i64>,
    pub actor_name: String,
    #[serde(with = "ts")]
    pub created_at: DateTime<Utc>,
}

/* ---------------- Event documents ---------------- */

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EventDocument {
    pub id: i64,
    pub event_id: i64,
    pub template_id: Option<i64>,
    /// Agreement, Event Order, Internal Event Order, Invoice, Kitchen Sheet
    pub name: String,
    pub signed: bool,
    pub versions: i32,
    /// shared with the guest portal
    pub shared: bool,
    #[serde(flatten)]
    pub meta: Meta,
}

/* ---------------- Discussions ---------------- */

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Discussion {
    pub id: i64,
    pub subject: String,
    /// guest or staff
    pub audience: String,
    pub subject_type: Option<Kind>,
    pub subject_id: Option<i64>,
    pub participants: Vec<String>,
    pub starred_by: Vec<i64>,
    pub archived_by: Vec<i64>,
    pub read_by: Vec<i64>,
    /// draft, pending (awaiting approval) or sent
    pub state: String,
    pub automated: bool,
    pub message_count: i32,
    pub last_preview: String,
    #[serde(with = "ts")]
    pub last_message_at: DateTime<Utc>,
    #[serde(flatten)]
    pub meta: Meta,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Message {
    pub id: i64,
    pub discussion_id: i64,
    pub author_id: Option<i64>,
    pub author_name: String,
    pub body: String,
    #[serde(with = "ts")]
    pub created_at: DateTime<Utc>,
}

/* ---------------- Notifications ---------------- */

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Notification {
    pub id: i64,
    pub user_id: i64,
    pub text: String,
    pub link: String,
    pub read: bool,
    #[serde(with = "ts")]
    pub created_at: DateTime<Utc>,
}

/* ---------------- Recently viewed, drafts ---------------- */

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecentView {
    pub user_id: i64,
    pub kind: Kind,
    pub record_id: i64,
    pub name: String,
    #[serde(with = "ts")]
    pub viewed_at: DateTime<Utc>,
}

/// Autosaved form input (the live app's `/draft_recovery`): whatever was typed is kept until the form is saved.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Draft {
    pub user_id: i64,
    /// Form key, e.g. `/events/new` or `/leads/809/edit`.
    pub key: String,
    pub data: serde_json::Value,
    #[serde(with = "ts")]
    pub updated_at: DateTime<Utc>,
}
