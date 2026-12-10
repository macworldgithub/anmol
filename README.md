# EventDesk

A catering and events CRM: a React + Vite + Tailwind front end (`app/`) on a Rust + axum + MongoDB API (`backend/`). It uses fake demo data only.

- **Run, configure, test and deploy:** see [backend/README.md](backend/README.md).
- **API reference:** `/api/v1/docs` on a running server.
- **One-command stack:** `docker compose up -d --build`, then `docker compose run --rm app eventdesk seed`.
- **Task lists and research notes:** `research/`. Raw captures stay local and are gitignored.
