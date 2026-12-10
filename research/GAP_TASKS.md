# Replica gap task list (review of 2026-12-09)

Source: side-by-side review of all 53 replica routes and the extra state captures against the read-only captures of the live site (`research/screenshots/`, `research/raw/`). Total found: about 260 gaps (17 high, 72 medium, the rest low).
Detailed per-page notes with exact pixel positions are kept in the scratchpad files `gaps/G1.md` to `G4.md`. The important numbers are copied below.

How to use: work top to bottom. Phase 1 fixes shared components, so one change fixes many pages. Tick `[x]` as items are done. After each phase run `npx tsc -b`, `npm run build` and `python -I research/compare_all.py <out>`.

Severity: **H** = missing section or clearly wrong layout · **M** = visible styling, size or label difference · **L** = small pixel or colour nit.

---

## Phase 1 — Shared components (fix once, many pages improve)

### T1. App shell: sidebar and top bar (`layout/Sidebar.tsx`, `layout/TopBar.tsx`)
- [x] **M** Active sidebar item ends in a curved "swoop" (convex top-right, concave bottom-right), not an angular triangle.
- [x] **M** Sidebar icons. Discussions should be one speech bubble with lines (not two bubbles). Events should be a notebook/document (not a rectangle-list). Contacts should be a 3-person group. The location pin should be outline. Calendar should have a heavier filled header.
- [x] **M** Top-bar first icon should be "|←" (arrow-left-to-line, collapse sidebar), not "←". Messages icon should be a bubble with lines, not dots.
- [x] **L** Sidebar padding: icons at x≈22, labels at x≈44 (ours 24 / 48).
- [x] **L** Dark sidebar must fill the full page height on long pages (it is `fixed inset-y-0`, so it fills the viewport; the stop at 915px only shows in full-page screenshots).
- [x] **L** "+ New" dropdown: ~178px wide, right edge flush with the button, rounded with a soft shadow, items ~36px tall, text indent ~34px.
- [x] **L** Flash bar text is ~1px too large and the bar a few px too tall. (Bar was 37px like the live one; text now 15px, bar 1px higher and 6px narrower.)

### T2. Settings shared kit (`pages/settings/common.tsx`)
- [x] **H** Remove `bg-white` from `selCls` / `inCls`, or switch `cx` to a tailwind-merge style. Right now every `cx(selCls, 'bg-[#f2f2f2]')` override silently fails, which is why the read-only Direct Book controls render white.
- [x] **M** `Table` header text should be `text-body` #5c5f70, not #292d44. This applies to Users, Locations, Custom Fields "Type", Billings and Automations. Direct Book Forms headers are regular weight #3d3d3d.
- [x] **M** `Table` rows should be ~47px tall (12px vertical cell padding). Today they are 39px on Picklists and 51–55px elsewhere.
- [x] **M** Table inset is 10px from the card (left edge x≈235, text x≈243). Ours is 15–20px.
- [x] **L** No bottom border under the last row, and no extra padding after it.
- [x] **M** Small Edit button (`PBtn sm`): ~44×30, 12px text. Trash (`TrashSq`): ~30–32px square with a smaller icon in #b34949 (ours 37–38px, #c9302c).
- [x] **L** "+" in primary buttons: a bold plus right next to the label (no 5px gap). Done with a bold text "+" (looked closer than the FA plus).
- [x] **L** `Notice` alert padding should be 15px (51px tall for one line). Already 15px.
- [x] **L** Toolbar dividers (under "New User", the location search, etc.) span the full card width.
- [x] **L** The white content card should reach x≈1897 (it stops ~10px short). Settings pages now use a 7px right margin; live pages with a scrollbar end at 1881 only because of the scrollbar.
- [x] **M** `Grip` drag handle should be the 4-way "arrows" move icon, ~13px grey (~18px teal before category titles), flush against the name.
- [x] **L** Email Templates table: no zebra striping (all white, 1px dividers).

### T3. Record detail field grid (`pages/Details.tsx`, shared dl/dt/dd)
- [x] **M** Fixed columns: label box 160px at x=235 (values at x=415), and the right column labels at x=756 (values at x=936). Ours puts the right column 80–130px too far right on Event, Booking, Lead, Contact and Account.
- [x] **M** Linked values (account, contact, phone, email, address, booking, lead) should be teal rgb(65,111,104), not grey. "show status history" should be rgb(49,98,91).
- [x] **L** `dt` labels should be #555, 14px/700.
- [x] **L** The header meta line should be 15px rgb(88,89,91) with smaller, lighter icons (Event, Booking, Lead, Account).
- [x] **L** Tab count badges should be 11px/600, min 21×21 and pill-shaped.
- [x] **L** Events tables inside Contact/Account should alternate #f9f9f9 and #fff. Contact/Account guest icon should be a small grey (#888) user icon.
- [x] **M** (built; exact live layout still needs a capture, see T23) Add the hover card on account/contact names: name at 24px, "View" button, divider, Phone (with a "Main" tag), Address, Website, Owner, and a × close button.

### T4. Pager component (new, in `components/kit.tsx`)
- [x] **H** Build a small pager "‹ 1 2 3 4 5 … N ›" with the current page in a grey box.
- [x] Use it on Leads, Bookings ("more than 7 days"), Events ("more than 7 days") and the Account/Contact Events tab (6 rows per page). Page-number box added to the discussion pagers.

### T5. Page title band (list pages)
- [x] **M** On Leads, Bookings, Events and Tasks the grey title band should end at y≈119, with the white toolbar band at 119–193. Ours is ~10px short, so everything below sits 10px high.

### T6. Forms shared (`pages/Forms.tsx`)
- [x] **L** Autofocus the first field (First Name / Name / Event Name) on every New and Edit form.
- [x] **L** Start/End time add-on icons should be outline clocks, and the time rows ~4px shorter.
- [x] **L** Round-robin owner option label gets the suffix " (Next Time)" (New Lead, New Event, New Account).
- [x] **L** Main panel right edge at x≈1460, side panel from 1490.

---

## Phase 2 — High-severity page gaps

> Status: T7–T15 built and compared against the captures (51 pages improved vs. the baseline snapshot; `cal-day` and `events` score slightly worse because the calendar now has 14 more seeded events). `[x]` = checked against screenshots, `[~]` = approximated, see the note on the line. Nested sub-bullets are covered by their parent line.

### T7. Event detail (`/events/1009`, `pages/Details.tsx`)
- [x] **H** Add 4 missing sections below Financials (the panel runs to y≈1720):
  - [x] Custom Fields: Deposit Due Date, Balance Due Date.
  - [x] Offsite/Delivery Info: Offsite Location Name, Address, Contact | Phone, Email, Directions/Notes. Long labels are cut with an ellipsis at 160px.
  - [x] Event Timing: Exit, Arrival, Appetizer, Main Course, Dessert, Cold Beverage, Hot Beverage Time | Shipping Date, Appetizer End, Main Course End, Dessert End, Post Dinner Time, Snack Time.
  - [x] Style of Service: Appetizer, Main Course, Dessert | Cold Beverages, Hot Beverages, Snacks.
- [x] **H** Financials fields:
  - Left: F&B Minimum, Rental Fee, Forecast, Deposit (value plus a dark-green "Paid" pill), Actual Amount.
  - Right: Grand Total, then Amount Due followed by two muted lines, "-$x Paid ⓘ" and "$0.00 Remaining ⓘ", then Price Per Person.
- [x] **L** "4:30 pm" line under When should be muted #888. The tab strip should start at y=430 (ours 417). "Attached files" heading weight 500.
- [x] **L** Docs tab: the "Signed" tag should have a teal border and text. Row icons should be outline file-pdf.
- [x] **L** Payments tab:
  - DUE and PAID columns sit ~30–65px too far left; the PAID date should be centred.
  - Grand Total and Deposit should be separate rows with a divider (unsure).
  - Gear buttons should be ~44×30, white with a border.

### T8. Compact discussion grid inside records (Event and Lead Discussion tabs; `Details.tsx` DiscussionTab, `Discussions.tsx`)
- [x] **H** Build a compact variant with single-line rows of ~40px:
  - A bordered star cell, then a small outlined "Guest" tag.
  - Subject with " - preview" inline in smaller grey text, then a light-teal (#88e5d3) round count bubble.
  - An outlined "Auto" tag on auto messages.
  - A participants column (vertical borders, ellipsis) and a right-aligned date column.
  - No checkboxes and no ⋮ menu.
- [x] **M** Segmented control: 14px text, ~30px tall, with "Guest" filled dark green and white text.
- [x] **M** Add a round lightbulb (AI) button (~38px, navy ring) after the segments.
- [x] **L** Placeholder should be "Search guest discussions" (~250px wide). "+ New Guest Message" should use 14px text.

### T9. Profile (`/profile`, `pages/Profile.tsx`)
- [x] **H** A sticky white action bar fixed to the bottom of the viewport (y≈860–915), holding Update / Cancel.
- [x] **H** Two-Factor: two selectable cards. "Mobile App Authenticator" is active (raised with a shadow) and has Reset. "Text Message (SMS)" has "Switch to this".
- [x] **H** Access/Preferences should be two columns:
  - Left: Role; Dark Mode with a sun/moon icon and stacked radios; a "Calendar Display Options" heading with one-line labels and wide selects (x≈587–1040).
  - Right: "Discussion Options" with 2 checkboxes, the second with a "?" icon.
- [x] **M** Select defaults: "Event Name and Room Name" (month) and "Event Name, Location Name, and Room Name" (timeline).
- [x] **H** Tab Layouts:
  - Add a blue alert: "Drag/Drop to re-order the tabs - use the checkbox to turn off any that you will not use."
  - Put a drag handle before every checkbox.
  - Booking tabs: Events, Documents, Discussion, Payments, Tasks, Notes, Recent Activity, Cvent (all ticked).
  - Lead tabs: Booking Events, Discussion, Tasks, Notes, Recent Activity, Contact Events, Cvent (all ticked).
  - Event tabs: Ticketing ticked. "Always show event/booking details (?)" goes under the Event column.
  - Columns start at x≈251.
- [x] **M** Add a password hint under New Password: "Use 12-32 characters and include at least two types of characters (upper case letters, lower case letters, numbers, or symbols)."
- [x] **M** Phone row: Ext and Main ~100px each. The delete button sits at x≈1002 with a red trash icon.
- [~] **L** Avatar input should be a bordered "Choose File" button with grey helper text. The tab strip positions are 5–25px off. _(partial: avatar still uses the native file input)_

### T10. Reports (`/reports`, `pages/Reports.tsx`)
- [x] **H** Replace descriptions and preset buttons for about 18 cards. The exact text is in `gaps/G1.md` › Reports and in `research/raw/12-reports.html`. Key button sets:
  - Event Sales Summary: By quarter, By week, By month, Custom.
  - Booking Payments: Outstanding, Overdue, Paid, All, Custom.
  - Lead Details, Lead Conversions, Activity, Task, Direct Book Submissions and Most Booked Contacts: YTD, Last 6 months, Last 2 years, Custom.
  - Add Custom, MTD, YTD or "Next 3 months" where they are missing.
- [x] **M** The Event Payments "Saved Reports" panel shows one saved row, "AR Aging Report".
- [~] **L** Cards are ~5px too tall, so the Saved Reports panels drift lower page by page. _(partial: cards still up to ~4px taller in places; page total 4759 vs 4749)_

### T11. Calendar month (`/calendar`, `pages/Calendar.tsx`)
- [x] **M** Seed events for Dec 2–6, Dec 26–27 and Jan 1–2. The first week is empty and contradicts the dashboard mini-calendar.
- [x] **M** Event bars should be ~24px tall, with ~12px bold text and 1px white gaps.
- [x] **M** Label format: "3p Name - Pick-Up •". Show nothing after the bullet when there is no room; otherwise "• Room (guests)". The type must not repeat.
- [~] **L** The toolbar sits at y≈59 with a light-grey band above the grid. Buttons should be narrower ("Month View" ~126px). The add-note icon sits on the day-number baseline. _(partial: Month View is still ~142px vs 126px (shared ViewDropdown))_

### T12. Custom Fields (`/settings/custom_fields`, `pages/settings/Setup.tsx`)
- [x] **H** Read `?model_type=booking|account|contact|location` on load, and update the URL when a tab is clicked.
- [x] **M** Category headings should be teal #31625b.
- [x] **M** "Multiselect" should read "Multiple Selection".
- [x] **L** The "(required)" suffix should be small red (#a94442).
- [x] **L** Category header block ~68px tall. An empty category keeps ~35px of blank body. The alert is inset 25px.
- [x] **L** Data: Offsite Location Phone is required; Directions/Notes is "Text (short)".

### T13. Direct Book (`pages/settings/Setup.tsx`)
- [x] **H** Configure, read-only defaults: every select, number and % input should be grey #eee and disabled. Checkboxes should be disabled (checked ones grey-teal). This depends on T2.
- [x] **M** Add a grey "?" icon after every "DO NOT Display End Time".
- [x] **M** Location select: #f5f5f5, 28px tall, black ▼. The "defaults" pill should be ~50×20 (Configure and Capacity).
- [x] **M** The tab bar is ~9–14px too low on all 5 Direct Book pages. Reduce the gap below the breadcrumb.
- [x] **L** Configure:
  - Gratuity should be unchecked.
  - No border under the last table row.
  - The blackout calendar gets separate ◀ ▶ carets, 31×34px day cells and 15px numbers.
  - Blackout chips sit on a fixed grid (8 per row, ~100px wide) and the list is twice as long.
  - Duration table columns at x≈674 / 1175.
- [x] **L** Hours: "Please select a location…" goes on the Location label line.
- [x] **L** Capacity:
  - Disabled Save should be #9cb8b4.
  - Cancel should be disabled (#9d9d9d).
  - Gap from "Default" to the table should be ~42px.
  - Optional: a LOADING spinner first.
- [x] **M** Promo Codes:
  - Add a Kendo scrollbar gutter (empty ~48px header cell and ▲/▼ arrows).
  - **L** The pager per-page dropdown should be grey with a ▼.
  - **L** Header row should be 30px.
  - **L** Use an outline circle-i icon.
- [x] **M** Forms:
  - Headers: regular weight, #3d3d3d.
  - **L** Columns at Name +510 / +864.
  - **L** Sort/Filters buttons: grey fill, 29px.
  - **L** Row buttons: 30px tall with dark text.
  - **L** No row border.

### T14. Documents and Menus (`/settings/menus`, `/packages`, `/menu_items`; `pages/settings/Lists.tsx`)
- [x] **H** Intro cards need illustrated mockups (no real photos; draw them in HTML/SVG):
  - Items: food card with a "Chicken Piccata" caption and a teal bar, plus floating "+ Linguine" and "+ Fettuccine" chips.
  - Packages: a "Premium Fall Plated Dinner" card with a highlighted "Main" row and grey placeholder rows, plus a floating "Chicken & Broccoli Alfredo" chip and a cursor.
  - Menus: a "Fall Offerings" card with checked teal checkboxes, plus "+ Add Packages" and "+ Add Items" chips.
- [~] **M** Card titles in a rounded bold font (Nunito-like, ~19px). Body text 14px. Buttons 13px text, 38px tall. _(partial: rounded web font not available, so only approximated with 17px bold)_
- [x] **M** View toggles:
  - Icons are black; the eye-slash and eye buttons form one group.
  - The active "hide" and "table" buttons have a dark border.
  - Icons: a 3×2 dot grid, plain bars, and a 2×2 table.
- [x] **M** "No Packages" icon: the real one is a bold, dark slashed circle about 40px. The slash runs past the ring, like a heavy "Ø", so it is not FA `ban`. Ours is a thin "∅". Draw it as an inline SVG with a ~5px stroke.
- [~] **L** The drag handle should be flush against the name (bold black). The Packages card has its own vertical offsets. Optional: a LOADING spinner. _(partial: LOADING spinner not built (optional))_

### T15. File Library (`/settings/file_library`, `pages/settings/Lists.tsx`)
- [x] **H** File icons should be classic 3D document icons (~50×60): white dog-eared page with a red "PDF" badge, or a blue "DOC"/W badge. Draw them as SVG.
- [x] **M** Tiles:
  - Action row: download and pencil on the left, trash at the far right, ~14px icons.
  - Names left-aligned and breaking mid-word in a ~110px column.
  - Tiles bottom-aligned.
- [x] **M** The tab content should be a fixed-height box (to y≈815) with its own vertical and horizontal scrollbars.
- [x] **M** Folder buttons: outline open-folder icon, teal text, 3px radius.
- [x] **M** Food Images: replace the gradient placeholders with neutral stock-style food images (local, royalty-free) or better illustrations. Names left-aligned.
- [~] **L** The tab strip sits at y≈120. "Folders" label at y≈192. Pagination at y≈395. Folder selection quirk: General stays filled. _(partial: selection quirk (General stays filled) not copied)_

---

## Phase 3 — Medium page fixes

> Status: T16–T21 built and compared against the captures. `[x]` = checked against screenshots, `[~]` = partly done, see the note. Most remaining "WORSE" scores come from the avatar initials: the logged-in user is now an invented "SR" instead of the capture's real name.


### T16. List pages (`pages/Leads.tsx`, `Bookings.tsx`, `Events.tsx`)
- [x] **M** Leads: the date filter loads empty. Columns at x≈610 / 1066 / 1340, with Action at ≈1717. Rows indented 14px less.
- [x] **L** Leads:
  - The notes badge always says "N notes".
  - Long event names are truncated with an ellipsis.
  - The Action button is ~70px wide.
  - One shared Submitted date format.
- [~] **M** Bookings: sort "more than 7 days" so the furthest date comes first. Fix the data mismatch where the When date doesn't match the booking date. _(partial: sorted furthest-first, but the When-date vs booking-date data mismatch is not fixed)_
- [x] **L** Bookings:
  - The sub-row icon should be a small document icon.
  - "Download Master Documents" gets a leading icon.
  - Badge-to-name gap +6px.
  - ~35px bottom padding on the 7-day card.
- [x] **M** Events: bottom buttons in this order: Download Documents, then Export.
- [~] **L** Events: the 7-day card gets ~35px bottom padding. The lower table has its own column positions (Who/When at x≈935 / 1289). _(partial: 35px padding done; the lower table keeps the shared column positions)_

### T17. Directory (`pages/Directory.tsx`)
- [x] **M** Contacts: the card grid sits in a box with left, right and bottom borders only, and no full-width rules around the "Create New Contact" row.
- [x] **L** Contacts: cards start at y≈478 with a 20px vertical gap. Text rhythm 30 / 20 / 25. The button's right edge is at x≈1866.
- [x] **M** Accounts:
  - 1px lines between rows.
  - Phone line at 14px.
  - Contact cell top-aligned.
- [x] **L** Accounts:
  - Rows ~42 / 62px tall.
  - Table inset 10px, with Contact at x≈1064 and Website at ≈1385.
  - ~70px bottom space.

### T18. Other record pages (`pages/Details.tsx`)
- [x] **M** Lead: the Discussion/Tasks/Notes/Log tabs go in their own white panel below the details panel, on the grey background.
- [x] **M** Contact: the "Contact Details" heading sits at x=235 with no divider, and the fields start at y≈226.
- [x] **M** Account: "?" help icons after YTD Revenue, All Time Revenue and Forecasted Revenue.
- [x] **M** Booking: a building icon before the account name, shown as a teal link.
- [~] **L** Lead: _(partial: Convert icon, panel offsets and dividers done; side-panel y offset and card height not matched)_
  - Personal Details at x=235 with no divider.
  - Section dividers at full width.
  - "Convert this Lead" uses the fa-share icon.
  - The side panel starts at y≈308, with ~62px cards and "N expected" at the bottom.
- [~] **L** Booking: a divider under the meta line, and tabs at y≈147. _(partial: not verified against a capture)_
- [~] **L** Booking and Lead: Edit/Actions buttons end at x≈1863 / 1455. _(partial: not adjusted)_
- [~] **L** Account: heading at x=235 with a divider at y≈209. Events table columns at 303 / 767 / 1069 / 1295. _(partial: heading x and Events columns done; divider y not verified)_
- [~] **L** Contact: Events table columns at 296 / 719 / 986 / 1184. Tab strip at y=385. _(partial: columns done; tab strip y not verified)_

### T19. Event forms (`pages/Forms.tsx`)
- [x] **M** New Event and Event Edit: Contacts and the Guests/Owner block form one panel with a divider, not two cards.
- [x] **M** New Event: all lower sections share one label column (labels end at x≈464, inputs at ≈495; right column 1089 / 1119). No wrapped Offsite labels.
- [~] **L** New Event: the date input starts empty (unsure). New Contact: "Social Media" indented to x≈254. New Account: Additional Information ~15px higher. Booking Edit: section margins slightly smaller. _(partial: not done (marked unsure in the gap list))_

### T20. Settings pages
- [x] **M** Settings index icons (`pages/Settings.tsx`):
  - Users / Sales Performance: users (3 people).
  - Custom Fields / Menus / Lead Forms: outline list-alt.
  - Configuration: wrench.
  - Direct Book Forms / Documents: outline clone.
  - Discussion Email Notifications: outline comment-dots.
  - Billing Details: sack-dollar.
  - Menu Item Categories: sitemap.
  - Picklists: server/bars.
  - Venue Marketplace: table.
- [~] **L** Settings index: the Content Templates row lines up at x≈291. Row pitch ~61px. _(partial: row pitch ok; Content Templates x not adjusted)_
- [x] **M** Users:
  - Columns: Email at x≈577, Title at ≈994, Role at ≈1289.
  - Title, Role and Reset Password are top-aligned.
  - **L** Reset Password ~30px tall.
  - **L** New User button 32px.
  - **L** Rows ~13px higher.
- [x] **M** Locations:
  - The Rooms column starts at x≈904.
  - The location name is plain grey, not a link.
  - **L** No row border.
  - **L** Positions differ slightly.
- [x] **M** Lead Forms: the title icon should be a pink help bulb with "?" and rays.
- [x] **M** Venue Marketplace: the listing thumbnail should be a neutral photo-style image.
- [x] **L** Venue Marketplace: alerts 51px, badge 31px, gap 20px, card ~155px.
- [x] **L** Documents:
  - Icon at x≈269 and name at 287, with a 16px outline icon.
  - Group titles and names in #555.
  - "EDIT LAYOUT" tracking tighter.
- [~] **L** Sales Goals: _(partial: goal colour, 28% size, month headers, button edge done; bar x and divider weights not matched)_
  - "Goal: $…" in #c8c8c8.
  - "28%" at 24px.
  - Bar starts at x≈360.
  - Month headers 13px semibold.
  - Uniform 1px dividers.
  - Buttons end at x≈1893.
- [x] **L** Discussion Groups: alert 50px with a 16px top gap. Card padding 19px.
- [x] **L** Notifications: row ~50px tall, header at y≈235.

### T21. Dashboard, calendar views, discussions, notification center
- [x] **M** Dashboard mini-calendar: header strip with a 1px divider, compact Prev/Next buttons (~58×28).
- [~] **L** Dashboard: _(partial: chart/stat positions, "of" spacing, owner default done; rows are still fixed-height)_
  - Rows size to their content.
  - Day numbers all grey; shade only the first and last cells.
  - Chart plot ends at x≈742, with stats at ≈788.
  - Double spaces around "of" in the sales goal.
  - The 7-day owner select defaults to "Please Select".
- [x] **M** Calendar week/day/timeline: view buttons use an eye icon and a document icon.
- [~] **L** Calendar views: _(partial: icons, date field and notes done; timeline grid height and double line not matched)_
  - The colour button uses a pencil/eyedropper glyph.
  - Date field is white with dark text.
  - Note icons are filled bubbles.
  - Timeline grid ~25px shorter, with a plain double line after Areas and an outlined ⊟ toggle.
- [~] **L** Discussions: _(partial: checkbox and tabs done; pager icon colour left as is)_
  - The select-all checkbox is light and borderless.
  - Pager icons light grey.
  - Folder tabs ~5px tighter.
- [x] **L** Notification Center: everything ~27px lower (buttons at y≈149).

---

## Phase 4 — Tooling and follow-up

> Status: T22 done and verified (tooling, full re-run, and the fixes the new below-the-fold review found). T23 is blocked: Windows-MCP failed to connect this session (`CONNECT_TIMEOUT`), so nothing was read from the live site. One T23 question could be answered from captures we already have.
>
> Method note learned in this phase: the `raw/*.styles.offline.png` and `*.fullpage.png` captures are rendered offline from the saved page. They have no JavaScript state (no prefilled values, no focus) and sometimes no icon font. When they disagree with the real-Edge screenshots in `screenshots/`, trust `screenshots/`. Both agreed on row pitch for Bookings, so those fixes are safe.

### T22. Comparison tooling
- [x] Add `dashboard` (`/` vs `raw:01-dashboard`) to `compare_all.py`. Done and used in the Phase 3 and Phase 4 runs.
- [x] Add a `--fullpage` mode to `compare_all.py`. It screenshots the whole replica page, compares it with `raw/*.styles.fullpage.png`, writes `<name>.full.png` (reference left, replica right) and prints the page-height difference plus the mean pixel difference for every 300px band. The sidebar is left out of the score because it is fixed in the app but stretched in the stitched captures. 21 of the 54 routes have a full-page reference; the rest are listed as skipped.
- [x] `compare_all.py` now starts the preview server itself when nothing is listening on :4173 and stops it afterwards (the server kept dying between calls).
- [x] Re-run the visual review after Phases 1–3 and update this list. Full viewport run vs the end-of-Phase-3 snapshot: 8 pages better, none worse; plus the full-page review below.

### T22c. Fixes found by the full-page review (new)
- [x] List pages were far shorter than the live ones because the seed had only about 6 rows. Generated filler records (invented names, fixed random seed, curated records first) now give: Leads 20 per page over 5 pages; Bookings and Events 12 per page over 13 pages; Contacts 20 cards; Accounts 16 rows. Page height difference after the fix: Bookings -1px, Events -3px, Leads -14px (was -573, -348, -1316).
- [x] Bookings row pitch is now 91px like the live site (was about 93); last row has no bottom border; panel and footer spacing measured.
- [x] Pager rebuilt to the live style: 16px per digit, 27x28 grey-teal box for the current page, thin arrows, Arial 13px, colour #5c5f70.
- [x] Leads row pitch 96.5px (was 98px).
- [x] Calendar month grid: Arial text, 11px event pills, 22-character name cut, no room text for Pick-Up / Drop-Off / Full-Service, and weeks that contain a holiday reserve the holiday-bar height in every day cell. Two curated events added on Dec 27 and one moved so the week of Dec 21 and Dec 28 have the same event counts as the live calendar.
- [x] New Event form spacing re-measured against the real-Edge screenshot (Booking, Date, Setup, Contacts rows are now within 1–3px).
- [~] Calendar month rows: weeks 1, 2 and 5 are still 4–12px off the live heights because the invented event names wrap differently from the live ones (data difference, not layout). Full-page height is 58px short on that page.
- [~] Account detail: Events tab bottom padding added (22px); page is still about 56px shorter than the live capture.
- [~] Remaining below-the-fold height differences (full-page review, sidebar excluded): Contacts -29px, Event detail -35px, Contact New +77px and Account New +35px (the live capture shows the sticky Create bar in the middle of the page, so those two are partly a capture artefact), Settings -28px, Custom Fields +30px, Direct Book Configure -80px. Not investigated further.

### T23. Needs new read-only captures from the live site (needs Windows-MCP reconnected)
- [ ] Below-the-fold of the settings pages Picklists through Venue Marketplace. There are no full-page references yet. **Blocked: Windows-MCP did not connect.**
- [ ] The hover card on account/contact names (exact layout). **Blocked.**
- [ ] The Event Financials heading area (hidden by the footer bar in the capture), and Grand Total/Deposit rows on the Payments tab. **Blocked.**
- [x] Whether the New Event date field starts empty: answered from the existing real-Edge screenshot (`screenshots/22-event-new.png`). It does NOT start empty: it is prefilled with today's date (12/8/2026) and Event Name has the focus ring. The replica already does both. (The offline capture shows it empty only because it has no JavaScript state.)
- [ ] Full blackout-date chip list (layout only; use fake dates). **Blocked.**
