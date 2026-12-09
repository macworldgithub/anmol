# Build checklist (React + Vite + TypeScript + Tailwind)

Stack: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Font Awesome 6 Free (`@fortawesome/*`) for icons, Chart.js via `react-chartjs-2` (same engine as the reference charts), `@fontsource/inter`.
Data: fake seed data in `src/data/*.ts` (no real client names, emails or phones).
How to check each page: open the reference `raw/NN-*.styles.offline.png` next to the replica at **1903×915** and compare.
For exact pixel values, read `raw/NN-*.styles.json` (`textItems` list: el, text, color, font, padding, rect).

## Phase 0: foundation
- [x] 0.1 Scaffold Vite React TS app in `app/`; Tailwind; router; Inter font; FA icons
- [x] 0.2 Theme tokens in CSS (`@theme`): colors, status colors, radii, font sizes
- [x] 0.3 (`components/ui.tsx` + `components/kit.tsx`) Shared UI: Button (primary/white/xs segmented), Panel, StatusChip (letter/pill/badge), Avatar (initials), DropdownMenu, Tabs (with count pill), DefinitionList (dt/dd two-col), Table, EmptyState, Alert(info), FiltersDrawer
- [x] 0.4 App shell: Sidebar (nav, active slant, Recently Viewed, secondary nav, collapse), TopBar (icons, search, +New menu, avatar/bell/chat dropdowns)
- [x] 0.5 Seed data: locations, rooms, users/owners, accounts, contacts, leads, bookings, events, tasks, docs, payments

## Phase 1: main pages
- [x] 1.1 Dashboard (two Chart.js area charts, stats, sales goal bar + today tooltip, mini calendar, events table, tasks panels)
- [x] 1.2 Events list (3 grouped panels, filters drawer, view dropdown, export buttons)
- [x] 1.3 Bookings list (grouped panels, booking + nested event rows)
- [x] 1.4 Leads list (status dropdown, date range, rows with comment/note chips, Action menu)
- [x] 1.5 Calendar month view (toolbar, grid, event bars by status, holidays, blocked days; week/day/timeline stubs)
- [x] 1.6 Tasks list
- [x] 1.7 Directory: Contacts + Accounts tabs
- [x] 1.8 Discussions center (folders, grid, empty state, pager)
- [x] 1.9 Reports index (sections, report cards, saved reports)

## Phase 2: detail pages
- [x] 2.1 Event detail: header, summary card, Actions menu, tabs Details/Docs/Discussion/Payments/Tasks/Notes/Log/Menu Selections
- [x] 2.2 Booking detail
- [x] 2.3 Lead detail (convert alert, sections, side "Events for date")
- [x] 2.4 Contact detail, Account detail
- [x] 2.5 My Profile (tabs + forms)
- [x] 2.6 Settings index (+ subpages after capture)

## Phase 3: polish & check
- [ ] 3.1 Hover/focus/active states (compare reference CSS in `raw/*_files/app_bundle-*.css`)
- [ ] 3.2 Sidebar collapsed state; responsive under 768px
- [ ] 3.3 Visual diff every page against the reference PNG at 1903×915 (Playwright screenshot script)
- [ ] 3.4 Capture remaining reference pages: settings subpages, notification center, create/edit forms (view only, never save)

## How to run and compare
- `cd app && npm run dev` (develop) or `npm run build && npx vite preview --port 4173`
- `python -I research/compare.py http://localhost:4173/<route> research/raw/NN-page.styles.offline.png out.png` stacks reference (top) over replica (bottom).
- Every route at once: `python -I research/compare_all.py <out_dir> [names]` (half-size reference-over-replica images, plus console errors).

## Pass 3 (2026-12-09): forms, settings subpages, calendar views
- Forms (`src/pages/Forms.tsx`, `src/components/form.tsx`): /leads/new, /events/new, /events/:id/edit, /contacts/new, /accounts/new. TopBar "New" menu, Events "New Event", Directory "Create New ..." and the event "Edit" button open them. Submit only navigates back (no data is saved).
- Settings subpages (`src/pages/settings/*`), 22 routes linked from /settings and from the floating gear drawer: users, locations, custom_fields, direct_bookings/configure|hours|capacity, promo_codes, direct_booking_forms, discussion_groups, billings, automations, picklist_categories, notifications, menus, line_item_categories, lead_forms, file_library, email_templates, template_documents, template_categories, sales_goals, public_listings.
- /notification_center (bell menu "View all notifications").
- Calendar Week/Day/Timeline views (`src/pages/CalendarViews.tsx`), switched by the view dropdown and the URL hash (`/calendar#/week`).
- Page titles use Archivo 500 like the reference.
- Profile password block in two columns; Accounts list shows the primary contact phone.
- `compare_all.py` covers 46 routes; all render with no console errors.

## Pass 4 (2026-12-09, read-only captures 60-68 in screenshots/)
- Edit Lead (/leads/:id/edit) and Edit Booking (/bookings/:id/edit) built from the live edit pages; the Edit buttons on lead and booking details open them.
- Contact/account edit: the reference user has no permission, so the live site redirects to the dashboard with a teal flash "You don't have permission to complete that action." The replica does the same (flash bar in AppShell via router state).
- Custom Fields: each tab now matches (Lead/Account/Contact empty state, Booking date fields, Location "Premises" category with made-up names).
- Direct Book Configure: F&B Minimum (inside the billing panel), Deposit table with toggles, Blackout Dates calendar and chips. Capacity tab rebuilt (event-style list, weekday table, Seasonal Overrides, Auto-Approval).
- Menus: Packages tab empty state, Items tab dish list; /settings/packages and /settings/menu_items routes.
- File Library: non-General folders show "Folder Options"; Food Images shows thumbnails (gradient stand-ins, no real photos).
- compare_all.py covers 53 routes, all without console errors.

## Known gaps (next pass)
- Dialogs opened by buttons inside settings pages (New User, Edit field, + Add capacity, etc.) are not built: opening them on the live site risks edits.
- Menu item rows past "Garden Salad" were not read; other File Library folders show as empty.
