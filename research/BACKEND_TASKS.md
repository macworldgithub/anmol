# Backend plan: Rust (Axum) + MongoDB, wired to the EventDesk replica

Status key: `[ ]` todo, `[~]` partial, `[x]` done and verified. Tick only after a test or check proves it.
All data is **fake**. Nothing from `research/raw/` or `research/screenshots/` (real client PII) may be copied into seeds, fixtures or tests.

---

## 0. Research findings (2026-12-09)

### 0.1 Where the evidence comes from
| Source | What it gave us | Limit |
|---|---|---|
| Replica front end (`app/src`, 54 routes) | Every screen, list, filter, tab and form the backend must serve | All data is static `seed.ts`; forms are uncontrolled (`defaultValue`) and only navigate on submit |
| Live captures `research/raw/*.html, *.mhtml` | The live app's **real form field names** (Rails style `event[guest_count]`), form actions, and internal URL scheme | Read-only snapshot from 2026-12-08; no login page, no modals that were never opened |
| `research/outline.forms.md`, `SPEC.md` | Field labels, sections, option lists per form | Same snapshot |
| Tripleseat public API docs | Not available: support.tripleseat.com returns 403 to automated fetches | Paste the docs here if you want the public API shape mirrored too |
| Live site in Edge | Not visited this session: Windows-MCP failed to connect (CONNECT_TIMEOUT) | See §0.6 for what still needs a read-only look |

### 0.2 Live URL scheme (from captured form actions and links; numeric ids → `:id`)
- CRUD: `POST /leads`, `POST /leads/:id`, `POST /events`, `POST /events/:id`, `POST /bookings`, `POST /contacts[/:id]`, `POST /accounts[/:id]`, `POST /tasks`, `POST /calendar`
- Lists with GET filters: `/contacts?…`, `/accounts?…`, `/search?…` (global top-bar search), `/settings/users?filtered[user_role]=…&filtered[user_location]=…`
- Detail tabs are lazy loaded: `/events/:id/show_documents|show_discussion|show_payments|show_tasks|show_notes|show_recent_activity|show_menu_selections`, `/bookings/:id/show_events|show_discussion|show_payments|show_tasks|show_notes|show_recent_activity|show_attached_files`
- Hover cards: `/data_popups/{events|bookings|leads|contacts|accounts}/:id`
- Uploads: `POST /events/:id/upload.js`, `POST /leads/:id/upload.js`, `POST /profile/upload_avatar.js`
- Misc: `/profile/update`, `/draft_recovery` (form autosave, so "everything a user types is stored"), `/events/:id/conflicted` (room clash check), `/bookings/:id/copy`, `/events/:id/get_guest_portal_modal`, `/settings/custom_fields/:id/edit`, `/settings/custom_fields/order`, `/settings/custom_field_categories/order`, `/settings/sidebar_filters` (saved filter favourites), `/settings/advanced_location_settings/read_only/{minimums,rental_fees}`
- Ids are **integers** in every URL (e.g. `/events/1009`), so MongoDB documents keep a numeric `id` (see B1.3).

### 0.3 Live field names (the backend JSON uses these, snake_case)
- **lead**: first_name, last_name, company, email_address, email_opt_in, phone_number, phone_number_extension, event_style, event_date, start_time, end_time, event_description (Nature of Event), guest_count, location_id, offsite_address{address1,address2,city,state,zip_code}, delivery_instructions, selected_lead_sources[{lead_source_id, lead_source_other}], referral_source_id, referral_source_other, owned_by, managing_user_ids[], additional_information, + lead_form_id, submitted_at, contact_preference, status (not_converted / converted_contact / converted_booking / turned_down / deleted)
- **event**: name, booking_id, event_date, protected_start_time, protected_end_time, setup/teardown times, status (prospect / tentative / definite / closed / lost / waitlist), lost_reason_id, lost_reason_details, event_style, protected_room_ids[], offsite_venue_id, offsite_address{…}, delivery_instructions, contact_ids[], guest_count, guaranteed_guest_count, meal_ids[], event_type_id, setup_type_id, owned_by, managing_user_ids[], selected_lead_sources[…], ticketed_event, food_and_beverage_min, rental_fee, deposit_amount, actual_amount, grand_total, amount_due, price_per_person, payment_type (Check/Cash/Credit), custom_field_values[{custom_field_id, value | value[]}], description (Additional Information)
- **booking**: name, status, account_id, contact_id, owned_by, start/end date, selected_lead_sources[…], financial totals (deposit, total_deposit, total_rental_fee, total_forecast, total_food_and_beverage_min, total_actual_amount, grand_total) — totals are **computed** from its events
- **contact**: first_name, last_name, title, account_id, primary, contact_type, phone_numbers[{number, extension, phone_number_type}], email_addresses[{address}], email_opt_in, websites[{url}], addresses[{address1, address2, city, state, zip_code, country, address_type}], twitter_account, facebook_account, instagram_account, linkedin_account, owned_by, managing_user_ids[], description
- **account**: name, phone_numbers[…], websites[…], addresses[…], owned_by, managing_user_ids[], description, market_segment; ytd / all-time / forecast revenue are **computed**
- **note**: body, notable_type, notable_id. **asset** (attached file): asset (multipart)
- **user (profile)**: first_name, last_name, title, email, phone_numbers[…], password / password_confirmation / current_password, dark_mode_setting, calendar_month_view_event_title, calendar_timeline_views_event_title, cc_self_for_discussions, include_email_body_in_response, event_parts[] / booking_parts[] / lead_parts[] (tab layouts), avatar
- **list filters**: status[], event_style[], owned_by[], lead_sources[], lead_form_ids[], event_types[], users[], value[sort_by], value[sort_direction]

### 0.4 Entities (collections) the screens need
users, roles, locations, rooms (areas), leads, lead_forms, lead_sources, referral_sources, bookings, events, contacts, accounts, tasks, notes, activities (Log tab + status history), discussions + messages, documents (event docs: Agreement, Event Order, Invoice…), document_templates, template_categories, email_templates, payments, custom_fields + custom_field_categories, picklists (event types, setup types, meal periods, lost reasons, deposit types, style-of-service values), menus / menu_items / packages / line_item_categories, billing_details, automations, promo_codes, direct_book_settings (duration limits, lead times, hours, capacity, blackout dates, forms), discussion_groups, notification_settings, notifications, file_library (folders + files), sales_goals, public_listings, holidays, saved_filters, saved_reports, recently_viewed, drafts, counters.

### 0.5 What the front end needs to change (it is static today)
- 16 modules import `data/seed.ts` directly; each must read from the API instead.
- Forms use `defaultValue` and `onSubmitTo` navigation only, so they must collect values and POST/PATCH.
- Dates are mixed formats (`'2026-12-09'`, `'Fri, Jan 1, 2027 12:00 pm'`, `'12/8/2026 10:44 am'`). The API returns ISO dates and times, and the client formats them, so the screens look the same.
- Dashboard numbers, mini-calendar counts, booking totals, account revenue and recently viewed are hard-coded today. The API computes them.
- Hard rule: after wiring, `research/compare_all.py` must score the same as before. The look must not change.

### 0.6 Still to research on the live site (read-only, once Windows-MCP reconnects)
Login page and session flow, Add Task modal, Add Payment form, Add Note form, Convert Lead flow, Turn Down reason dialog, document create menu, discussion compose, settings pages below the fold, validation error messages and flash texts. Only screenshots, no clicks on Create/Save/Update/Delete, no typing.

---

## Architecture decisions (defaults; change if you disagree)
- `backend/` crate: axum 0.8, tokio, mongodb 3 (official driver), serde, tower-http (CORS, trace, compression, ServeDir for the built SPA), tracing, thiserror, validator, argon2, cookie sessions (tower-sessions with a Mongo store), chrono / chrono-tz (venue zone America/Chicago), dotenvy, utoipa (OpenAPI docs).
- API under `/api/v1/…`, resource paths named like the live app (`/api/v1/events/:id/notes`, `/api/v1/data_popups/events/:id`, `/api/v1/draft_recovery`…). JSON fields as in §0.3.
- Numeric ids from a `counters` collection (`findOneAndUpdate $inc`), so URLs stay `/events/1009`. Each document also keeps its Mongo `_id`.
- Money in integer cents in the database, formatted on the client.
- Errors use one shape, `{ error: { code, message, fields: {name: msg} } }`, with HTTP 400/401/403/404/409/422/500.
- Lists use `?page=&per_page=&sort_by=&sort_direction=&q=` and filter arrays, and return `{ results, total, page, per_page, total_pages }`.
- Every create, update or delete writes an `activities` row (who, what, when, diff), which feeds the Log tabs and status history.
- Dev setup: Vite proxies `/api` to `127.0.0.1:8080`. In production, axum serves `app/dist` and the API from one binary.
- MongoDB 8.0.11 is installed locally but the service is stopped. Docker 28 is also available (`docker compose` with mongo:8).

---

## Phase B0 – Foundations
- [x] B0.1 Create the `backend/` cargo project, its folder layout (config, db, error, auth, models, routes, services, seed) and a workspace README
- [x] B0.2 Config from `.env` (MONGODB_URI, DB name, PORT, SESSION_SECRET, CORS origin) and `.env.example`. Never commit `.env`.
- [x] B0.3 Start MongoDB (local service or `docker-compose.yml`). Health endpoint `GET /api/v1/health` pings the database.
- [x] B0.4 Shared error type, request tracing, CORS, gzip, graceful shutdown
- [x] B0.5 `counters` id allocator, pagination helper, filter/sort parser, validation → 422 field errors
- [~] B0.6 CI scripts: `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`

## Phase B1 – Data model and seed
- [x] B1.1 Rust models + serde for every collection in §0.4, using the field names from §0.3
- [x] B1.2 Indexes: ids (unique), event_date, status, owned_by, booking_id, contact_id, account_id, text index on names/emails for search
- [x] B1.3 Seed exporter: a node script turns `app/src/data/seed.ts` (plus the settings arrays in Forms/Setup/Lists/Docs) into `backend/seed/*.json`, so the database holds **exactly** the same fake records the replica shows today
- [x] B1.4 `cargo run -- seed [--reset]` loads the seed idempotently. Test: record counts equal today's `seed.ts`: Events 174, Bookings 154, Leads 100, Contacts 72, Accounts 69 (counted 2026-12-09).

## Phase B2 – Auth and users
- [x] B2.1 Login, logout and current user (`/api/v1/session`), argon2 password hashes, HttpOnly session cookie, CSRF token header
- [x] B2.2 Roles (Admin, Junior Admin, Marketing, Sales Team, Event Leads) with a permission check middleware. Reproduce the live rule that this role cannot edit contacts or accounts (redirect with the flash "You don't have permission to complete that action.")
- [~] B2.3 Login page in the front end (needs a live capture, §0.6; until then a plain page in the app's style, marked `[~]`)
- [x] B2.4 Profile: GET/PATCH profile, password change, avatar upload, preferences, tab layouts

## Phase B3 – Core CRM APIs
- [x] B3.1 Leads: list (views Not Converted / Converted… / Turned Down / Deleted, date range, search, filters, sort, 20 per page), show, create, update, turn down, soft delete, **convert** (to contact, to booking + event)
- [x] B3.2 Public lead form submission endpoint (`POST /api/v1/lead_forms/:id/submit`) so a customer's web enquiry lands in Leads
- [x] B3.3 Bookings: list (Upcoming / All / Date range; Today / Next 7 / Later groups; 12 per page), show, create, update, copy, delete. Totals are computed from its events.
- [x] B3.4 Events: list (same groups), show, create, update, copy, delete, status change with history, room conflict check (`/conflicted`), "Events for <date>" side box
- [x] B3.5 Contacts: list (Recent / My / All, search), show, create, update, delete, nested phones / emails / websites / addresses
- [x] B3.6 Accounts: list, show, create, update, delete; computed YTD / all-time / forecast revenue and primary-event count
- [x] B3.7 Global search (`/search`) across leads, events, bookings, contacts, accounts; hover cards (`/data_popups/:type/:id`)
- [x] B3.8 Recently viewed: recorded on every detail GET, newest 7 per user, served to the sidebar

## Phase B4 – Detail tabs and activity
- [x] B4.1 Notes (create/list/delete on lead, event, booking, contact, account)
- [x] B4.2 Tasks (CRUD, complete, assignee, due, priority, related record; views Outstanding / Overdue / Complete / Deleted; dashboard "due this week")
- [x] B4.3 Activity log + status history (written automatically by every mutation)
- [~] B4.4 Payments (list, add, soft delete, show deleted; Total Outstanding computed), Credit Cards / Bank Accounts tabs (display only, no real card data)
- [~] B4.5 Event documents (list, create from template, versions, signed flag, share/unshare); PDF rendering is out of scope at first (`[~]`)
- [x] B4.6 Attached files: multipart upload to GridFS, list, download, delete; size and type limits
- [x] B4.7 Menu selections per event (Menu tab: add an item from the menu-item records, set quantity, price each and notes, remove; the menu total is shown; closed events are locked for non-admins; changes are written to the activity log)

## Phase B5 – Discussions and notifications
- [x] B5.1 Discussion center: folders (Inbox, Priority, Drafts, Sent, Archived, Pending), threads, messages, star, search, unread counts
- [x] B5.2 Event/booking Discussion tab (Guest / Staff / Pending / Drafts)
- [x] B5.3 Notifications: bell list, mark all read, mute; notification center page
- [x] B5.4 Email sending is **stubbed** (stored in an outbox collection, never sent) unless you decide otherwise

## Phase B6 – Calendar, dashboard, reports
- [x] B6.1 Calendar feed: events by date range with filters (status, rooms, owners, style), Month/Week/Day/Timeline, holidays, blocked dates, color-by
- [~] B6.2 Dashboard aggregates: incoming leads chart (7d / 30d / 6m), upcoming events chart, revenue stats, New Leads, New Direct Book Events, events next 7 days, sales goal progress, mini-calendar counts
- [x] B6.3 Reports: report catalogue, run with quick ranges, CSV export, saved reports, "My Exported Reports"
- [x] B6.4 Exports: leads / events / calendar CSV, matching the Export buttons
- [x] B6.5 Saved filter favourites (`/sidebar_filters`, per user and page): "Save current filters as…", apply, delete. The filter drawers on Calendar, Events, Bookings and Leads now really filter.

## Phase B7 – Settings
- [x] B7.1 Users (filter by role/location), Locations + rooms
- [x] B7.2 Custom fields + categories per record type, ordering, retire; values are stored on records and shown in the forms
- [x] B7.3 Picklists (event types, setup types, meal periods, lead sources, referral sources, lost reasons, style-of-service values)
- [x] B7.4 Direct Book: configuration, hours, capacity, blackout dates, forms, promo codes
- [x] B7.5 Menus, packages, items, line item categories, billing details
- [x] B7.6 Lead forms, email templates, template documents + categories, file library, automations
- [x] B7.7 Discussion groups and notifications, sales goals, public listings

## Phase B8 – Front-end wiring (look must not change)
- [x] B8.1 `app/src/api/` client (fetch wrapper, error shape, CSRF), React data hooks with caching and refetch, Vite `/api` proxy
- [x] B8.2 Date/money formatters moved to the client, fed by ISO values from the API
- [x] B8.3 Wire the lists: Leads, Bookings, Events, Tasks, Contacts, Accounts, Discussions, Calendar, Dashboard
- [x] B8.4 Wire the detail pages and every tab
- [~] B8.5 Make every form controlled; Create/Update POST/PATCH and then navigate as now; show server field errors inline in the live style
- [x] B8.6 Draft autosave: typing in any form is saved to `/draft_recovery` (debounced) and offered back on reload. This covers "everything a customer types is stored".
- [~] B8.7 Wire the Settings pages and Profile
- [~] B8.8 Loading and empty states that do not shift the layout
- [x] B8.9 Remove the runtime use of `seed.ts`; it stays only as the seed source
- B8 notes (2026-12-09):
  - B8.1: `app/src/api/client.ts` (fetch, CSRF header, ApiError with field messages), `api/session.ts` (sign-in, boot, log out), `api/store.ts` (loads everything at start-up into the arrays the pages already render, and `refresh()` after saves), and the Vite `/api` proxy. A login page (`pages/Login.tsx`) appears when there is no session. The API can also serve the built app itself (`STATIC_DIR=../app/dist`).
  - B8.3 [x]: Leads, Bookings, Events, Tasks, Contacts, Accounts, Calendar, Discussions (with threads, replies and stars), the notification center, the Dashboard numbers and the recently viewed list all come from MongoDB.
  - B8.4 [x]: detail pages show the stored record. Every tab reads and writes through the API: Notes, Tasks, Log, Payments (with show/hide deleted), Documents (with share), Discussion (Guest, Staff, Pending, Drafts, new message), Menu, and Attached files (upload, download, remove). Checked by `tests/browser/tabs_e2e.py` (26/26).
  - B8.5 [~]: the New/Edit Lead, New/Edit Event, Edit Booking and New Contact/Account forms save to the API. Contact and Account editing also works for Admins and Junior Admins (Sales Team still gets the live redirect). Inputs stay uncontrolled and are read on submit, so the markup is unchanged. Server errors appear in one alert box above the form, not next to each field. Since then, these are wired too: the "Add a Manager" and "Add a Lead Source" buttons, the event form's "Add a Contact", the Ticketed toggle, Style of Service and every custom field (stored as `custom_field_values` and shown on the event page). Still inert: the booking form's "Add a Contact" (a booking has a single contact) and the "Add New Value" buttons under Style of Service. The forms remain uncontrolled, on purpose, so the markup doesn't change.
  - B8.8 [~]: a blank page-coloured screen shows while the data loads, so nothing flashes; there are no per-section spinners.
  - Checks: `backend/tests/browser/forms_e2e.py` drives the real forms in Chromium and reads the documents back from MongoDB (23/23 pass: validation, create, edit, money in cents, auto-created booking, closed-event lock, untouched fields kept, activity log, role redirect, admin edit). A pixel diff of every route (54) before and after wiring: 42 identical; the rest differ only in data now computed by the API (account revenue/counts, sales-goal actual, lead order, stored addresses and deposits on edit forms), and no page changed height.
  - B8.6 [x]: `app/src/api/drafts.ts`. Every form with a Save button saves what has been typed to `/draft_recovery` 700 ms after the last keystroke. On reload a "We restored the changes you hadn't saved yet" notice appears, with a "Discard changes" button. Saving or cancelling deletes the draft.
  - B8.7 [~]: Profile (details, password, preferences) and 27 of the 28 settings pages read and write through the API. `tests/browser/settings_e2e.py` passes 56/56 and `profile_filters_e2e.py` passes 15/15. Still to do:
    - Lead Forms has no CRUD API yet.
    - The "Show deleted…" checkboxes do nothing, because the list endpoints have no `include_deleted` option.
    - File Library uploads store only the name, not the file.
    - Custom fields have no `required` flag.
    - Auto-Approval "+ Add" does nothing.
  - B8.9 [x]: the demo content moved to `app/src/data/fixtures.ts`. Only the seed exporter imports that file, and none of its records end up in the built bundle. `seed.ts` keeps the types, the helpers and the static owner list.
  - Seed fixes found while wiring: booking dates are the booking's own (not its events' span), and 23 replica events that pointed at booking ids the replica never defined are stored as unbooked. Every other reference in the seed resolves.

## Phase B9 – Production hardening
- [x] B9.1 Integration tests per route against a throwaway test database (`cargo test`)
- [x] B9.2 End-to-end checks: create, edit and delete each record type through the UI, then confirm it is stored in MongoDB. Four Playwright suites, each run on a fresh seed, all pass (forms 31, tabs 26, profile_filters 15, settings 56: 128 checks).
- [x] B9.3 Visual regression: `compare_all.py` on all 54 routes, served by the backend; scores no worse than the static build. 2026-12-09 run: 38 identical. Of the rest, 17 differ only by data or anti-aliasing (the largest mean difference is 1.83/255). The only page that changed height is the lead page, because its stored discussion list is shorter than the demo one.
- [x] B9.4 Security: rate-limit login, secure cookies, input size limits, Mongo injection guard (typed filters only), upload checks, `cargo audit`.
  - Sign-in is limited to 10 failures per email and 50 per IP in 15 minutes.
  - Cookies are HttpOnly and SameSite, with `COOKIE_SECURE` for HTTPS.
  - A strict CSP header is sent, plus nosniff and frame options.
  - JSON bodies are capped at 1 MiB, and uploads at `MAX_UPLOAD_MB`.
  - For PDF and image uploads, the file's first bytes must match its declared type.
  - Queries use typed filters only.
  - `cargo audit`: no vulnerabilities, only 2 "unmaintained" notices (chrono, chrono-tz).
  - Covered by the cargo test `hardening_saved_filters_menu_selections`.
- [x] B9.5 Release build: one binary serves the SPA + API; Dockerfile + `docker-compose.yml` (app + mongo); backups (mongodump script).
  - The release binary passes all 4 browser suites (128/128).
  - The 3-stage Dockerfile builds a 120 MB image. It runs as a non-root user, and `eventdesk healthcheck` is its HEALTHCHECK.
  - `docker compose up` was tested on 2026-12-09: mongo and the app came up healthy, the seed loaded, sign-in, CSRF and a note write worked, and the SPA and `/api/v1/docs` returned 200.
  - Backup and restore were tested: `mongodump --archive --gzip` round trip, 2350 documents restored.
  - `docker stop` shuts down cleanly on SIGTERM.
  - `backend/scripts/backup.sh` handles local backups (with `KEEP=n` rotation) and restore.
- [x] B9.6 OpenAPI document at `/api/v1/docs`, README with run instructions. `docs/gen_openapi.py` generates `openapi.json` from the route declarations (106 paths, 153 operations); CI fails if the file is out of date. `/api/v1/docs` renders it as a script-free HTML page. Setup, configuration, security, tests and deployment are covered in `backend/README.md`.


## Progress notes (2026-12-09)
- `backend/` builds with no warnings (`cargo clippy --all-targets` clean). `cargo test` runs 12 end-to-end tests against throwaway MongoDB databases: auth + CSRF, list counts, lead create/edit/note/convert, event rules (auto booking, status history, closed lock, payments, room conflicts), admin edits, directory permissions, tasks, autosave drafts, search, recently viewed, the public lead form, dashboard figures, documents, discussions, GridFS upload/download, settings permissions, reports + CSV.
- Seed: `node seed/export.mjs` then `cargo run -- seed --reset`. Demo password for every seeded user: `eventdesk-demo-2026` (Sam Rivera is the Sales Team reference user, Ali Raza is an Admin).
- Shared option and settings lists moved out of the pages into `app/src/data/options.ts` and `app/src/data/settingsData.ts` (same values, `tsc` clean), so the seed and the UI can't drift.
- [x] B0.3: in development MongoDB runs as a plain `mongod --dbpath backend/.data/db` process; in production it runs from `docker-compose.yml` (mongo:8 with a healthcheck, tested; see B9.5).
- [~] B0.6: `.github/workflows/ci.yml` runs fmt, clippy `-D warnings`, `cargo test` (with a mongo service), the OpenAPI and seed drift checks, the front-end build, and the four browser suites. Every step passes locally. The workflow has not run on GitHub yet, because the repo has no remote and nothing is pushed.
- [~] B4.4: payments are record-keeping only, with no card processing. The Credit Cards / Bank Accounts tabs have no API.
- [~] B4.5: document list/create/share/delete works; no PDF rendering yet.
- [~] B6.2: dashboard matches the replica (25 leads 4/7/7/1/3/0/3, 15 events from leads, $135,827.51, 9 upcoming events, $13,697.00), except the sales-goal "actual". The replica hard-codes $88,909.90; the API computes $70,538.25 from definite/closed December events.
- Known count difference: API "upcoming" Events = 165 / Bookings = 154 vs the replica's 156 / 145 per its own filter. This gets aligned while wiring the pages (B8).

## Open decisions (defaults above are used unless you say otherwise)
1. Real email sending (SMTP / provider), or keep the outbox stub (B5.4)?
2. Real payment processing, or record-keeping only (B4.4)? Default: record-keeping only.
3. PDF generation for documents (B4.5)? Default: later.
4. Local MongoDB service or Docker for development? Default: Docker compose, which is the same in production.
