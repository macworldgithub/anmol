# Replica spec: event & catering management web app

Reference: the venue's live account (read-only study, 2026-12-08). Every page below has:
- a saved copy in `raw/NN-name.html` or `.mhtml` (open in Chrome/Edge offline, exact DOM + CSS),
- `raw/NN-name.styles.json` (computed styles of every text element),
- `raw/NN-name.styles.offline.png` (viewport) and `raw/NN-name.styles.fullpage.png` (whole page),
- live screenshots in `screenshots/` for script-drawn parts (charts) and tab states.

Design tokens: see `design-tokens.md`. Branding: our own name/logo (not the reference's).
All sample data in the replica is **fake**.

---

## 0. App shell (every page)
**Sidebar** (210px, `#132D29`, fixed):
1. Logo (wordmark) top-left.
2. Location row: map-pin icon + "Anmol" (white, 14/500).
3. Main nav (icon + label, 46px rows): Dashboard, Calendar, Discussions, Leads, Bookings, Events, Tasks, Contacts, Accounts, Reports. Active row: bg `#26524B`, label `#FAFBF7`, right edge has a diagonal "tab" cut.
4. Divider, **Recently Viewed** (14/700 white): up to ~7 items, each a 16px colored letter chip (E=event, B=booking, L=lead, C=contact, A=account; chip bg `#88E5D3`, text `#043E2F`) + truncated name (12/500 `#C8C7C3`).
5. Divider, secondary nav: Marketplace, Success Center, Partnerships, Productivity +.

**Top bar** (54px, white, bottom border `#DDDFE2`):
- left: collapse-sidebar icon (`|←`), avatar circle 30px pink with initials "TK", bell (notifications dropdown), chat bubble (discussions dropdown), help "?" icon, search input "Search Tripleseat" (301×30).
- right: **+ New** primary button → dropdown: New lead, New event.
- Avatar dropdown: user name, Settings (notification settings), My Profile, Log Out. Bell dropdown: Settings, Mute, Mark All as Read, View all notifications. Chat dropdown: View all Discussions.

**Page header**: h1 30px/500 `#292D44`, on page bg `#F6F7F1`, 15px left padding.

**Filters drawer** (Leads, Bookings, Events, Tasks, Calendar): right-side panel "Filters" opened by the green **Filters** button; sections are h4 headings with checkbox lists (status chips, event styles), selects, "Click to modify" multi-pickers, "Advanced Filters → Show", "Custom Fields".

**Status chips**: Pending, Prospect `#4A9EA4`, Tentative `#D96C6E`, Definite `#51946A`, Closed `#B5A742`, Lost, Waitlist. Shown as uppercase pills on filters; as single-letter squares (P/T/D/C) in lists; as uppercase small badge next to titles ("CLOSED").

**Event styles**: On-Premise Event, Large Party Reservation, Full-Service Catering, Pick-Up Catering, Drop-Off Catering (each has an icon).

---

## 1. Dashboard `/`
Screens: `screenshots/01-dashboard-top.png`, `raw/01-dashboard.styles.fullpage.png`.
- Row 1, two panels:
  - **Incoming Leads** "for the last 7 days" + segmented [Last 7 Days | Last 30 Days | Last 6 Months]; smooth area line chart (tan/orange `#D08B5B`-ish fill, Chart.js); right stats: "25 Leads / Created in this period", "15 Events / Resulting from Leads", "$135,827.51 / Forecasted Revenue from Leads".
  - **Upcoming Events** "for the next 7 days" + [Next 7 Days | Next 30 Days | Next 6 Months]; green area chart; stats "9 Events / Definite/Closed Status", "$13,697.00 / Expected Revenue from Events".
- "Show Customizable Panel ▸" link right-aligned.
- Row 2 left (wide): **New Leads** panel ("No new leads" empty state); **New Direct Book Events**; **Events in the Next 7 Days** with owner/manager select + sort select; table cols Status | Name (+ "$70.00 Actual" small) | Who (avatar initials + name) | When (date + clock time) | Where (room + location).
- Row 2 right (narrow): **Monthly Event Sales Goals (date range)**: "Company Goal", "$88,909.90 of $320,677.00", red progress bar on light track, teal "DEC 8" today marker tooltip. **Mini month calendar**: Prev / "Dec 2026" / Next, Mon–Sun grid, per-day stacked colored count chips by status.
- Bottom: **My Tasks due this Week** (Add Task, grouping select), **My Overdue Tasks**, "Break Time?" white button.

## 2. Calendar `/calendar`
Screens: `screenshots/04-calendar.png`, `raw/04-calendar.styles.offline.png`.
- Toolbar row 1: [Month View ▾] (Month/Week/Day/Timeline) [All Event Styles ▾] (All/On-Site/Catering); right: "Search by Name..." input, round color-key button, **Filters**.
- Row 2: [Previous Month], centered month select + year select + **Today** (green), right [Next Month ›].
- Month grid Mon–Sun, ~135px tall cells; day number top-right, small comment icon top-left; today cell pale yellow `#FFFFE0`-ish; other-month days grey.
- Event bars: full-width colored by status, white 11px bold text: "4p Name - Title • Room (guests)". Holiday rows light-blue with calendar icon ("Christmas Day"). "Blocked - Seek Approval" grey small label.
- Footer: Export button.
- Filters: Favorites (Save current filters as…), Status checkboxes, Locations & Rooms, Owners, Event Style, **Color By** radios (Room / Location / Status / Event Style), Advanced Filters, Custom Fields.

## 3. Discussions `/discussion_center`
- h1 "Discussion Center", search "Search discussions", Kendo grid with refresh icon, empty state "There are no discussions in this folder", pager "0 - 0 of 0 items". Left folder list (see saved page).

## 4. Leads `/leads`
Screen: `screenshots/06-leads.png`.
- Toolbar: green dropdown [👁 Not Converted ▾] (Not Converted / Converted to Contacts / Converted to Bookings/Events / Turned Down / Deleted), date-range input with calendar icon ("12/1/2026 - 12/8/2026"), "Search by Name..." input; right: [Export] white, **Filters**.
- List rows (white, bottom border), 5 columns:
  1. Name (h4 `#292D44`), phone, email, chips "✉ 1 comment" / "🗒 2 notes" (outlined small).
  2. Event date/time "Fri, Jan 1, 2027 12:00 pm — 11:00 pm", 👤 "500 Guests".
  3. Nature of event + event style with icon.
  4. "Submitted 12/8/2026 10:44 am", ↪ source, owner name.
  5. **Action ▾** (Convert / Comment / Turn Down / Edit).
- Filters: Date Range Field, Order By (+Desc/Asc), Locations, Lead Sources, Owners, Event Style.

## 5. Bookings `/bookings`
Screen: `screenshots/07-bookings.png`.
- Toolbar: [👁 Upcoming Bookings ▾] (Upcoming / All / by Date Range), search; right **+ New Booking**, **Filters**.
- Panels: **Today's Bookings** (empty state), **Bookings in the Next 7 Days**, **Bookings more than 7 Days out**.
- Table cols Status | Name | When | Where. Row: status letter square, booking name (link, 16px), underneath sub-row with event icon + event link + status letter + "90 exp. guests | $4,355.00 Actual"; When "Sun, Dec 13, 2026" + "Dec 13 2:30 pm — 10:00 pm" small; Where "Anmol" + room.
- Footer button "Download Master Documents".

## 6. Events `/events`
Screen: `screenshots/08-events.png`.
- Toolbar: [👁 Upcoming Events ▾] (Upcoming / All / by Date Range), search, **New Event**, **Filters**.
- Panels: Today's Events, Events in the Next 7 Days, Events more than 7 Days out.
- Table cols Status | Name | Who | When | Where. Name + "👤 3 exp. guests $81.00 Actual"; Who = grey initials avatar + contact name + account name small; When date + clock time range; Where room + location small.
- Footer: Export, Download Documents.

## 7. Event detail `/events/:id`
Screens: `15-event-detail.png`, `16-event-tab-docs.png`, `17-event-tab-discussion.png`, `18-event-tab-payments.png`; raw `16-event-detail-alltabs.html` has every tab.
- Header: status badge (CLOSED, gold) + h1 title; meta line: clock date • time, pin location • event style; lock notice box "This event is closed and is only editable by administrators."
- Summary card: avatar/illustration left, two-column `dt/dd` (Event Name, Booking, Event Id, When, Status + "show status history"; Event Style, Offsite Address). Top-right **Edit**, **Actions ▾** (Share/Unshare, public calendar toggle, Guest Portal, Guest Portal Links, Add Task, Copy, Booking Actions, Add new Event to this Booking, Copy this Event to this Booking, Delete).
- Right column: "Attached files / No Files / Choose a File", promo card.
- Tabs (bordered, active = green fill white text, count pills): **Details** (Contacts: Account, Contact with avatar/phone/email; Additional Details: expected/guaranteed guests, meal periods, lead source, lead, owner, created, updated; Financials: F&B Minimum, Grand Total …), **Docs** (Print, "Add a document to this event ▾"; document group card "Template: id", Grand Total/Amount Due; rows Agreement/Event Order/Internal Event Order/Invoice/Kitchen Sheet with PDF link, Signed/Version chips, Share/Link/… buttons), **Discussion** (Guest/Staff/Pending/Drafts segmented, "+ New Guest Message", search, grid: star, type chip, subject + preview, count bubble, participants, date; pager), **Payments** (sub-tabs Payments / Credit Cards / Bank Accounts; table AMOUNT DUE PAID STATUS METHOD ID; Grand Total row light green; Paid chip; Total Outstanding; Add a Payment; "Show deleted payments"), **Tasks**, **Notes** (Add a Note), **Log** (See All Activities), **Menu Selections**.

## 8. Booking detail `/bookings/:id`
Screen: `19-booking-detail.png`.
- Header: badge + h1; meta: calendar date, location, owner; right Edit, Actions ▾ (Guest Portal, Guest Portal Links, Delete, Copy).
- Tabs: Details | Events n | Discussion | Payments n | Tasks | Notes | Log | Attached Files.
- Details: Contacts (Account, Contact card), Additional Details (Created On, Updated At, Status History button), Financials (Booking Deposit, Total Deposit, Total Rental Fee, Total Forecast, Total F&B Minimum, Total Actual Amount, Booking Grand Total).

## 9. Lead detail `/leads/:id`
Screen: `20-lead-detail.png`.
- Header h1 name; meta: clock date • time range, location.
- Info alert (light blue `#D9EDF7`-like) "This lead can be converted to booking, event or contact." + **Convert this Lead**.
- Sections with Edit / Actions ▾ (Turn Down, Guest Portal, Add Task): Personal Details (Name, Company, Email, Email Opt-in?, Phone), Event Details (Location, When, Event Style, Contact Preference, Number of People, Nature of Event), Lead Details (Lead Form, Submitted, Owner, Internal?, Source, Referred By, Additional Information).
- Tabs: Discussion n | Tasks n | Notes n | Log.
- Right column: Attached files; **Events for 1/9/2027** card listing same-day events as colored blocks (name, time, room, "250 expected").

## 10. Tasks `/tasks`
- Toolbar [Outstanding & Overdue ▾] (Outstanding / Overdue / Complete / Deleted Tasks), search, Filters.
- Panels: Outstanding Tasks (+ Add Task), Overdue Tasks ("No Tasks").
- Filters: Assigned to, Group by, Event Type checkboxes (Wedding Reception, Fundraising Event, Religious Gathering, Birthday/Aqeeqa, Valima Reception, Mehndi/Dholki, Private Event, Bridal/Baby Shower, Social Event, Iftar Party), Event Style.

## 11. Directory: Contacts `/contacts` and Accounts `/accounts`
- h1 "Directory", tabs Accounts | Contacts.
- Toolbar: [Recent Contacts ▾] (Recent / My / All), "Search Contacts...", Search, Filters, Clear All; **Create New Contact**.
- Contacts: card/list rows with h3 name, account link, phone/email (see full-page png).
- Accounts: table Name | Contact | Website; **Create New Account**.

## 12. Contact detail `/contacts/:id` and Account detail `/accounts/:id`
- Contact: h1, Edit, ⋯ (Add Task, Delete); Contact Details (Name, Account, Sources, Main phone, Email, Email Opt-in?, Owner); tabs Events n | Bookings n | Discussion | Tasks | Notes | Log; events table (Status/Name/Who/When/Where) + View Report.
- Account: Account Details (Name, Market Segment, Sources, Website, Owner, # Primary Events, YTD Revenue, All Time Revenue, Forecasted Revenue); tabs Events | Bookings | Contacts | Notes | Tasks | Log.

## 13. Reports `/reports`
- h1 + 💡 icon, info alert about PII, "My Exported Reports" button.
- Sections (h2): Events, Bookings, Transaction Reports, Direct Book, Email Deliverability, Accounts and Contacts, Leads, Additional Reports.
- Each report = left card (title link, description, quick-range segmented buttons e.g. This week / Next week / Next 3 months / MTD / YTD / Custom) + right "Saved Reports" card (table Report Name | Schedule Status | Actions, or empty text).

## 14. My Profile `/profile`
- Tabs: My Account | Digest Emails | Email Templates | Email Signature | Out of Office | Notifications.
- Panels: Personal Information (first/last/title/email, alt emails, phone rows with type select + ext), Password, Two-Factor Authentication, Access / Preferences (role, dark mode radios, calendar display selects, discussion options), Event/Booking/Lead Tab Layouts (checkbox lists). Update / Cancel.

## 15. Settings `/settings`
Grid of cards grouped: General (Users, Locations, Custom Fields, Automations, Sales Performance Goals and Reporting, File Library), Direct Book (Configuration, Location Hours, Direct Book Forms, Promo Codes), Discussions (Email Notifications, Email Templates, Groups), Documents and Menus (Documents, Billing Details, Content Templates, Menu Item Categories, Picklists, Menus), Leads & Venue Marketplace (Lead Forms, Venue Marketplace). Subpages: not captured yet (task open).
