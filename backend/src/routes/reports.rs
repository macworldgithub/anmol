//! Reports and exports: run a report for a date range, download CSV, and keep saved reports per user.

use axum::{
    Json, Router,
    extract::{Path, State},
    http::{StatusCode, header},
    response::{IntoResponse, Response},
    routing::{delete, get},
};
use axum_extra::extract::Query;
use bson::{Document, doc};
use serde::{Deserialize, Serialize};

use super::common::*;
use crate::{
    auth::CurrentUser,
    db::{find_all, next_id},
    error::{AppError, AppResult, Errors},
    models::*,
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/reports/run/{report}", get(run))
        .route("/reports/saved", get(list_saved).post(save))
        .route("/reports/saved/{id}", delete(delete_saved))
        .route("/exports/{what}", get(export))
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SavedReport {
    pub id: i64,
    pub user_id: i64,
    pub report: String,
    pub name: String,
    /// none, daily, weekly, monthly (stored only: no emails are sent)
    pub schedule: String,
    pub params: serde_json::Value,
    #[serde(flatten)]
    pub meta: Meta,
}

const REPORTS: &[&str] = &[
    "events",
    "bookings",
    "payments",
    "event_payments",
    "booking_payments",
    "leads_by_source",
    "leads",
    "accounts",
    "contacts",
];

#[derive(Serialize)]
struct Table {
    report: String,
    columns: Vec<&'static str>,
    rows: Vec<Vec<serde_json::Value>>,
    totals: serde_json::Value,
}

fn dollars(c: i64) -> serde_json::Value {
    serde_json::json!(super::related::money(c))
}

async fn build(st: &AppState, report: &str, q: &ListQuery) -> AppResult<Table> {
    let mut range = doc! {};
    q.date_range(&mut range, "d")?;
    let r = range.get_document("d").ok().cloned();
    let with = |field: &str| {
        let mut f = doc! { "deleted_at": null };
        if let Some(r) = &r {
            f.insert(field, r.clone());
        }
        f
    };
    Ok(match report {
        "events" => {
            let mut f = with("event_date");
            q.statuses(&mut f);
            q.styles(&mut f);
            q.owners(&mut f);
            let evs: Vec<Event> = find_all(
                &st.db,
                "events",
                f,
                doc! { "event_date": 1, "start_time": 1 },
            )
            .await?;
            let v = super::events::views(st, evs).await?;
            let total: i64 = v.iter().map(|e| e.event.fields.actual_amount).sum();
            Table {
                report: report.into(),
                columns: vec![
                    "Event",
                    "Date",
                    "Start",
                    "Status",
                    "Style",
                    "Contact",
                    "Account",
                    "Guests",
                    "Actual",
                    "Grand Total",
                    "Owner",
                ],
                rows: v
                    .iter()
                    .map(|e| {
                        let f = &e.event.fields;
                        vec![
                            f.name.clone().into(),
                            f.event_date.clone().into(),
                            f.start_time.clone().unwrap_or_default().into(),
                            f.status.label().into(),
                            f.event_style.label().into(),
                            e.contact
                                .as_ref()
                                .map(|c| c.name.clone())
                                .unwrap_or_default()
                                .into(),
                            e.account
                                .as_ref()
                                .map(|c| c.name.clone())
                                .unwrap_or_default()
                                .into(),
                            f.guest_count
                                .map(serde_json::Value::from)
                                .unwrap_or(serde_json::Value::Null),
                            dollars(f.actual_amount),
                            dollars(f.grand_total),
                            e.owner
                                .as_ref()
                                .map(|c| c.name.clone())
                                .unwrap_or_default()
                                .into(),
                        ]
                    })
                    .collect(),
                totals: serde_json::json!({ "count": v.len(), "actual": dollars(total) }),
            }
        }
        "bookings" => {
            let mut f = with("start_date");
            q.statuses(&mut f);
            q.owners(&mut f);
            let bs: Vec<Booking> =
                find_all(&st.db, "bookings", f, doc! { "start_date": 1 }).await?;
            let v = super::bookings::views(st, bs).await?;
            Table {
                report: report.into(),
                columns: vec![
                    "Booking",
                    "Start",
                    "End",
                    "Status",
                    "Account",
                    "Contact",
                    "Events",
                    "Actual",
                    "Grand Total",
                    "Deposit",
                ],
                rows: v
                    .iter()
                    .map(|b| {
                        let f = &b.booking.fields;
                        vec![
                            f.name.clone().into(),
                            f.start_date.clone().unwrap_or_default().into(),
                            f.end_date.clone().unwrap_or_default().into(),
                            f.status.label().into(),
                            b.account
                                .as_ref()
                                .map(|c| c.name.clone())
                                .unwrap_or_default()
                                .into(),
                            b.contact
                                .as_ref()
                                .map(|c| c.name.clone())
                                .unwrap_or_default()
                                .into(),
                            b.events.len().into(),
                            dollars(b.totals.total_actual_amount),
                            dollars(b.totals.grand_total),
                            dollars(b.totals.total_deposit),
                        ]
                    })
                    .collect(),
                totals: serde_json::json!({ "count": v.len(), "actual": dollars(v.iter().map(|b| b.totals.total_actual_amount).sum()) }),
            }
        }
        "payments" => {
            let ps: Vec<Payment> =
                find_all(&st.db, "payments", with("paid_on"), doc! { "paid_on": 1 }).await?;
            Table {
                report: report.into(),
                columns: vec![
                    "Paid On",
                    "Record",
                    "Method",
                    "Reference",
                    "Amount",
                    "Status",
                ],
                rows: ps
                    .iter()
                    .map(|p| {
                        vec![
                            p.fields.paid_on.clone().unwrap_or_default().into(),
                            format!("{} #{}", p.payable_type.as_str(), p.payable_id).into(),
                            p.fields.payment_method.clone().into(),
                            p.fields.reference.clone().into(),
                            dollars(p.fields.amount),
                            p.status.clone().into(),
                        ]
                    })
                    .collect(),
                totals: serde_json::json!({ "count": ps.len(), "amount": dollars(ps.iter().map(|p| p.fields.amount).sum()) }),
            }
        }
        // Balances per event or per booking: total, paid, outstanding. `view` = outstanding (something still owed),
        // overdue (owed and the date has passed), paid (nothing owed and something paid) or all.
        "event_payments" | "booking_payments" => {
            let view = q.view.as_deref().unwrap_or("all");
            if !["all", "outstanding", "overdue", "paid"].contains(&view) {
                return Err(AppError::BadRequest(format!("Unknown view: {view}")));
            }
            let today = st.today();
            let mut evf = with("event_date");
            evf.insert("status", doc! { "$ne": "lost" });
            let evs: Vec<Event> = if report == "event_payments" {
                find_all(&st.db, "events", evf, doc! { "event_date": 1, "id": 1 }).await?
            } else {
                find_all(
                    &st.db,
                    "events",
                    doc! { "deleted_at": null, "status": { "$ne": "lost" } },
                    doc! {},
                )
                .await?
            };
            let ps: Vec<Payment> =
                find_all(&st.db, "payments", doc! { "deleted_at": null }, doc! {}).await?;
            let paid_on = |kind: Kind, id: i64| -> i64 {
                ps.iter()
                    .filter(|p| p.payable_type == kind && p.payable_id == id)
                    .map(|p| p.fields.amount)
                    .sum()
            };
            // (name, date, status, total, paid, link)
            let mut lines: Vec<(String, String, String, i64, i64, String)> = vec![];
            if report == "event_payments" {
                for e in &evs {
                    let paid = paid_on(Kind::Event, e.id);
                    lines.push((
                        e.fields.name.clone(),
                        e.fields.event_date.clone(),
                        format!("{:?}", e.fields.status),
                        e.fields.grand_total,
                        paid,
                        format!("/events/{}", e.id),
                    ));
                }
            } else {
                let bs: Vec<Booking> = find_all(
                    &st.db,
                    "bookings",
                    with("start_date"),
                    doc! { "start_date": 1, "id": 1 },
                )
                .await?;
                for b in &bs {
                    let mine: Vec<&Event> = evs
                        .iter()
                        .filter(|e| e.fields.booking_id == Some(b.id))
                        .collect();
                    let total: i64 = mine.iter().map(|e| e.fields.grand_total).sum();
                    let paid = paid_on(Kind::Booking, b.id)
                        + mine.iter().map(|e| paid_on(Kind::Event, e.id)).sum::<i64>();
                    lines.push((
                        b.fields.name.clone(),
                        b.fields.start_date.clone().unwrap_or_default(),
                        format!("{:?}", b.fields.status),
                        total,
                        paid,
                        format!("/bookings/{}", b.id),
                    ));
                }
            }
            lines.retain(|(_, date, _, total, paid, _)| {
                let owed = total - paid;
                match view {
                    "outstanding" => owed > 0,
                    "overdue" => owed > 0 && !date.is_empty() && date.as_str() < today.as_str(),
                    "paid" => owed <= 0 && *paid > 0,
                    _ => true,
                }
            });
            let (t, p) = (
                lines.iter().map(|l| l.3).sum::<i64>(),
                lines.iter().map(|l| l.4).sum::<i64>(),
            );
            Table {
                report: report.into(),
                columns: vec![
                    if report == "event_payments" {
                        "Event"
                    } else {
                        "Booking"
                    },
                    "Date",
                    "Status",
                    "Grand Total",
                    "Paid",
                    "Outstanding",
                ],
                rows: lines
                    .iter()
                    .map(|(name, date, status, total, paid, _)| {
                        vec![
                            name.clone().into(),
                            date.clone().into(),
                            status.clone().into(),
                            dollars(*total),
                            dollars(*paid),
                            dollars((total - paid).max(0)),
                        ]
                    })
                    .collect(),
                totals: serde_json::json!({ "count": lines.len(), "grand_total": dollars(t), "paid": dollars(p), "outstanding": dollars(lines.iter().map(|l| (l.3 - l.4).max(0)).sum()) }),
            }
        }
        "leads" | "leads_by_source" => {
            let mut f = doc! { "deleted_at": null };
            if let Some(r) = &r {
                let day = |k: &str| {
                    r.get_str(k)
                        .ok()
                        .and_then(|d| chrono::NaiveDate::parse_from_str(d, "%Y-%m-%d").ok())
                };
                let mut sub = Document::new();
                if let Some(d) = day("$gte") {
                    sub.insert("$gte", st.day_bounds(d).0);
                }
                if let Some(d) = day("$lte") {
                    sub.insert("$lt", st.day_bounds(d).1);
                }
                f.insert("submitted_at", sub);
            }
            let ls: Vec<Lead> = find_all(&st.db, "leads", f, doc! { "submitted_at": -1 }).await?;
            let picks: Vec<PicklistItem> =
                find_all(&st.db, "picklists", doc! { "kind": "lead_source" }, doc! {}).await?;
            let source = |l: &Lead| {
                l.fields
                    .selected_lead_sources
                    .first()
                    .map(|s| {
                        s.lead_source_id
                            .and_then(|id| {
                                picks.iter().find(|p| p.id == id).map(|p| p.name.clone())
                            })
                            .unwrap_or_else(|| s.lead_source_other.clone())
                    })
                    .unwrap_or_else(|| "No Lead Source".into())
            };
            if report == "leads" {
                Table {
                    report: report.into(),
                    columns: vec![
                        "Name",
                        "Email",
                        "Phone",
                        "Event Date",
                        "Guests",
                        "Source",
                        "Status",
                        "Submitted",
                    ],
                    rows: ls
                        .iter()
                        .map(|l| {
                            vec![
                                l.fields.name().into(),
                                l.fields.email_address.clone().into(),
                                l.fields.phone_number.clone().into(),
                                l.fields.event_date.clone().unwrap_or_default().into(),
                                l.fields
                                    .guest_count
                                    .map(serde_json::Value::from)
                                    .unwrap_or(serde_json::Value::Null),
                                source(l).into(),
                                serde_json::to_value(l.status).unwrap_or_default(),
                                st.local_date(l.submitted_at).to_string().into(),
                            ]
                        })
                        .collect(),
                    totals: serde_json::json!({ "count": ls.len() }),
                }
            } else {
                let mut counts: std::collections::BTreeMap<String, (i64, i64)> = Default::default();
                for l in &ls {
                    let e = counts.entry(source(l)).or_default();
                    e.0 += 1;
                    if matches!(
                        l.status,
                        LeadStatus::ConvertedBooking | LeadStatus::ConvertedContact
                    ) {
                        e.1 += 1;
                    }
                }
                Table {
                    report: report.into(),
                    columns: vec!["Lead Source", "Leads", "Converted", "Conversion Rate"],
                    rows: counts
                        .iter()
                        .map(|(k, (n, c))| {
                            vec![
                                k.clone().into(),
                                (*n).into(),
                                (*c).into(),
                                format!("{:.0}%", *c as f64 * 100.0 / (*n).max(1) as f64).into(),
                            ]
                        })
                        .collect(),
                    totals: serde_json::json!({ "count": ls.len() }),
                }
            }
        }
        "contacts" => {
            let cs: Vec<Contact> = find_all(
                &st.db,
                "contacts",
                doc! { "deleted_at": null },
                doc! { "last_name": 1, "first_name": 1 },
            )
            .await?;
            let accounts = names(
                st,
                "accounts",
                cs.iter().filter_map(|c| c.fields.account_id),
                false,
            )
            .await?;
            Table {
                report: report.into(),
                columns: vec![
                    "First Name",
                    "Last Name",
                    "Account",
                    "Email",
                    "Phone",
                    "Opt In",
                ],
                rows: cs
                    .iter()
                    .map(|c| {
                        vec![
                            c.fields.first_name.clone().into(),
                            c.fields.last_name.clone().into(),
                            c.fields
                                .account_id
                                .and_then(|a| accounts.get(&a).cloned())
                                .unwrap_or_default()
                                .into(),
                            c.fields
                                .email_addresses
                                .first()
                                .map(|e| e.address.clone())
                                .unwrap_or_default()
                                .into(),
                            c.fields
                                .phone_numbers
                                .first()
                                .map(|p| p.number.clone())
                                .unwrap_or_default()
                                .into(),
                            c.fields.email_opt_in.into(),
                        ]
                    })
                    .collect(),
                totals: serde_json::json!({ "count": cs.len() }),
            }
        }
        "accounts" => {
            let accs: Vec<Account> = find_all(
                &st.db,
                "accounts",
                doc! { "deleted_at": null },
                doc! { "name": 1 },
            )
            .await?;
            Table {
                report: report.into(),
                columns: vec!["Account", "Website", "Market Segment"],
                rows: accs
                    .iter()
                    .map(|a| {
                        vec![
                            a.fields.name.clone().into(),
                            a.fields
                                .websites
                                .first()
                                .map(|w| w.url.clone())
                                .unwrap_or_default()
                                .into(),
                            a.fields.market_segment.clone().into(),
                        ]
                    })
                    .collect(),
                totals: serde_json::json!({ "count": accs.len() }),
            }
        }
        _ => return Err(AppError::NotFound),
    })
}

async fn run(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(report): Path<String>,
    Query(q): Query<ListQuery>,
) -> AppResult<Json<Table>> {
    if !REPORTS.contains(&report.as_str()) {
        return Err(AppError::NotFound);
    }
    Ok(Json(build(&st, &report, &q).await?))
}

fn csv_cell(v: &serde_json::Value) -> String {
    let s = match v {
        serde_json::Value::Null => String::new(),
        serde_json::Value::String(s) => s.clone(),
        other => other.to_string(),
    };
    // Spreadsheet formula injection guard.
    let s = if s.starts_with(['=', '+', '-', '@']) && s.parse::<f64>().is_err() {
        format!("'{s}")
    } else {
        s
    };
    if s.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s
    }
}

/// CSV download for the Export buttons: `/exports/events.csv?date_from=…&status=…`.
async fn export(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(what): Path<String>,
    Query(q): Query<ListQuery>,
) -> AppResult<Response> {
    let report = what.strip_suffix(".csv").unwrap_or(&what).to_string();
    if !REPORTS.contains(&report.as_str()) {
        return Err(AppError::NotFound);
    }
    let t = build(&st, &report, &q).await?;
    let mut out = String::from("\u{feff}");
    out.push_str(&t.columns.join(","));
    out.push_str("\r\n");
    for r in &t.rows {
        out.push_str(&r.iter().map(csv_cell).collect::<Vec<_>>().join(","));
        out.push_str("\r\n");
    }
    let name = format!("{report}-{}.csv", st.today());
    Ok((
        [
            (header::CONTENT_TYPE, "text/csv; charset=utf-8".to_string()),
            (
                header::CONTENT_DISPOSITION,
                format!("attachment; filename=\"{name}\""),
            ),
        ],
        out,
    )
        .into_response())
}

async fn list_saved(
    State(st): State<AppState>,
    u: CurrentUser,
) -> AppResult<Json<Vec<SavedReport>>> {
    Ok(Json(
        find_all(
            &st.db,
            "saved_reports",
            doc! { "user_id": u.id(), "deleted_at": null },
            doc! { "report": 1, "name": 1 },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
struct SaveInput {
    report: String,
    name: String,
    #[serde(default = "none")]
    schedule: String,
    #[serde(default)]
    params: serde_json::Value,
}
fn none() -> String {
    "none".into()
}

async fn save(
    State(st): State<AppState>,
    u: CurrentUser,
    Json(i): Json<SaveInput>,
) -> AppResult<(StatusCode, Json<SavedReport>)> {
    let mut e = Errors::default();
    e.blank("name", &i.name);
    e.max_len("name", &i.name, 200);
    if !REPORTS.contains(&i.report.as_str()) {
        e.add("report", "is not included in the list");
    }
    if !["none", "daily", "weekly", "monthly"].contains(&i.schedule.as_str()) {
        e.add("schedule", "is not included in the list");
    }
    e.finish()?;
    let r = SavedReport {
        id: next_id(&st.db, "saved_reports").await?,
        user_id: u.id(),
        report: i.report,
        name: i.name.trim().into(),
        schedule: i.schedule,
        params: i.params,
        meta: Meta::new(Some(u.id())),
    };
    insert(&st, "saved_reports", &r).await?;
    Ok((StatusCode::CREATED, Json(r)))
}

async fn delete_saved(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let r: SavedReport = fetch(&st, "saved_reports", id).await?;
    if r.user_id != u.id() {
        return Err(AppError::NotFound);
    }
    soft_delete(&st, "saved_reports", id, u.id()).await?;
    Ok(StatusCode::NO_CONTENT)
}
