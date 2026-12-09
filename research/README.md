# UI research: event-management web app (reference: anmol.tripleseat.com)

Reference app is studied **read-only** to build a look-alike front end (React + Vite + Tailwind).

## Read-only rules (always)
- Navigate only with sidebar links, tabs, pagination, and "view" links. Typing a URL in the address bar is fine.
- Never click: + New, Save, Update, Delete, Send, Submit, Convert, Duplicate, Archive, Log Out, any checkbox, toggle, star, or "mark complete".
- Never type into page fields (search boxes included, unless only looking at an empty dropdown).
- If a modal or menu opens, screenshot it, then press Esc. Never confirm a dialog.
- Do not change filters that might be saved as user preferences unless clearly view-only.

## Privacy
Screenshots contain real client names, phone numbers and emails. They stay in `research/screenshots/` on this machine only:
- never commit them to a public repo or upload them anywhere;
- the replica uses **fake seed data** only.

## Branding
The replica copies layout, components, spacing, typography and colors, but uses **its own name and logo**, not Tripleseat's.

## Layout
- `screenshots/` numbered PNGs, `NN-section-detail.png`
- `design-tokens.md` fonts, colors, sizes
- `SPEC.md` per-page spec
- `BUILD_TASKS.md` build checklist
