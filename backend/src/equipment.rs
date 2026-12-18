//! Equipment counts: fills each `(X)` on the event's Equipment lines, as staff do in Tripleseat.
//!
//! An Equipment line added from the menu (a Tripleseat picklist row such as "Chrome Chaffing Dish Set - 2
//! Stations") carries the row's long description, one piece per line: `(X) 8Qt Rectangle Chrome Chaffer`.
//! The rules (settings section `equipment_row`, one record per menu row) come from the analysis of the past
//! Tripleseat events (research/raw/EQUIPMENT_CALCULATIONS.xlsx, loaded by seed/import_equipment_rules.py). Each
//! piece is counted one of four ways:
//! - `fixed`: always the same number;
//! - `per_unit`: a number per station, butler server or table (the row's `unit`), rounded up;
//! - `per_guest`: guests × the number, rounded up to whole packs (`round`, e.g. 10, 50, 250);
//! - `bands`: a number for each guest range (`STEPS`).
//!
//! Station, server and table counts come from the guest count (settings section `equipment_unit`); staff may type
//! their own per event. A piece the past events never counted keeps its `(X)` and is reported, never guessed. A
//! number staff typed in place of an `(X)` stays as typed.

use std::collections::HashMap;

use once_cell::sync::Lazy;
use regex::Regex;
use serde::{Deserialize, Serialize};

/// Guest ranges of the `bands` rules: from 0, 101, 151, 201, 251, 301 and 401 guests.
pub const STEPS: [i64; 7] = [0, 101, 151, 201, 251, 301, 401];

/// A piece of a menu row and how it is counted.
#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(default)]
pub struct Piece {
    /// As written after the `(X)`, e.g. `8Qt Rectangle Chrome Chaffer`.
    pub text: String,
    /// `fixed`, `per_unit`, `per_guest`, `bands`, or `none` (never counted in a past event).
    pub kind: String,
    pub fixed: Option<f64>,
    pub per_unit: Option<f64>,
    pub per_guest: Option<f64>,
    /// Round the per-guest count up to a multiple of this (packs).
    pub round: Option<f64>,
    /// One count per guest range (`STEPS`).
    pub steps: Vec<f64>,
    /// Where the rule was learned (this menu row, the same piece on similar rows ...).
    pub learned: String,
    /// Past counts the rule was learned from.
    pub past: i64,
    /// Share of those past counts the rule gives back.
    pub matched: f64,
}

/// A Tripleseat menu row with `(X)` pieces (settings section `equipment_row`).
#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(default)]
pub struct Row {
    #[serde(skip)]
    pub id: i64,
    /// The picklist, e.g. "Equipment - Basic Buffet - Pre Set Packages".
    pub list: String,
    /// The row's name, as the line is called when added.
    pub row: String,
    pub ware: String,
    pub course: String,
    /// What `per_unit` pieces are counted per: an `equipment_unit` name such as "Main Course stations".
    pub unit: String,
    pub pieces: Vec<Piece>,
}

/// How many stations, servers or tables (settings section `equipment_unit`), or the guest steps.
#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(default)]
pub struct Unit {
    #[serde(skip)]
    pub id: i64,
    pub name: String,
    /// `stations` (by the thresholds t1..t3), `per_guests` (1 per `guests_per` guests), `guests`, or `steps`.
    pub kind: String,
    pub t1: Option<i64>,
    pub t2: Option<i64>,
    pub t3: Option<i64>,
    pub guests_per: Option<f64>,
    /// For `steps`: the guest ranges, replacing `STEPS`.
    pub steps: Vec<i64>,
    pub note: String,
}

/// An Equipment line of the event.
#[derive(Debug, Clone, Default)]
pub struct Line {
    pub id: i64,
    pub name: String,
    /// The picklist it was added from ('' for a typed line).
    pub list: String,
    pub long_description: String,
    /// Guests the line is for when not the whole event.
    pub guests: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct UnitOut {
    pub name: String,
    pub suggested: i64,
    pub value: i64,
    /// What staff typed for this event (replaces the suggestion).
    pub typed: Option<i64>,
    pub how: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct PieceOut {
    pub text: String,
    pub count: Option<i64>,
    /// `calculated`, `not_counted` (no past event counted it), `needs_guests` or `unknown` (no menu row has it).
    pub status: &'static str,
    pub how: String,
    pub learned: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct LineOut {
    pub line_id: i64,
    pub item: String,
    /// The menu row whose rules were used: "list › row" ('' when none fits).
    pub row: String,
    pub guests: i64,
    pub pieces: Vec<PieceOut>,
    /// The long description with every counted `(X)` filled in, one entry per line.
    pub lines: Vec<String>,
    pub text: String,
    pub counted: usize,
    pub not_counted: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct Report {
    pub guests: i64,
    pub units: Vec<UnitOut>,
    pub lines: Vec<LineOut>,
    pub counted: usize,
    pub not_counted: usize,
}

/// `(X)` or a typed number in brackets at the start of a piece.
static MARK: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"\(\s*([xX]|\d+(?:\.\d+)?)\s*\)").expect("mark regex"));

pub fn norm(s: &str) -> String {
    s.replace('\u{a0}', " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

/// `x` rounded up to a multiple of `step`, as Excel's CEILING (a hair of float noise is ignored).
pub fn ceil_to(x: f64, step: f64) -> i64 {
    let s = if step > 0.0 { step } else { 1.0 };
    let n = (x / s - 1e-9).ceil().max(0.0);
    (n * s).round() as i64
}

/// The suggested number of a unit for a guest count.
pub fn suggest(u: &Unit, guests: i64) -> i64 {
    match u.kind.as_str() {
        "stations" => {
            let (t1, t2, t3) = (
                u.t1.unwrap_or(i64::MAX),
                u.t2.unwrap_or(i64::MAX),
                u.t3.unwrap_or(i64::MAX),
            );
            if guests <= t1 {
                1
            } else if guests <= t2 {
                2
            } else if guests <= t3 {
                3
            } else {
                4
            }
        }
        "per_guests" => match u.guests_per {
            Some(d) if d > 0.0 => ceil_to(guests as f64 / d, 1.0),
            _ => 0,
        },
        "guests" => guests,
        _ => 0,
    }
}

fn unit_how(u: &Unit) -> String {
    match u.kind.as_str() {
        "stations" => format!(
            "1 up to {} guests, 2 up to {}, 3 up to {}, then 4",
            u.t1.unwrap_or(0),
            u.t2.unwrap_or(0),
            u.t3.unwrap_or(0)
        ),
        "per_guests" => format!(
            "1 per {} guests, rounded up",
            trim(u.guests_per.unwrap_or(0.0))
        ),
        "guests" => "the guest count".into(),
        _ => String::new(),
    }
}

fn trim(x: f64) -> String {
    let s = format!("{x:.2}");
    s.trim_end_matches('0').trim_end_matches('.').to_string()
}

fn per_word(unit: &str) -> &'static str {
    let u = unit.to_lowercase();
    if u.contains("server") {
        "server"
    } else if u.contains("table") {
        "table"
    } else if u.contains("guest") {
        "guest"
    } else {
        "station"
    }
}

/// The count of one piece: (count, status, how).
fn count(
    p: &Piece,
    guests: i64,
    unit: Option<(&str, i64)>,
    steps: &[i64],
) -> (Option<i64>, &'static str, String) {
    match p.kind.as_str() {
        "fixed" => match p.fixed {
            Some(c) => (
                Some(c.round() as i64),
                "calculated",
                format!("{} every time in past events", trim(c)),
            ),
            None => (None, "not_counted", "no number in the rule".into()),
        },
        "per_unit" => match (p.per_unit, unit) {
            (Some(k), Some((name, n))) if n > 0 || guests > 0 => {
                let c = ceil_to(k * n as f64, 1.0);
                (
                    Some(c),
                    "calculated",
                    format!("{} per {} × {} {}", trim(k), per_word(name), n, name),
                )
            }
            (Some(_), Some(_)) => (None, "needs_guests", "needs the guest count".into()),
            _ => (
                None,
                "not_counted",
                "no station / server / table rule for this row".into(),
            ),
        },
        "per_guest" => match p.per_guest {
            Some(_) if guests <= 0 => (None, "needs_guests", "needs the guest count".into()),
            Some(r) => {
                let step = p.round.unwrap_or(1.0);
                let c = ceil_to(guests as f64 * r, step);
                let rounded = if step > 1.0 {
                    format!(", rounded up to {}", trim(step))
                } else {
                    String::new()
                };
                (
                    Some(c),
                    "calculated",
                    format!("{} per guest × {} guests{}", trim(r), guests, rounded),
                )
            }
            None => (None, "not_counted", "no number in the rule".into()),
        },
        "bands" => {
            if guests <= 0 {
                return (None, "needs_guests", "needs the guest count".into());
            }
            let i = steps.iter().rposition(|&s| guests >= s).unwrap_or(0);
            match p.steps.get(i).or(p.steps.last()) {
                Some(&c) => (
                    Some(c.round() as i64),
                    "calculated",
                    format!(
                        "{} for {} guests (past events at that size)",
                        trim(c),
                        guests
                    ),
                ),
                None => (None, "not_counted", "no number in the rule".into()),
            }
        }
        _ => (
            None,
            "not_counted",
            "not counted in any past Tripleseat event: type the number in place of (X)".into(),
        ),
    }
}

/// The pieces of a long description: (line index, byte range of the mark, is it (X), piece text).
fn marks(text: &str) -> Vec<(usize, std::ops::Range<usize>, bool, String)> {
    let mut out = Vec::new();
    for (li, line) in text.split('\n').enumerate() {
        let ms: Vec<_> = MARK.captures_iter(line).collect();
        for (k, c) in ms.iter().enumerate() {
            let m = c.get(0).expect("whole match");
            let end = ms
                .get(k + 1)
                .map(|n| n.get(0).expect("whole match").start())
                .unwrap_or(line.len());
            let piece = line[m.end()..end].trim().to_string();
            let is_x = c[1].eq_ignore_ascii_case("x");
            out.push((li, m.range(), is_x, piece));
        }
    }
    out
}

struct Index<'a> {
    rows: &'a [Row],
    by_list_row: HashMap<(String, String), Vec<usize>>,
    by_list: HashMap<String, Vec<usize>>,
    by_row: HashMap<String, Vec<usize>>,
    by_piece: HashMap<String, Vec<(usize, usize)>>,
}

impl<'a> Index<'a> {
    fn new(rows: &'a [Row]) -> Self {
        let mut ix = Index {
            rows,
            by_list_row: HashMap::new(),
            by_list: HashMap::new(),
            by_row: HashMap::new(),
            by_piece: HashMap::new(),
        };
        for (i, r) in rows.iter().enumerate() {
            ix.by_list_row
                .entry((norm(&r.list), norm(&r.row)))
                .or_default()
                .push(i);
            ix.by_list.entry(norm(&r.list)).or_default().push(i);
            ix.by_row.entry(norm(&r.row)).or_default().push(i);
            for (j, p) in r.pieces.iter().enumerate() {
                ix.by_piece.entry(norm(&p.text)).or_default().push((i, j));
            }
        }
        ix
    }

    fn overlap(&self, i: usize, wanted: &[String]) -> usize {
        self.rows[i]
            .pieces
            .iter()
            .filter(|p| wanted.contains(&norm(&p.text)))
            .count()
    }

    fn best(&self, cands: Option<&Vec<usize>>, wanted: &[String], need: usize) -> Option<usize> {
        let mut best: Option<(usize, usize)> = None;
        for &i in cands.into_iter().flatten() {
            let o = self.overlap(i, wanted);
            if o >= need && best.is_none_or(|(_, bo)| o > bo) {
                best = Some((i, o));
            }
        }
        best.map(|(i, _)| i)
    }

    /// The menu row a line came from: by its picklist and name, else the row of its picklist (or, for a typed
    /// line, of the same name) with the most of its pieces.
    fn row_for(&self, line: &Line, wanted: &[String]) -> Option<usize> {
        let (l, n) = (norm(&line.list), norm(&line.name));
        if let Some(i) = self.best(self.by_list_row.get(&(l.clone(), n.clone())), wanted, 0) {
            return Some(i);
        }
        if !l.is_empty()
            && let Some(i) = self.best(self.by_list.get(&l), wanted, 1)
        {
            return Some(i);
        }
        self.best(self.by_row.get(&n), wanted, 0)
    }

    /// A piece the line's row does not have (staff added it): the same piece on another row, preferring the
    /// line's own picklist and rules learned from more past counts.
    fn piece_elsewhere(&self, list: &str, text: &str) -> Option<(usize, usize)> {
        let l = norm(list);
        self.by_piece.get(&norm(text)).and_then(|v| {
            v.iter().copied().max_by_key(|&(i, j)| {
                let p = &self.rows[i].pieces[j];
                (p.kind != "none", norm(&self.rows[i].list) == l, p.past)
            })
        })
    }
}

/// Counts every `(X)` on the event's Equipment lines. `typed` holds the station / server / table numbers staff
/// typed for the event.
pub fn report(
    guests: i64,
    lines: &[Line],
    rows: &[Row],
    units: &[Unit],
    typed: &HashMap<String, i64>,
) -> Report {
    let steps: Vec<i64> = units
        .iter()
        .find(|u| u.kind == "steps" && !u.steps.is_empty())
        .map(|u| u.steps.clone())
        .unwrap_or_else(|| STEPS.to_vec());
    let mut uo = Vec::new();
    let mut uval: HashMap<String, i64> = HashMap::new();
    for u in units.iter().filter(|u| u.kind != "steps") {
        let s = suggest(u, guests);
        let t = typed
            .iter()
            .find(|(k, _)| norm(k) == norm(&u.name))
            .map(|(_, v)| *v);
        let v = t.unwrap_or(s);
        uval.insert(norm(&u.name), v);
        uo.push(UnitOut {
            name: u.name.clone(),
            suggested: s,
            value: v,
            typed: t,
            how: unit_how(u),
        });
    }
    let ix = Index::new(rows);
    let mut out = Vec::new();
    for line in lines {
        let ms = marks(&line.long_description);
        if !ms.iter().any(|m| m.2) {
            continue; // nothing to count
        }
        let wanted: Vec<String> = ms.iter().filter(|m| m.2).map(|m| norm(&m.3)).collect();
        let row = ix.row_for(line, &wanted);
        let g = line.guests.filter(|&n| n > 0).unwrap_or(guests);
        let mut pieces = Vec::new();
        let mut fills: Vec<(usize, std::ops::Range<usize>, i64)> = Vec::new();
        for (li, range, is_x, text) in &ms {
            if !*is_x {
                continue;
            }
            let found = row
                .and_then(|i| {
                    ix.rows[i]
                        .pieces
                        .iter()
                        .position(|p| norm(&p.text) == norm(text))
                        .map(|j| (i, j))
                })
                .or_else(|| ix.piece_elsewhere(&line.list, text));
            let (c, status, how, learned) = match found {
                Some((i, j)) => {
                    let r = &ix.rows[i];
                    let p = &r.pieces[j];
                    let unit = (!r.unit.is_empty()).then(|| {
                        (
                            r.unit.as_str(),
                            uval.get(&norm(&r.unit)).copied().unwrap_or(0),
                        )
                    });
                    let (c, s, h) = count(p, g, unit, &steps);
                    let learned = if p.kind == "none" {
                        String::new()
                    } else {
                        format!(
                            "{} ({} past counts, {}% the same)",
                            p.learned,
                            p.past,
                            (p.matched * 100.0).round()
                        )
                    };
                    (c, s, h, learned)
                }
                None => (
                    None,
                    "unknown",
                    "no menu row has this piece: type the number in place of (X)".to_string(),
                    String::new(),
                ),
            };
            if let Some(n) = c {
                fills.push((*li, range.clone(), n));
            }
            pieces.push(PieceOut {
                text: text.clone(),
                count: c,
                status,
                how,
                learned,
            });
        }
        let mut text_lines: Vec<String> = line
            .long_description
            .split('\n')
            .map(str::to_string)
            .collect();
        for (li, range, n) in fills.iter().rev() {
            text_lines[*li].replace_range(range.clone(), &format!("({n})"));
        }
        let kept: Vec<String> = text_lines
            .iter()
            .map(|s| s.trim_end().to_string())
            .filter(|s| !s.trim().is_empty())
            .collect();
        let counted = pieces.iter().filter(|p| p.count.is_some()).count();
        out.push(LineOut {
            line_id: line.id,
            item: line.name.clone(),
            row: row
                .map(|i| format!("{} › {}", ix.rows[i].list, ix.rows[i].row))
                .unwrap_or_default(),
            guests: g,
            not_counted: pieces.len() - counted,
            counted,
            pieces,
            text: kept.join("\n"),
            lines: kept,
        });
    }
    let counted = out.iter().map(|l| l.counted).sum();
    let not_counted = out.iter().map(|l| l.not_counted).sum();
    Report {
        guests,
        units: uo,
        lines: out,
        counted,
        not_counted,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn units() -> Vec<Unit> {
        vec![
            Unit {
                name: "Main Course stations".into(),
                kind: "stations".into(),
                t1: Some(150),
                t2: Some(450),
                t3: Some(500),
                ..Default::default()
            },
            Unit {
                name: "Appetizer stations".into(),
                kind: "stations".into(),
                t1: Some(220),
                t2: Some(520),
                t3: Some(545),
                ..Default::default()
            },
            Unit {
                name: "Butler servers".into(),
                kind: "per_guests".into(),
                guests_per: Some(37.0),
                ..Default::default()
            },
            Unit {
                name: "Guest steps".into(),
                kind: "steps".into(),
                steps: STEPS.to_vec(),
                ..Default::default()
            },
        ]
    }
    fn piece(text: &str, kind: &str) -> Piece {
        Piece {
            text: text.into(),
            kind: kind.into(),
            ..Default::default()
        }
    }
    fn rows() -> Vec<Row> {
        vec![Row {
            list: "Equipment - Basic Buffet - Pre Set Packages".into(),
            row: "Chrome Chaffing Dish Set - 2 Stations".into(),
            unit: "Main Course stations".into(),
            pieces: vec![
                Piece {
                    per_unit: Some(7.0),
                    ..piece("8Qt Rectangle Chrome Chaffer", "per_unit")
                },
                Piece {
                    fixed: Some(3.0),
                    ..piece("4\" Chrome Wired Riser", "fixed")
                },
                Piece {
                    per_guest: Some(1.21),
                    round: Some(10.0),
                    ..piece("10\" White Dinner Plate", "per_guest")
                },
                Piece {
                    steps: vec![1.0, 1.0, 2.0, 2.0, 2.0, 4.0, 4.0],
                    ..piece("120V Tea Percolator", "bands")
                },
                Piece {
                    per_unit: Some(0.5),
                    ..piece("Black Masking Tape", "per_unit")
                },
                piece("Gold Charger", "none"),
            ],
            ..Default::default()
        }]
    }
    fn line(long: &str) -> Line {
        Line {
            id: 7,
            name: "Chrome Chaffing Dish Set - 2 Stations".into(),
            list: "Equipment - Basic Buffet - Pre Set Packages".into(),
            long_description: long.into(),
            guests: None,
        }
    }

    #[test]
    fn rounding_matches_excel_ceiling() {
        assert_eq!(ceil_to(232.0 * 1.21, 10.0), 290);
        assert_eq!(ceil_to(1.2 * 250.0, 10.0), 300); // 300.00000000000006 in floats
        assert_eq!(ceil_to(0.0, 10.0), 0);
        assert_eq!(ceil_to(301.0, 250.0), 500);
    }

    #[test]
    fn stations_and_servers_follow_the_guests() {
        let u = units();
        assert_eq!(suggest(&u[0], 150), 1);
        assert_eq!(suggest(&u[0], 151), 2);
        assert_eq!(suggest(&u[0], 480), 3);
        assert_eq!(suggest(&u[0], 900), 4);
        assert_eq!(suggest(&u[2], 232), 7);
    }

    #[test]
    fn every_x_with_a_rule_is_counted() {
        let long = "(X) 8Qt Rectangle Chrome Chaffer\n(X) 4\" Chrome Wired Riser\n(X) 10\" White Dinner Plate\n(X) 120V Tea Percolator\n(X) Black Masking Tape\n(X) Gold Charger";
        let r = report(232, &[line(long)], &rows(), &units(), &HashMap::new());
        let l = &r.lines[0];
        let c: Vec<Option<i64>> = l.pieces.iter().map(|p| p.count).collect();
        // 2 main-course stations at 232 guests: 7 × 2 chafers, 1.21 × 232 = 280.7 -> 290 plates, 201-250 guests -> 2
        assert_eq!(
            c,
            vec![Some(14), Some(3), Some(290), Some(2), Some(1), None]
        );
        assert_eq!(l.lines[0], "(14) 8Qt Rectangle Chrome Chaffer");
        assert_eq!(l.lines[5], "(X) Gold Charger");
        assert_eq!(l.pieces[5].status, "not_counted");
        assert_eq!((l.counted, l.not_counted), (5, 1));
    }

    #[test]
    fn typed_numbers_stay_and_staff_units_win() {
        let long = "(16) 8Qt Rectangle Chrome Chaffer\n(x) 4\" Chrome Wired Riser";
        let mut typed = HashMap::new();
        typed.insert("Main Course stations".to_string(), 3);
        let r = report(232, &[line(long)], &rows(), &units(), &typed);
        assert_eq!(
            r.lines[0].lines,
            vec![
                "(16) 8Qt Rectangle Chrome Chaffer",
                "(3) 4\" Chrome Wired Riser"
            ]
        );
        assert_eq!(r.units[0].value, 3);
        assert_eq!(r.units[0].suggested, 2);
        let r = report(
            232,
            &[line("(X) 8Qt Rectangle Chrome Chaffer")],
            &rows(),
            &units(),
            &typed,
        );
        assert_eq!(r.lines[0].pieces[0].count, Some(21));
    }

    #[test]
    fn renamed_lines_and_run_together_pieces() {
        let mut l = line("(X) 8Qt Rectangle Chrome Chaffer(X) 4\" Chrome Wired Riser");
        l.name = "Chafing dishes".into();
        let r = report(100, &[l], &rows(), &units(), &HashMap::new());
        assert_eq!(
            r.lines[0].lines,
            vec!["(7) 8Qt Rectangle Chrome Chaffer(3) 4\" Chrome Wired Riser"]
        );
        // a line with no (X) is left alone
        let r = report(
            100,
            &[line("Provided by the client")],
            &rows(),
            &units(),
            &HashMap::new(),
        );
        assert!(r.lines.is_empty());
        // a piece no row has
        let r = report(
            100,
            &[line("(X) Ice sculpture")],
            &rows(),
            &units(),
            &HashMap::new(),
        );
        assert_eq!(r.lines[0].pieces[0].status, "unknown");
    }

    #[test]
    fn per_guest_pieces_wait_for_the_guest_count() {
        let r = report(
            0,
            &[line(
                "(X) 10\" White Dinner Plate\n(X) 4\" Chrome Wired Riser",
            )],
            &rows(),
            &units(),
            &HashMap::new(),
        );
        assert_eq!(r.lines[0].pieces[0].status, "needs_guests");
        assert_eq!(r.lines[0].pieces[1].count, Some(3));
        let mut l = line("(X) 10\" White Dinner Plate");
        l.guests = Some(100);
        let r = report(232, &[l], &rows(), &units(), &HashMap::new());
        assert_eq!(r.lines[0].pieces[0].count, Some(130));
    }

    /// Same counts as the Excel workbook for every piece at several guest counts. Needs the gitignored files:
    /// EQUIP_RULES=research/raw/equipment_rules_20261218.json EQUIP_PARITY=research/raw/equipment_parity.json
    /// cargo test equipment::tests::parity_with_excel -- --ignored
    #[test]
    #[ignore]
    fn parity_with_excel() {
        #[derive(Deserialize)]
        struct Src {
            units: Vec<Unit>,
            steps: Vec<i64>,
            rows: Vec<Row>,
        }
        #[derive(Deserialize)]
        struct Par {
            guests: Vec<i64>,
            /// per row (same order as the rules file), per guest count, per piece: Excel's count or null
            expected: Vec<Vec<Vec<Option<i64>>>>,
        }
        let src: Src = serde_json::from_str(
            &std::fs::read_to_string(std::env::var("EQUIP_RULES").unwrap()).unwrap(),
        )
        .unwrap();
        let par: Par = serde_json::from_str(
            &std::fs::read_to_string(std::env::var("EQUIP_PARITY").unwrap()).unwrap(),
        )
        .unwrap();
        let mut units = src.units.clone();
        units.push(Unit {
            name: "Guest steps".into(),
            kind: "steps".into(),
            steps: src.steps.clone(),
            ..Default::default()
        });
        let (mut same, mut diff) = (0, Vec::new());
        for (gi, &g) in par.guests.iter().enumerate() {
            let lines: Vec<Line> = src
                .rows
                .iter()
                .enumerate()
                .map(|(i, r)| Line {
                    id: i as i64,
                    name: r.row.clone(),
                    list: r.list.clone(),
                    long_description: r
                        .pieces
                        .iter()
                        .map(|p| format!("(X) {}", p.text))
                        .collect::<Vec<_>>()
                        .join("\n"),
                    guests: None,
                })
                .collect();
            let rep = report(g, &lines, &src.rows, &units, &HashMap::new());
            for l in &rep.lines {
                let want = &par.expected[l.line_id as usize][gi];
                for (k, p) in l.pieces.iter().enumerate() {
                    if p.count == want[k] {
                        same += 1;
                    } else if diff.len() < 20 {
                        diff.push(format!(
                            "{g} guests, {} / {}: EventDesk {:?}, Excel {:?}",
                            l.item, p.text, p.count, want[k]
                        ));
                    } else {
                        diff.push(String::new());
                    }
                }
            }
        }
        assert!(
            diff.is_empty(),
            "{same} same, {} different:\n{}",
            diff.len(),
            diff.join("\n")
        );
        println!("{same} counts the same as the Excel");
    }
}
