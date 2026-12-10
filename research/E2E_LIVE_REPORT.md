# EventDesk live end-to-end test report — 2026-12-10

**Setup:** front end at https://anmol-nine-sigma.vercel.app (Vercel), which forwards `/api` to the Rust API on 189.31.33.90:8080 (Hostinger, Kuala Lumpur). The API uses MongoDB Atlas, database `anmol`.

**Result: everything passes (178 of 178 checks)** after fixing one real performance bug that the tests found. The database was backed up before testing and restored afterwards. It holds the same 35 collections and the same document counts as before.

## 1. Results

| Suite | What it covers | Checks | Result |
|---|---|---|---|
| API smoke (via Vercel) | 12 pages, security, login, 21 read endpoints, 5 detail pages, 3 reports, create/update/read/delete | 50 | 50 pass |
| Browser: forms | Lead, event, booking, contact and account forms saved in a real browser and checked in Atlas; validation; role permissions | 31 | 31 pass |
| Browser: tabs | Draft autosave and restore, notes, log, documents, discussions, payments, uploads | 26 | 26 pass |
| Browser: settings | Users, locations, rooms, custom fields, picklists, direct booking, promo codes and other settings pages | 56 | 56 pass |
| Browser: profile and filters | Profile edits, password change, saved sidebar filters | 15 | 15 pass |
| **Total** | | **178** | **178 pass** |

Every browser check reads the saved document back from Atlas. So the checks confirm that data typed on the live site is stored in MongoDB, not only that the screen shows it.

**Security checks (all pass):**
- API calls without a login are refused (401).
- A wrong password is refused (422).
- A write with a bad CSRF token is refused (403).
- A Sales Team user is blocked from editing contacts.

## 2. Bug found and fixed: slow contacts and accounts lists

The first browser run failed on timeouts. Each page took 11–14 s, because the app loads the contacts and accounts lists on every page.

- **Cause:** the contacts list ran 2 database queries per contact, and the accounts list ran 1 per account. Each query to Atlas takes about 63 ms from the server. With 72 contacts that is about 144 queries. Against a local database this cost nothing, so it never showed up before.
- **Fix:** `backend/src/routes/directory.rs` now loads all the counts and revenue with one query per collection. I compared the API output before and after the change: contacts, accounts and account detail are byte-for-byte identical.
- **Deployed:** the fix is live on the server. All 24 backend tests pass.

Response times measured on the server:

| Endpoint (measured on the server) | Before | After | Faster by |
|---|---|---|---|
| `GET /contacts` (72 rows) | 13.5 s | 0.84 s | 16x |
| `GET /accounts` with revenue (69 rows) | 6.2 s | 0.53 s | 12x |

Browser page load (from login until all requests finish):

| Page | Before fix | After fix |
|---|---|---|
| Login → dashboard | 11.7 s | 3.4 s |
| Every list page (dashboard, leads, events, bookings, calendar, directory, tasks, reports, discussions, settings) | ~11–14 s | 2.4–2.5 s |
| Detail pages (event, lead, contact, account) | ~11 s | 2.7–2.9 s |
| JavaScript errors on pages | 0 | 0 |

## 3. API response times after the fix (measured from Pakistan through Vercel)

| Group | Range | Median |
|---|---|---|
| Static pages (Vercel) | 150–180 ms | 165 ms |
| Health check, direct to server vs through Vercel | 280 ms vs 282 ms | Vercel adds no measurable delay |
| List endpoints | 320 ms – 1.5 s | ~500 ms |
| Detail endpoints | 690–790 ms | 750 ms |
| Reports | 620 ms – 1.2 s | 910 ms |
| Writes (create, update, delete) | 575–890 ms | 780 ms |

The slowest request is `/dashboard` at 1.5 s. It runs several queries one after another.

## 4. Server health

| Item | Value |
|---|---|
| Service | `eventdesk` (systemd), active, 0 crashes or restarts |
| Memory | ~65–85 MB |
| CPU when idle | 0.1 % |
| Errors or warnings in the last hour of logs | 0 |
| Server load | 0.02 (4 cores, 15 GB RAM) |
| Other sites on the server | Untouched |

## 5. Test changes

The browser tests were written for a local server and used fixed waits of 0.5–10 s. I changed them as follows:

- The waits now scale with a new `E2E_TIMEOUT_MS` setting. The default stays 5000, so local runs behave as before; set it to 20000 for the live site.
- Two steps clicked before the previous save response had reached the browser:
  - Settings → edit user, then reopen the user.
  - Promo code, then its row's toggle.

  Those steps now wait for the editor to close and for the row to appear, as a person would.

## 6. Known gaps (not failures)

- **Server location:** the server is in Kuala Lumpur and Atlas is about 63 ms away from it. Moving the Atlas cluster to the same region, or the API closer to Atlas, would cut every request further.
- **Repeated loading:** each page change reloads all leads, events, bookings, contacts and accounts (up to 500 each). Caching them between pages would bring navigation under 1 s.
- **Plain HTTP on port 8080:** the API also answers over plain HTTP on port 8080 to anyone. A login is still required.
- **Fixed dropdowns:** the form dropdowns (lead sources, event types, setup types, rooms, service styles) are fixed lists in the front-end code. They don't come from the database yet.
- **Not committed:** the speed fix and the test changes are deployed on the server but not yet pushed to GitHub.

## How to run again
```
cd backend
MONGODB_URI=<atlas uri> MONGODB_DB=anmol APP_URL=https://anmol-nine-sigma.vercel.app E2E_TIMEOUT_MS=20000 \
  python tests/browser/forms_e2e.py   # also tabs_e2e.py, settings_e2e.py, profile_filters_e2e.py
```
These tests create "Testwell" records. Back up the database first and restore it afterwards, or point the tests at a copy of the database.
