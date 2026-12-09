# Design tokens (measured from computed styles of the saved Dashboard page)

Source: `raw/01-dashboard.html` rendered offline at 1903×915, values from `getComputedStyle`.
The app is a Rails + Bootstrap 3 ("Inspinia"-style) app with a 2026 restyle (`rs26-*` classes), Kendo UI for grids, Chart.js for charts.

## Typography
- **Font:** `"Inter", "Helvetica Neue", Helvetica, Arial, sans-serif` (Inter from Google Fonts is fine).
- Page title `h1`: 30px / 500 / line-height 33px, color `#292D44`.
- Panel title `h2`: 20px / 500 / 22px, `#292D44`.
- Sub-title `h3`: 16px / 500 / 17.6px, `#292D44`.
- Body: 14px / 400 / 20px, color `#5C5F70`.
- Nav label: 14px / 500 / 19.88px.
- Small/meta (`small`): 11.9px (85%) / 400 / 17px, `#5C5F70`; muted `#888888`.
- Table header `th`: 14px / 700, padding 8px.
- Mini calendar: header 10px/700, day number 10px/400, count chips 9px/700.
- Logo wordmark uses Archivo 30px/500 (replace with our own logo).

## Colors
| Token | Hex | Where |
|---|---|---|
| `sidebar-bg` | `#132D29` (rgb 19,45,41) | left nav background |
| `sidebar-active-bg` | `#26524B` (rgb 38,82,75) | active nav item (has a slanted right edge) |
| `sidebar-text` | `#C8C7C3` | inactive nav labels |
| `sidebar-text-active` | `#FAFBF7` | active nav label |
| `sidebar-heading` | `#FFFFFF` | "Recently Viewed", location name |
| `page-bg` | `#F6F7F1` | app background |
| `surface` | `#FFFFFF` | panels, top bar |
| `heading` | `#292D44` | h1–h4, names |
| `text` | `#5C5F70` | body text |
| `muted` | `#888888` / `#777777` | secondary text |
| `primary` | `#31625B` (rgb 49,98,91) | primary buttons, "+ New", links like Prev |
| `link` | ≈`#416F68` (srgb .257/.434/.408) | text links |
| `border` | `#DDDFE2` | panel borders, dividers |
| `border-input` | `#C2C2C2` | buttons-white, inputs |
| `tooltip-teal` | `#097E8C` | "DEC 8" tooltip |
| `goal-bar` | `#D96C6E` | sales goal progress |
| `avatar-pink` | pink (TK avatar) | user avatar bg; generic avatar `#BDBDBD` |
| `rv-event-badge` | bg `#88E5D3`, text `#043E2F` | Recently Viewed "E" chip |

### Event status colors (labels, calendar chips)
| Status | Hex |
|---|---|
| Prospect | `#4A9EA4` |
| Tentative | `#D96C6E` |
| Definite | `#51946A` |
| Closed | `#B5A742` |
(Lost / Cancelled: capture from the Events list.)

## Shape
- Radius: buttons 3px; inputs 4px; chips 2px / 2.5px; avatars 50%; tooltip 4px.
- Borders: 1px solid `#DDDFE2` (panels); 1px solid `#C2C2C2` (white buttons).
- Shadows: almost none (flat UI). Only an inset `0 2px 5px rgba(0,0,0,.15)` on pressed toggle buttons.

## Layout
- Sidebar width **210px**, full height, fixed.
- Top bar height **54px**, white, bottom border; contains collapse icon, avatar 30px, bell, chat, help icons, search input (301×30, radius 4, border), "+ New" button on the right (78×34).
- Content padding: 15px left (h1 at x=225 with sidebar 210).
- Panels: white, 1px border, ~10px padding; gutter 30px between columns (Bootstrap grid).

## Buttons
- `btn-primary`: bg `#31625B`, white text, 14px, radius 3px (New) / 12px `btn-sm` (padding 5px 10px).
- `btn-white` / `btn-xs` segmented group: white bg, `#5C5F70` text, 12px, padding 1px 5px, border `#C2C2C2`, outer radius 3px; active segment has the inset shadow.

## Icons
Font Awesome 6 Pro (paid, regular weight) in the original. Use **Font Awesome 6 Free** (regular/solid) or **lucide-react** in the replica.
