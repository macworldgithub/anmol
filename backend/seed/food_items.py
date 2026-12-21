"""Build the food table for the catering calculator (backend/src/catering.rs).

Usage:
    python -I backend/seed/food_items.py "<Master Menu (Quantity Calculator).xlsx>" [research/raw/ts_api/lines.json]

Writes backend/seed/food_items.json: one record per food item of the Excel's *Master Catering* sheet, with
its components, copied exactly as written (portion D, unit E, pieces per bread from G's divisor, capacity H,
container M, meat lb per tray K, case size J, status Q). Where a row's own formula is broken (#REF!, a formula
that reads another row, a typed total), the calculator still uses the row's own D and H; each such case is
listed in the record's `fixes`.

Items the Excel does not have get a record built from past events when the optional second argument (the
gitignored dump of closed Tripleseat events) is given: the median Full Trays per guest, pieces per guest and
meat lb per Full Tray of at least 3 past lines. Those records carry `source: "site"` and hold no client data.
"""
import json
import re
import statistics as st
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

import openpyxl

HERE = Path(__file__).resolve().parent
COURSES = {"APPETIZER": "Appetizer", "MAIN COURSE": "Main Course", "DESSERT": "Dessert",
           "COLD BEVERAGES": "Cold Beverage", "HOT BEVERAGES": "Hot Beverage", "SNACKS": "Snacks"}
STYLES = {"BUFFET": "Buffet", "BUTLER": "Butler", "ACTION": "Action", "DISPLAY": "Display", "FAMILY": "Family"}
# Components that are only sent when the item is made on site (MOS): the raw ingredients and the batter.
MOS_WORDS = re.compile(r"\b(besan|basin|batter|cutting|raw)\b", re.I)
RAW_MAIN = {"chicken", "vegetable", "vegetables", "veggies", "fish", "shrimp", "paneer", "beef", "mutton", "lamb"}


def trim(x):
    return f"{x:g}"


def num(v):
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def norm(s):
    return re.sub(r"[^a-z]", "", re.sub(r"\(.*?\)", "", str(s).lower()))


def unit_of(e):
    e = str(e or "").strip().lower()
    return "oz" if e.startswith("oz") else "pc" if e.startswith("pc") else "pkt" if e.startswith("pkt") else e or "oz"


def container_of(m):
    m = str(m or "").strip()
    u = m.upper().replace(" ", "")
    return {"FT": "FT", "MT": "MT", "ST": "ST", "QT": "QT", "8OZ": "8 Oz", "16OZ": "16 Oz", "6OZ": "6 Oz", "4OZ": "4 Oz",
            "PC": "Pcs", "PCS": "Pcs", "PIECES": "Pcs", "PKTS": "Pkts", "PKT": "Pkts", "CS": "Cs", "PACK": "Pack"}.get(u, m or "FT")


def excel_rows(path):
    wb = openpyxl.load_workbook(path)
    ws = wb["Master Catering"]
    course = style = category = None
    items, cur = [], None
    for r in range(2, ws.max_row + 1):
        a, b, d = (ws.cell(r, c).value for c in (1, 2, 4))
        fill = ws.cell(r, 1).fill.fgColor.rgb
        if fill == "FFFF9900":  # course row (orange); some also start a style
            c = ws.cell(r, 3).value if isinstance(ws.cell(r, 3).value, str) else ws.cell(r, 5).value
            course = COURSES.get(str(c).strip().upper(), course)
        if fill in ("FFFF9900", "FFFF0000") and a:  # style row (red)
            style = STYLES.get(str(a).strip().upper(), str(a).strip().title())
            category = None
            continue
        if fill == "FFFF9900":
            continue
        if d is None:
            if a and fill == "FFFFFF00":  # category row (yellow)
                category = str(a).strip()
            elif all(ws.cell(r, c).value in (None, "") for c in range(1, 14)):
                cur = None  # a blank row ends the item: rows after it are not its components
            continue
        f, g, h, l = (ws[f"{c}{r}"].value for c in "FGHL")
        fixes = []
        if isinstance(f, str) and "#REF!" in f:
            fixes.append(f"F{r} was {f}; guests x D of this row is used")
        elif isinstance(f, str) and f.startswith("="):
            refs = {int(x) for x in re.findall(r"[A-Z]+(\d+)", f)}
            if refs and refs != {r}:
                fixes.append(f"F{r} = {f} reads another row; guests x D of this row is used")
        gs = str(g or "")
        mdiv = re.search(r"F\d+/(\d+)", gs)
        per_bread = float(mdiv.group(1)) if mdiv and mdiv.group(1) not in ("16",) else 1.0
        per_32 = per_bread == 32  # G = F/32: ounces to quarts (the falooda syrups)
        if per_32:
            per_bread = 1.0
        cap = num(h)
        cap_in_g = cap is None and num(g) is not None
        if cap_in_g:  # Snacks rows typed the capacity in G
            cap = num(g)
            fixes.append(f"H{r} is empty; the capacity typed in G{r} ({g}) is used")
        if isinstance(l, (int, float)):
            fixes.append(f"L{r} is typed ({l}); G/H is used")
        elif isinstance(l, str) and l.startswith("=") and re.findall(r"[A-Z]+(\d+)", l) and \
                {int(x) for x in re.findall(r"[A-Z]+(\d+)", l)} != {r}:
            fixes.append(f"L{r} = {l} reads another row; G/H of this row is used")
        # Where the case column divides by K (O = F/K, P = L/K), K is pieces per case, not meat lb per tray.
        k_is_case = any(re.search(r"/K\d+", str(ws[f"{c}{r}"].value or "")) for c in "OP")
        kval = num(ws[f"K{r}"].value) or 0.0
        # K is meat lb per tray only where the Excel works out a meat total (column N); without N it is not meat
        # (Sweet Chili Sauce has K = 125, rice K = 5) and no Lb is written.
        n_cell = ws[f"N{r}"].value
        meat_row = n_cell not in (None, "")
        row = {
            "row": r, "portion": num(d), "unit": unit_of(ws[f"E{r}"].value), "per_bread": per_bread,
            "capacity": cap, "container": container_of(ws[f"M{r}"].value),
            "meat_per_tray": 0.0 if k_is_case or not meat_row else kval,
            "case_size": kval if k_is_case else (num(ws[f"J{r}"].value) or 0.0),
            "case_label": str(ws[f"P{r}"].value or "").strip() if not str(ws[f"P{r}"].value or "").startswith("=") else "",
            "status": str(ws[f"Q{r}"].value or "").strip(), "fixes": fixes,
        }
        # Ounces or a plain count: column E and the ÷16 in column G sometimes disagree, and once both say ounces
        # where the tray size H can only be pieces (Gulab Jamun, row 1290). H decides, because it is the size of
        # one container: a QT holds about 2 lb (or 32 oz), a Full Tray 7-25 lb (or 40-120 pieces).
        if per_32 and row["unit"] == "oz" and cap:
            # The Excel: guests × D oz ÷ 32 = quarts ÷ H. Kept in ounces: ÷ (32 × H) oz.
            row["unit"], row["capacity"] = "n", cap * 32
            row["fixes"].append(f"G{r} divides by 32 (oz to QT): {trim(cap * 32)} oz per {row['container']}")
        if cap_in_g and row["unit"] == "oz" and re.fullmatch(r"=\(?F%d/G%d\)?" % (r, r), str(l or "").replace(" ", "")):
            # L = F/G with F in ounces: the capacity typed in G is ounces per tray (no ÷16).
            row["unit"] = "n"
            row["fixes"].append(f"L{r} = F/G: G{r} ({g}) is ounces per {row['container']}, so no ÷16")
        g_plain = bool(re.fullmatch(r"=(SUM\()?F\d+\)?", gs.replace(" ", "")))
        g_16 = bool(re.search(r"F\d+/16\b", gs))
        m_up, hv = row["container"].upper().replace(" ", ""), cap or 0
        h_is_lb = hv <= (25 if m_up in ("FT", "MT", "ST") else 6 if m_up == "QT" else 1)
        e_unit = row["unit"]
        if e_unit == "oz" and g_plain:
            if h_is_lb:
                row["fixes"].append(f"G{r} = F has no ÷16, but H{r} ({trim(hv)}) is lb per {row['container']}; ÷16 is used")
            else:
                row["unit"] = "n"
                row["fixes"].append(f"E{r} says oz; G{r} = F and H{r} ({trim(hv)}) is ounces per {row['container']}, "
                                    "so the amount is not divided by 16")
        elif e_unit in ("pc", "pkt") and g_16:
            if h_is_lb:
                row["unit"] = "oz"
                row["fixes"].append(f"E{r} says {e_unit}; G{r} divides by 16 and H{r} ({trim(hv)}) is lb, so ounces are used")
            else:
                row["fixes"].append(f"G{r} divides by 16, but E{r} says {e_unit} and H{r} ({trim(hv)}) is pieces; no ÷16")
        elif e_unit == "oz" and g_16 and m_up in ("FT", "MT", "ST") and hv > 40:
            row["unit"] = "pc"
            row["fixes"].append(f"E{r} says oz and G{r} divides by 16, but H{r} ({trim(hv)}) per {row['container']} can only "
                                f"be pieces: D is pieces per guest (as the owner read row 1290, 2026-12-11)")
        row["h_is_pieces"] = per_bread > 1 and hv > 30
        if row["h_is_pieces"]:
            row["fixes"].append(f"H{r} ({trim(hv)}) is read as pieces per {row['container']}: guests × D ÷ H, as the site's "
                                f"picklists show (over 30 per tray cannot be dough); G{r} (÷{trim(per_bread)}) is the dough count")
        if course in ("Cold Beverage", "Hot Beverage"):
            row["fixes"].append(f"L{r} = F/G is always 16; drinks are counted in gallons (128 oz)")
        name = str(a).strip() if a else None
        if name and name.lower().startswith("total weight"):
            name = None  # a mislabelled component row
        if name:
            cur = dict(row, course=course, style=style, category=category or "", item=name, components=[])
            items.append(cur)
        elif cur is not None:
            cname = str(b or a or "").strip().lstrip("-").strip()
            if not cname:
                continue
            if re.fullmatch(r"[\d.]+", cname):
                cur["fixes"].append(f"Row {r} has no name (B{r} is {cname}); it is left out")
                continue
            row["name"] = cname
            low = cname.lower()
            row["mos_only"] = bool(MOS_WORDS.search(low)) or low in RAW_MAIN or low.endswith((" veggies",))
            cur["components"].append(row)
    drop_orphans(items)
    return items


def drop_orphans(items):
    """A set of components pasted under the wrong item (the Ghobi Manchurian parts under Chicken Turkish Kabab,
    rows 1273-1277): the same named set exists under another item whose name shares a word with the parts, while
    this item's name shares none. Those components are left out and noted."""
    def words(s):
        return {w for w in re.findall(r"[a-z]{4,}", s.lower())}
    for it in items:
        names = frozenset(norm(c["name"]) for c in it["components"])
        if len(names) < 3:
            continue
        part_words = set().union(*(words(c["name"]) for c in it["components"]))
        if part_words & words(it["item"]):
            continue
        owner = next((o for o in items if o is not it and norm(o["item"]) != norm(it["item"])
                      and frozenset(norm(c["name"]) for c in o["components"]) == names
                      and part_words & words(o["item"])), None)
        if owner:
            rows = ", ".join(str(c["row"]) for c in it["components"])
            it["fixes"].append(f"Rows {rows} are the {owner['item']} parts pasted under this item; they are left out")
            it["components"] = []


def written_as_parts(items, lines_path):
    """Whether staff write only an item's parts, not the item's total (Malai Kofta: "Kofta Sauce" and "Kofta
    Balls"). The Excel's item row is the dish total; this marks the items where the parts are what is sent:
    - a condiment set: the item and all of at least 2 parts in quarts or cups, the parts adding up to the item's
      portion and none of them the item itself (Fruit Tray, Paan), or
    - an item named Garnish or Condiments, or
    - past events and the site's picklist templates: in at least half of 3+ lines the first line names one of
      the item's tray or piece parts."""
    cups = {"QT", "8 Oz", "16 Oz", "6 Oz"}
    firsts = defaultdict(list)
    if lines_path:
        for l in json.loads(Path(lines_path).read_text(encoding="utf-8")):
            if l["tab"] == "Food" and l["long"]:
                firsts[norm(l["name"])].append(l["long"].split("\n")[0].lower())
        # the site's own picklist templates count too
        pick = Path(lines_path).with_name("picklists.json")
        if pick.exists():
            for p in json.loads(pick.read_text(encoding="utf-8")):
                for li in p["line_items"]:
                    text = re.sub(r"<[^>]+>", "\n", li.get("long_description") or "")
                    first = next((t.strip() for t in text.split("\n") if re.match(r"\s*\d", t)), "")
                    if li["line_item_category_id"] == 42731 and first:
                        firsts[norm(re.sub(r"<[^>]+>", "", li["description"] or ""))].append(first.lower())
    for it in items:
        parts = [c for c in it["components"] if not c["mos_only"]]
        it["parts_only"] = False
        total = sum(c["portion"] or 0 for c in parts)
        if parts and re.search(r"garnish|condiment", it["item"], re.I):
            it["parts_only"] = True
            continue
        if (len(parts) >= 2 and it["container"] in cups and all(c["container"] in cups for c in parts)
                and total >= 0.9 * (it["portion"] or 0) and not any(norm(c["name"]) == norm(it["item"]) for c in parts)):
            it["parts_only"] = True
            continue
        trays = [c for c in parts if c["container"] in ("FT", "MT", "ST", "Pcs", "Pkts", "Cs")]
        seen = firsts.get(norm(it["item"]), [])
        if trays and len(seen) >= 3:
            own = set(re.findall(r"[a-z]{4,}", it["item"].lower()))
            # a part's own words; a part named by a word of the item (Ghobi of Ghobi Manchurian) keeps that word
            keys = [[w for w in re.findall(r"[a-z]{4,}", c["name"].lower()) if w not in own or norm(c["name"]) != norm(it["item"])
                     and len(re.findall(r"[a-z]{4,}", c["name"].lower())) == 1] for c in trays]
            named = sum(any(w in f for ws_ in keys for w in ws_) for f in seen)
            it["parts_only"] = named * 2 >= len(seen)


def site_items(path, excel_names):
    """Median amounts per guest of food items the Excel does not have, from closed Tripleseat events."""
    lines = json.loads(Path(path).read_text(encoding="utf-8"))
    acc: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"ft": [], "pc": [], "lb": [], "name": None, "heads": defaultdict(int)})

    def ft_eq(f):
        m = re.match(r"\s*(\d+(?:\.\d+)?)\s*FT\b", f)
        if m:
            return float(m.group(1))
        m = re.match(r"\s*(?:(\d+)\s*Full(?:\s*Trays?)?)?\s*&?\s*(?:(\d+)\s*(Medium|Small)\s*Trays?)?", f, re.I)
        if not m or not (m.group(1) or m.group(2)):
            return None
        part = (2 / 3 if (m.group(3) or "").lower() == "medium" else 1 / 3) * int(m.group(2) or 0)
        return int(m.group(1) or 0) + part

    for l in lines:
        if l["tab"] != "Food" or l["cat"] != "Food" or not l["qty"] or l["qty"] < 10:
            continue
        clean = re.sub(r"\s*-\s*(\(MOS\)|Griddle|Plated|Platted)\s*", " ", l["name"], flags=re.I)
        key = norm(clean)
        if not key or key in excel_names:
            continue
        first = l["long"].split("\n")[0]
        v = ft_eq(first)
        if v is None:
            continue
        a = acc[key]
        a["name"] = a["name"] or re.sub(r"\s*\(.*?\)\s*", " ", clean).strip(" -")
        a["ft"].append(v / l["qty"])
        pcs = re.search(r"(\d+)\s*(?:X\s*(\d+)\s*)?Pcs?\b", first, re.I)
        if pcs:
            a["pc"].append(int(pcs.group(1)) * (int(pcs.group(2)) if pcs.group(2) else 1) / l["qty"])
        lb = re.search(r"\((\d+)\s*Lbs?\)", first, re.I)
        if lb and v:
            a["lb"].append(int(lb.group(1)) / v)
        h = (l["head"] or "").lower()
        course = "Appetizer" if "appetizer" in h else "Main Course" if "main" in h else "Dessert" if "dessert" in h else ""
        a["heads"][course] += 1
    out = []
    for key, a in acc.items():
        if len(a["ft"]) < 3:
            continue
        course = max(a["heads"], key=a["heads"].get) or "Main Course"
        out.append({
            "row": 0, "course": course, "style": "", "category": "", "item": a["name"],
            "portion": round(st.median(a["ft"]), 5), "unit": "ft", "per_bread": 1.0, "capacity": 1.0,
            "container": "FT", "meat_per_tray": round(st.median(a["lb"]), 1) if len(a["lb"]) >= 3 else 0.0,
            "pieces_per_guest": round(st.median(a["pc"]), 3) if len(a["pc"]) >= 3 else 0.0,
            "case_size": 0.0, "case_label": "", "status": "", "components": [], "parts_only": False,
            "fixes": [f"Not in the Excel: median of {len(a['ft'])} past event lines"], "source": "site",
        })
    return sorted(out, key=lambda x: (x["course"], x["item"]))


def main():
    items = excel_rows(sys.argv[1])
    for it in items:
        it["source"] = "excel"
        it.setdefault("pieces_per_guest", 0.0)
    written_as_parts(items, sys.argv[2] if len(sys.argv) > 2 else None)
    names = {norm(i["item"]) for i in items}
    extra = site_items(sys.argv[2], names) if len(sys.argv) > 2 else []
    allrows = items + extra
    (HERE / "food_items.json").write_text(json.dumps(allrows, indent=1) + "\n", encoding="utf-8")
    fixes = sum(len(i["fixes"]) + sum(len(c["fixes"]) for c in i["components"]) for i in items)
    print(f"{len(items)} Excel items ({sum(len(i['components']) for i in items)} components, {fixes} fixes), "
          f"{len(extra)} site-average items -> {HERE / 'food_items.json'}")


if __name__ == "__main__":
    main()
