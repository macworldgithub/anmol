# Master Menu Quantity Calculator: research notes

Date: 2026-12-10 (round 3). Status: **the serviceware calculator is built in EventDesk** (section 12). The counts that depend on the venue's own numbers wait on questions 4 and 5 in section 11; writing into Tripleseat follows the plan in section 12.

The full live captures (event IDs, prices and every description) are kept in `research/raw/menu_selections_capture.md`, which is gitignored. This note has no client names.

---

## 1. Goal, as I understand it

Staff type only the **guest count**. For every menu item on the event, the system works out how much to send (pieces, pounds, trays or containers). It then writes the item's **"Alternate (Long) Description"** in the same format staff type by hand today, e.g. `4 Full & 1 Medium Tray 450 Pcs` followed by `3 QT Sweet Chili Sauce`.

Round 2 adds two things:
- **Serviceware counts.** Each item's serviceware lines (e.g. `(X) 21" Black Slate Plate`) need a number in place of `(X)`, worked out from the guest count. See section 8.
- **Workflow.** Staff enter the guest count in EventDesk; it is saved in the EventDesk database; the system calculates and writes the results into the live Tripleseat event. See section 10 for what Tripleseat allows.

## 2. Sources studied

| Source | What I looked at |
|---|---|
| `Master Menu (Quantity Calculator).xlsx` | All 4 sheets. *Master Catering* (rows 1–1762) has every formula, colour, data-validation list and status. *Pakistani Ledger* and *Chinese Ledger* list which items are allowed in which service style. *Sheet18* is empty. |
| Live Tripleseat (read-only) | 3 events. A **30-guest buffet** (appetizer, main course and dessert stations, with equipment). A **300-guest displayed-appetizer** reception (6 appetizers with per-item display equipment). A **30-guest pick-up** order placed through TripleseatDirect. I expanded rows with `⋯` to read the descriptions and never saved, typed or deleted anything. Two food tastings (2–3 guests) were skipped. Round 2 added a **380-guest wedding reception**, a **50-guest upcoming engagement party**, *Settings > Documents and Menus*, and *Settings > Picklists* (the food lists and the new Serviceware / Guestware / Disposable Guestware lists). Picklist names open an edit form; I only clicked "Expand All" and read, and left with the browser's Back button. |
| Tripleseat API docs | The public OpenAPI file (`api.tripleseat.com/api-docs/v1/openapi.yaml`) and Tripleseat support articles on API access and long descriptions. |
| This repo (EventDesk) | `backend/src/routes/menus.rs`: a menu selection stores `item_id, name, quantity, unit_price, notes` only. There is no long description, section (Food/Beverage/Equipment), heading row or category. Events already have `guest_count`. |

## 3. How the Excel calculates

**Layout.** Course (APPETIZER, MAIN COURSE, DESSERT, COLD BEVERAGES, HOT BEVERAGES, SNACKS), then **service style** (Buffet, Butler, Action, Display, Family; red rows), then **category** (RICE, CHICKEN CURRY, BBQ, BREAD, SALAD, CONDIMENTS, …; yellow rows), then **item** in column A, then **components** in column B (sauces, chutneys, garnish, toppings, "if Live" batters).

| Col | Meaning | How it is calculated |
|---|---|---|
| C | Guest count | Typed on every row; currently holds leftover numbers (414, 100, 216, …). |
| D | Portion per guest | Typed. |
| E | Unit | `pc`, `oz` or `pkt`. |
| F | Total | `C × D` (pieces or ounces). |
| G | Final amount | Pieces: `= F`. Ounces: `F / 16` = **pounds**. Breads: `F / pieces-per-bread` (3, 4, 6, 2 or 20) = whole breads. |
| H | Capacity of **one** container | Pieces or lb per **Full Tray**; 2 lb per **QT**. |
| I | Pieces in a large tray | Rarely filled. |
| J | Pieces per case | Breads and frozen items. |
| K | Meat lb per Full Tray | Meat dishes only. |
| L | Containers needed | `G / H`, **fractional** (e.g. 6.67). |
| M | Container type | FT, MT, ST, QT, 8oz, 16oz, Pcs, pkt, Cs, Pack. |
| N | Meat lb | `K × L`. |
| O / P | Cases / pack label | `F / J` (or `G / J`). |
| Q | Status | Approved / Revise / Not Used / blank. |

Container types across all rows: **QT 814, FT 626, MT 90, 16oz 56, 8oz 34, ST 6**, plus a few Pcs/pkt/Cs/Pack. So the sheet almost always computes in **Full Trays or Quarts**. Choosing Medium or Small trays is a human step that the sheet does not do.

Typical numbers:
- Appetizers: 1.5–3 pc per guest, 45–150 pc per Full Tray.
- Rice: 6–8 oz, 12.5–15 lb per Full Tray.
- Curries: 2.2–4.2 oz, 8.75–13.5 lb per Full Tray.
- BBQ: 4.8–5.6 oz, 10 lb per Medium Tray.
- Chutneys and condiments: 0.32–0.64 oz, 2 lb per QT.
- Garnish components: 0.32 oz each.
- Breads: 2.6–3 pc.
- Desserts: 1.8–3.2 oz, 10 lb per Full Tray.
- Drinks: 6 oz.

## 4. What staff write in Tripleseat today

The Menu Selections document has tabs **Food / Beverage / Misc Items / Service Reps / Equipment**. Each station starts with a **heading row** (category "Heading") such as `Appetizer - Buffet Style - 1 Station` or `Appetizer - Displayed - 1 Station`. Item rows carry Qty (= guest count), Price and the Alternate (Long) Description.

Description patterns seen:

| Part | Examples |
|---|---|
| Trays | `1 Full Tray`, `2 Medium Trays`, `7 Full Trays`, `4 Full & 1 Medium Tray`, `1 Full & 1 Small Tray` |
| Meat weight | `(6 Lb)`, `(9 Lbs)`, `(52 Lb)` (only on meat items) |
| Pieces | `60 Pc`, `450 Pcs`, `30 X 3 Pc`, `45 X 2 Pc` |
| Extra lines (components) | `1 QT Paneer`, `3 QT Sweet Chili Sauce`, `2 QT Tahini Sauce`, `2 Bottle Balsamic Glaze`, `2 Qt Fresh Basil Leaves` |
| Condiment rows | `1 QT`, `2 QT` |
| Garnish row | `16 Oz Ginger` … `16 Oz Sliced Onion`, `8 Oz Almond & Pistachios` |
| Fruit display | 13 lines, e.g. `4 QT Strawberry`, `1 Full Tray Watermelon Slices`, `Banana Leaves` |

**Equipment** rows have their own descriptions.
- Buffet: one `6 Qt Round Chafer` per hot item; one label stand per item (Garnish excluded); about 2 tongs per piece item; `12" Serving Spoon`s for curries and desserts; sauce bowls for chutneys and raita; a salad bowl for salad.
- Display: one equipment row **per food item**, listing platters, risers, a heat lamp for hot items, tongs, sauce bowls and label holders.
- Both catering events also have a fixed `Catering Packaging Box` list and a `Catering Supply Pack` list.
- **No plates, cutlery or napkins appeared in any event I opened.**

**Pick-up orders (TripleseatDirect)** work differently. The customer picks a tray size per item, so nothing is calculated there. They do show real tray sizes:
- Medium tray: 120 oz (curry, chaat, dessert), 128 oz (nihari), 160 oz (rice), 90 oz (fish pakora).
- Small tray: 60–64 oz (Manchurian).
- Naan: Large tray 20 pcs, Small tray 8 pcs.

Compared with the Excel's Full Tray sizes, a Medium tray is about **0.6–0.8** of a Full and a Small about **0.3**.

## 5. Draft calculation (to be confirmed)

For each item on the event:
1. `total = guests × portion` (D)
2. `amount` = pieces, or `total / 16` lb, or whole breads for breads
3. `trays = amount / Full-Tray capacity` (H)
4. Tray mix: whole Full Trays, then the remainder becomes **1 Small if ≤ 0.3, 1 Medium if ≤ 0.6, otherwise 1 more Full**. The thresholds are an assumption.
5. Meat: `K × trays sent`, shown as `(N Lb)`
6. Components, condiments and garnish: ounces go into an `8 Oz` or `16 Oz` cup if they fit, otherwise `ceil(lb / 2)` QT, one line each
7. Write the description in the staff format from section 4

Worked example, 30 guests, Mutton White Karahi (Excel row 528: 4.2 oz, 13 lb per FT, 9 lb meat per FT):
- 30 × 4.2 = 126 oz = 7.9 lb
- 7.9 ÷ 13 = **0.61 Full Tray**, so 1 Full Tray
- Meat 9 lb per tray × 1 tray, giving **`1 Full Tray (9 Lbs)`**, which matches Tripleseat.

## 6. Check against the live events

Run with the Excel portions and the rule above. To reproduce: `python research/tools/check_menu_rules.py`.

| Item (Excel row) | Guests | Excel says | Staff wrote | Match? |
|---|---|---|---|---|
| Green Peas Pilaf (441) | 30 | 1 Full Tray (0.90) | 1 Full Tray | yes |
| Raita (731) | 30 | 1 QT | 1 QT | yes |
| Garnish items (736–740) | 30 | 9.6 oz, so 16 Oz | 16 Oz each | yes |
| Gajar Ka Halwa (1285) | 30 | 1 Medium Tray (0.45) | 1 Medium Tray | yes |
| Gulab Jamun (1290) | 30 | 1 Medium Tray, 54 pcs | 1 Medium Tray 60 Pcs | trays yes, pieces no |
| Sweet Chili Sauce (245) | 300 | 3 QT | 3 QT | yes |
| Mutton White Karahi (528) | 30 | 1 Full Tray (**5** Lb by K×L) | 1 Full Tray (**9** Lbs) | trays yes, meat no |
| Palak Paneer (485) | 30 | **1 Medium** Tray (0.53) | **1 Full** Tray + 1 QT Paneer | no |
| Mini Punjabi Samosa (76) | 30 | 1.2 pc, so 36 pcs | 2 pc, so 60 Pc | no (portion) |
| Chicken Mini Afghani Kabab (162) | 30 | 2.4 pc, 72 pcs, 1 Full | 90 pcs, 1 Medium (6 Lb) | no |
| Vegetable Spring Roll (418, Display) | 300 | 450 pcs ÷ 90 = **5 Full** | 450 Pcs, **4 Full & 1 Medium** | pieces yes, trays no |
| Chicken Puff Pastry (38) | 300 | 1.8 pc, so 540 pcs, 12 Full | 320 Pc, 7 Full Trays | no (portion) |
| Chicken Malai Boti Shashlik (28) | 300 | 2.4 pc, so 720 pcs, 72 Lb | 430 Pcs, 8 Full & 1 Medium (52 Lb) | no (portion) |
| Cilantro / Tamarind Chatnee (733/743) | 300 | 6 QT each | 2 QT each | no |

What explains the gaps:
- **Portions.** At 300 guests with 6 appetizers, staff sent about 1.1–1.5 pc per item, while the Excel says 1.5–2.4. At 30 guests with 2 appetizers they sent more (2–3 pc). Staff seem to lower the per-item portion as the number of items grows, but that rule is not in the sheet.
- **Rounding.** Palak Paneer at 0.53 of a tray got a Full Tray. Puff Pastry at 7.1 trays got 7 Full, so the 0.1 was dropped. Spring Roll implies about 100 pcs per Full Tray, but the Display row says 90.
- **Meat.** Staff wrote meat for the trays actually sent (Karahi: 1 tray × 9 lb). Malai Boti's 52 lb implies about 6 lb per tray, but the sheet says 5.
- **Not in the Excel at all:** Falafel, Caprese Skewers, Rumali Roti, Garden Salad, the Fruits & Veggies display, Tahini Sauce, Mini Punjabi Samosa as its own appetizer, and the extra paneer QT.

## 7. Problems found in the Excel

- **12 rows show `#REF!`**: 205, 217, 311, 360, 467, 468, 470, 547, 695, 928, 1001, 1119.
- **Formulas reading the wrong row**:
  - Palak Paneer `F485 = D487*C487` uses Daal Makhni's numbers.
  - `F197` uses `C205`.
  - `F465` uses `C469`.
  - `F688` uses `C695`.
  - `F1295` uses row 1333.
  - `F1296` and `F1297` use rows 1295 and 1298.
- **Every beverage row** computes `L = F / (F/16)`, which is **always 16**, whatever the guest count.
- The **Snacks** rows put the tray capacity in G instead of H.
- Some L values are typed rather than calculated (Gulab Jamun `L = 1`).
- **Wrong units:**
  - Gulab Jamun's metric says oz, but its numbers are pieces.
  - Beef Samosa and Chicken Spring Roll use QT for pieces.
- **The same item has different numbers in different sections.** 169 item names repeat, and 45 of them disagree. For example, Punjabi Samosa holds 45 / 90 / 50 pieces per Full Tray in Buffet / Butler / Display.
- **Status:** 282 rows are Approved, 114 Revise, 4 Not Used and about 1,270 blank.
- 447 distinct item names have a portion.

## 8. Serviceware templates in Tripleseat (round 2)

**The correction (round 2).** The salesperson picks an item, for example Vegetable Pakora. Its long description already lists the serviceware (21" Black Slate Plate, 4" Chrome Pastry Tong, 5oz White Porcelain Ramekin, 4" Stainless Steel Teaspoon). The system must work out **how many of each** from the guest count.

**Workflow (round 2).** Staff enter the guest count in EventDesk (this repo). It is saved in the EventDesk database. The system calculates. The results are written into the live Tripleseat event and saved there.

**Where the lists live.** Not in the Excel (it has no serviceware at all), and not in *Settings > Documents and Menus* (that only holds the ~80 pick-up items such as "30 Pieces, Good for 20-25 guests"). They are in **Settings > Picklists**, in a family of lists named:

`<Course> - <Style> - (X <unit>) <Ware type>`

| Part | Values seen |
|---|---|
| Course | Appetizer, Main Course, Dessert, Hot Beverages, Cold Beverages, Snacks |
| Style (unit) | Buffet (stations), Butler (servers), Action Station (stations), Display Station (stations), Family Style (tables), Pre Set (tables), Course Meals (guests), Self Served, Dry Bar |
| Ware type | **Serviceware** (serving pieces), **Guestware** (glass or metal vessel per serving), **Disposable Guestware** (the disposable version), **Table Setting** (main course), **Pre-set Serviceware** (family style) |

The dates I could read show these lists were created on Oct 16, 2025 and Jan 25, 2026, and last edited on Oct 2, 2026. The older lists (*Butler Style Service Equipment*, *Equipment - ... Pre Set Packages*) hold an earlier version of the same idea.

Each list has a **heading row** for the whole style, then **one row per food item**. Every line reads `(X) <piece>`. When staff add a row to an event, the text arrives with `(X)` and they replace each `(X)` by hand: the upcoming 50-guest event still shows `(X)`, closed events show numbers. **The automation's job is to replace every `(X)` with a number.**

**Vegetable Pakora, every template that mentions it** (spelling as in Tripleseat):

| Picklist | Lines |
|---|---|
| Appetizer - Butler Style (food) | 3 Full Trays · (1) 6oz Chat Masala · (IF MOS) 2 Full Trays Veggies · 1 Full Tray Besan · 1 QT Pakora Cutting · 12 Oz Chat Masala |
| Appetizer - Butler Style - **Serviceware** | (X) 21" Black Slate Plate · (X) 4" Chrome Pastry Tong · (X) 5oz White Porcelain Remekin · (X) 4" Stainless Steel Teaspoon |
| heading row of the same list | (X) White Cotton Gloves · (X) 5" Black Cocktail Napkins · (X) 10" Round Chrome Tray · (X) Mini Label Holder |
| Appetizer - Butler Style - Guestware | no row for pakora |
| Appetizer - Butler Style - **Disposable Guestware** | (X) 3X3 Disposable Clear Wavy Edge Plate |
| Appetizer - Display Station (food) | 3 Full Trays · 6 Oz Chat Masala · (If MOS) 2 Full Trays Veggies · 1 Medium Tray Besan · 6 Oz Chat Masala |
| Appetizer - Display Station - **Serviceware** | (X) 24" Round Iron Griddle on a Stand · (X) 120V Single Head Heat Lamp · (X) 10Ft Black Extension Chord · (X) Black Masking Tape · (X) 9" Serrated Serving Tong · (X) 1Q Chrome Hammered Sauce Bowl · (X) 2Q ... · (X) 3Q ... · (X) 4" Chrome Wired Riser · (X) 8" Chrome Wired Rise · (X) 8" Stainless Steel Serving Spoon |
| heading row of that list | (X) 12" Large Chrome Label Stand · (X) 2" Mini Chrome Label Holder |

**Butler serviceware comes in a few sets** (about 60 items read):

| Set | Pieces, each `(X)` | Items (examples) |
|---|---|---|
| Slate set | 21" Black Slate Plate, 4" Chrome Pastry Tong, 5oz ramekin, 4" teaspoon | Vegetable Pakora, Chicken Pakora, Chicken Tandoori Tenders, Beef Lukhmi, Falafel, Punjabi Samosa, all 6 wing flavours |
| Slate set + rock glass | the above + 9oz Acrylic Rock Glass | Fish Pakora, Shrimp Pakora |
| 15" set | 15" White Ceramic Platter, tong, ramekin, teaspoon | Aaloo Tikki, the samosas, the spring rolls, Mini Vegetable Puff Pastry, Toshka |
| 12" platter + tong | 12" Black Ceramic or Round Bamboo Platter, tong | the crostinis, Khaman Dhokla Drip, Chicken Mini Puff Pastry, Fruits and Veggies |
| Chrome tray set | 10" Round Chrome Tray, 10" Paper Lace Doilies | the chaats, shooters, fries, Elotes, Tex Mex Corn |
| Slate only, or slate + tong | 21" slate (with or without tong, rock glass) | the skewers, Crackers and Cheese, Chicken Tenders, Shrimp Wrap, Shrimp Breaded |

Butler **Guestware** only has rows for items served in a vessel, for example chaat = 6oz Citation Martini Glass + 4" Silver Demi Toss Spoon, Pani Puri Shots = 1oz shot glass. **Disposable Guestware** gives a disposable for nearly every item (3X3 wavy plate, 7½" × 2½" long tray, 2oz bowl, 5.5oz martini cup + tasting spoon). The two look like alternatives: glass **or** disposable.

**Buffet serviceware is not per item.** Its rows are packages by finish and station count: *Chrome Chaffing Dish Set - 1 Station* to *6 Stations*, *Gold Chaffing Dish Set - 1* to *6 Station*, *24" Round Iron Griddle With Stand Set - 1 Station* and up. Each package lists chafer, salad bowl, 12" spoons, 12" tongs, 2Qt sauce bowl, risers and a 9" spoon, all with `(X)`. The heading row adds wicker baskets, basket linen, label stands and label holders.

**Templates also hold choices.** The Display list offers 1Q, 2Q **and** 3Q sauce bowls; the griddle set offers single **and** double heat lamps; buffet comes in Chrome **or** Gold. So the system must also pick the right line and drop the others.

## 9. Counts seen in past events

None of the lists says how to count; only finished events show numbers.

**30-guest buffet** (one row per station):

| Station | Chafers | Tongs | 12" spoons | Sauce bowls | Small spoons | Label stands |
|---|---|---|---|---|---|---|
| Appetizer (2 piece items) | 2 | 4 | 0 | 2 × 1 Qt | 2 | 2 (+2 holders) |
| Main (rice, 2 curries, bread, salad, raita, garnish) | 4 (+1 salad bowl) | 4 | 6 | 1 × 3 Qt | 2 | 6 |
| Dessert (2 items) | 2 | 0 | 4 | 0 | 0 | 2 |

So: 1 chafer per hot item, 2 serving utensils per item (tongs for pieces, bread and salad; spoons for rice, curry and dessert), 1 label per item (not the garnish), and 1 bowl plus 1 small spoon per sauce.

**300-guest displayed appetizers** (one row per food item):

| Item (amount sent) | Platters | Tongs | Sauce bowls / small spoons | Heat lamp set |
|---|---|---|---|---|
| Vegetable Spring Roll (450 pcs, 3 QT sauce) | 6 deep round steel | 6 | 2 × 2 Qt / 2 | yes |
| Fruits & Veggies | 6 bamboo + 2 wooden | 6 | none | no |
| Falafel (430 pcs, 2 QT tahini) | 2 large round steel | 2 | 1 × 2 Qt / 1 | yes |
| Caprese Skewers (430 pcs) | 6 porcelain + 6 melamine | 8 | none | no |
| Chicken Puff Pastry (320 pcs, 3 QT sauce) | 1 griddle (24") | 2 | 1 × 3 Qt / 2 | yes |
| Chicken Malai Boti (430 pcs, 2 chutneys) | 1 griddle (24") | 2 | 2 × 2 Qt / 2 | yes, marked "(RU)" |

Every row has 1 large label holder. Spring roll and Malai Boti add 1 mini label per sauce; Falafel and Puff Pastry do not. Risers vary: 3 short + 3 tall for 6 platters, 2 + 2 for 2 platters, plus acrylic cube risers on some items. A "heat lamp set" is 1 heat lamp, 2 extension cords and 1 masking tape.

**Two more events read in round 2:**
- **380-guest wedding reception:** 2 stations instead of 1, and the station equipment doubled. One dessert served to part of the guests: "(150 Plated)", with (150) 6oz sundae cups and (150) 4" tasting spoons. So some counts follow a per-item guest number, not the event's.
- **50-guest engagement party (upcoming):** the equipment rows still show `(X)`. The food amounts look written for far more than 50 guests, which suggests text copied from another event and not yet adjusted.
- New food formats: `11.4 FT --> 19 Vacuum Seal (57 Lb) (Cold)` (the Excel's fractional Full Trays, then the real packaging), `5.9 FT -->7 Full & 1 Medium Tray (Cold)`, `8 Medium Trays (80 Lb)`, `2 X 16 Oz Chaat Masala`, `10 Round Trays`, `90 X 2 Pcs`. Markers: (MOS), (IF MOS), (PBV), (RU), (PV), (Cold).

**What the counts suggest:**
- Only the main vessel count (plates, platters, chafers) and the station, server or table count really depend on the guest count.
- Most other lines follow from those: about 1 tong per plate, 1 ramekin or sauce bowl per sauce, 1 small spoon per bowl, 1 label per item.
- No single "per guest" number fits every item. Each set needs a count rule that you approve, for example:

| Piece | Count rule | Number (to be given) |
|---|---|---|
| Butler servers | 1 per N guests | N = ? |
| 21" Black Slate Plate | per server, or 1 per N pieces | ? |
| 4" Chrome Pastry Tong | 1 per plate | 1 |
| 5oz White Porcelain Ramekin | 1 per plate for each sauce | 1 |
| 4" Stainless Steel Teaspoon | 1 per ramekin | 1 |
| 3X3 Disposable Wavy Plate | 1 per piece, or per guest × N | ? |
| White Cotton Gloves, 10" chrome tray | per server | ? |
| 5" Black Cocktail Napkins | guests × N | N = ? |

## 10. Getting the results into Tripleseat

- **The official Tripleseat API cannot write menu item descriptions.** API v1 (OAuth 2.0) can only *read* an event's menu selections (`GET /v1/events/{id}/menu_item_selections`), and that response has no long-description field. Documents allow only a billing-amount change. The API can write accounts, bookings, contacts, events (description, custom fields), leads and notes. New private apps start read-only; write scopes need Tripleseat's "Request Expanded Access" approval. Sources: `api.tripleseat.com/api-docs/v1/openapi.yaml` and Tripleseat support articles.
- I did not find a picklist endpoint in the API, so reading the templates automatically is not confirmed either.
- **EventDesk has no link to Tripleseat today:** there is no Tripleseat event ID anywhere in `backend/`, and an EventDesk menu selection stores only item, name, quantity, price and notes.
- Ways to get the results into Tripleseat:
  - (a) **Browser automation** (for example Playwright) with a dedicated Tripleseat staff login fills the long descriptions as a person would. Fully automatic, but unofficial: it can break when Tripleseat changes its pages and may conflict with Tripleseat's terms. Needs the owner's written OK.
  - (b) **Ask Tripleseat** (support or partner team) for a supported way to write menu selections.
  - (c) **Copy and paste:** EventDesk shows each finished description with a Copy button; staff paste it into Tripleseat.
  - (d) **Event notes:** write the full serviceware list into the event's notes or a custom field through the official API (allowed), instead of into each item.

## 11. Questions for you (round 2)

### Must answer before building
1. **Writing into Tripleseat.** Which option from section 10: (a), (b), (c) or (d)? My suggestion: build (c) first and ask Tripleseat (b) at the same time; add (a) only with the owner's written OK.
2. **Linking events.** Does the event already exist in Tripleseat (EventDesk updates it, matched by the Tripleseat event ID), or should EventDesk create it?
3. **Where items are picked.** If the salesperson picks Vegetable Pakora in EventDesk, EventDesk needs a copy of the picklists (food and serviceware templates). Should I copy them once and let staff maintain them in EventDesk, or must Tripleseat stay the master?
4. **Count rules.** The quickest way: one worked example. For Vegetable Pakora, butler style, at 50, 150 and 300 guests, how many slate plates, tongs, ramekins, teaspoons, 3X3 plates, gloves, cocktail napkins, chrome trays and label holders?
5. **Stations, servers and tables.** How many buffet or display stations, butler servers and tables for a given guest count? (The 380-guest event used 2 stations; the 30 to 300-guest events used 1.)
6. **Choices inside templates.** Who decides glass vs disposable guestware, chrome vs gold chafers, single vs double heat lamp: the salesperson per event, or a rule?
7. **Food amounts.** Is the food part (trays, pieces and pounds from the Excel, round 1) still in scope, or only the serviceware counts for now?
8. **Partial guest counts.** Some items serve only part of the guests ("(150 Plated)"). Should each item have its own guest count, defaulting to the event's?

### Needed for the food part (from round 1)
9. Tray sizes and mixing: is FT = Full, MT = Medium, ST = Small, QT = 32 oz? What does a Medium and a Small hold compared with a Full? When is a Small, a Medium or one more Full sent?
10. Portions: the Excel's column D, or the lower numbers staff use on big menus?
11. Cleaning the Excel: only Approved rows? Who fixes the errors in section 7? (My suggestion: I build a cleaned item table for you to approve.)
12. Missing items: portion, container and capacity for Falafel, Caprese Skewers, Rumali Roti, Garden Salad, the Fruits & Veggies display, Tahini Sauce and Mini Punjabi Samosa.
13. Markers: what do (MOS), (IF MOS), (PBV), (RU), (PV) and (Cold) mean, and when is the "(IF MOS)" version used?
14. Packaging: what is the rule behind "11.4 FT --> 19 Vacuum Seal (57 Lb)" (pounds per bag)?

### I will use my suggested default unless you say otherwise
15. Tong = 1 per plate or platter; ramekin = 1 per plate for each sauce; teaspoon = 1 per ramekin or sauce bowl; 1 label holder per item.
16. Sauce bowl = the smallest size that holds the sauce; the unused size lines are removed.
17. A `(X)` is never left in the output: when a rule is missing, the line is flagged for staff instead of guessed.
18. After a guest-count change, re-calculating updates only lines staff have not edited; edited lines are flagged.
19. Food rows use the Excel row for the station's service style (Buffet / Butler / Action / Display / Family), falling back to Buffet. Sauces: ≤ 8 oz gives `8 Oz`, ≤ 16 oz gives `16 Oz`, more is rounded up to whole QTs.
20. Quantity and price on the Tripleseat row are never changed. Pick-up (TripleseatDirect) orders are out of scope.

---

## 12. What is built (round 3) and the plan for writing into Tripleseat

### Built in EventDesk
- **Menu Selections tab.** Each menu line has a service style (the food picklist, for example "Appetizer - Butler Style - (X - Servers)") and an optional guest count for that item (blank means the whole event). Under the menu, a Serviceware panel shows one block per serviceware line, with every `(X)` counted. Each block has a Copy button, and there is a Copy all button.
- **Settings › Serviceware** (admins edit, everyone can view):
  - Templates: one per style, type and food item, plus one per style for the pieces the whole style shares.
  - Rules for how many servers, stations or tables a style needs.
  - Piece rules: per guest, per server/station/table, per plate, per another piece, per food item, or a fixed number. Optional spares, minimum, "for each sauce", and a limit to some styles or one item.
  - "Try the rules": counts any item at any guest count, without an event.
- **Nothing is guessed.** A piece with no rule keeps `(X)` in the text and is flagged with the reason ("No count rule for this piece yet", "Needs the count of the plate first").
- **API:** `GET /events/{id}/serviceware`, `GET /serviceware/preview`, and the settings sections `ware_template` and `ware_rule`.
- **Seeded:**
  - Demo templates for butler style (the whole style, Vegetable, Chicken and Fish Pakora, and the Vegetable Pakora disposable) and display style (the whole style and Vegetable Pakora).
  - Only the three accepted defaults: tong = 1 per plate, ramekin = 1 per plate for each sauce, teaspoon = 1 per ramekin.
  - Not seeded, because they are the venue's numbers (questions 4 and 5): servers or stations per guest count, plates per server, gloves, napkins, trays and label holders.
- **Not built yet:**
  - Sauce bowl by sauce size (default 16 needs the sauce amounts).
  - The food part (question 7).
  - Re-calculating only lines staff have not edited (default 18). That belongs to the Tripleseat writer below; EventDesk keeps no edited copy.

### Plan for writing into Tripleseat (not built)
**Start only when all four are true:**
- The counts are confirmed (questions 4 and 5, checked with "Try the rules" against past events).
- There is a Tripleseat test event.
- There is a dedicated Tripleseat login for the robot.
- The owner has given a written OK for browser automation (option a).

**Steps:**
1. **Link:** store the Tripleseat event ID on the EventDesk event (question 2).
2. **Match:** each block is one serviceware line on the Tripleseat event. Match by picklist (style and type) and item name. A block with no matching line is reported, never created.
3. **Dry run:** show staff a before and after of every long description. Nothing is saved yet.
4. **Write:** a "Write to Tripleseat" button per event runs the robot (Playwright). It opens each matched line and replaces only the `(X)` counts. It saves, reads the line back to check it, and logs the write in the event's Activity.
5. **Safety rules:**
   - A block that still has an `(X)` is never written (default 17).
   - A line staff changed by hand since the last write is skipped and flagged (default 18).
   - Quantity and price are never touched (default 20).
6. **Test event only** until staff approve the results. Then real events, one at a time.

Until then, staff copy each block into the Alternate (Long) Description by hand. Option (d), the event notes through the official API, can be added if the owner prefers no robot.


---

## 13. Catering pass (round 4, 2026-12-11): what the formulas say

Formula census of *Master Catering* (rows 4–1762, 1,675 item and component rows):
- **F** = C × D on 1,617 rows (16 rows read another row's C, 12 hit `#REF!`). **G** = F/16 (oz to lb) on 1,303 rows, F on 304 piece rows, F/2, /3, /4, /6 or /20 on 42 bread rows (pieces per bread), F/32 on 3 rows. **L** = G/H on 1,508 rows; **L = F/G on 152 beverage rows, which is always 16**. **N** = K × L. **O** = G/J (cases).
- **Column C is leftover per-row test values** (100 on 759 rows, 414 on 285, then 200, 250, …); components often have a different C from their item. In the app every row uses the event's guest count (or the item's own count).
- **Components** come in two kinds: sauces and garnish served with the item (QT, 8oz, 16oz), and raw "made on site" ingredients (Vegetable, -Besan, -Cutting) that match the picklists' "(IF MOS)" lines.
- **Hidden conversion notes in column R** (rows 962–983): `QT → L/7` and `MT → L × 5/7`, i.e. 7 QT = 1 Full Tray and 1 Medium Tray = 5/7 of a Full.
- **The Tripleseat food picklists look like the Excel at 100 guests, rounded up.** Vegetable Pakora butler: 3.2 oz × 100 = 20 lb ÷ 7.5 = 2.67, picklist says 3 Full Trays; MOS Vegetable 2.8 oz → 1.75 FT, picklist 2 Full Trays; Besan 1.28 oz → 0.64 FT, picklist 1 Full Tray (butler) and 1 Medium Tray (display).
- Beverages: 6 oz per guest, container QT, no capacity; the true count is oz ÷ 32 per QT (or gallons).
- Breads: D is pieces of bread per guest, G divides by pieces per bread, H = breads per Full Tray, J = breads per case, O = cases to order.
- BBQ: Medium Tray, H = K (cooked weight = meat weight per tray).

## 14. Checked against the live site (round 4, 2026-12-11)

**Source.** 221 closed catered events (May–Dec 2026; 476 closed in total, pick-ups and tastings left out), read through the site's own read-only JSON (`/data/documents?documentable_id=<event>&documentable_type=Event` and `/data/picklists?...`) with the saved login profile, headless. Nothing clicked, typed or saved. Raw files: `research/raw/ts_api/` (gitignored, contains client names). 8,991 menu lines: Food 4,285, Equipment 3,162, Service Reps 762, Beverage 550. 114 picklists, 3,752 rows.

**Food amounts (2,318 food lines matched to an Excel row, 202 items):**
- Staff often write the Excel's fractional Full Trays first, then the real packaging: `4.3 FT --> 6 Insert Pan (26 Lb)`, `11.4 FT --> 19 Vacuum Seal (57 Lb) (Cold)`, `5.9 FT --> 7 Full & 1 Medium Tray`. 210 such lines.
- Staff ÷ Excel (median): **rice 0.99, bread 0.97, Italian 0.99** (Excel used as is); **vegetable curry 0.89, beef/seafood 0.85, standard curries 0.82, mutton 0.80, BBQ 0.80**. By guests: 100s 0.87, 200s 0.99, 300s 0.88, 400s 0.73, 700s 0.64. So meat dishes and big events get less than the Excel, but no single rule fits.
- Packaging: about 1.3 insert pans per FT (1.0–1.5 FT → 2 pans, 1.8–2.2 → 3), about 1.65 vacuum seals per FT. Looks like judgement, not a formula.
- Pieces are rounded to tens on 335 of 353 lines; median 1.67 pieces per guest.
- Meat: `(N Lb)` = Full Trays × Excel K exactly on 52% of 275 lines; median ratio 1.00.
- Sauces and garnish go in whole QT (32 oz): ginger 0.34, lemon 0.36, jalapeño 0.37 oz/guest (Excel garnish 0.32); chutneys 0.43 (Excel 0.64); whipped yogurt 0.58; sweet chili 0.52.
- Picklist defaults vs Excel at 100 guests: 126 = rounded up, 49 = rounded, 95 other, 272 have no Excel row.
- Drinks: `N Gallon`, `N Bucket N QT`, `N Black Box`, `N Cs Coke N Can`, `N Pack Tapal Tea Bag`.
- Markers: (MOS) 467 lines (food and chai); (PBC) 129, on cakes, linens and "O/S From …", so probably "provided by client"; (PBV) 71, mostly label stands, so probably "provided by venue"; O/S 91, with outside shops and phone numbers, so probably "outsourced"; (RU) 40, only on equipment (tape, heat lamps, griddles).
- **For the serviceware phase:** 2,710 equipment lines with real counts, for example a table setup with (340) dinner spoons and forks for 302 guests.

### 14b. Follow-up (same data)
- **Same-type dishes share the portion.** Staff ÷ Excel, by how many dishes of that type are on the menu:
  - Curries, from the "N FT -->" lines: 1 → 0.96, 2 → 0.89, 3 → 0.80, 4–6 → 0.77–0.81.
  - Desserts, from tray lines with Medium = ⅔ and Small = ⅓: 1 → 1.00, 2 → 0.89, 3 → 0.82.
  - BBQ: 1 → 1.0, 2–3 → 0.8.
  - Rice and bread are usually single, so they stay at about 1.0.
  - Big events still get a little less.
- **Packaging.**
  - Vacuum seal: 80 of 88 lines are (Cold), i.e. sent cold. Curries and rice, 1.60–1.82 per FT (median 1.67, about 5/3).
  - Insert pan: about 1.3 per FT (4/3) for curry, rice and BBQ; 1.17 for bread. Used on 24 of 26 events in May 2026 and 24 of 44 in June, then fewer each month (2 of 14 in Nov, 0 of 6 in Dec). So it is a period or kitchen choice, not tied to the dish.
  - Full/Medium/Small trays: everything else, and all condiments.
- **Tray mix (rice and bread, where staff follow the Excel).** Leftover above whole Full trays: a Small for about 0.03–0.33, a Medium for about 0.13–0.70 (cluster at 0.67), otherwise another Full. So Small ≈ ⅓ and Medium ≈ ⅔ of a Full, consistent with TripleseatDirect (Medium 120 oz, Small 60 oz).
- **Markers.**
  - RU = Reuse: one event writes "Black Masking Tape (Reuse)" where others write (RU), and 82 of 131 RU pieces were already listed earlier in the same event.
  - MOS = made on site: MOS events list fryers 33/161 vs 1/60, burners 56/161 vs 4/60, batter 38/161 vs 1/60, and cooks 156/161 vs 25/60.
  - PBC = Provided by Client: the site has "Guestware is being provided by the client" with description "PBC".

## 15. Catering calculator built (round 5, 2026-12-11)

Decision (user): follow the Excel exactly where it has a number; use averages of past events only for what it lacks.
- `backend/seed/food_items.py` turns the Excel into `seed/food_items.json`: 707 items with 962 components, as written. There are 181 noted fixes where a formula was broken; those use the row's own D and H. 48 more items come from past-event medians (`source: "site"`).
- `backend/src/catering.rs` (12 unit tests):
  - guests × D, ÷ 16 (oz) or ÷ pieces per bread, ÷ H, gives L (containers).
  - FT: Small up to ⅓ of a Full, Medium up to ⅔, otherwise another Full. MT: Small up to ½ of a Medium.
  - QT and cups are rounded up. Meat = K × L, rounded up. Pieces are rounded up to tens.
  - Insert pans = 4/3 per FT; vacuum seals = 5/3 per FT, marked (Cold). Drinks are in gallons.
  - MOS sends the components marked made-on-site (besan, batter, cutting, raw meat or veg) instead of the cooked trays.
- API: `GET /events/{id}/catering` and `GET /catering/preview`; settings sections `food_item` and `food_rule`; each menu selection now has `mos` and `packaging`.
- UI: a "Catering amounts" panel on the Menu tab (Copy, Show working, notes); Settings › Food Items (Try the calculator, rules, searchable table).
- Replay on 2,612 food lines from 221 closed events:
  - 84% are found in the food table.
  - Excel items come out at a median 1.07× what staff sent; staff cut portions when there are several dishes of the same kind (§14b).
  - Past-event items come out at 1.00×.
- Not built: writing into Tripleseat (still gated, see §12).
