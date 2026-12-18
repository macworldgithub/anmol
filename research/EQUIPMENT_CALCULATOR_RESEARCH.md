# Equipment calculator: research notes (2026-12-18)

**Goal.** The Equipment section should be calculated the way the Food section is. Each Equipment line added from the menu arrives with `(X)` in front of every piece, and EventDesk should replace each `(X)` with a count. The results go to Tripleseat with the rest of the menu.

**Sources.**
- Every Equipment line in the 222 saved Tripleseat events: 3,162 lines in 216 events (May to Dec 2026), saved in `research/raw/ts_api/lines.json` (gitignored).
- All 114 Tripleseat picklists (`picklists_20261215.json`).
- About 80 of the picklists hold equipment.

Only aggregate numbers appear here: no client data.

## 1. What the Equipment section holds

| Kind of line | Where it comes from | How staff count it (past events) |
|---|---|---|
| **Style heading**, e.g. "Appetizer - Displayed - 2 Stations - Serviceware" | heading row of a `<Course> - <Style> - (X ...) Serviceware` list | Per station: label stands, label holders, basket linen, wicker baskets, drip trays |
| **Dish serviceware**, one row per dish, e.g. "Samosa Chaat" | dish rows of the Serviceware lists | Per station: griddles, heat lamps, extension cords, tongs, spoons, sauce bowls, risers, platters |
| **Guestware / Disposable Guestware / Table Setting / Dinnerware** | the Guestware, Disposable and Table Setting lists | **Per guest** |
| **Chafing dish packages**, e.g. "Chrome Chaffing Dish Set - 2 Stations" | Pre Set Packages lists | Per station |
| **Remote Kitchen** (indoor / outdoor) | Remote Kitchen lists | Mostly a fixed kit; a few pieces grow with the guest count |
| Tents, Linens, Furniture, Staging, Bride & Groom package | their own lists | Rare in past events; counted by hand |

Remote Kitchen is the biggest group: 773 of the 1,494 lines that matched a menu row exactly.

## 2. Per-guest pieces (clear pattern)

Guestware, disposables and table settings are about **1.25 per guest**. The median is 1.24 to 1.26 for each of these:
- tasting spoons and forks
- 5.5oz martini cups
- disposable dinner plates
- cutlery sets
- dinner forks and spoons
- hi-ball glasses

Counts are rounded:
- **To tens or fifties:** 853 counts are multiples of 50 and 327 of 10.
- **Martini cups:** come in twelves (216, 324, 384, 480).
- **Beverage and cocktail napkins:** come in packs of 250 (250, 500, 750).

Examples: 178 guests → 250 tasting spoons, 220 martini cups and 250 napkins; 300 guests → 340 forks and 384 martini cups.

## 3. Stations, servers and tables

The count of each piece in a station style depends on the number of stations. Staff write that number in the heading. Past events, by guest count:

| Guests | Appetizer stations | Main course stations | Dessert stations | Hot beverage stations |
|---|---|---|---|---|
| up to 150 | 1 | 1 | 1 | 1 |
| 151–200 | 1 (8) or 2 (5) | 2 (11) or 1 (6) | 1 (10) or 2 (10) | 1 |
| 201–300 | 2 (16) or 1 (13) | 2 (27) | 2 (24) or 1 (12) | 1 (8) or 2 (8) |
| 301–400 | 2 | 2 (16), 3–4 (8) | 2 | 2 |
| over 400 | 2–4 | 3–4 | 2–3 | 2 |

Butler style:
- About **1 server per 35 guests**; the range is 1 per 25 to 1 per 50.
- Examples: 100 guests → 3, 178 → 6, 300 → 6 to 12, 385 → 12, 550 → 20.

Family style and pre-set: tables are counted by hand (too few events to see a rule).

## 4. Serviceware per station (no fixed rule)

- 71% of serviceware counts are a whole multiple of the station count, so the counting is "per station".
- The number per station is less steady:
  - For the same menu row and piece seen in at least 2 events, the most common number per station matches only **68%** of the time.
  - 1,175 of 1,486 row–piece pairs were seen only once.

Typical numbers per station:

| Piece | Most common per station |
|---|---|
| Large chrome label holder | 1 |
| Single-head heat lamp | 1 |
| 24" round griddle on stand | 1 |
| Salad bowl on pedestal | 1 |
| Basket linen | 1 |
| 10ft extension cord | 2 |
| Black masking tape | 1 (or 1 per 2 stations) |
| Small chrome serving spoon | 2, 4 or 6 (follows the dishes) |
| 2Qt sauce bowl | 3, 2 or 4 (follows the sauces) |
| 12" serving spoons and tongs | 2 to 10 (follows the dishes) |
| 8Qt chafers | 1 or 2, up to 7 (follows the hot dishes) |

## 5. Remote kitchen and kitchen tools

Most pieces are a fixed **1 or 2**: blow torch, thermometer, can opener, broom, mop, sponge, degreaser, red bucket, sanitizer, frying baskets (2), liquid frying oil (2 cases), propane tank (1–2).

Some grow with the guest count:

| Piece | Up to 150 guests | 175 to 250 | Over 250 |
|---|---|---|---|
| 120V tea percolator | 1 | 2 | 4 |

These vary without a clear rule: sterno cases, sheet pans (10 to 120), speed carts, floor mats and flat skewers.

## 6. Quantity and price on Equipment lines

- **Style headings** and **Remote Kitchen** lines are charged per guest: quantity = the guest count, at $0.50 to $3.00 each (124 of 227 headings, 56 of 66 remote kitchen lines).
- **Dish rows** are mostly quantity 1 at the menu price.

## 7. What EventDesk already has

- `backend/src/serviceware.rs` already counts `(X)` pieces by these rules: per guest, per station/server/table, per another piece, per item, or a fixed number. It flags any piece without a rule instead of guessing.
- That calculator works from Food lines and its own templates (Settings › Serviceware). Only demo rules are seeded.
- It is not linked to the Equipment section lines, and nothing it counts is sent to Tripleseat.
- Equipment lines added from the menu keep the menu's `(X)` text and are sent to Tripleseat as they are.

## 8. Decisions and the calculations workbook (same day)

**Your answers:**
- Build the complete Excel of all calculations first.
- Take whatever Tripleseat has written, read only.
- Use past events' numbers for serviceware.
- Work out butler servers from other events.
- Per-guest pieces are counted per station, as staff write them; for example, 250 napkins per station.

**The workbook** is `research/raw/EQUIPMENT_CALCULATIONS.xlsx`. It is gitignored because it holds menu prices. It covers:
- **Pieces:** 6,784 `(X)` pieces on 1,368 equipment menu rows (81 lists). 5,958 have a rule: 3,076 fixed, 1,736 per station/server/table, 781 per guest, 365 guest steps. The other 826 were never counted in any Tripleseat event, so they stay `(X)` for staff. The workbook's "Status by menu row" and "Not calculated" sheets name them.
- **Stations from the guest count:**
  - Appetizer: 1 up to 220 guests.
  - Main course: 1 up to 150, 2 up to 450.
  - Dessert and hot beverage: 1 up to 250.
  - Cold beverage: 1 up to 270.
- **Butler style:** 1 server per 37 guests.
- **Tables:** 1 per 10 guests.
- **Rules written in Tripleseat:** the Labor ratios and the family-style packages, counted per table.

**Accuracy:**
- On events the rules were not learned from, 58% of counts are the same as staff. Staff agree with each other about 79% of the time.
- On event 56694125, 38 of 48 counts match.
- Counting per dish on the menu was tested and matched worse than counting per station (20–30% exact against 32–51%).

## 9. In EventDesk (2026-12-18)

- **Rules:** the workbook's rules are loaded as Settings records (`equipment_row` per menu row and `equipment_unit` per station, server or table number) by `backend/seed/import_equipment_rules.py`.
- **Calculator:** `backend/src/equipment.rs` gives the same count as the workbook for every piece. The check covered all 6,784 pieces at 10 guest counts from 40 to 700: 67,840 counts, all the same.
- **Event page:** Menu Selections shows the event's stations, servers and tables above the Equipment lines; staff can type their own numbers. Each Equipment line shows its pieces with every `(X)` counted, and an "Equipment counts" box sits below the menu with "Show working". A number staff type in place of an `(X)` is kept.
- **Tripleseat:** the sync writes the counted pieces into each Equipment line's Alternate (Long) Description. Typed station numbers send the menu again.

**Not calculated, by kind (826 pieces):**

| Kind | Pieces | Calculated | Not calculated |
|---|---|---|---|
| Serviceware | 5,034 | 4,499 | 535 |
| Other | 964 | 939 | 25 |
| Package | 397 | 291 | 106 |
| Remote Kitchen | 288 | 229 | 59 |
| Linen | 38 | 0 | 38 |
| Tent | 28 | 0 | 28 |
| Furniture | 23 | 0 | 23 |
| Banquet Setup | 8 | 0 | 8 |
| Staging | 4 | 0 | 4 |
