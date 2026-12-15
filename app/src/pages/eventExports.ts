// "Export" and "Download Documents" on the Events list: a CSV file Excel opens, and a printable Event Order per event
// (details, Style of Service, timing and the menu with the calculated amounts) that the browser saves as a PDF.
import { get } from '../api/client'
import { customField, fmt12 } from '../api/store'
import { EVENT_STYLE_LABEL, LOCATION, TODAY, accountOfContact, contactName, longDate, money, whereOf, type EventRow } from '../data/seed'
import type { CateringReport } from './EventCatering'

export const SERVICE_FIELDS = ['Appetizer', 'Main Course', 'Dessert', 'Cold Beverages', 'Hot Beverages', 'Snacks']
const TIMING_FIELDS = ['Arrival Time', 'Appetizer Time', 'Appetizer End', 'Main Course Time', 'Main Course End', 'Dessert Time', 'Dessert End',
  'Cold Beverage Time', 'Hot Beverage Time', 'Post Dinner Time', 'Snack Time', 'Exit Time']

/** A custom field value as text ('Buffet, Platted', '6:30 PM'). */
export function cfText(e: EventRow, label: string): string {
  const v = e.cf?.[label]
  if (Array.isArray(v)) return v.map(String).join(', ')
  if (typeof v !== 'string' || !v) return ''
  return customField('event', label)?.field_type === 'time' ? fmt12(v).toUpperCase() : v
}

const csvCell = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function save(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** The venue's date (as on every other page), not the UTC date. */
const stamp = () => TODAY

/** Every event in the list as one CSV row (UTF-8 with a BOM so Excel shows accents and symbols correctly). */
export function exportEventsCsv(rows: EventRow[]) {
  const head = ['Event Id', 'Event Name', 'Status', 'Date', 'Start Time', 'End Time', 'Event Style', 'Where', 'Contact', 'Account', 'Owner',
    'Expected Guests', 'Guaranteed Guests', 'Type of Event', 'Setup Type', 'Actual Amount', 'Grand Total', ...SERVICE_FIELDS.map(f => `Style of Service: ${f}`)]
  const lines = rows.map(e => [
    e.id, e.name, e.status.toUpperCase(), e.date, e.start, e.end ?? '', EVENT_STYLE_LABEL[e.style], whereOf(e) || LOCATION,
    contactName(e.contactId), accountOfContact(e.contactId)?.name ?? '', e.owner, e.guests ?? '', e.guaranteed ?? '', e.eventType ?? '', e.setupType ?? '',
    e.actual.toFixed(2), e.grandTotal.toFixed(2), ...SERVICE_FIELDS.map(f => cfText(e, f)),
  ].map(csvCell).join(','))
  save(`events-${stamp()}.csv`, 'text/csv;charset=utf-8', '﻿' + [head.map(csvCell).join(','), ...lines].join('\r\n'))
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))
const pairs = (rows: [string, string][]) => rows.filter(([, v]) => v).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')

function eventOrder(e: EventRow, menu: CateringReport | null): string {
  const details = pairs([
    ['Event Id', String(e.id)], ['When', `${longDate(e.date)}, ${e.start}${e.end ? ` – ${e.end}` : ''}`], ['Status', e.status.toUpperCase()],
    ['Event Style', EVENT_STYLE_LABEL[e.style]], ['Where', `${whereOf(e) ? `${whereOf(e)} · ` : ''}${LOCATION}`], ['Expected Guests', e.guests !== undefined ? String(e.guests) : ''],
    ['Guaranteed Guests', e.guaranteed !== undefined ? String(e.guaranteed) : ''], ['Contact', contactName(e.contactId)], ['Account', accountOfContact(e.contactId)?.name ?? ''],
    ['Owner', e.owner], ['Type of Event', e.eventType ?? ''], ['Setup Type', e.setupType ?? ''], ['Grand Total', money(e.grandTotal)],
  ])
  const service = pairs(SERVICE_FIELDS.map(f => [f, cfText(e, f)]))
  const timing = pairs(TIMING_FIELDS.map(f => [f, cfText(e, f)]))
  const lines = menu?.lines ?? []
  const food = lines.length
    ? `<table class="menu"><tr><th>Item</th><th>Style</th><th>Guests</th><th>Amounts</th></tr>${lines.map(l =>
      `<tr><td>${esc(l.item)}</td><td>${esc(l.style)}</td><td>${esc(l.guests)}</td><td>${esc(l.text).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table>`
    : '<p class="muted">No menu items yet.</p>'
  return `<section><h1>${esc(e.name)}</h1><p class="muted">Event Order · ${esc(LOCATION)}</p>
    <h2>Event Details</h2><table>${details}</table>
    <h2>Style of Service</h2>${service ? `<table>${service}</table>` : '<p class="muted">Not filled in.</p>'}
    ${timing ? `<h2>Event Timing</h2><table>${timing}</table>` : ''}
    <h2>Menu and Amounts</h2>${food}
    ${e.description ? `<h2>Additional Information</h2><p>${esc(e.description).replace(/\n/g, '<br>')}</p>` : ''}</section>`
}

/** Opens one printable page with an Event Order for each event (the browser's Print dialog saves it as a PDF). */
export async function downloadEventDocuments(rows: EventRow[], onProgress?: (done: number) => void) {
  const win = window.open('', '_blank')
  // Show something in the new tab while the menus load (it can take a few seconds for many events).
  if (win) win.location.href = URL.createObjectURL(new Blob([`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Preparing Event Orders…</title></head>
    <body style="font-family:Arial,Helvetica,sans-serif;color:#31625b;margin:40px;font-size:16px">Preparing Event Orders for ${rows.length} event${rows.length === 1 ? '' : 's'}…</body></html>`], { type: 'text/html;charset=utf-8' }))
  const menus: (CateringReport | null)[] = []
  for (let i = 0; i < rows.length; i += 6) {
    const part = await Promise.all(rows.slice(i, i + 6).map(e => get<CateringReport>(`/events/${e.id}/catering`).catch(() => null)))
    menus.push(...part)
    onProgress?.(Math.min(rows.length, i + 6))
  }
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Event Orders ${stamp()}</title><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#333;margin:24px;font-size:13px}
    section{page-break-after:always;margin-bottom:32px} section:last-child{page-break-after:auto}
    h1{font-size:20px;margin:0 0 2px;color:#31625b} h2{font-size:14px;margin:16px 0 6px;color:#31625b;border-bottom:1px solid #ddd;padding-bottom:3px}
    table{border-collapse:collapse;width:100%} th,td{text-align:left;vertical-align:top;padding:3px 8px 3px 0}
    th{width:170px;color:#555;font-weight:bold} .menu th{width:auto;border-bottom:1px solid #ccc} .menu td{border-bottom:1px solid #eee}
    .muted{color:#888;margin:0}
  </style></head><body>${rows.map((e, i) => eventOrder(e, menus[i])).join('')}<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`
  if (win) {
    // Every value above is escaped; the page is shown from a blob URL in the window opened on the click.
    win.location.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
    win.focus()
  } else {
    save(`event-orders-${stamp()}.html`, 'text/html;charset=utf-8', html)
  }
}
