//! Menu selections per event (the event's "Menu Selections" tab), laid out like Tripleseat's: lines in five
//! sections (Food, Beverage, Misc Items/ Delivery Fees, Service Reps, Equipment). A line comes from Settings >
//! Menus > Items (`item_id`), from a picklist ("Add from Menu", `picklist`), or is typed in ("Add Freehand").
//! Heading lines only carry a title. The calculators below use the Food section's items only.
//! `GET /events/{id}/serviceware` fills the serviceware templates for those items (see `crate::serviceware`);
//! `GET /events/{id}/catering` works out how much of each item to send (see `crate::catering`).
//! `GET /events/{id}/equipment` counts every `(X)` on the Equipment lines (see `crate::equipment`); staff may type
//! the event's own station / server / table numbers with `PUT /events/{id}/equipment_units`.

use axum::{
    Json, Router,
    extract::{Path, State},
    http::StatusCode,
    routing::{get, post, put},
};
use axum_extra::extract::Query;
use bson::{Bson, Document, doc};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use super::related::money;
use super::settings::SettingsRecord;
use crate::{
    activity,
    auth::CurrentUser,
    catering as food,
    db::{find_all, next_id},
    equipment as eq,
    error::{AppError, AppResult, Errors},
    models::*,
    serviceware as ware,
    state::AppState,
};

/// The part of the menu a line belongs to (Tripleseat's line item components).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Section {
    #[default]
    Food,
    Beverage,
    /// "Misc Items/ Delivery Fees"
    Misc,
    ServiceReps,
    Equipment,
}

/// How a line discount counts, as in Tripleseat's "Discount Type": once off the line total, or per unit.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DiscountType {
    #[default]
    FromTotal,
    PerItem,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MenuSelection {
    pub id: i64,
    pub event_id: i64,
    /// Settings record (section `menu_item`) the line was made from; 0 for picklist and freehand lines.
    #[serde(default)]
    pub item_id: i64,
    /// What the line says (Tripleseat's Description); staff may change it.
    pub name: String,
    #[serde(default)]
    pub section: Section,
    /// A title row such as "Appetizer - Buffet Style - 2 Stations" (Tripleseat's "Heading" category, or a picklist
    /// title or sub-heading such as "Rice/Noodles" that Tripleseat files under "Food"). The calculators skip it;
    /// like in Tripleseat it may still carry a quantity and price.
    #[serde(default)]
    pub heading: bool,
    /// Tripleseat's line "Category" (Settings › Line Item Categories, e.g. "Food", "Labor"); '' = the section's.
    #[serde(default)]
    pub category: String,
    /// How the description is shown, from Tripleseat's rich text: letters b(old) u(nderline) i(talic) c(entre).
    /// None (lines saved before this existed): bold.
    #[serde(default)]
    pub format: Option<String>,
    /// Blank (None) as on a picklist line nobody has counted yet. Any amount from 0, decimals too (0.5), as Tripleseat.
    /// Whole numbers are stored and sent as whole numbers (as before decimals were allowed).
    #[serde(default, serialize_with = "whole_or_decimal")]
    pub quantity: Option<f64>,
    /// Cents per unit.
    pub unit_price: i64,
    /// The Price box is empty (Tripleseat's price null). Then the Total is typed in instead (`total_price`).
    #[serde(default)]
    pub price_blank: bool,
    /// Cents; the typed Total of a line without a price.
    #[serde(default)]
    pub total_price: Option<i64>,
    /// Tripleseat's line discount: an amount ("5" = $5.00) or a percentage ("10%"); '' = none.
    #[serde(default)]
    pub discount_value: String,
    #[serde(default)]
    pub discount_type: DiscountType,
    /// Settings records (section `billing_detail`) that apply to the line: Tripleseat's "Applicable Taxes, Fees,
    /// Gratuity, etc." ticks.
    #[serde(default)]
    pub billing_ids: Vec<i64>,
    pub notes: String,
    /// Tripleseat's "Alternate (Long) Description". For Food items the sync writes the calculated amounts instead.
    #[serde(default)]
    pub long_description: String,
    /// Picklist the line was added from ('' when none).
    #[serde(default)]
    pub picklist: String,
    /// Order within its section (staff drag lines like in Tripleseat); ties fall back to the id.
    #[serde(default)]
    pub position: i64,
    /// Service style: a food picklist such as "Appetizer - Butler Style - (X - Servers)". It decides which
    /// serviceware templates apply. Empty: no serviceware.
    #[serde(default)]
    pub style: String,
    /// Guests this item is for when it is not the whole event (e.g. a dessert plated for 150 of 380).
    #[serde(default)]
    pub guest_count: Option<i32>,
    /// Made on site: the raw ingredients are sent instead of the cooked trays (staff write "(MOS)").
    #[serde(default)]
    pub mos: bool,
    /// How the trays are packed: trays, insert pans or vacuum seals (food sent cold).
    #[serde(default)]
    pub packaging: food::Packaging,
    #[serde(with = "ts")]
    pub created_at: DateTime<Utc>,
    #[serde(with = "ts")]
    pub updated_at: DateTime<Utc>,
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/events/{id}/menu_selections", get(list).post(create))
        .route("/events/{id}/menu_selections/order", post(order))
        .route("/events/{id}/menu_selections/save", post(save_now))
        .route("/events/{id}/serviceware", get(serviceware))
        .route("/serviceware/preview", get(preview))
        .route("/events/{id}/catering", get(catering))
        .route("/catering/preview", get(catering_preview))
        .route("/events/{id}/equipment", get(equipment))
        .route("/events/{id}/equipment_units", put(equipment_units))
        .route("/menu_selections/{id}", put(update).delete(remove))
}

/// The event, if it exists and the user may change it (closed events are admin-only, as elsewhere).
async fn editable_event(st: &AppState, u: &CurrentUser, id: i64) -> AppResult<Document> {
    let e = st
        .db
        .collection::<Document>("events")
        .find_one(doc! { "id": id, "deleted_at": null })
        .await?
        .ok_or(AppError::NotFound)?;
    if e.get_str("status") == Ok("closed") && !u.user.role.is_admin() {
        return Err(AppError::Forbidden(
            "This event is closed and is only editable by administrators.".into(),
        ));
    }
    Ok(e)
}

async fn list(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<Vec<MenuSelection>>> {
    Ok(Json(
        find_all(
            &st.db,
            "menu_selections",
            doc! { "event_id": id },
            doc! { "position": 1, "id": 1 },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
struct Order {
    ids: Vec<i64>,
}

/// Puts the given lines of the event in this order (the rest keep theirs). A line that moved counts as changed
/// (`updated_at`), so the Tripleseat sync sees the new order and writes it.
/// The menu's Save button. Every change is already saved as it is made; Save asks the Tripleseat sync to send
/// the menu now instead of after it has been still for a while (TS_MENU_SETTLE_SECONDS). Kept per event in
/// `menu_saves`; the sync compares `saved_at` with the menu's newest change.
async fn save_now(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    editable_event(&st, &u, id).await?;
    st.db
        .collection::<Document>("menu_saves")
        .update_one(
            doc! { "event_id": id },
            doc! { "$set": { "event_id": id, "saved_at": ts::now_string(), "saved_by": u.id() } },
        )
        .upsert(true)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn order(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(o): Json<Order>,
) -> AppResult<StatusCode> {
    editable_event(&st, &u, id).await?;
    let coll = st.db.collection::<Document>("menu_selections");
    let now = ts::now_string();
    for (i, mid) in o.ids.iter().enumerate() {
        let r = coll
            .update_one(
                doc! { "id": mid, "event_id": id },
                doc! { "$set": { "position": i as i64 + 1 } },
            )
            .await?;
        if r.matched_count == 0 {
            return Err(AppError::field(
                "ids",
                "has a line that is not on this event",
            ));
        }
        if r.modified_count > 0 {
            coll.update_one(
                doc! { "id": mid, "event_id": id },
                doc! { "$set": { "updated_at": &now } },
            )
            .await?;
        }
    }
    Ok(StatusCode::NO_CONTENT)
}

/// New or changed line. On a change, the fields that are `Option`s keep their value when left out.
#[derive(Deserialize)]
struct SelectionInput {
    #[serde(default)]
    item_id: Option<i64>,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    section: Option<Section>,
    /// A title row. The "Heading" category always makes one; `true` also makes one in another category (a picklist
    /// title or sub-heading such as "Rice/Noodles" that Tripleseat files under "Food").
    #[serde(default)]
    heading: Option<bool>,
    /// Choosing another category decides `heading` again ("Heading" is a heading, anything else is not).
    #[serde(default)]
    category: Option<String>,
    #[serde(default)]
    format: Option<String>,
    /// Left out: 1. `null`: blank.
    #[serde(default = "one")]
    quantity: Option<f64>,
    #[serde(default)]
    unit_price: i64,
    /// Given: `total_price` is taken too (`null` clears it).
    #[serde(default)]
    price_blank: Option<bool>,
    #[serde(default)]
    total_price: Option<i64>,
    #[serde(default)]
    discount_value: Option<String>,
    #[serde(default)]
    discount_type: Option<DiscountType>,
    #[serde(default)]
    billing_ids: Option<Vec<i64>>,
    #[serde(default)]
    notes: String,
    #[serde(default)]
    long_description: Option<String>,
    #[serde(default)]
    picklist: Option<String>,
    #[serde(default)]
    style: String,
    #[serde(default)]
    guest_count: Option<i32>,
    #[serde(default)]
    mos: bool,
    #[serde(default)]
    packaging: food::Packaging,
}
fn one() -> Option<f64> {
    Some(1.0)
}

/// A quantity as a whole number when it is one (40, not 40.0), else as it is (0.5).
fn whole_or_decimal<S: serde::Serializer>(q: &Option<f64>, s: S) -> Result<S::Ok, S::Error> {
    match q {
        Some(v) if v.fract() == 0.0 && v.abs() <= f64::from(i32::MAX) => s.serialize_some(&(*v as i32)),
        Some(v) => s.serialize_some(v),
        None => s.serialize_none(),
    }
}

/// The largest price or total a line takes, in cents (a billion dollars).
const MAX_CENTS: i64 = 100_000_000_000;

fn validate(s: &SelectionInput) -> AppResult<()> {
    let mut e = Errors::default();
    // Tripleseat takes any amount here (0.5, 0); prices may be negative (a credit line)
    if s
        .quantity
        .is_some_and(|q| !q.is_finite() || !(0.0..=100_000.0).contains(&q))
    {
        e.add("quantity", "must be a number from 0 to 100000");
    }
    if s.unit_price.abs() > MAX_CENTS {
        e.add("unit_price", "is too large");
    }
    if let Some(n) = &s.name {
        if n.trim().is_empty() {
            e.add("name", "can't be blank");
        }
        e.max_len("name", n, 500);
    }
    e.max_len("notes", &s.notes, 2000);
    if let Some(l) = &s.long_description {
        e.max_len("long_description", l, 5000);
    }
    if let Some(p) = &s.picklist {
        e.max_len("picklist", p, 200);
    }
    e.max_len("style", &s.style, 200);
    if s.guest_count.is_some_and(|g| !(1..=100_000).contains(&g)) {
        e.add("guest_count", "must be between 1 and 100000");
    }
    if let Some(c) = &s.category {
        e.max_len("category", c, 100);
    }
    if let Some(f) = &s.format {
        if f.len() > 4 || !f.chars().all(|c| "buic".contains(c)) {
            e.add("format", "may only hold the letters b, u, i and c");
        }
    }
    if s.total_price.is_some_and(|t| t.abs() > MAX_CENTS) {
        e.add("total_price", "is too large");
    }
    if let Some(d) = &s.discount_value {
        if discount_of(d, 0, Some(1.0), DiscountType::FromTotal).is_none() {
            e.add(
                "discount_value",
                "must be an amount such as 5 or 2.50, or a percentage up to 100%",
            );
        }
    }
    if s.billing_ids.as_ref().is_some_and(|b| b.len() > 20) {
        e.add("billing_ids", "has too many entries");
    }
    e.finish()
}

/// Tripleseat's line discount in cents: '' = 0; "10%" = 10% of `total`; "5" = $5.00 once ("From Total") or per
/// unit ("Per Item"). None when the text is not a discount.
pub fn discount_of(value: &str, total: i64, qty: Option<f64>, kind: DiscountType) -> Option<i64> {
    let v = value.trim();
    if v.is_empty() {
        return Some(0);
    }
    let (num, pct) = match v.strip_suffix('%') {
        Some(n) => (n.trim(), true),
        None => (v.trim_start_matches('$').trim(), false),
    };
    let ok = !num.is_empty()
        && num.chars().all(|c| c.is_ascii_digit() || c == '.')
        && num.matches('.').count() <= 1
        && num.len() <= 12;
    let n: f64 = if ok { num.parse().ok()? } else { return None };
    if pct {
        return (n <= 100.0).then(|| (total as f64 * n / 100.0).round() as i64);
    }
    let cents = (n * 100.0).round() as i64;
    Some(match kind {
        DiscountType::FromTotal => cents,
        DiscountType::PerItem => (cents as f64 * qty.unwrap_or(0.0)).round() as i64,
    })
}

/// A line's Total as Tripleseat works it out: quantity x price (nothing while either is missing), or the typed Total
/// of a line without a price; less the line discount.
pub fn line_total(m: &MenuSelection) -> i64 {
    let base = if m.price_blank {
        m.total_price.unwrap_or(0)
    } else {
        (m.quantity.unwrap_or(0.0) * m.unit_price as f64).round() as i64
    };
    base - discount_of(&m.discount_value, base, m.quantity, m.discount_type).unwrap_or(0)
}

/// The event's money as Tripleseat shows it once the event has a menu (its "Catering Contract & Event Order"
/// document; Tripleseat then locks these four fields on the event's edit form):
/// - Actual Amount = the line totals;
/// - Grand Total = Actual Amount + Sales Tax on the lines ticked for it (the only charge on that document; the
///   other ticks cost nothing there);
/// - Deposit = 50% of the Grand Total (the document's payment schedule), unless one was typed in before;
/// - Amount Due = Grand Total - payments.
/// Kept on the event itself, so lists, bookings and reports show the same. Events that never had a menu line keep
/// what was typed.
pub async fn refresh_money(st: &AppState, event_id: i64) -> AppResult<()> {
    let lines: Vec<MenuSelection> = find_all(
        &st.db,
        "menu_selections",
        doc! { "event_id": event_id },
        doc! {},
    )
    .await?;
    let book = st.db.collection::<Document>("event_money");
    let prev = book.find_one(doc! { "event_id": event_id }).await?;
    if lines.is_empty() && prev.is_none() {
        return Ok(());
    }
    let Some(ev) = st
        .db
        .collection::<Event>("events")
        .find_one(doc! { "id": event_id })
        .await?
    else {
        return Ok(());
    };
    let (tax_ids, rate_bp) = sales_tax(st).await?;
    let actual: i64 = lines.iter().map(line_total).sum();
    let taxable: i64 = lines
        .iter()
        .filter(|l| l.billing_ids.iter().any(|b| tax_ids.contains(b)))
        .map(line_total)
        .sum();
    // rounded half up to the cent, as Tripleseat's document total (9% of $4,805.00 = $432.45)
    let tax = (taxable * rate_bp + 5_000).div_euclid(10_000);
    let grand = actual + tax;
    let auto_deposit = (grand + 1).div_euclid(2); // 50% of $5,237.45 = $2,618.73
    let stored = ev.fields.deposit_amount;
    let last_auto = prev
        .as_ref()
        .and_then(|p| p.get("deposit"))
        .and_then(bson_int);
    let typed = prev
        .as_ref()
        .and_then(|p| p.get_bool("deposit_typed").ok())
        .unwrap_or(stored != 0)
        && stored != 0
        && Some(stored) != last_auto;
    let deposit = if typed { stored } else { auto_deposit };
    let paid = paid_for(st, event_id).await?;
    let due = (grand - paid).max(0);
    st.db
        .collection::<Document>("events")
        .update_one(
            doc! { "id": event_id },
            doc! { "$set": { "actual_amount": actual, "grand_total": grand, "deposit_amount": deposit, "amount_due": due } },
        )
        .await?;
    book.update_one(
        doc! { "event_id": event_id },
        doc! { "$set": {
            "event_id": event_id, "actual": actual, "taxable": taxable, "tax": tax, "grand": grand,
            "deposit": auto_deposit, "deposit_typed": typed, "paid": paid, "lines": lines.len() as i64,
            "updated_at": ts::now_string(),
        } },
    )
    .upsert(true)
    .await?;
    Ok(())
}

/// A stored whole number, whichever way Mongo holds it.
pub fn bson_int(b: &Bson) -> Option<i64> {
    match b {
        Bson::Int32(i) => Some(i64::from(*i)),
        Bson::Int64(i) => Some(*i),
        Bson::Double(f) if f.fract() == 0.0 => Some(*f as i64),
        _ => None,
    }
}

/// True once the event's money comes from its menu (see `refresh_money`).
pub async fn money_locked(st: &AppState, event_id: i64) -> AppResult<bool> {
    Ok(st
        .db
        .collection::<Document>("event_money")
        .find_one(doc! { "event_id": event_id })
        .await?
        .is_some())
}

/// Works the money out for every event with menu lines that has not had it yet (run at start-up).
pub async fn backfill_money(st: &AppState) -> AppResult<usize> {
    let ids: Vec<i64> = st
        .db
        .collection::<Document>("menu_selections")
        .distinct("event_id", doc! {})
        .await?
        .iter()
        .filter_map(bson_int)
        .collect();
    let done: Vec<i64> = st
        .db
        .collection::<Document>("event_money")
        .distinct("event_id", doc! {})
        .await?
        .iter()
        .filter_map(bson_int)
        .collect();
    let mut n = 0;
    for id in ids.into_iter().filter(|i| !done.contains(i)) {
        refresh_money(st, id).await?;
        n += 1;
    }
    Ok(n)
}

/// The "Sales Tax" billing details (Settings > Billing Details) and their rate in basis points: the record's
/// `data.percent` when set, else Tripleseat's 9% ("Sales Tax 8% IL & 1% Local").
async fn sales_tax(st: &AppState) -> AppResult<(Vec<i64>, i64)> {
    let recs: Vec<SettingsRecord> = find_all(
        &st.db,
        "settings_records",
        doc! { "section": "billing_detail", "deleted_at": null },
        doc! {},
    )
    .await?;
    let mut ids = vec![];
    let mut bp = 900;
    for r in recs
        .iter()
        .filter(|r| r.name.trim().to_lowercase().starts_with("sales tax"))
    {
        ids.push(r.id);
        if let Some(p) = r.data.get("percent").and_then(serde_json::Value::as_f64) {
            bp = (p * 100.0).round() as i64;
        }
    }
    Ok((ids, bp))
}

/// What was paid on the event (payments not deleted, status Paid).
async fn paid_for(st: &AppState, event_id: i64) -> AppResult<i64> {
    let ps: Vec<Payment> = find_all(
        &st.db,
        "payments",
        doc! { "payable_type": Kind::Event.as_str(), "payable_id": event_id, "deleted_at": null },
        doc! {},
    )
    .await?;
    Ok(ps
        .iter()
        .filter(|p| p.status == "Paid")
        .map(|p| p.fields.amount)
        .sum())
}

async fn create(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(s): Json<SelectionInput>,
) -> AppResult<(StatusCode, Json<MenuSelection>)> {
    editable_event(&st, &u, id).await?;
    validate(&s)?;
    let typed = s
        .name
        .as_deref()
        .map(str::trim)
        .unwrap_or_default()
        .to_string();
    let (item_id, name) = match s.item_id {
        Some(item_id) => {
            let item = st
                .db
                .collection::<Document>("settings_records")
                .find_one(doc! { "id": item_id, "section": "menu_item", "deleted_at": null })
                .await?
                .ok_or_else(|| {
                    AppError::field("item_id", "refers to a menu item that does not exist")
                })?;
            let listed = item.get_str("name").unwrap_or_default().to_string();
            (item_id, if typed.is_empty() { listed } else { typed })
        }
        None if typed.is_empty() => return Err(AppError::field("name", "can't be blank")),
        None => (0, typed),
    };
    let category = s.category.as_deref().unwrap_or_default().trim().to_string();
    let heading = category.eq_ignore_ascii_case("heading") || s.heading.unwrap_or(false);
    let price_blank = s.price_blank.unwrap_or(false);
    let last = st
        .db
        .collection::<Document>("menu_selections")
        .find_one(doc! { "event_id": id })
        .sort(doc! { "position": -1 })
        .await?;
    let position = last.and_then(|d| d.get_i64("position").ok()).unwrap_or(0) + 1;
    let now = Utc::now();
    let m = MenuSelection {
        id: next_id(&st.db, "menu_selections").await?,
        event_id: id,
        item_id,
        name,
        section: s.section.unwrap_or_default(),
        heading,
        category,
        format: s.format.clone(),
        quantity: s.quantity,
        unit_price: if price_blank { 0 } else { s.unit_price },
        price_blank,
        total_price: if price_blank { s.total_price } else { None },
        discount_value: s
            .discount_value
            .as_deref()
            .unwrap_or_default()
            .trim()
            .to_string(),
        discount_type: s.discount_type.unwrap_or_default(),
        billing_ids: s.billing_ids.clone().unwrap_or_default(),
        notes: s.notes.trim().to_string(),
        long_description: s
            .long_description
            .as_deref()
            .unwrap_or_default()
            .trim()
            .to_string(),
        picklist: s.picklist.as_deref().unwrap_or_default().trim().to_string(),
        position,
        style: s.style.trim().to_string(),
        guest_count: s.guest_count,
        mos: s.mos,
        packaging: s.packaging,
        created_at: now,
        updated_at: now,
    };
    st.db
        .collection::<MenuSelection>("menu_selections")
        .insert_one(&m)
        .await?;
    refresh_money(&st, id).await?;
    let what = match m.quantity {
        Some(q) if !m.heading => format!("{q} x {}", m.name),
        _ => m.name.clone(),
    };
    activity::log(
        &st,
        Some(&u),
        Kind::Event,
        id,
        "updated",
        format!("added {what} to the menu"),
        vec![],
    )
    .await?;
    Ok((StatusCode::CREATED, Json(m)))
}

async fn find(st: &AppState, id: i64) -> AppResult<MenuSelection> {
    st.db
        .collection::<MenuSelection>("menu_selections")
        .find_one(doc! { "id": id })
        .await?
        .ok_or(AppError::NotFound)
}

async fn update(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(s): Json<SelectionInput>,
) -> AppResult<Json<MenuSelection>> {
    let mut m = find(&st, id).await?;
    editable_event(&st, &u, m.event_id).await?;
    validate(&s)?;
    if let Some(n) = &s.name {
        m.name = n.trim().to_string();
    }
    if let Some(x) = s.section {
        m.section = x;
    }
    if let Some(h) = s.heading {
        m.heading = h;
    }
    if let Some(c) = &s.category {
        let c = c.trim().to_string();
        // Another category decides it again; the same one keeps a title row filed under e.g. "Food" a heading.
        if !c.is_empty() && !c.eq_ignore_ascii_case(&m.category) {
            m.heading = c.eq_ignore_ascii_case("heading");
        }
        m.category = c;
    }
    if m.category.eq_ignore_ascii_case("heading") {
        m.heading = true;
    }
    if let Some(f) = &s.format {
        m.format = Some(f.clone());
    }
    if let Some(b) = s.price_blank {
        m.price_blank = b;
        m.total_price = if b { s.total_price } else { None };
    }
    if let Some(d) = &s.discount_value {
        m.discount_value = d.trim().to_string();
    }
    if let Some(k) = s.discount_type {
        m.discount_type = k;
    }
    if let Some(b) = &s.billing_ids {
        m.billing_ids = b.clone();
    }
    if let Some(l) = &s.long_description {
        m.long_description = l.trim().to_string();
    }
    if let Some(p) = &s.picklist {
        m.picklist = p.trim().to_string();
    }
    m.quantity = s.quantity;
    m.unit_price = if m.price_blank { 0 } else { s.unit_price };
    m.notes = s.notes.trim().to_string();
    m.style = s.style.trim().to_string();
    m.guest_count = s.guest_count;
    m.mos = s.mos;
    m.packaging = s.packaging;
    m.updated_at = Utc::now();
    st.db
        .collection::<MenuSelection>("menu_selections")
        .replace_one(doc! { "id": id }, &m)
        .await?;
    refresh_money(&st, m.event_id).await?;
    let what = match m.quantity {
        _ if m.heading => format!("changed {}", m.name),
        Some(q) => format!("changed {} to {q} at {} each", m.name, money(m.unit_price)),
        None => format!(
            "changed {} to no quantity at {} each",
            m.name,
            money(m.unit_price)
        ),
    };
    activity::log(
        &st,
        Some(&u),
        Kind::Event,
        m.event_id,
        "updated",
        what,
        vec![],
    )
    .await?;
    Ok(Json(m))
}

async fn remove(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let m = find(&st, id).await?;
    editable_event(&st, &u, m.event_id).await?;
    st.db
        .collection::<MenuSelection>("menu_selections")
        .delete_one(doc! { "id": id })
        .await?;
    refresh_money(&st, m.event_id).await?;
    activity::log(
        &st,
        Some(&u),
        Kind::Event,
        m.event_id,
        "updated",
        format!("removed {} from the menu", m.name),
        vec![],
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

/// The event's serviceware: each template that fits its menu items (by style and item name), with every `(X)`
/// filled from the guest count and the count rules. Lines no rule covers keep `(X)` and say why.
async fn serviceware(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<ware::Report>> {
    let guests = event_guests(&st, id).await?;
    let picks: Vec<ware::Pick> = food_lines(&st, id)
        .await?
        .into_iter()
        .map(|m| ware::Pick {
            id: m.id,
            item: m.name,
            style: m.style,
            guests: food_guests(m.quantity, m.guest_count),
        })
        .collect();
    let (templates, rules) = ware_setup(&st).await?;
    Ok(Json(ware::report(guests, &picks, &templates, &rules)))
}

/// The event's Food items (not headings, not the other sections): what the calculators work on.
/// The guests a Food line is worked out for: its Qty when filled in (Qty is the number of guests the item is
/// ordered for, as in Tripleseat; a part guest rounds up), else the line's own guest count, else (None) the event's.
fn food_guests(quantity: Option<f64>, guest_count: Option<i32>) -> Option<i64> {
    match quantity {
        Some(q) if q > 0.0 && q.is_finite() => Some((q - 1e-9).ceil().min(100_000.0) as i64),
        _ => guest_count.map(i64::from),
    }
}

async fn food_lines(st: &AppState, event_id: i64) -> AppResult<Vec<MenuSelection>> {
    Ok(find_all::<MenuSelection>(
        &st.db,
        "menu_selections",
        doc! { "event_id": event_id },
        doc! { "position": 1, "id": 1 },
    )
    .await?
    .into_iter()
    .filter(|m| m.section == Section::Food && !m.heading)
    .collect())
}

/// The templates and count rules in use (Settings > Serviceware), in their settings order.
async fn ware_setup(st: &AppState) -> AppResult<(Vec<ware::Template>, Vec<ware::Rule>)> {
    let recs: Vec<SettingsRecord> = find_all(
        &st.db,
        "settings_records",
        doc! { "section": { "$in": ["ware_template", "ware_rule"] }, "active": true, "deleted_at": null },
        doc! { "position": 1, "id": 1 },
    )
    .await?;
    let (mut templates, mut rules) = (Vec::new(), Vec::new());
    for r in recs {
        // Saving checks the data (settings::check_ware); a record that still can't be read is skipped, not fatal.
        if r.section == "ware_template" {
            if let Ok(mut t) = serde_json::from_value::<ware::Template>(r.data) {
                t.id = r.id;
                templates.push(t);
            }
        } else if let Ok(mut x) = serde_json::from_value::<ware::Rule>(r.data) {
            x.id = r.id;
            rules.push(x);
        }
    }
    Ok((templates, rules))
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct PreviewQuery {
    guests: i64,
    style: String,
    item: String,
}

/// Tries the rules without an event: the serviceware for one food item in one style at a guest count.
async fn preview(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<PreviewQuery>,
) -> AppResult<Json<ware::Report>> {
    let mut e = Errors::default();
    if !(0..=100_000).contains(&q.guests) {
        e.add("guests", "must be between 0 and 100000");
    }
    if q.style.trim().is_empty() {
        e.add("style", "can't be blank");
    }
    e.max_len("style", &q.style, 200);
    e.max_len("item", &q.item, 200);
    e.finish()?;
    let pick = ware::Pick {
        id: 0,
        item: q.item.trim().to_string(),
        style: q.style.trim().to_string(),
        guests: None,
    };
    let (templates, rules) = ware_setup(&st).await?;
    Ok(Json(ware::report(q.guests, &[pick], &templates, &rules)))
}

/// The event's guest count (0 when not set); not found when the event does not exist.
async fn event_guests(st: &AppState, id: i64) -> AppResult<i64> {
    let e = st
        .db
        .collection::<Document>("events")
        .find_one(doc! { "id": id, "deleted_at": null })
        .await?
        .ok_or(AppError::NotFound)?;
    Ok(match e.get("guest_count") {
        Some(Bson::Int32(n)) => i64::from(*n),
        Some(Bson::Int64(n)) => *n,
        Some(Bson::Double(n)) => *n as i64,
        _ => 0,
    })
}

/// How much of each menu item to send: the Excel's amounts for the guest count, written as the item's long
/// description. Items not in the food table are listed with a note and nothing calculated.
async fn catering(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<food::Report>> {
    let guests = event_guests(&st, id).await?;
    let picks: Vec<food::Pick> = food_lines(&st, id)
        .await?
        .into_iter()
        .map(|m| food::Pick {
            id: m.id,
            item: m.name,
            style: m.style,
            guests: food_guests(m.quantity, m.guest_count),
            mos: m.mos,
            packaging: m.packaging,
        })
        .collect();
    let (items, rules) = food_setup(&st).await?;
    Ok(Json(food::report(guests, &picks, &items, &rules)))
}

/// The food table and the catering rules in use (Settings > Food Items). Without a rules record the defaults apply.
async fn food_setup(st: &AppState) -> AppResult<(Vec<food::FoodItem>, food::Rules)> {
    let recs: Vec<SettingsRecord> = find_all(
        &st.db,
        "settings_records",
        doc! { "section": { "$in": ["food_item", "food_rule"] }, "active": true, "deleted_at": null },
        doc! { "position": 1, "id": 1 },
    )
    .await?;
    let (mut items, mut rules) = (Vec::new(), None);
    for r in recs {
        // Saving checks the data (settings::check_ware); a record that still can't be read is skipped.
        if r.section == "food_item" {
            if let Ok(mut f) = serde_json::from_value::<food::FoodItem>(r.data) {
                f.id = r.id;
                items.push(f);
            }
        } else if rules.is_none() {
            rules = serde_json::from_value::<food::Rules>(r.data).ok();
        }
    }
    Ok((items, rules.unwrap_or_default()))
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct CateringQuery {
    guests: i64,
    style: String,
    item: String,
    mos: bool,
    packaging: food::Packaging,
}

/// Tries the calculator without an event: one food item in one style at a guest count.
async fn catering_preview(
    State(st): State<AppState>,
    _u: CurrentUser,
    Query(q): Query<CateringQuery>,
) -> AppResult<Json<food::Report>> {
    let mut e = Errors::default();
    if !(0..=100_000).contains(&q.guests) {
        e.add("guests", "must be between 0 and 100000");
    }
    if q.item.trim().is_empty() {
        e.add("item", "can't be blank");
    }
    e.max_len("style", &q.style, 200);
    e.max_len("item", &q.item, 200);
    e.finish()?;
    let pick = food::Pick {
        id: 0,
        item: q.item.trim().to_string(),
        style: q.style.trim().to_string(),
        guests: None,
        mos: q.mos,
        packaging: q.packaging,
    };
    let (items, rules) = food_setup(&st).await?;
    Ok(Json(food::report(q.guests, &[pick], &items, &rules)))
}

/// The event's Equipment lines with every `(X)` counted from the guest count and the equipment rules.
async fn equipment(
    State(st): State<AppState>,
    _u: CurrentUser,
    Path(id): Path<i64>,
) -> AppResult<Json<eq::Report>> {
    Ok(Json(equipment_report(&st, id).await?))
}

async fn equipment_report(st: &AppState, id: i64) -> AppResult<eq::Report> {
    let guests = event_guests(st, id).await?;
    let lines: Vec<eq::Line> = find_all::<MenuSelection>(
        &st.db,
        "menu_selections",
        doc! { "event_id": id },
        doc! { "position": 1, "id": 1 },
    )
    .await?
    .into_iter()
    .filter(|m| m.section == Section::Equipment)
    .map(|m| eq::Line {
        id: m.id,
        name: m.name,
        list: m.picklist,
        long_description: m.long_description,
        guests: m.guest_count.map(i64::from),
    })
    .collect();
    let (rows, units) = equipment_setup(st).await?;
    let typed = equipment_typed(st, id).await?;
    Ok(eq::report(guests, &lines, &rows, &units, &typed))
}

/// The equipment rules in use: menu rows with their pieces, and the station / server / table rules.
async fn equipment_setup(st: &AppState) -> AppResult<(Vec<eq::Row>, Vec<eq::Unit>)> {
    let recs: Vec<SettingsRecord> = find_all(
        &st.db,
        "settings_records",
        doc! { "section": { "$in": ["equipment_row", "equipment_unit"] }, "active": true, "deleted_at": null },
        doc! { "position": 1, "id": 1 },
    )
    .await?;
    let (mut rows, mut units) = (Vec::new(), Vec::new());
    for r in recs {
        if r.section == "equipment_row" {
            if let Ok(mut x) = serde_json::from_value::<eq::Row>(r.data) {
                x.id = r.id;
                rows.push(x);
            }
        } else if let Ok(mut x) = serde_json::from_value::<eq::Unit>(r.data) {
            x.id = r.id;
            if x.name.trim().is_empty() {
                x.name = r.name;
            }
            units.push(x);
        }
    }
    Ok((rows, units))
}

/// Station / server / table numbers staff typed for the event (collection `event_equipment`).
async fn equipment_typed(
    st: &AppState,
    id: i64,
) -> AppResult<std::collections::HashMap<String, i64>> {
    let mut out = std::collections::HashMap::new();
    if let Some(d) = st
        .db
        .collection::<Document>("event_equipment")
        .find_one(doc! { "event_id": id })
        .await?
        && let Ok(u) = d.get_document("units")
    {
        for (k, v) in u {
            let n = match v {
                Bson::Int32(n) => Some(i64::from(*n)),
                Bson::Int64(n) => Some(*n),
                Bson::Double(n) => Some(*n as i64),
                _ => None,
            };
            if let Some(n) = n {
                out.insert(k.clone(), n);
            }
        }
    }
    Ok(out)
}

#[derive(Deserialize)]
struct UnitsInput {
    /// Unit name -> the number staff want, or null to go back to the suggestion.
    units: std::collections::HashMap<String, Option<i64>>,
}

/// Saves the event's own station / server / table numbers; the equipment counts follow them.
async fn equipment_units(
    State(st): State<AppState>,
    u: CurrentUser,
    Path(id): Path<i64>,
    Json(i): Json<UnitsInput>,
) -> AppResult<Json<eq::Report>> {
    editable_event(&st, &u, id).await?;
    let (_, units) = equipment_setup(&st).await?;
    let mut e = Errors::default();
    let mut typed = equipment_typed(&st, id).await?;
    let mut said = Vec::new();
    for (name, v) in &i.units {
        let Some(unit) = units
            .iter()
            .find(|x| x.kind != "steps" && eq::norm(&x.name) == eq::norm(name))
        else {
            e.add(
                "units",
                &format!("{name} is not a station, server or table count"),
            );
            continue;
        };
        typed.retain(|k, _| eq::norm(k) != eq::norm(&unit.name));
        match v {
            Some(n) if !(0..=1000).contains(n) => e.add(
                "units",
                &format!("{} must be between 0 and 1000", unit.name),
            ),
            Some(n) => {
                typed.insert(unit.name.clone(), *n);
                said.push(format!("{} {n}", unit.name));
            }
            None => said.push(format!("{} back to the suggestion", unit.name)),
        }
    }
    e.finish()?;
    let mut d = Document::new();
    for (k, v) in &typed {
        d.insert(k.clone(), *v);
    }
    let now = Utc::now().format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string();
    st.db
        .collection::<Document>("event_equipment")
        .update_one(
            doc! { "event_id": id },
            doc! { "$set": { "event_id": id, "units": d, "updated_at": now, "updated_by": u.id() } },
        )
        .upsert(true)
        .await?;
    if !said.is_empty() {
        activity::log(
            &st,
            Some(&u),
            Kind::Event,
            id,
            "updated",
            format!("changed the equipment counts: {}", said.join(", ")),
            vec![],
        )
        .await?;
    }
    Ok(Json(equipment_report(&st, id).await?))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn food_lines_follow_their_qty() {
        assert_eq!(food_guests(Some(135.0), None), Some(135));
        assert_eq!(food_guests(Some(135.0), Some(50)), Some(135));
        assert_eq!(food_guests(Some(12.5), None), Some(13));
        assert_eq!(food_guests(None, Some(50)), Some(50));
        assert_eq!(food_guests(Some(0.0), Some(50)), Some(50));
        assert_eq!(food_guests(Some(0.0), None), None);
        assert_eq!(food_guests(None, None), None);
    }

    #[test]
    fn discounts_like_tripleseat() {
        let ft = DiscountType::FromTotal;
        assert_eq!(discount_of("", 5000, Some(5.0), ft), Some(0));
        assert_eq!(discount_of("10%", 5000, Some(5.0), ft), Some(500));
        assert_eq!(discount_of("2.50", 5000, Some(5.0), ft), Some(250));
        assert_eq!(discount_of("$2.50", 5000, Some(5.0), ft), Some(250));
        assert_eq!(
            discount_of("2.50", 5000, Some(5.0), DiscountType::PerItem),
            Some(1250)
        );
        assert_eq!(discount_of("150%", 5000, Some(5.0), ft), None);
        assert_eq!(discount_of("1.2.3", 5000, Some(5.0), ft), None);
        assert_eq!(discount_of("-3", 5000, Some(5.0), ft), None);
    }
}
