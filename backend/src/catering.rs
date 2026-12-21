//! Catering amounts: how much of each menu item to send, written as the item's Tripleseat "Alternate (Long)
//! Description" in the format staff type today ("4 Full & 1 Medium Tray 450 Pcs", "3 QT Sweet Chili Sauce").
//!
//! The numbers come from the caterer's Excel, *Master Menu (Quantity Calculator)*, copied as written into the food
//! table (settings section `food_item`, built by `seed/food_items.py`). Its formula is used unchanged:
//! guests × portion (D), ÷ 16 for ounces to pounds or ÷ pieces per bread, ÷ what one container holds (H) = containers
//! (L); meat = lb per tray (K) × L. What the Excel does not say comes from the rules (settings section `food_rule`),
//! taken from 221 closed events: how a fraction of a Full Tray becomes Full, Medium and Small Trays, rounding pieces,
//! insert pans and vacuum seals per Full Tray, and drinks in gallons. Items the Excel lacks have records averaged
//! from past events (`source: "site"`).

use serde::{Deserialize, Serialize};

/// Rules for what the Excel does not say (settings section `food_rule`, stored in the record's `data`).
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(default)]
pub struct Rules {
    /// Leftover above whole Full Trays up to this adds a Small Tray (a Small holds 1/3 of a Full).
    pub small_max: f64,
    /// Up to this adds a Medium Tray (a Medium holds 2/3 of a Full); above it, another Full Tray.
    pub medium_max: f64,
    /// Piece counts are rounded up to a multiple of this.
    pub round_pieces: u32,
    /// Insert pans per Full Tray.
    pub insert_per_ft: f64,
    /// Vacuum seals per Full Tray (food sent cold).
    pub vacuum_per_ft: f64,
    /// Ounces per gallon, for drinks.
    pub oz_per_gallon: f64,
}

impl Default for Rules {
    fn default() -> Self {
        Rules {
            small_max: 1.0 / 3.0,
            medium_max: 2.0 / 3.0,
            round_pieces: 10,
            insert_per_ft: 4.0 / 3.0,
            vacuum_per_ft: 5.0 / 3.0,
            oz_per_gallon: 128.0,
        }
    }
}

/// One amount the Excel calculates: an item or one of its components (sauce, garnish, raw ingredient).
#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(default)]
pub struct Part {
    /// Component name ("Sweet Chili Sauce"); empty for the item itself.
    pub name: String,
    /// Excel row, 0 when the record is not from the Excel.
    pub row: u32,
    /// Portion per guest (Excel column D).
    pub portion: Option<f64>,
    /// "oz", "pc", "pkt", "n" (ounces the Excel's column G does not divide by 16), or "ft" (Full Trays per guest,
    /// for items averaged from past events).
    pub unit: String,
    /// Pieces per bread (the divisor in column G); 1 for everything else.
    pub per_bread: f64,
    /// What one container holds: lb, pieces or breads (column H).
    pub capacity: Option<f64>,
    /// For breads: H is pieces per tray (over 30), not dough per tray.
    pub h_is_pieces: bool,
    /// FT, MT, ST, QT, "8 Oz", "16 Oz", "6 Oz", "4 Oz", Pcs, Pkts, Cs or Pack (column M).
    pub container: String,
    /// Meat lb per tray (column K); 0 when not a meat dish.
    pub meat_per_tray: f64,
    /// Pieces (or breads) per case (column J, or K where the case column divides by K); 0 when none.
    pub case_size: f64,
    /// Sent only when the item is made on site (raw ingredient, batter).
    pub mos_only: bool,
    /// Excel status (column Q): Approved, Revise, Not Used or empty.
    pub status: String,
    /// Where the Excel's own formula was broken and this row's values are used instead.
    pub fixes: Vec<String>,
}

/// A food item (settings section `food_item`, stored in the record's `data`).
#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(default)]
pub struct FoodItem {
    #[serde(skip)]
    pub id: i64,
    pub item: String,
    /// Appetizer, Main Course, Dessert, Cold Beverage, Hot Beverage or Snacks.
    pub course: String,
    /// Buffet, Butler, Action, Display or Family; empty for items averaged from past events.
    pub style: String,
    pub category: String,
    /// "excel" or "site".
    pub source: String,
    /// Pieces per guest, for items averaged from past events.
    pub pieces_per_guest: f64,
    /// Staff write only the parts (Malai Kofta: sauce and kofta balls), so the item's own total row is shown in
    /// the working but not in the description.
    pub parts_only: bool,
    #[serde(flatten)]
    pub part: Part,
    pub components: Vec<Part>,
}

/// How the trays of an item are packed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Packaging {
    /// Full, Medium and Small Trays.
    #[default]
    Tray,
    /// Insert pans, written "4.3 FT --> 6 Insert Pan".
    Insert,
    /// Vacuum seals for food sent cold, written "11.4 FT --> 19 Vacuum Seal (57 Lb) (Cold)".
    Vacuum,
}

/// A menu line to calculate.
#[derive(Debug, Clone, Default)]
pub struct Pick {
    pub id: i64,
    pub item: String,
    /// The food picklist, e.g. "Appetizer - Butler Style - (X - Servers)".
    pub style: String,
    /// Guests for this item when it is not the whole event.
    pub guests: Option<i64>,
    /// Made on site: send the raw ingredients instead of the cooked trays.
    pub mos: bool,
    pub packaging: Packaging,
}

#[derive(Debug, Clone, Serialize)]
pub struct Line {
    pub pick_id: i64,
    pub item: String,
    pub style: String,
    pub guests: i64,
    pub found: bool,
    /// "excel" or "site"; empty when not found.
    pub source: String,
    /// The food record used, e.g. "Appetizer, Butler (Excel row 233)".
    pub matched: String,
    /// The description, one line each.
    pub lines: Vec<String>,
    /// `lines` joined with newlines, ready to paste.
    pub text: String,
    /// How each amount was worked out.
    pub working: Vec<String>,
    /// Things staff should check.
    pub notes: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Report {
    pub guests: i64,
    pub lines: Vec<Line>,
}

/// Name as compared: lower case letters only, without anything in brackets ("Chicken Pakora - (MOS)" →
/// "chickenpakora").
pub fn norm(s: &str) -> String {
    let mut out = String::new();
    let mut depth = 0;
    for c in s.chars() {
        match c {
            '(' => depth += 1,
            ')' => depth = (depth - 1).max(0),
            _ if depth == 0 && c.is_alphabetic() => out.extend(c.to_lowercase()),
            _ => {}
        }
    }
    out
}

/// Course and style named by a food picklist, e.g. "Appetizer - Butler Style - (X - Servers)" →
/// ("Appetizer", "Butler").
pub fn course_style(style: &str) -> (&'static str, &'static str) {
    let s = style.to_lowercase();
    let course = if s.contains("appetizer") {
        "Appetizer"
    } else if s.contains("main") {
        "Main Course"
    } else if s.contains("dessert") {
        "Dessert"
    } else if s.contains("cold bev") {
        "Cold Beverage"
    } else if s.contains("hot bev") {
        "Hot Beverage"
    } else if s.contains("snack") {
        "Snacks"
    } else {
        ""
    };
    let kind = ["butler", "action", "display", "family", "buffet"]
        .into_iter()
        .find(|k| s.contains(k))
        .map_or("", |k| match k {
            "butler" => "Butler",
            "action" => "Action",
            "display" => "Display",
            "family" => "Family",
            _ => "Buffet",
        });
    (course, kind)
}

/// A name as spelled out loud: `norm` with "q" read as "k" and a doubled letter as one, so the menu's
/// "Beef Keema Pulao" is the food table's "Beef Qeema Pullao" and "Tandori" is "Tandoori".
pub fn spoken(s: &str) -> String {
    let mut out = String::new();
    for c in norm(s).chars().map(|c| if c == 'q' { 'k' } else { c }) {
        if !out.ends_with(c) {
            out.push(c);
        }
    }
    out
}

/// A name's words in any order, each spoken (see `spoken`) and without a plural "s": "Roasted Lamb Leg" is
/// "Lamb Leg Roasted", "Truffles" is "Truffle". Nothing in brackets.
fn word_set(s: &str) -> Vec<String> {
    let mut plain = String::new();
    let mut depth = 0;
    for c in s.chars() {
        match c {
            '(' => depth += 1,
            ')' => depth = (depth - 1).max(0),
            _ if depth == 0 => plain.push(c),
            _ => {}
        }
    }
    let mut words: Vec<String> = plain
        .split(|c: char| !c.is_alphabetic())
        .filter(|w| !w.is_empty())
        .map(|w| {
            let w = spoken(w);
            match w.strip_suffix('s') {
                Some(one) if one.chars().count() >= 3 => one.to_string(),
                _ => w,
            }
        })
        .collect();
    words.sort();
    words
}

/// Whether `a` becomes `b` by one letter added, dropped, changed or two side by side swapped.
fn one_letter_off(a: &str, b: &str) -> bool {
    let (a, b): (Vec<char>, Vec<char>) = (a.chars().collect(), b.chars().collect());
    if a == b || a.len().abs_diff(b.len()) > 1 {
        return a == b;
    }
    let start = a.iter().zip(&b).take_while(|(x, y)| x == y).count();
    if a.len() == b.len() {
        let end = a.len() - a.iter().rev().zip(b.iter().rev()).take_while(|(x, y)| x == y).count();
        return end == start + 1 || (end == start + 2 && a[start] == b[start + 1] && a[start + 1] == b[start]);
    }
    let (short, long) = if a.len() < b.len() { (&a, &b) } else { (&b, &a) };
    short[start..] == long[start + 1..]
}

/// The food table name a menu line's item is: the same name, else the same spoken name, else the same words in
/// another order (see `word_set`), else (for names of 8 letters or more) the one spoken name a letter off ("Karhai" / "Karahi", "Talapia" / "Tilapia"). Where two
/// names are as close, none is taken: an amount for the wrong dish is worse than none.
fn food_key(items: &[FoodItem], item: &str) -> Option<String> {
    let key = norm(item);
    if key.is_empty() {
        return None;
    }
    if items.iter().any(|f| norm(&f.item) == key) {
        return Some(key);
    }
    let said = spoken(item);
    let mut same: Vec<String> = items.iter().filter(|f| spoken(&f.item) == said).map(|f| norm(&f.item)).collect();
    same.sort();
    same.dedup();
    if same.len() == 1 {
        return same.pop();
    }
    if !same.is_empty() {
        return None;
    }
    let words = word_set(item);
    let mut reordered: Vec<String> =
        items.iter().filter(|f| word_set(&f.item) == words).map(|f| norm(&f.item)).collect();
    reordered.sort();
    reordered.dedup();
    if reordered.len() == 1 {
        return reordered.pop();
    }
    if !reordered.is_empty() || said.chars().count() < 8 {
        return None;
    }
    let mut near: Vec<String> =
        items.iter().filter(|f| one_letter_off(&said, &spoken(&f.item))).map(|f| norm(&f.item)).collect();
    near.sort();
    near.dedup();
    if near.len() == 1 { near.pop() } else { None }
}

/// The food record for a menu line: same name (see `food_key`); Excel before past-event averages; then the same
/// course and style, the same course in Buffet, the same course, anything; then the row with more parts.
pub fn find<'a>(items: &'a [FoodItem], pick: &Pick) -> Option<&'a FoodItem> {
    let key = food_key(items, &pick.item)?;
    let (course, kind) = course_style(&pick.style);
    items
        .iter()
        .filter(|f| norm(&f.item) == key)
        .min_by_key(|f| {
            let same_course = !course.is_empty() && f.course == course;
            let rank = if same_course && !kind.is_empty() && f.style == kind {
                0
            } else if same_course && f.style == "Buffet" {
                1
            } else if same_course {
                2
            } else {
                3
            };
            // Where the Excel has the same item twice in one style, the row with its parts written out wins.
            (
                u8::from(f.source != "excel"),
                rank,
                std::cmp::Reverse(f.components.len()),
            )
        })
}

fn plural(n: u64, one: &str, many: &str) -> String {
    format!("{n} {}", if n == 1 { one } else { many })
}

/// Trays for a number of Full Trays: whole Full Trays, then a Small or Medium Tray for the leftover.
pub fn full_tray_mix(ft: f64, r: &Rules) -> String {
    let full = ft.floor() as u64;
    let left = ft - ft.floor();
    let eps = 1e-6;
    let (full, extra) = if left <= eps {
        (full, None)
    } else if left <= r.small_max + eps {
        (full, Some("Small"))
    } else if left <= r.medium_max + eps {
        (full, Some("Medium"))
    } else {
        (full + 1, None)
    };
    match (full, extra) {
        (0, None) => "0 Full Trays".into(),
        (0, Some(k)) => format!("1 {k} Tray"),
        (n, None) => plural(n, "Full Tray", "Full Trays"),
        (n, Some(k)) => format!("{n} Full & 1 {k} Tray"),
    }
}

/// Trays when the Excel counts Medium Trays (BBQ): whole Medium Trays, then a Small (half a Medium) or another
/// Medium.
pub fn medium_tray_mix(mt: f64) -> String {
    let full = mt.floor() as u64;
    let left = mt - mt.floor();
    let eps = 1e-6;
    let (n, small) = if left <= eps {
        (full, false)
    } else if left <= 0.5 + eps {
        (full, true)
    } else {
        (full + 1, false)
    };
    match (n, small) {
        (0, false) => "0 Medium Trays".into(),
        (0, true) => "1 Small Tray".into(),
        (n, false) => plural(n, "Medium Tray", "Medium Trays"),
        (n, true) => format!("{n} Medium & 1 Small Tray"),
    }
}

fn round_up(x: f64, step: u32) -> u64 {
    let step = f64::from(step.max(1));
    ((x - 1e-9) / step).ceil().max(0.0) as u64 * step as u64
}

fn ceil(x: f64) -> u64 {
    (x - 1e-9).ceil().max(0.0) as u64
}

fn trim(x: f64) -> String {
    let s = format!("{x:.2}");
    s.trim_end_matches('0').trim_end_matches('.').to_string()
}

/// One description line (and how it was worked out) for an item or component.
fn part_line(
    item: &FoodItem,
    p: &Part,
    guests: i64,
    packaging: Packaging,
    r: &Rules,
    notes: &mut Vec<String>,
) -> (String, String) {
    let g = guests as f64;
    let label = if p.name.is_empty() {
        item.item.as_str()
    } else {
        p.name.as_str()
    };
    let suffix = if p.name.is_empty() {
        String::new()
    } else {
        format!(" {}", p.name)
    };
    let src = if p.row > 0 {
        format!(" (Excel row {})", p.row)
    } else {
        String::new()
    };
    let Some(portion) = p.portion else {
        notes.push(format!("{label}: the Excel has no portion for this row"));
        return (String::new(), String::new());
    };
    let total = g * portion;
    let unit = p.unit.trim().to_lowercase();
    let beverage = item.course.contains("Beverage");

    // Drinks: the Excel's own L is always 16, so they are counted in gallons.
    if beverage && unit == "oz" {
        let gal = ceil(total / r.oz_per_gallon);
        let work = format!(
            "{label}: {guests} guests × {} oz = {} oz ÷ {} oz per gallon = {}{src}",
            trim(portion),
            trim(total),
            trim(r.oz_per_gallon),
            trim(total / r.oz_per_gallon)
        );
        return (format!("{}{suffix}", plural(gal, "Gallon", "Gallon")), work);
    }

    let (amount, amount_unit, first) = match unit.as_str() {
        "oz" => (
            total / 16.0,
            "lb",
            format!("{} oz = {} lb", trim(total), trim(total / 16.0)),
        ),
        "ft" => (total, "Full Trays", format!("{} Full Trays", trim(total))),
        // The Excel's G = F: the amount is divided by the container size as it is.
        "n" => (total, "", format!("{} (column G = F, no ÷16)", trim(total))),
        // Breads with H in pieces per tray (as the site's picklists show); G's ÷n is the dough count.
        _ if p.per_bread > 1.0 && p.h_is_pieces => (
            total,
            "pieces",
            format!(
                "{} pieces ({} dough at {} pieces each)",
                trim(total),
                ceil(total / p.per_bread),
                trim(p.per_bread)
            ),
        ),
        // Breads with H in dough per tray (Assorted Naan, 21 per tray).
        _ if p.per_bread > 1.0 => (
            total / p.per_bread,
            "dough",
            format!(
                "{} pieces ÷ {} per dough = {} dough",
                trim(total),
                trim(p.per_bread),
                trim(total / p.per_bread)
            ),
        ),
        _ => (total, "pieces", format!("{} pieces", trim(total))),
    };
    let unit_word = match unit.as_str() {
        "oz" => "oz",
        "ft" => "FT",
        "pkt" => "pkt",
        "n" => "oz",
        _ => "pc",
    };
    let mut work = format!(
        "{label}: {guests} guests × {} {unit_word} = {first}",
        trim(portion)
    );

    let containers = if unit == "ft" {
        Some(amount)
    } else {
        p.capacity.filter(|h| *h > 0.0).map(|h| amount / h)
    };
    let Some(l) = containers else {
        notes.push(format!(
            "{label}: the Excel has no container size (column H), so only the amount is given"
        ));
        let text = if amount_unit == "lb" {
            format!("{} Lb{suffix}", trim(amount))
        } else {
            format!("{} Pcs{suffix}", round_up(amount, r.round_pieces))
        };
        return (text, format!("{work}{src}"));
    };
    if unit != "ft" {
        work.push_str(&format!(
            " ÷ {} {amount_unit} per {} = {}",
            trim(p.capacity.unwrap_or(1.0)),
            container_name(&p.container),
            trim(l)
        ));
    }
    let meat = (p.meat_per_tray > 0.0).then(|| ceil(p.meat_per_tray * l));
    if let Some(lb) = meat {
        work.push_str(&format!(
            "; meat {} lb × {} = {lb} lb",
            trim(p.meat_per_tray),
            trim(l)
        ));
    }
    let container = p.container.trim().to_uppercase().replace(' ', "");
    // A count of pieces is already the description ("180 Pcs"); pieces are added only to trays.
    let pieces = if container == "PCS" {
        None
    } else if unit == "pc" && p.per_bread <= 1.0 {
        Some(round_up(total, r.round_pieces))
    } else if unit == "ft" && item.pieces_per_guest > 0.0 && p.name.is_empty() {
        Some(round_up(g * item.pieces_per_guest, r.round_pieces))
    } else {
        None
    };
    let mut text = match container.as_str() {
        "FT" => match packaging {
            Packaging::Tray => full_tray_mix(l, r),
            Packaging::Insert => format!(
                "{} FT --> {}",
                trim1(l),
                plural(ceil(l * r.insert_per_ft), "Insert Pan", "Insert Pan")
            ),
            Packaging::Vacuum => format!(
                "{} FT --> {}",
                trim1(l),
                plural(ceil(l * r.vacuum_per_ft), "Vacuum Seal", "Vacuum Seal")
            ),
        },
        "MT" => medium_tray_mix(l),
        "ST" => plural(ceil(l), "Small Tray", "Small Trays"),
        "QT" => format!("{} QT", ceil(l)),
        "8OZ" | "16OZ" | "6OZ" | "4OZ" => {
            let size = container.trim_end_matches("OZ");
            match ceil(l) {
                1 => format!("{size} Oz"),
                n => format!("{n} X {size} Oz"),
            }
        }
        "PCS" => format!("{} Pcs", ceil(l)),
        "PKTS" => format!("{} Pkts", ceil(l)),
        "CS" => format!("{} Cs", ceil(l)),
        "PACK" => format!("{} Pack", ceil(l)),
        other => {
            notes.push(format!(
                "{label}: container \"{other}\" is not known; counted as Full Trays"
            ));
            full_tray_mix(l, r)
        }
    };
    text.push_str(&suffix);
    if let Some(lb) = meat {
        text.push_str(&format!(" ({lb} Lb)"));
    }
    if let Some(n) = pieces {
        text.push_str(&format!(" {n} Pcs"));
    }
    if p.per_bread > 1.0 {
        text.push_str(&format!(" ({} Dough)", ceil(total / p.per_bread)));
    }
    // Frozen items bought by the case (Excel column O = pieces, or dough for breads, ÷ case size J).
    if p.case_size > 0.0 && unit != "oz" {
        let base = if p.per_bread > 1.0 {
            total / p.per_bread
        } else {
            amount
        };
        let cs = base / p.case_size;
        work.push_str(&format!(
            "; {} ÷ {} per case = {} Cs",
            trim(base),
            trim(p.case_size),
            trim(cs)
        ));
        text.push_str(&format!(" ({} Cs)", trim1(cs)));
    }
    if packaging == Packaging::Vacuum && container == "FT" {
        text.push_str(" (Cold)");
    }
    (text, format!("{work}{src}"))
}

fn trim1(x: f64) -> String {
    let s = format!("{x:.1}");
    s.trim_end_matches(".0").to_string()
}

fn container_name(c: &str) -> String {
    match c.trim().to_uppercase().replace(' ', "").as_str() {
        "FT" => "Full Tray".into(),
        "MT" => "Medium Tray".into(),
        "ST" => "Small Tray".into(),
        "QT" => "QT".into(),
        "PCS" => "piece".into(),
        "PKTS" => "packet".into(),
        "CS" => "case".into(),
        other => other.to_lowercase(),
    }
}

/// The description of one menu line.
pub fn calculate(event_guests: i64, pick: &Pick, items: &[FoodItem], r: &Rules) -> Line {
    let guests = pick.guests.unwrap_or(event_guests).max(0);
    let mut line = Line {
        pick_id: pick.id,
        item: pick.item.clone(),
        style: pick.style.clone(),
        guests,
        found: false,
        source: String::new(),
        matched: String::new(),
        lines: vec![],
        text: String::new(),
        working: vec![],
        notes: vec![],
    };
    let Some(f) = find(items, pick) else {
        line.notes.push(
            "Not in the food table (the Excel or past events), so nothing is calculated".into(),
        );
        return line;
    };
    line.found = true;
    line.source = f.source.clone();
    line.matched = match (f.source.as_str(), f.style.as_str()) {
        ("excel", s) => format!("{}, {s} (Excel row {})", f.course, f.part.row),
        _ => format!("{} (average of past events)", f.course),
    };
    let (course, kind) = course_style(&pick.style);
    if f.source == "excel"
        && ((!course.is_empty() && f.course != course) || (!kind.is_empty() && f.style != kind))
    {
        line.notes.push(format!(
            "The Excel has no {} row for this item; the {} {} row is used",
            [course, kind]
                .iter()
                .filter(|s| !s.is_empty())
                .copied()
                .collect::<Vec<_>>()
                .join(" "),
            f.course,
            f.style
        ));
    }
    if guests == 0 {
        line.notes.push("No guest count yet".into());
    }
    let has_mos = f.components.iter().any(|c| c.mos_only);
    if pick.mos && !has_mos {
        line.notes.push("Made on site: the Excel lists no raw ingredients for this item, so the cooked amount is used".into());
    }
    let mos = pick.mos && has_mos;
    let mut notes = vec![];
    let mut parts: Vec<&Part> = vec![];
    if !mos && !f.parts_only {
        parts.push(&f.part);
    }
    if f.parts_only && !mos {
        let (_, work) = part_line(f, &f.part, guests, pick.packaging, r, &mut vec![]);
        line.working.push(format!(
            "{work} (the dish total; staff write its parts below)"
        ));
    }
    parts.extend(f.components.iter().filter(|c| mos || !c.mos_only));
    for p in parts {
        let (text, work) = part_line(f, p, guests, pick.packaging, r, &mut notes);
        if !text.is_empty() {
            line.lines.push(text);
            line.working.push(work);
        }
        for fx in &p.fixes {
            notes.push(format!("Excel fix: {fx}"));
        }
        if !p.status.is_empty() && p.status != "Approved" {
            let who = if p.name.is_empty() {
                f.item.as_str()
            } else {
                p.name.as_str()
            };
            notes.push(format!("{who}: Excel status is \"{}\"", p.status));
        }
    }
    if f.source == "site" {
        notes.push(
            f.part
                .fixes
                .first()
                .cloned()
                .unwrap_or_else(|| "Not in the Excel".into()),
        );
        notes.retain(|n| !n.starts_with("Excel fix: Not in the Excel"));
    }
    if pick.packaging != Packaging::Tray && !f.part.container.eq_ignore_ascii_case("FT") {
        notes.push("Insert pans and vacuum seals apply to Full Tray items only".into());
    }
    line.notes.extend(notes);
    line.text = line.lines.join("\n");
    line
}

pub fn report(event_guests: i64, picks: &[Pick], items: &[FoodItem], r: &Rules) -> Report {
    Report {
        guests: event_guests,
        lines: picks
            .iter()
            .map(|p| calculate(event_guests, p, items, r))
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn part(portion: f64, unit: &str, capacity: f64, container: &str) -> Part {
        Part {
            row: 1,
            portion: Some(portion),
            unit: unit.into(),
            per_bread: 1.0,
            capacity: Some(capacity),
            container: container.into(),
            ..Default::default()
        }
    }
    fn food(item: &str, course: &str, style: &str, p: Part) -> FoodItem {
        FoodItem {
            item: item.into(),
            course: course.into(),
            style: style.into(),
            source: "excel".into(),
            part: p,
            ..Default::default()
        }
    }
    fn pick(item: &str, style: &str) -> Pick {
        Pick {
            item: item.into(),
            style: style.into(),
            ..Default::default()
        }
    }
    const BUTLER: &str = "Appetizer - Butler Style - (X - Servers)";
    const MAIN: &str = "Main Course - Buffet Style - (X - Station)";

    #[test]
    fn tray_mix_uses_small_and_medium() {
        let r = Rules::default();
        assert_eq!(full_tray_mix(3.0, &r), "3 Full Trays");
        assert_eq!(full_tray_mix(1.0, &r), "1 Full Tray");
        assert_eq!(full_tray_mix(2.2, &r), "2 Full & 1 Small Tray");
        assert_eq!(full_tray_mix(2.5, &r), "2 Full & 1 Medium Tray");
        assert_eq!(full_tray_mix(2.0 + 2.0 / 3.0, &r), "2 Full & 1 Medium Tray");
        assert_eq!(full_tray_mix(2.8, &r), "3 Full Trays");
        assert_eq!(full_tray_mix(0.3, &r), "1 Small Tray");
        assert_eq!(full_tray_mix(0.61, &r), "1 Medium Tray");
        assert_eq!(full_tray_mix(0.9, &r), "1 Full Tray");
        assert_eq!(medium_tray_mix(3.0), "3 Medium Trays");
        assert_eq!(medium_tray_mix(2.4), "2 Medium & 1 Small Tray");
        assert_eq!(medium_tray_mix(2.6), "3 Medium Trays");
    }

    #[test]
    fn excel_formula_for_ounce_items_with_meat() {
        // Mutton White Karahi (Excel row 528): 4.2 oz, 13 lb per Full Tray, 9 lb meat per tray. 30 guests:
        // 126 oz = 7.875 lb ÷ 13 = 0.61 FT → 1 Medium Tray; meat 9 × 0.61 = 5.5 → 6 Lb.
        let mut p = part(4.2, "oz", 13.0, "FT");
        p.meat_per_tray = 9.0;
        let items = vec![food("Mutton White Karahi", "Main Course", "Buffet", p)];
        let mut pk = pick("Mutton White Karahi", MAIN);
        pk.guests = Some(30);
        let l = calculate(0, &pk, &items, &Rules::default());
        assert_eq!(l.text, "1 Medium Tray (6 Lb)");
        assert!(l.working[0].contains("126 oz = 7.88 lb"), "{:?}", l.working);
    }

    #[test]
    fn insert_pans_and_vacuum_seals_match_staff() {
        // Chicken Sindhi Biryani (row 432): 8 oz, 15 lb per FT. 130 guests → 4.33 FT; staff wrote
        // "4.3 FT --> 6 Insert Pan".
        let items = vec![food(
            "Chicken Sindhi Biryani",
            "Main Course",
            "Buffet",
            part(8.0, "oz", 15.0, "FT"),
        )];
        let mut pk = pick("Chicken Sindhi Biryani", MAIN);
        pk.packaging = Packaging::Insert;
        let r = Rules::default();
        assert_eq!(
            calculate(130, &pk, &items, &r).text,
            "4.3 FT --> 6 Insert Pan"
        );
        pk.packaging = Packaging::Vacuum;
        // 4.33 × 5/3 = 7.2 → 8
        assert_eq!(
            calculate(130, &pk, &items, &r).text,
            "4.3 FT --> 8 Vacuum Seal (Cold)"
        );
    }

    #[test]
    fn pieces_round_to_tens_and_components_follow() {
        // Spring roll: 1.5 pc, 90 per FT, with 0.16 oz sweet chili sauce in QT (2 lb). 300 guests:
        // 450 pcs ÷ 90 = 5 FT; sauce 48 oz = 3 lb ÷ 2 = 1.5 → 2 QT.
        let mut f = food(
            "Vegetable Spring Roll",
            "Appetizer",
            "Display",
            part(1.5, "pc", 90.0, "FT"),
        );
        let mut sauce = part(0.16, "oz", 2.0, "QT");
        sauce.name = "Sweet Chili Sauce".into();
        f.components.push(sauce);
        let l = calculate(
            300,
            &pick(
                "Vegetable Spring Roll",
                "Appetizer - Display Station - (X - Station)",
            ),
            &[f],
            &Rules::default(),
        );
        assert_eq!(
            l.lines,
            vec!["5 Full Trays 450 Pcs", "2 QT Sweet Chili Sauce"]
        );
        assert_eq!(l.text, "5 Full Trays 450 Pcs\n2 QT Sweet Chili Sauce");
        let mut odd = food("Samosa", "Appetizer", "Buffet", part(2.0, "pc", 45.0, "FT"));
        odd.part.portion = Some(1.5);
        assert_eq!(
            calculate(31, &pick("Samosa", ""), &[odd], &Rules::default()).text,
            "1 Full & 1 Small Tray 50 Pcs"
        );
    }

    #[test]
    fn piece_containers_are_not_counted_twice() {
        let f = food(
            "Malai Falooda",
            "Dessert",
            "Action",
            part(1.2, "pc", 1.0, "Pcs"),
        );
        assert_eq!(
            calculate(150, &pick("Malai Falooda", ""), &[f], &Rules::default()).text,
            "180 Pcs"
        );
    }

    #[test]
    fn parts_only_items_and_cases() {
        // Malai Kofta: the item row is the dish total; staff write the sauce and the balls.
        let mut f = food(
            "Malai Kofta",
            "Main Course",
            "Buffet",
            part(3.6, "oz", 11.25, "FT"),
        );
        let mut sauce = part(2.4, "oz", 7.5, "MT");
        sauce.name = "Malai Kofta Sauce".into();
        let mut balls = part(1.2, "pc", 60.0, "FT");
        balls.name = "Kofta Balls".into();
        f.components = vec![sauce, balls];
        f.parts_only = true;
        let l = calculate(100, &pick("Malai Kofta", MAIN), &[f], &Rules::default());
        assert_eq!(
            l.lines,
            vec![
                "2 Medium Trays Malai Kofta Sauce",
                "2 Full Trays Kofta Balls 120 Pcs"
            ]
        );
        assert!(l.working[0].contains("dish total"), "{:?}", l.working);
        // Punjabi Samosa (row 73): 1.5 pc, 45 per FT, 96 per case. 200 guests: 300 pcs ÷ 96 = 3.1 Cs.
        let mut s = food(
            "Punjabi Samosa",
            "Appetizer",
            "Buffet",
            part(1.5, "pc", 45.0, "FT"),
        );
        s.part.case_size = 96.0;
        let l = calculate(200, &pick("Punjabi Samosa", ""), &[s], &Rules::default());
        assert_eq!(l.text, "6 Full & 1 Medium Tray 300 Pcs (3.1 Cs)");
    }

    #[test]
    fn column_g_without_16_is_followed() {
        // Chicken Seekh Kabab (row 649): 3.4 oz, G = F, 85 per Medium Tray. 100 guests: 340 ÷ 85 = 4 MT.
        let f = food(
            "Chicken Seekh Kabab",
            "Main Course",
            "Buffet",
            part(3.4, "n", 85.0, "MT"),
        );
        assert_eq!(
            calculate(
                100,
                &pick("Chicken Seekh Kabab", MAIN),
                &[f],
                &Rules::default()
            )
            .text,
            "4 Medium Trays"
        );
    }

    #[test]
    fn breads_count_pieces_per_tray_and_show_dough() {
        // Tandoori Naan (row 662): 2.6 pc, G = F/3, 65 per FT. 100 guests: 260 pieces ÷ 65 = 4 FT, 87 dough.
        let mut p = part(2.6, "pc", 65.0, "FT");
        p.per_bread = 3.0;
        p.h_is_pieces = true;
        let f = food("Tandoori Naan", "Main Course", "Buffet", p);
        assert_eq!(
            calculate(100, &pick("Tandoori Naan", MAIN), &[f], &Rules::default()).text,
            "4 Full Trays (87 Dough)"
        );
        // Assorted Naan (row 658): H = 21 dough per tray. 100 guests: 260 ÷ 3 = 86.7 dough ÷ 21 = 4.13 FT.
        let mut a = part(2.6, "pc", 21.0, "FT");
        a.per_bread = 3.0;
        let f = food("Assorted Naan", "Main Course", "Buffet", a);
        assert_eq!(
            calculate(100, &pick("Assorted Naan", MAIN), &[f], &Rules::default()).text,
            "4 Full & 1 Small Tray (87 Dough)"
        );
    }

    #[test]
    fn cups_and_garnish() {
        // Garnish 0.32 oz × 30 = 9.6 oz = 0.6 lb in 16 oz cups (H = 1 lb) → one 16 Oz cup; 0.08 oz × 300 = 1.5 lb
        // in 8 oz cups (H = 0.5) → 3 cups.
        let mut f = food(
            "Garnish",
            "Main Course",
            "Buffet",
            part(0.32, "oz", 1.0, "16 Oz"),
        );
        f.part.name = String::new();
        let mut cm = part(0.08, "oz", 0.5, "8 Oz");
        cm.name = "Chaat Masala".into();
        f.components.push(cm);
        let r = Rules::default();
        assert_eq!(
            calculate(30, &pick("Garnish", MAIN), std::slice::from_ref(&f), &r).lines[0],
            "16 Oz"
        );
        assert_eq!(
            calculate(300, &pick("Garnish", MAIN), &[f], &r).lines[1],
            "3 X 8 Oz Chaat Masala"
        );
    }

    #[test]
    fn made_on_site_swaps_in_raw_ingredients() {
        let mut f = food(
            "Vegetable Pakora",
            "Appetizer",
            "Butler",
            part(3.2, "oz", 7.5, "FT"),
        );
        for (n, d, h, c, mos) in [
            ("Vegetable", 2.8, 10.0, "FT", true),
            ("Besan", 1.28, 12.5, "FT", true),
            ("Chaat Masala", 0.08, 0.5, "8 Oz", false),
        ] {
            let mut p = part(d, "oz", h, c);
            p.name = n.into();
            p.mos_only = mos;
            f.components.push(p);
        }
        let items = [f];
        let r = Rules::default();
        // 100 guests: 20 lb ÷ 7.5 = 2.67 FT; chaat masala 8 oz = 0.5 lb ÷ 0.5 = 1 cup.
        let l = calculate(100, &pick("Vegetable Pakora", BUTLER), &items, &r);
        assert_eq!(l.lines, vec!["2 Full & 1 Medium Tray", "8 Oz Chaat Masala"]);
        let mut pk = pick("Vegetable Pakora", BUTLER);
        pk.mos = true;
        // Vegetable 280 oz = 17.5 lb ÷ 10 = 1.75 → 2 FT; besan 8 lb ÷ 12.5 = 0.64 → 1 Medium Tray.
        let l = calculate(100, &pk, &items, &r);
        assert_eq!(
            l.lines,
            vec![
                "2 Full Trays Vegetable",
                "1 Medium Tray Besan",
                "8 Oz Chaat Masala"
            ]
        );
    }

    #[test]
    fn drinks_in_gallons_and_medium_tray_bbq() {
        let r = Rules::default();
        let mut drink = food(
            "Mango Lassi",
            "Cold Beverage",
            "Display",
            part(6.0, "oz", 0.0, "QT"),
        );
        drink.part.capacity = None;
        // 100 × 6 oz = 600 oz ÷ 128 = 4.7 → 5 Gallon
        assert_eq!(
            calculate(100, &pick("Mango Lassi", ""), &[drink], &r).text,
            "5 Gallon"
        );
        let mut bbq = part(5.6, "oz", 10.0, "MT");
        bbq.meat_per_tray = 10.0;
        // 100 × 5.6 = 560 oz = 35 lb ÷ 10 = 3.5 MT → 3 Medium & 1 Small; meat 35 lb.
        let items = [food("Chicken Malai Boti", "Main Course", "Buffet", bbq)];
        assert_eq!(
            calculate(100, &pick("Chicken Malai Boti", MAIN), &items, &r).text,
            "3 Medium & 1 Small Tray (35 Lb)"
        );
    }

    #[test]
    fn finds_the_row_for_the_style_and_flags_the_rest() {
        let items = vec![
            food(
                "Punjabi Samosa",
                "Appetizer",
                "Buffet",
                part(1.5, "pc", 45.0, "FT"),
            ),
            food(
                "Punjabi Samosa",
                "Appetizer",
                "Butler",
                part(1.5, "pc", 90.0, "FT"),
            ),
        ];
        assert_eq!(
            find(&items, &pick("Punjabi Samosa - (MOS)", BUTLER))
                .unwrap()
                .style,
            "Butler"
        );
        assert_eq!(
            find(
                &items,
                &pick("punjabi samosa", "Appetizer - Display Station")
            )
            .unwrap()
            .style,
            "Buffet"
        );
        let l = calculate(
            90,
            &pick("Punjabi Samosa", "Appetizer - Display Station"),
            &items,
            &Rules::default(),
        );
        assert!(
            l.notes
                .iter()
                .any(|n| n.contains("no Appetizer Display row")),
            "{:?}",
            l.notes
        );
        let none = calculate(90, &pick("Unknown Dish", BUTLER), &items, &Rules::default());
        assert!(!none.found && none.lines.is_empty());
    }

    #[test]
    fn past_event_averages_fill_gaps() {
        let mut f = food(
            "Mini Punjabi Samosa",
            "Appetizer",
            "",
            Part {
                portion: Some(0.0152),
                unit: "ft".into(),
                per_bread: 1.0,
                capacity: Some(1.0),
                container: "FT".into(),
                fixes: vec!["Not in the Excel: median of 9 past event lines".into()],
                ..Default::default()
            },
        );
        f.source = "site".into();
        f.pieces_per_guest = 1.735;
        // 200 × 0.0152 = 3.04 FT → 3 Full & 1 Small; 347 pcs → 350.
        let l = calculate(
            200,
            &pick("Mini Punjabi Samosa", BUTLER),
            &[f],
            &Rules::default(),
        );
        assert_eq!(l.text, "3 Full & 1 Small Tray 350 Pcs");
        assert_eq!(l.source, "site");
        assert!(
            l.notes.iter().any(|n| n.contains("median of 9")),
            "{:?}",
            l.notes
        );
    }

    #[test]
    fn the_seeded_food_table_reads_and_calculates() {
        let items: Vec<FoodItem> =
            serde_json::from_str(include_str!("../seed/food_items.json")).unwrap();
        assert!(items.len() > 700, "{}", items.len());
        let r = Rules::default();
        for f in &items {
            let style = format!("{} - {} Style", f.course, f.style);
            let l = calculate(100, &pick(&f.item, &style), &items, &r);
            assert!(l.found, "{}", f.item);
            assert!(
                !l.text.contains("NaN") && !l.text.contains("inf"),
                "{}: {}",
                f.item,
                l.text
            );
        }
        // Vegetable Pakora, butler, 100 guests: row 233 is 3.2 oz, 7.5 lb per Full Tray → 2.67 FT.
        let l = calculate(100, &pick("Vegetable Pakora", BUTLER), &items, &r);
        assert_eq!(l.matched, "Appetizer, Butler (Excel row 233)");
        assert_eq!(l.lines[0], "2 Full & 1 Medium Tray");
        // Pani Puri Pipettes (Excel row 270 "Pippets"): 1.5 pc, 45 per FT; sides 0.64 oz in QT (2 lb).
        let butler = "Appetizer - Butler Style - (X - Servers)";
        let mut pk = pick("Pani Puri Pipettes", butler);
        pk.guests = Some(135);
        let l = calculate(20, &pk, &items, &r);
        assert_eq!(l.guests, 135);
        assert_eq!(l.lines[0], "4 Full & 1 Medium Tray 210 Pcs");
        assert_eq!(l.lines[1], "3 QT Chickpeas");
        let l = calculate(20, &pick("Pani Puri Pipettes", butler), &items, &r);
        assert_eq!(l.lines[0], "1 Medium Tray 30 Pcs");
    }

    #[test]
    fn spellings_of_the_same_dish_are_found() {
        let items: Vec<FoodItem> =
            serde_json::from_str(include_str!("../seed/food_items.json")).unwrap();
        let named = |item: &str, style: &str| find(&items, &pick(item, style)).map(|f| f.item.clone());
        let main = "Main Course - Buffet Style - (X - Station)";
        // q / k and a doubled letter
        assert_eq!(named("Beef Keema Pulao", main).as_deref(), Some("Beef Qeema Pullao"));
        assert_eq!(named("Beef Qeema Pulao", main).as_deref(), Some("Beef Qeema Pullao"));
        // the same words in another order, or a plural
        assert_eq!(named("Roasted Lamb Leg", main).as_deref(), Some("Lamb Leg Roasted"));
        assert_eq!(named("Nashville Hot Chicken Sandwich", main).as_deref(), Some("Chicken Nashville Hot Sandwich"));
        assert_eq!(named("Mini Vegetable Puff Pastry", BUTLER).as_deref(), Some("Vegetable Mini Puff Pastry"));
        assert_eq!(named("Truffles", "Dessert - Buffet Style - (X - Station)").as_deref(), Some("Truffle"));
        // a word more or less is not the same dish
        assert_eq!(named("Penne Rosa Pasta", main), None);
        assert_eq!(named("Beef Tandori Boti", BUTLER).as_deref(), Some("Beef Tandoori Boti"));
        // one letter off
        assert_eq!(named("Chicken White Karhai", main).as_deref(), Some("Chicken White Karahi"));
        assert_eq!(named("Fish - Grilled Talapia", main).as_deref(), Some("Fish - Grilled Tilapia"));
        assert_eq!(named("Paneer Shahlik", BUTLER).as_deref(), Some("Paneer Shashlik"));
        // the exact name still wins, short names need the exact spelling, and other dishes are not taken
        assert_eq!(named("Qeema Naan", main).as_deref(), Some("Qeema Naan"));
        assert_eq!(named("Beef Qeema Karhai", main), None);
        assert_eq!(named("Chicken Qeema Samosa", BUTLER), None);
        assert!(one_letter_off("karhai", "karahi") && one_letter_off("abcd", "abdc") && !one_letter_off("abcd", "abef"));
        assert_eq!(spoken("Beef Qeema Pullao (MOS)"), "befkemapulao");
    }

    #[test]
    fn course_and_style_from_picklist_names() {
        assert_eq!(course_style(BUTLER), ("Appetizer", "Butler"));
        assert_eq!(
            course_style("Main Course - Buffet Style - 2 Stations"),
            ("Main Course", "Buffet")
        );
        assert_eq!(
            course_style("Dessert - Display Station"),
            ("Dessert", "Display")
        );
        assert_eq!(norm("Chicken Pakora - (MOS) (Plated)"), "chickenpakora");
    }
}
