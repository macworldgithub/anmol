//! Serviceware counts: fills the `(X)` in serviceware templates from the guest count and the count rules.
//!
//! Templates mirror the caterer's Tripleseat picklists (for example "Appetizer - Butler Style - (X - Servers)
//! Serviceware"): one template per style, ware type and food item, plus a heading template per style whose item
//! is empty. Each line reads `(X) <piece>`. Count rules (settings section `ware_rule`) say how a piece is counted.
//! A line that no rule covers keeps its `(X)` and is flagged: nothing is guessed.

use serde::{Deserialize, Serialize};

/// Ware types, in the order they are shown. Templates may use others; those come after these.
pub const WARES: &[&str] = &[
    "Serviceware",
    "Guestware",
    "Disposable Guestware",
    "Table Setting",
];

/// A template (settings section `ware_template`, stored in the record's `data`).
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default)]
pub struct Template {
    #[serde(skip)]
    pub id: i64,
    /// The style it belongs to, e.g. "Appetizer - Butler Style - (X - Servers)".
    pub style: String,
    /// "Serviceware", "Guestware", "Disposable Guestware" or "Table Setting".
    pub ware: String,
    /// The food item, e.g. "Vegetable Pakora". Empty for the style's heading row.
    pub item: String,
    /// One piece per line: `(X) 21" Black Slate Plate`.
    pub lines: String,
    /// Sauces served with the item, for rules counted per sauce. 0 is treated as 1.
    pub sauces: u32,
}

/// What a piece rule counts from.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Per {
    /// The guests the item is served to (the item's own count, else the event's).
    #[default]
    Guest,
    /// The style's servers, stations or tables (from a unit rule).
    Unit,
    /// The template's first piece: the plate, platter or griddle.
    Main,
    /// Another piece of the same template, named in `of`.
    Piece,
    /// The number of food items the event has in this style.
    Item,
    /// A fixed number per template.
    Event,
}

/// A count rule (settings section `ware_rule`, stored in the record's `data`).
///
/// count = round_up(base ÷ every × times [× sauces]) + extra
#[derive(Debug, Clone, Deserialize)]
#[serde(default)]
pub struct Rule {
    #[serde(skip)]
    pub id: i64,
    /// "unit": how many servers, stations or tables a style needs. "piece" (the default): how many of a piece.
    pub kind: String,
    /// Words to look for in the piece name, ignoring case. `|` separates alternatives: "Ramekin|Remekin".
    pub piece: String,
    /// Only styles whose name contains these words (e.g. "Butler"). Empty: every style.
    pub style: String,
    /// Only this food item. Empty: every item.
    pub item: String,
    pub per: Per,
    /// For `per: piece`: words naming the other piece.
    pub of: String,
    /// "1 per 25 guests" is every 25.
    pub every: f64,
    /// "2 per server" is times 2. 0 leaves the piece out.
    pub times: f64,
    /// Spares added at the end.
    pub extra: i64,
    /// Multiply by the item's number of sauces.
    pub each_sauce: bool,
    /// Lowest result (used by unit rules: at least 1 server).
    pub min: i64,
}

impl Default for Rule {
    fn default() -> Self {
        Rule {
            id: 0,
            kind: "piece".into(),
            piece: String::new(),
            style: String::new(),
            item: String::new(),
            per: Per::Guest,
            of: String::new(),
            every: 1.0,
            times: 1.0,
            extra: 0,
            each_sauce: false,
            min: 0,
        }
    }
}

impl Rule {
    fn is_unit(&self) -> bool {
        self.kind.trim().eq_ignore_ascii_case("unit")
    }
}

/// A food item on the event's menu.
#[derive(Debug, Clone)]
pub struct Pick {
    pub id: i64,
    pub item: String,
    pub style: String,
    /// Guests this item is for, when not the whole event (e.g. 150 plated).
    pub guests: Option<i64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum LineKind {
    /// `(X) piece`: counted by a rule.
    Count,
    /// `(12) piece`: the template already has a number.
    Fixed,
    /// Any other line, copied as it is.
    Text,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Line {
    pub piece: String,
    pub kind: LineKind,
    pub count: Option<i64>,
    pub rule_id: Option<i64>,
    /// Why a count is missing, empty when there is one.
    pub note: String,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Unit {
    /// "Servers", "Station", "Tables", … as written in the style name.
    pub name: String,
    pub count: Option<i64>,
    pub rule_id: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Block {
    /// The menu selection, or `None` for a style's heading row.
    pub selection_id: Option<i64>,
    pub template_id: i64,
    /// Blocks of the same style share this key ("appetizer / butler"), however the style is spelled.
    pub group: String,
    pub style: String,
    pub ware: String,
    /// The item name, or "<style> - <ware>" for a heading row.
    pub title: String,
    pub guests: i64,
    pub unit: Unit,
    pub lines: Vec<Line>,
    /// The finished long description: one line per piece, `(5) 21" Black Slate Plate`. Pieces counted 0 are left out.
    pub text: String,
    /// Every `(X)` has a number.
    pub complete: bool,
}

/// A food item with a style but no serviceware template.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Missing {
    pub selection_id: i64,
    pub item: String,
    pub style: String,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Report {
    pub guests: i64,
    pub blocks: Vec<Block>,
    pub missing: Vec<Missing>,
}

/// Groups style names written in different ways: "Appetizer - Display Station - (X - Station)" and
/// "Appetizer - Display Station (X - Station) Serviceware" are both "appetizer / display".
pub fn style_key(style: &str) -> String {
    const COURSES: [&str; 6] = [
        "appetizer",
        "main course",
        "dessert",
        "hot beverage",
        "cold beverage",
        "snack",
    ];
    // Order matters: "Family Style ... Pre set Serviceware" is family style; "Course Meals ... Pre-Set" is course meals.
    const KINDS: [(&str, &str); 11] = [
        ("butler", "butler"),
        ("family", "family"),
        ("course meal", "course meals"),
        ("buffet", "buffet"),
        ("action", "action"),
        ("display", "display"),
        ("self serv", "self served"),
        ("dry bar", "dry bar"),
        ("pre set", "pre set"),
        ("pre-set", "pre set"),
        ("preset", "pre set"),
    ];
    let l = style.to_lowercase();
    let course = COURSES.iter().find(|c| l.contains(*c));
    let kind = KINDS.iter().find(|(k, _)| l.contains(k)).map(|(_, v)| *v);
    match (course, kind) {
        (Some(c), Some(k)) => format!("{c} / {k}"),
        _ => l
            .split(|c: char| !c.is_alphanumeric())
            .filter(|w| !w.is_empty() && *w != "x")
            .collect::<Vec<_>>()
            .join(" "),
    }
}

/// The unit a style is counted in, taken from its name: "(X - Servers)" gives "Servers", "(X) Station" gives
/// "Station".
pub fn unit_name(style: &str) -> String {
    if let Some(start) = style.find('(') {
        let rest = &style[start + 1..];
        if let Some(end) = rest.find(')') {
            let inside = rest[..end]
                .trim()
                .trim_start_matches(['X', 'x'])
                .trim()
                .trim_start_matches('-')
                .trim();
            if !inside.is_empty() {
                return inside.to_string();
            }
            let word = rest[end + 1..]
                .trim_start()
                .trim_start_matches('-')
                .trim_start()
                .split(|c: char| !c.is_alphanumeric())
                .next()
                .unwrap_or("");
            if !word.is_empty() {
                return word.to_string();
            }
        }
    }
    "Units".into()
}

struct Parsed {
    piece: String,
    kind: LineKind,
    fixed: Option<i64>,
    raw: String,
}

/// Splits a template into lines. `(X) piece`, `() piece` and `( ) piece` are counted; `(12) piece` keeps its
/// number; anything else ("(IF MOS)", notes) is text. Tripleseat's editor sometimes breaks "(X)" after the
/// bracket, so a line that is only "(" is joined to the next one.
fn parse(lines: &str) -> Vec<Parsed> {
    let mut out = Vec::new();
    let mut carry = false;
    for raw in lines.lines() {
        let l = raw.trim();
        if l.is_empty() {
            continue;
        }
        if l == "(" {
            carry = true;
            continue;
        }
        let l = if std::mem::take(&mut carry) {
            format!("({l}")
        } else {
            l.to_string()
        };
        out.push(parse_line(l));
    }
    out
}

fn parse_line(l: String) -> Parsed {
    if let Some(rest) = l.strip_prefix('(')
        && let Some(close) = rest.find(')')
    {
        let inside = rest[..close].trim();
        let piece = rest[close + 1..].trim();
        if !piece.is_empty() {
            if inside.is_empty() || inside.eq_ignore_ascii_case("x") {
                return Parsed {
                    piece: piece.to_string(),
                    kind: LineKind::Count,
                    fixed: None,
                    raw: l.clone(),
                };
            }
            if let Ok(n) = inside.parse::<i64>() {
                return Parsed {
                    piece: piece.to_string(),
                    kind: LineKind::Fixed,
                    fixed: Some(n),
                    raw: l.clone(),
                };
            }
        }
    }
    Parsed {
        piece: l.clone(),
        kind: LineKind::Text,
        fixed: None,
        raw: l,
    }
}

/// True if `text` contains any of the `|`-separated words, ignoring case.
fn has_words(words: &str, text: &str) -> bool {
    let t = text.to_lowercase();
    words
        .split('|')
        .map(str::trim)
        .filter(|w| !w.is_empty())
        .any(|w| t.contains(&w.to_lowercase()))
}

/// The most specific piece rule for a line: one for the item beats one for the style, which beats a general one;
/// then the longer piece words win. Among equals, the first rule (by position) wins.
fn piece_rule<'a>(rules: &'a [Rule], piece: &str, style: &str, item: &str) -> Option<&'a Rule> {
    let mut best: Option<(&Rule, (bool, bool, usize))> = None;
    for r in rules.iter().filter(|r| !r.is_unit()) {
        if r.piece.trim().is_empty() || !has_words(&r.piece, piece) {
            continue;
        }
        let for_style = !r.style.trim().is_empty();
        if for_style && !has_words(&r.style, style) {
            continue;
        }
        let for_item = !r.item.trim().is_empty();
        if for_item && !r.item.trim().eq_ignore_ascii_case(item.trim()) {
            continue;
        }
        let score = (for_item, for_style, r.piece.trim().len());
        if best.is_none_or(|(_, s)| score > s) {
            best = Some((r, score));
        }
    }
    best.map(|(r, _)| r)
}

/// The unit rule for a style: the one with the longest matching style words; a rule with no style words covers
/// every style.
fn unit_rule<'a>(rules: &'a [Rule], style: &str) -> Option<&'a Rule> {
    let mut best: Option<(&Rule, usize)> = None;
    for r in rules.iter().filter(|r| r.is_unit()) {
        let words = r.style.trim();
        if !words.is_empty() && !has_words(words, style) {
            continue;
        }
        if best.is_none_or(|(_, s)| words.len() > s) {
            best = Some((r, words.len()));
        }
    }
    best.map(|(r, _)| r)
}

/// round_up(base ÷ every × times × sauces) + extra, never below `min`.
fn apply(base: i64, r: &Rule, sauces: u32) -> i64 {
    let every = if r.every > 0.0 { r.every } else { 1.0 };
    let times = if r.times >= 0.0 { r.times } else { 1.0 };
    let s = if r.each_sauce {
        sauces.max(1) as f64
    } else {
        1.0
    };
    let v = base as f64 / every * times * s;
    // The small margin keeps 2.0000000001 (floating point noise) from rounding up to 3.
    let n = ((v - 1e-9).ceil().max(0.0) as i64) + r.extra.max(0);
    n.max(r.min.max(0))
}

/// Fills one template.
pub fn fill(
    t: &Template,
    style: &str,
    item: &str,
    guests: i64,
    items_in_style: i64,
    rules: &[Rule],
) -> (Unit, Vec<Line>, String, bool) {
    let unit = {
        let name = unit_name(style);
        match unit_rule(rules, style) {
            Some(r) if guests > 0 => Unit {
                name,
                count: Some(apply(guests, r, 1).max(1)),
                rule_id: Some(r.id),
            },
            Some(r) => Unit {
                name,
                count: None,
                rule_id: Some(r.id),
            },
            None => Unit {
                name,
                count: None,
                rule_id: None,
            },
        }
    };
    let parsed = parse(&t.lines);
    let main = parsed.iter().position(|p| p.kind != LineKind::Text);
    let mut counts: Vec<Option<i64>> = parsed.iter().map(|p| p.fixed).collect();
    let mut rule_ids: Vec<Option<i64>> = vec![None; parsed.len()];
    let mut notes: Vec<String> = vec![String::new(); parsed.len()];

    // Lines can depend on other lines (a tong per plate), so go round until nothing changes.
    loop {
        let mut progress = false;
        for i in 0..parsed.len() {
            if parsed[i].kind != LineKind::Count || counts[i].is_some() {
                continue;
            }
            let Some(r) = piece_rule(rules, &parsed[i].piece, style, item) else {
                notes[i] = "No count rule for this piece yet".into();
                continue;
            };
            rule_ids[i] = Some(r.id);
            let base: Result<i64, String> = match r.per {
                Per::Guest if guests > 0 => Ok(guests),
                Per::Guest => Err("No guest count".into()),
                Per::Unit => unit.count.ok_or_else(|| {
                    format!("No rule yet for how many {}", unit.name.to_lowercase())
                }),
                Per::Main => match main {
                    Some(m) if m == i => {
                        Err("The first piece can't be counted per itself; pick another base".into())
                    }
                    Some(m) => counts[m]
                        .ok_or_else(|| format!("Needs the count of {} first", parsed[m].piece)),
                    None => Err("This template has no first piece".into()),
                },
                Per::Piece if r.of.trim().is_empty() => {
                    Err("The rule doesn't say which other piece to count from".into())
                }
                Per::Piece => match parsed.iter().enumerate().find(|(j, p)| {
                    *j != i && p.kind != LineKind::Text && has_words(&r.of, &p.piece)
                }) {
                    Some((j, p)) => {
                        counts[j].ok_or_else(|| format!("Needs the count of {} first", p.piece))
                    }
                    None => Err(format!("No \"{}\" line in this template", r.of.trim())),
                },
                Per::Item => Ok(items_in_style.max(1)),
                Per::Event => Ok(1),
            };
            match base {
                Ok(b) => {
                    counts[i] = Some(apply(b, r, t.sauces));
                    notes[i].clear();
                    progress = true;
                }
                Err(why) => notes[i] = why,
            }
        }
        if !progress {
            break;
        }
    }

    let lines: Vec<Line> = parsed
        .iter()
        .enumerate()
        .map(|(i, p)| Line {
            piece: p.piece.clone(),
            kind: p.kind,
            count: counts[i],
            rule_id: rule_ids[i],
            note: if p.kind == LineKind::Count && counts[i].is_none() {
                notes[i].clone()
            } else {
                String::new()
            },
        })
        .collect();
    let text = parsed
        .iter()
        .zip(&lines)
        .filter_map(|(p, l)| match (p.kind, l.count) {
            (LineKind::Count, Some(0)) => None,
            (LineKind::Count, Some(n)) => Some(format!("({n}) {}", p.piece)),
            (LineKind::Count, None) => Some(format!("(X) {}", p.piece)),
            _ => Some(p.raw.clone()),
        })
        .collect::<Vec<_>>()
        .join("\n");
    let complete = lines
        .iter()
        .all(|l| l.kind != LineKind::Count || l.count.is_some());
    (unit, lines, text, complete)
}

fn ware_rank(w: &str) -> (usize, String) {
    let pos = WARES
        .iter()
        .position(|x| x.eq_ignore_ascii_case(w.trim()))
        .unwrap_or(WARES.len());
    (pos, w.trim().to_lowercase())
}

/// Every serviceware block for an event: per style, the heading row once, then one block per item, for each
/// ware type the templates have.
pub fn report(event_guests: i64, picks: &[Pick], templates: &[Template], rules: &[Rule]) -> Report {
    let event_guests = event_guests.max(0);
    // Styles in the order the menu first uses them.
    let mut styles: Vec<(String, String)> = Vec::new();
    for p in picks.iter().filter(|p| !p.style.trim().is_empty()) {
        let key = style_key(&p.style);
        if !styles.iter().any(|(k, _)| *k == key) {
            styles.push((key, p.style.trim().to_string()));
        }
    }
    let mut wares: Vec<&str> = templates.iter().map(|t| t.ware.trim()).collect();
    wares.sort_by_key(|w| ware_rank(w));
    wares.dedup_by(|a, b| a.eq_ignore_ascii_case(b));

    let mut blocks = Vec::new();
    for (key, style) in &styles {
        let in_style: Vec<&Pick> = picks
            .iter()
            .filter(|p| !p.style.trim().is_empty() && style_key(&p.style) == *key)
            .collect();
        let n_items = in_style.len() as i64;
        for ware in &wares {
            let of_ware = |t: &&Template| {
                style_key(&t.style) == *key && t.ware.trim().eq_ignore_ascii_case(ware)
            };
            for t in templates
                .iter()
                .filter(of_ware)
                .filter(|t| t.item.trim().is_empty())
            {
                let (unit, lines, text, complete) =
                    fill(t, style, "", event_guests, n_items, rules);
                blocks.push(Block {
                    selection_id: None,
                    template_id: t.id,
                    group: key.clone(),
                    style: style.clone(),
                    ware: t.ware.trim().to_string(),
                    title: format!("{style} - {}", t.ware.trim()),
                    guests: event_guests,
                    unit,
                    lines,
                    text,
                    complete,
                });
            }
            for p in &in_style {
                let guests = p.guests.filter(|g| *g > 0).unwrap_or(event_guests);
                for t in templates.iter().filter(of_ware).filter(|t| {
                    !t.item.trim().is_empty() && t.item.trim().eq_ignore_ascii_case(p.item.trim())
                }) {
                    let (unit, lines, text, complete) =
                        fill(t, &p.style, &p.item, guests, n_items, rules);
                    blocks.push(Block {
                        selection_id: Some(p.id),
                        template_id: t.id,
                        group: key.clone(),
                        style: p.style.trim().to_string(),
                        ware: t.ware.trim().to_string(),
                        title: p.item.trim().to_string(),
                        guests,
                        unit,
                        lines,
                        text,
                        complete,
                    });
                }
            }
        }
    }
    let missing = picks
        .iter()
        .filter(|p| !p.style.trim().is_empty())
        .filter(|p| !blocks.iter().any(|b| b.selection_id == Some(p.id)))
        .map(|p| Missing {
            selection_id: p.id,
            item: p.item.clone(),
            style: p.style.clone(),
        })
        .collect();
    Report {
        guests: event_guests,
        blocks,
        missing,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BUTLER: &str = "Appetizer - Butler Style - (X - Servers)";

    fn pakora() -> Template {
        Template {
            id: 1,
            style: format!("{BUTLER} Serviceware"),
            ware: "Serviceware".into(),
            item: "Vegetable Pakora".into(),
            lines: "(X) 21\" Black Slate Plate\n(X) 4\" Chrome Pastry Tong\n(X) 5oz White Porcelain Remekin\n(X) 4\" Stainless Steel Teaspoon".into(),
            sauces: 1,
        }
    }

    fn rule(id: i64, piece: &str, per: Per) -> Rule {
        Rule {
            id,
            piece: piece.into(),
            per,
            ..Rule::default()
        }
    }

    /// The defaults the user accepted: tong and ramekin per plate, teaspoon per ramekin.
    fn defaults() -> Vec<Rule> {
        vec![
            rule(10, "Tong", Per::Main),
            Rule {
                each_sauce: true,
                ..rule(11, "Ramekin|Remekin", Per::Main)
            },
            Rule {
                of: "Ramekin|Remekin".into(),
                ..rule(12, "Teaspoon", Per::Piece)
            },
        ]
    }

    fn servers_every(n: f64) -> Rule {
        Rule {
            id: 20,
            kind: "unit".into(),
            style: "Butler".into(),
            every: n,
            min: 1,
            ..Rule::default()
        }
    }

    #[test]
    fn style_names_group_across_spellings() {
        assert_eq!(style_key(BUTLER), "appetizer / butler");
        assert_eq!(
            style_key("Appetizer - Butler Style - (X - Servers) Serviceware"),
            "appetizer / butler"
        );
        assert_eq!(
            style_key("Appetizer - Butler Pass - (X) Servers - Guestware"),
            "appetizer / butler"
        );
        assert_eq!(
            style_key("Appetizer - Display Station - (X - Station)"),
            "appetizer / display"
        );
        assert_eq!(
            style_key("Appetizer - Display Station (X - Station) Serviceware"),
            "appetizer / display"
        );
        assert_eq!(
            style_key("Main Course - Family Style - (X - Tables) - Pre set Serviceware"),
            "main course / family"
        );
        assert_eq!(
            style_key("Main Course - Course Meals - (X) Pax/Guests - Pre-Set"),
            "main course / course meals"
        );
        assert_eq!(
            style_key("Main Course - Pre Set - (X Tables)"),
            "main course / pre set"
        );
        assert_ne!(
            style_key(BUTLER),
            style_key("Appetizer - Buffet Style - (X - Station)")
        );
    }

    #[test]
    fn unit_names_come_from_the_style() {
        assert_eq!(unit_name(BUTLER), "Servers");
        assert_eq!(
            unit_name("Appetizer - Action Station - (X) Station - Serviceware"),
            "Station"
        );
        assert_eq!(unit_name("Main Course - Pre Set - (X Tables)"), "Tables");
        assert_eq!(unit_name("Fusion"), "Units");
    }

    #[test]
    fn lines_parse_like_tripleseat_writes_them() {
        let p = parse(
            "(X) 21\" Black Slate Plate\n() 4\" Tasting Spoon\n( ) Glass Risers\n(6) 2\" Deep Platter\n(IF MOS)\n(\nX) 8oz Ramekin\n\nNote",
        );
        let kinds: Vec<_> = p.iter().map(|x| x.kind).collect();
        assert_eq!(
            kinds,
            [
                LineKind::Count,
                LineKind::Count,
                LineKind::Count,
                LineKind::Fixed,
                LineKind::Text,
                LineKind::Count,
                LineKind::Text
            ]
        );
        assert_eq!(p[0].piece, "21\" Black Slate Plate");
        assert_eq!(p[3].fixed, Some(6));
        assert_eq!(p[5].piece, "8oz Ramekin");
    }

    #[test]
    fn nothing_is_guessed_without_a_rule_for_the_plate() {
        let (_, lines, text, complete) =
            fill(&pakora(), BUTLER, "Vegetable Pakora", 150, 1, &defaults());
        assert!(!complete);
        assert_eq!(lines[0].count, None);
        assert_eq!(lines[0].note, "No count rule for this piece yet");
        // The tong waits for the plate instead of inventing a number.
        assert_eq!(lines[1].count, None);
        assert!(
            lines[1]
                .note
                .starts_with("Needs the count of 21\" Black Slate Plate")
        );
        assert!(text.starts_with("(X) 21\" Black Slate Plate\n(X) 4\" Chrome Pastry Tong"));
    }

    #[test]
    fn counts_follow_the_plate_once_the_plate_has_a_rule() {
        let mut rules = defaults();
        rules.push(servers_every(25.0));
        rules.push(rule(30, "Slate Plate", Per::Unit)); // 1 plate per server
        let t = Template {
            sauces: 2,
            ..pakora()
        };
        let (unit, lines, text, complete) = fill(&t, BUTLER, "Vegetable Pakora", 120, 3, &rules);
        assert_eq!(
            unit,
            Unit {
                name: "Servers".into(),
                count: Some(5),
                rule_id: Some(20)
            }
        ); // 120 / 25 = 4.8 -> 5
        let counts: Vec<_> = lines.iter().map(|l| l.count).collect();
        assert_eq!(counts, [Some(5), Some(5), Some(10), Some(10)]); // 2 sauces: 2 ramekins and 2 teaspoons per plate
        assert!(complete);
        assert_eq!(
            text,
            "(5) 21\" Black Slate Plate\n(5) 4\" Chrome Pastry Tong\n(10) 5oz White Porcelain Remekin\n(10) 4\" Stainless Steel Teaspoon"
        );
    }

    #[test]
    fn rounding_spares_minimums_and_zero() {
        let r = Rule {
            every: 25.0,
            times: 1.0,
            ..Rule::default()
        };
        assert_eq!(apply(100, &r, 1), 4);
        assert_eq!(apply(101, &r, 1), 5);
        let r = Rule {
            times: 2.5,
            extra: 3,
            ..Rule::default()
        };
        assert_eq!(apply(10, &r, 1), 28); // 25 + 3 spares
        let r = Rule {
            times: 0.1,
            ..Rule::default()
        };
        assert_eq!(apply(30, &r, 1), 3); // 3.0000000000000004 must not become 4
        let r = Rule {
            times: 0.0,
            ..Rule::default()
        };
        assert_eq!(apply(300, &r, 1), 0);
        let r = Rule {
            every: 200.0,
            min: 1,
            ..Rule::default()
        };
        assert_eq!(apply(30, &r, 1), 1);
    }

    #[test]
    fn the_most_specific_rule_wins() {
        let rules = vec![
            rule(1, "Tong", Per::Event),
            Rule {
                style: "Display".into(),
                ..rule(2, "Tong", Per::Event)
            },
            Rule {
                times: 2.0,
                item: "Vegetable Pakora".into(),
                ..rule(3, "Tong", Per::Event)
            },
            Rule {
                style: "Butler".into(),
                ..rule(4, "Pastry Tong", Per::Event)
            },
        ];
        assert_eq!(
            piece_rule(&rules, "4\" Chrome Pastry Tong", BUTLER, "Vegetable Pakora").map(|r| r.id),
            Some(3)
        );
        assert_eq!(
            piece_rule(&rules, "4\" Chrome Pastry Tong", BUTLER, "Falafel").map(|r| r.id),
            Some(4)
        );
        assert_eq!(
            piece_rule(
                &rules,
                "9\" Serrated Serving Tong",
                "Appetizer - Display Station",
                "Falafel"
            )
            .map(|r| r.id),
            Some(2)
        );
        assert_eq!(
            piece_rule(
                &rules,
                "12\" Large Chrome Serving Tongs",
                "Main Course - Buffet",
                "Rice"
            )
            .map(|r| r.id),
            Some(1)
        );
        assert_eq!(
            piece_rule(&rules, "Glass Riser", BUTLER, "Falafel").map(|r| r.id),
            None
        );
    }

    #[test]
    fn a_zero_count_leaves_the_size_out() {
        let t = Template {
            lines: "(X) 1Q Chrome Hammered Sauce Bowl\n(X) 2Q Chrome Hammered Sauce Bowl\n(X) 3Q Chrome Hammered Sauce Bowl".into(),
            ..pakora()
        };
        let rules = vec![
            Rule {
                times: 0.0,
                ..rule(1, "Sauce Bowl", Per::Event)
            },
            Rule {
                item: "Vegetable Pakora".into(),
                ..rule(2, "2Q Chrome", Per::Event)
            },
        ];
        let (_, lines, text, complete) = fill(
            &t,
            "Appetizer - Display Station",
            "Vegetable Pakora",
            300,
            1,
            &rules,
        );
        assert!(complete);
        assert_eq!(
            lines.iter().map(|l| l.count).collect::<Vec<_>>(),
            [Some(0), Some(1), Some(0)]
        );
        assert_eq!(text, "(1) 2Q Chrome Hammered Sauce Bowl");
    }

    #[test]
    fn report_has_heading_rows_items_and_missing_templates() {
        let heading = Template {
            id: 2,
            style: "Appetizer - Butler Pass - (X) Servers - Serviceware".into(),
            ware: "Serviceware".into(),
            item: String::new(),
            lines: "(X) White Cotton Gloves\n(X) Mini Label Holder".into(),
            sauces: 0,
        };
        let disposable = Template {
            id: 3,
            style: "Appetizer - Butler Style - (X - Servers) Disposable Guestware".into(),
            ware: "Disposable Guestware".into(),
            item: "vegetable pakora".into(),
            lines: "(X) 3X3 Disposable Clear Wavy Edge Plate".into(),
            sauces: 0,
        };
        let picks = vec![
            Pick {
                id: 7,
                item: "Vegetable Pakora".into(),
                style: BUTLER.into(),
                guests: None,
            },
            Pick {
                id: 8,
                item: "Chicken Biryani".into(),
                style: BUTLER.into(),
                guests: Some(40),
            },
            Pick {
                id: 9,
                item: "Garden Salad".into(),
                style: String::new(),
                guests: None,
            },
        ];
        let mut rules = defaults();
        rules.push(servers_every(25.0));
        rules.push(Rule {
            times: 2.0,
            ..rule(40, "Gloves", Per::Unit)
        });
        rules.push(rule(41, "Label Holder", Per::Item));
        rules.push(rule(42, "Wavy Edge Plate", Per::Guest));
        let r = report(100, &picks, &[disposable, pakora(), heading], &rules);
        let titles: Vec<_> = r
            .blocks
            .iter()
            .map(|b| (b.ware.as_str(), b.title.as_str(), b.selection_id))
            .collect();
        assert_eq!(
            titles,
            [
                (
                    "Serviceware",
                    "Appetizer - Butler Style - (X - Servers) - Serviceware",
                    None
                ),
                ("Serviceware", "Vegetable Pakora", Some(7)),
                ("Disposable Guestware", "Vegetable Pakora", Some(7)),
            ]
        );
        assert_eq!(
            r.blocks[0].text,
            "(8) White Cotton Gloves\n(2) Mini Label Holder"
        ); // 4 servers x 2; 2 items
        assert_eq!(
            r.blocks[2].text,
            "(100) 3X3 Disposable Clear Wavy Edge Plate"
        );
        assert_eq!(
            r.missing,
            [Missing {
                selection_id: 8,
                item: "Chicken Biryani".into(),
                style: BUTLER.into()
            }]
        );
    }

    #[test]
    fn an_item_guest_count_overrides_the_event() {
        let t = Template {
            lines: "(X) 6oz Clear Plastic Sundae Cup".into(),
            ..pakora()
        };
        let picks = vec![Pick {
            id: 1,
            item: "Vegetable Pakora".into(),
            style: BUTLER.into(),
            guests: Some(150),
        }];
        let r = report(380, &picks, &[t], &[rule(1, "Sundae Cup", Per::Guest)]);
        assert_eq!(r.blocks[0].guests, 150);
        assert_eq!(r.blocks[0].text, "(150) 6oz Clear Plastic Sundae Cup");
    }

    #[test]
    fn no_guest_count_is_flagged() {
        let picks = vec![Pick {
            id: 1,
            item: "Vegetable Pakora".into(),
            style: BUTLER.into(),
            guests: None,
        }];
        let r = report(
            0,
            &picks,
            &[pakora()],
            &[rule(1, "Slate Plate", Per::Guest)],
        );
        assert_eq!(r.blocks[0].lines[0].note, "No guest count");
        assert!(!r.blocks[0].complete);
    }
}
