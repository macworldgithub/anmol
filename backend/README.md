# EventDesk API

The back end of EventDesk, built with Rust, axum 0.8 and MongoDB. It stores everything the front end (`../app`) sends: leads, bookings, events, contacts, accounts, notes, tasks, payments, documents, discussions, files, settings, saved filters, menu selections, and form drafts. Drafts are saved while the user types.

## Run it locally

You need Rust (stable), Node 24 and MongoDB 7 or 8 listening on `127.0.0.1:27017`.

```sh
cp .env.example .env                 # adjust if needed
cargo run -- seed --reset            # load the demo data (fake names only)
cargo run -- serve                   # API on http://127.0.0.1:8080
cd ../app && npm ci && npm run dev   # UI on http://localhost:5173 (proxies /api to :8080)
```

To run everything as one server, build the UI (`npm run build` in `app/`) and start the API with `STATIC_DIR=../app/dist`.

Demo sign-ins (password `eventdesk-demo-2026`):

| User | Role |
|---|---|
| `ali.raza@eventdesk.example` | Admin |
| `sam.rivera@eventdesk.example` | Sales Team |

## Commands

| Command | What it does |
|---|---|
| `eventdesk serve` | Runs the API (this is the default) |
| `eventdesk seed` | Loads `seed/*.json` into an empty database |
| `eventdesk seed --reset` | Drops the database and loads the seed again |
| `eventdesk healthcheck` | Exits 0 if the local server answers `/api/v1/health`; Docker uses this |

`seed/*.json` is generated from the front end's fake data by `node seed/export.mjs`. CI fails if the files are out of date.

## Configuration (environment or `.env`)

| Variable | Default | Notes |
|---|---|---|
| `MONGODB_URI` | `mongodb://127.0.0.1:27017` | |
| `MONGODB_DB` | `eventdesk` | |
| `HOST` / `PORT` | `127.0.0.1` / `8080` | Use `0.0.0.0` in a container |
| `STATIC_DIR` | empty | Built UI to serve; any unknown path falls back to `index.html` |
| `COOKIE_SECURE` | `false` | Set to `true` behind HTTPS |
| `CORS_ORIGIN` | empty | Only needed if the UI is served from a different origin |
| `SESSION_HOURS` | `336` | |
| `MAX_UPLOAD_MB` | `25` | |
| `VENUE_TZ` | `America/Chicago` | Decides what "today" is and how timestamps group by day |
| `TODAY` | empty | Fixes "today" to a `YYYY-MM-DD` date for demos and tests |
| `SEED_DIR` | `seed` | |

## API

- Every route is under `/api/v1`. The reference is at **`/api/v1/docs`** (HTML) and **`/api/v1/openapi.json`**. Both are generated from the route declarations by `python docs/gen_openapi.py`; CI checks they match the routes.
- **Formats:** money is integer cents, dates are `YYYY-MM-DD`, times are `HH:MM` (24-hour), and timestamps are RFC 3339. Ids are integers.
- **Updates:** `PUT` replaces a record, and `PATCH` changes only the fields you send. Deletes are soft (`deleted_at`).
- **Errors** look like `{"error": {"code", "message", "fields": {field: message}}}`. Validation errors return 422 and name each bad field.
- **Authentication:** `POST /api/v1/session` with `{email, password}` sets an `HttpOnly` `ed_session` cookie and returns a `csrf_token`. Send that token as `X-CSRF-Token` on every request that is not a GET.
- **Roles:** Admin, Junior Admin, Marketing, Sales Team and Event Leads. Settings can be changed by admins only. Closed events can be edited by admins only.

## Security

- Passwords are hashed with argon2id. Sessions are random tokens, and only their hashes are stored.
- Sign-in is throttled: 10 failures per email and 50 per IP address lock further attempts for 15 minutes.
- **Response headers:** a strict Content-Security-Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, and a `Referrer-Policy`.
- **Size limits:** JSON bodies are capped at 1 MiB, and uploads at `MAX_UPLOAD_MB`.
- **Uploads:** only allowed file types are accepted. For PDF and image files, the first bytes must match the declared type. Files are stored in GridFS and always downloaded as attachments.
- Run `cargo audit` to check dependencies. The last run found no vulnerabilities, only "unmaintained" notices for `chrono` and `chrono-tz`.

## Tests

```sh
cargo test                                    # API tests; each test uses its own throwaway database
python tests/browser/forms_e2e.py             # browser suites: need the server on :8080 with the UI,
python tests/browser/tabs_e2e.py              #   and a fresh `seed --reset` before each one
python tests/browser/profile_filters_e2e.py   #   (they create fake "Testwell" records)
python tests/browser/settings_e2e.py
```

The browser suites need `pip install playwright pymongo` and `python -m playwright install chromium`.

## Production

`../Dockerfile` builds one image that contains both the API and the UI. `../docker-compose.yml` runs it together with MongoDB:

```sh
docker compose up -d --build
docker compose run --rm app eventdesk seed    # first run only (demo data)
```

Put the service behind an HTTPS reverse proxy and set `COOKIE_SECURE=true`.

To back up and restore, use `scripts/backup.sh` and `scripts/backup.sh restore <file>`. These use `mongodump` with a gzip archive, which includes uploaded files. For the containerised setup, the script's header shows the equivalent `docker compose exec` lines.

Not built yet: outgoing email (messages are stored, never sent), card payments (payments are records only) and PDF rendering.
