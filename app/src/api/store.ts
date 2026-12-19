// Loads the venue's data from the API into the in-memory lists the pages render from (data/seed.ts), so every
// page shows what is stored in MongoDB while keeping its exact markup. Call `refresh()` after a change.
import { get } from './client'
import { BRAND } from '../brand'
import {
  ACCOUNTS, BLOCKED, BOOKINGS, CONTACTS, EVENTS, HOLIDAYS, INCOMING_LEADS_7D, INCOMING_LEADS_LABELS, LEADS, MINI_CAL, OWNERS,
  RECENTLY_VIEWED, SALES_GOAL, TASKS, UPCOMING_EVENTS_7D, UPCOMING_EVENTS_LABELS, setToday,
  type Account, type Booking, type Contact, type EventRow, type EventStyle, type Lead, type Task,
} from '../data/seed'
import type { Status } from '../components/ui'

/* ---------------- API shapes (only the fields the UI reads) ---------------- */
export type Ref = { id: number; name: string }
export interface ApiUser { id: number; name: string; initials: string; email: string; title: string; role: string; avatar_color: string }
export interface ApiRoom { id: number; name: string; position: number; pseudo: boolean }
export interface ApiPick { id: number; kind: string; name: string; group: string }
export interface ApiCustomField { id: number; record_type: string; name: string; field_type: string; options: string[]; category_id: number | null }
export type CfValue = { custom_field_id: number; value: unknown }
export interface Lookups { today: string; users: ApiUser[]; rooms: ApiRoom[]; picklists: ApiPick[]; lead_forms: Ref[]; holidays: { date: string; name: string }[]; blocked_dates: string[]; custom_fields: ApiCustomField[] }
export interface Me { id: number; name: string; first_name: string; last_name: string; initials: string; email: string; role: string; csrf_token: string }
type Page<T> = { results: T[]; total: number }
type Src = { lead_source_id: number | null; lead_source_other: string }
type Addr = { address1: string; address2: string; city: string; state: string; zip_code: string }
export interface ApiEvent {
  id: number; name: string; booking_id: number | null; event_date: string; start_time: string | null; end_time: string | null; status: Status
  event_style: EventStyle; room_ids: number[]; contact_ids: number[]; guest_count: number | null; guaranteed_guest_count: number | null
  actual_amount: number; grand_total: number; deposit_amount: number; food_and_beverage_min: number; rental_fee: number; amount_due: number
  price_per_person: number; payment_type: string; owned_by: number | null; selected_lead_sources: Src[]; offsite_address: (Addr & { country: string; address_type: string }) | null
  delivery_instructions: string; description: string; event_type_id: number | null; setup_type_id: number | null; ticketed_event: boolean
  managing_user_ids: number[]; custom_field_values: CfValue[]; lead_id: number | null; meal_ids: number[]
  lost_reason_id: number | null; lost_reason_details: string; setup_time: string | null; teardown_time: string | null
  created_at: string; updated_at: string; owner: Ref | null; rooms: Ref[]; money_locked?: boolean
}
export interface ApiBooking {
  id: number; name: string; status: Status; account_id: number | null; contact_id: number | null; start_date: string | null; owned_by: number | null
  end_date: string | null; booking_deposit: number; description: string; created_at: string; updated_at: string; owner: Ref | null
  totals: { total_deposit: number; total_actual_amount: number; grand_total: number }
}
export interface ApiLead {
  id: number; first_name: string; last_name: string; company: string; email_address: string; phone_number: string; event_date: string | null
  start_time: string | null; end_time: string | null; guest_count: number | null; event_description: string; event_style: EventStyle
  submitted_at: string; selected_lead_sources: Src[]; referral_source_id: number | null; owned_by: number | null; contact_preference: string
  additional_information: string; lead_form_id: number | null; status: string; notes_count: number; comments_count: number; owner: Ref | null; lead_form: Ref | null
  email_opt_in: boolean; turned_down_reason: string; converted_contact_id: number | null; converted_booking_id: number | null; converted_event_id: number | null
}
export interface ApiContact {
  id: number; first_name: string; last_name: string; account_id: number | null; email_addresses: { address: string }[]
  owned_by: number | null; lead_source: string; starred: boolean; owner: Ref | null
  email_opt_in: boolean; title: string; contact_type: string; description: string; websites: { url: string }[]
  phone_numbers: { number: string; extension?: string; phone_number_type?: string }[]; addresses: (Addr & { country: string; address_type: string })[]
}
export interface ApiAccount {
  id: number; name: string; websites: { url: string }[]; market_segment: string; owner: Ref | null; contacts: Ref[]
  phone_numbers: { number: string; extension?: string; phone_number_type?: string }[]; addresses: (Addr & { country: string; address_type: string })[]; description: string
  revenue: { ytd_revenue: number; all_time_revenue: number; forecasted_revenue: number }
}

/* ---------------- formatting (venue time zone) ---------------- */
const TZ = 'America/Chicago'
/** '16:30' -> '4:30 pm' */
export const fmt12 = (t?: string | null) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}
/** ISO timestamp -> 'Sun, Nov 15, 2026 2:03 pm' */
export const fmtStamp = (iso: string) => {
  const d = new Date(iso)
  const date = d.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).replace(' AM', ' am').replace(' PM', ' pm')
  return `${date} ${time}`
}
/** ISO timestamp -> '12/8/2026 10:44 am' */
export const fmtShortStamp = (iso: string) => {
  const d = new Date(iso)
  const date = d.toLocaleDateString('en-US', { timeZone: TZ, month: 'numeric', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).replace(' AM', ' am').replace(' PM', ' pm')
  return `${date} ${time}`
}
/** '2027-01-09' -> 'Sat, Jan 9, 2027' */
const fmtLongDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })

/* ---------------- parsing form input ---------------- */
/** '12/8/2026' or '2026-12-08' -> '2026-12-08' (null when empty or invalid) */
export const parseDate = (s?: string | null): string | null => {
  const v = (s ?? '').trim()
  if (!v) return null
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  let y: string, mo: string, d: string
  if (m) [, y, mo, d] = m
  else {
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/)
    if (!m) return null
    y = m[3].length === 2 ? `20${m[3]}` : m[3]; mo = m[1]; d = m[2]
  }
  // a real calendar day only (13/45/2029 or 2/30/2027 is not a date)
  const t = new Date(+y, +mo - 1, +d)
  if (t.getFullYear() !== +y || t.getMonth() !== +mo - 1 || t.getDate() !== +d) return null
  return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`
}
/** '6pm', '6:30 PM', '18:30' -> '18:30' (null when empty or invalid) */
export const parseTime = (s?: string | null): string | null => {
  const v = (s ?? '').trim().toLowerCase().replace(/\./g, '')
  if (!v) return null
  // the colon is optional, like the live app: '630pm' and '1830' read as 6:30pm
  const m = v.match(/^(\d{1,2})(?::?(\d{2}))?\s*(am|pm|a|p)?$/)
  if (!m) return null
  let h = +m[1]; const mi = m[2] ? +m[2] : 0
  if (m[3]) { h = h % 12; if (m[3].startsWith('p')) h += 12 }
  if (h > 23 || mi > 59) return null
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`
}
/** '$1,234.50' -> 123450 cents */
export const parseMoney = (s?: string | null): number => {
  const v = (s ?? '').replace(/[$,\s]/g, '')
  const n = Number(v)
  return v && Number.isFinite(n) ? Math.round(n * 100) : 0
}
export const parseIntOrNull = (s?: string | null): number | null => {
  const v = (s ?? '').replace(/[,\s]/g, '')
  if (!v) return null
  const n = Number(v)
  return Number.isInteger(n) ? n : NaN
}

/* ---------------- lookups ---------------- */
export const lookups: Lookups = { today: '', users: [], rooms: [], picklists: [], lead_forms: [], holidays: [], blocked_dates: [], custom_fields: [] }
export let me: Me | null = null
export const setMe = (m: Me | null) => { me = m }

export const STYLE_KEY: Record<string, EventStyle> = {
  'On-Premise Event': 'onpremise', 'Large Party Reservation': 'largeparty', 'Full-Service Catering': 'catering', 'Pick-Up Catering': 'pickup', 'Drop-Off Catering': 'dropoff',
}
const WEB_LEAD = `${BRAND.name} Web Lead`
/** User id by the exact name shown in the owner lists (a name may itself end in "(Next Time)", as on Tripleseat). */
export const userId = (name?: string | null) => {
  const n = name ?? ''
  return (lookups.users.find(u => u.name === n) ?? lookups.users.find(u => u.name === n.replace(/ \(Next Time\)$/, '')))?.id ?? null
}
export const userName = (id?: number | null) => lookups.users.find(u => u.id === id)?.name ?? ''
export const pickId = (kind: string, name?: string | null) => {
  const n = name === 'Web Lead' ? WEB_LEAD : name
  return lookups.picklists.find(p => p.kind === kind && p.name === n)?.id ?? null
}
const pickName = (id?: number | null) => lookups.picklists.find(p => p.id === id)?.name ?? ''
/** Custom field of a record type by its name (Event Timing, Style of Service… are custom fields). */
export const customField = (record: string, name: string) => lookups.custom_fields.find(f => f.record_type === record && f.name === name)
/** Stored custom field values keyed by field name. */
const cfByName = (vals: CfValue[] = []) => Object.fromEntries(vals.map(v => [lookups.custom_fields.find(f => f.id === v.custom_field_id)?.name ?? String(v.custom_field_id), v.value]))
const sourceNames = (s: Src[]) => s.map(f => { const n = f.lead_source_id ? pickName(f.lead_source_id) : f.lead_source_other; return n === WEB_LEAD ? 'Web Lead' : n }).filter(Boolean)
export const roomId = (name: string) => lookups.rooms.find(r => r.name === name)?.id ?? null
/** First lead source as the pages show it ('Web Lead', 'Refferal', 'No Lead Source'). */
const sourceName = (s: Src[]) => {
  const f = s[0]
  if (!f) return 'No Lead Source'
  const n = f.lead_source_id ? pickName(f.lead_source_id) : f.lead_source_other
  return n === WEB_LEAD ? 'Web Lead' : n || 'No Lead Source'
}

/* ---------------- mappers: API -> page shapes ---------------- */
export const toEvent = (e: ApiEvent): EventRow => ({
  id: e.id, bookingId: e.booking_id ?? 0, name: e.name, status: e.status, contactId: e.contact_ids[0] ?? 0, date: e.event_date,
  start: fmt12(e.start_time), end: e.end_time ? fmt12(e.end_time) : undefined, room: e.rooms[0]?.name ?? '', guests: e.guest_count ?? undefined,
  actual: e.actual_amount / 100, style: e.event_style, owner: e.owner?.name ?? '', leadSource: sourceName(e.selected_lead_sources),
  offsite: e.offsite_address ? `${e.offsite_address.address1}\n${e.offsite_address.city}, ${e.offsite_address.state} ${e.offsite_address.zip_code}`.trim() : undefined,
  grandTotal: e.grand_total / 100, created: fmtStamp(e.created_at), updated: fmtStamp(e.updated_at),
  rooms: e.rooms.map(r => r.name), guaranteed: e.guaranteed_guest_count ?? undefined, eventType: pickName(e.event_type_id) || undefined,
  setupType: pickName(e.setup_type_id) || undefined, fnbMin: e.food_and_beverage_min / 100, rentalFee: e.rental_fee / 100, deposit: e.deposit_amount / 100,
  amountDue: e.amount_due / 100, perPerson: e.price_per_person / 100, paymentType: e.payment_type || undefined, description: e.description || undefined,
  deliveryInstructions: e.delivery_instructions || undefined, offsiteAddress: e.offsite_address ?? undefined,
  ticketed: e.ticketed_event, managers: e.managing_user_ids.map(userName).filter(Boolean), contactIds: e.contact_ids,
  leadSources: sourceNames(e.selected_lead_sources), cf: cfByName(e.custom_field_values),
  leadId: e.lead_id ?? undefined, meals: (e.meal_ids ?? []).map(pickName).filter(Boolean), lostReason: pickName(e.lost_reason_id) || undefined,
  lostDetails: e.lost_reason_details || undefined, setup: e.setup_time ? fmt12(e.setup_time) : undefined, teardown: e.teardown_time ? fmt12(e.teardown_time) : undefined,
  moneyLocked: !!e.money_locked,
})
export const toBooking = (b: ApiBooking): Booking => ({
  id: b.id, name: b.name, status: b.status, accountId: b.account_id ?? 0, contactId: b.contact_id ?? 0, owner: b.owner?.name ?? '', date: b.start_date ?? '',
  deposit: b.totals.total_deposit / 100, actual: b.totals.total_actual_amount / 100, grandTotal: b.totals.grand_total / 100,
  created: fmtStamp(b.created_at), updated: fmtStamp(b.updated_at),
  endDate: b.end_date ?? undefined, bookingDeposit: b.booking_deposit / 100, description: b.description || undefined,
})
export const toLead = (l: ApiLead): Lead => {
  // A time with no end time is part of the date line ('Fri, Jan 1, 2027 12:00 pm'), like the live list.
  const timeInDate = l.start_time && !l.end_time
  return {
    id: l.id, first: l.first_name, last: l.last_name, company: l.company || undefined, email: l.email_address, phone: l.phone_number || undefined,
    date: l.event_date ? fmtLongDate(l.event_date) + (timeInDate ? ` ${fmt12(l.start_time)}` : '') : '',
    start: timeInDate ? undefined : fmt12(l.start_time) || undefined, end: l.end_time ? fmt12(l.end_time) : undefined, guests: l.guest_count ?? undefined,
    nature: l.event_description || undefined, style: l.event_style, submitted: fmtShortStamp(l.submitted_at), source: sourceName(l.selected_lead_sources),
    owner: l.owner?.name ?? '', comments: l.comments_count, notes: l.notes_count, form: l.lead_form?.name ?? '', referredBy: pickName(l.referral_source_id) || undefined,
    info: l.additional_information || undefined, preference: l.contact_preference,
    status: l.status, optIn: !!l.email_opt_in, eventDate: l.event_date ?? undefined, turnedDownReason: l.turned_down_reason || undefined,
    convertedContactId: l.converted_contact_id ?? undefined, convertedEventId: l.converted_event_id ?? undefined, convertedBookingId: l.converted_booking_id ?? undefined,
  }
}
const phoneText = (p: { number: string; extension?: string }) => p.number ? `${p.number}${p.extension ? ` x${p.extension}` : ''}` : ''
const addrText = (a: Addr & { country?: string }) => [a.address1, a.address2, [a.city, [a.state, a.zip_code].filter(Boolean).join(' ')].filter(Boolean).join(', '), a.country].filter(Boolean).join('\n')
export const toContact = (c: ApiContact): Contact => ({
  id: c.id, first: c.first_name, last: c.last_name, accountId: c.account_id ?? 0, email: c.email_addresses[0]?.address ?? '', phone: c.phone_numbers[0]?.number ?? '',
  owner: c.owner?.name ?? '', source: c.lead_source, star: c.starred || undefined,
  optIn: !!c.email_opt_in, title: c.title || undefined, type: c.contact_type || undefined, description: c.description || undefined,
  emails: (c.email_addresses ?? []).map(e => e.address).filter(Boolean), phones: (c.phone_numbers ?? []).map(phoneText).filter(Boolean),
  websites: (c.websites ?? []).map(w => w.url).filter(Boolean), addresses: (c.addresses ?? []).map(addrText).filter(Boolean),
})
export const toAccount = (a: ApiAccount): Account => ({
  id: a.id, name: a.name, contactIds: a.contacts.map(c => c.id), website: a.websites[0]?.url, owner: a.owner?.name ?? '', segment: a.market_segment || undefined,
  phones: (a.phone_numbers ?? []).map(phoneText).filter(Boolean), addresses: (a.addresses ?? []).map(addrText).filter(Boolean), description: a.description || undefined,
  ytd: a.revenue.ytd_revenue / 100, allTime: a.revenue.all_time_revenue / 100, forecast: a.revenue.forecasted_revenue / 100,
})

/* ---------------- loading ---------------- */
const replace = <T,>(arr: T[], items: T[]) => { arr.splice(0, arr.length, ...items) }
/** The pages render these lists in array order, which in the replica is id order. */
const byId = <T extends { id: number }>(a: T[]) => [...a].sort((x, y) => x.id - y.id)
const all = <T,>(path: string) => get<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}per_page=500`).then(p => p.results)

let listeners: (() => void)[] = []
export const onRefresh = (f: () => void) => { listeners.push(f); return () => { listeners = listeners.filter(x => x !== f) } }

/** Reload one event: its menu or payments changed its money (Actual Amount, Grand Total, Deposit, Amount Due). */
export async function refreshEvent(id: number) {
  const e = toEvent(await get<ApiEvent>(`/events/${id}`))
  const i = EVENTS.findIndex(x => x.id === id)
  if (i >= 0) EVENTS[i] = e
}

/** Load (or reload) everything the pages render. */
export async function refresh() {
  const [lk, events, bookings, leads, contacts, accounts, recent, dash, tasks] = await Promise.all([
    get<Lookups>('/lookups'),
    all<ApiEvent>('/events?view=all'),
    all<ApiBooking>('/bookings?view=all'),
    all<ApiLead>('/leads?view=all'),
    all<ApiContact>('/contacts?view=all'),
    all<ApiAccount>('/accounts?view=all&with_revenue=true'),
    get<{ type: string; name: string; to: string }[]>('/recent_views'),
    get<Dashboard>('/dashboard'),
    get<Page<ApiTask>>('/tasks?view=open&assigned_to=0&per_page=500').then(p => p.results),
  ])
  Object.assign(lookups, lk)
  setToday(lk.today)
  replace(OWNERS, lk.users.filter(u => u.id !== me?.id && !u.name.endsWith(' Sales')).map(u => u.name))
  replace(EVENTS, byId(events.map(toEvent)))
  replace(BOOKINGS, bookings.map(toBooking))
  replace(LEADS, leads.map(toLead))
  replace(CONTACTS, byId(contacts.map(toContact)))
  replace(ACCOUNTS, byId(accounts.map(toAccount)))
  replace(RECENTLY_VIEWED, recent.map(r => ({ type: r.type, name: r.name, to: r.to })))
  replace(TASKS, tasks.map(toTask))
  for (const k of Object.keys(HOLIDAYS)) delete HOLIDAYS[k]
  for (const h of lk.holidays) HOLIDAYS[h.date] = h.name
  replace(BLOCKED, lk.blocked_dates)
  applyDashboard(dash)
  listeners.forEach(f => f())
}

/* ---------------- dashboard ---------------- */
type Series = { labels: string[]; counts: number[] }
interface Dashboard {
  today: string
  incoming_leads: { series: Series; total: number; events_from_leads: number; forecasted_revenue: number }
  upcoming_events: { series: Series; total: number; expected_revenue: number }
  sales_goal: { start: string; end: string; goal: number; actual: number } | null
  mini_calendar: Record<string, Partial<Record<Status, number>>>
}
export const DASH = { leadsTotal: 0, eventsFromLeads: 0, leadForecast: 0, eventsTotal: 0, eventsRevenue: 0 }
const usDate = (iso: string) => { const [y, m, d] = iso.split('-'); return `${+m}/${+d}/${y}` }
function applyDashboard(d: Dashboard) {
  replace(INCOMING_LEADS_7D, d.incoming_leads.series.counts)
  replace(INCOMING_LEADS_LABELS, d.incoming_leads.series.labels)
  replace(UPCOMING_EVENTS_7D, d.upcoming_events.series.counts)
  replace(UPCOMING_EVENTS_LABELS, d.upcoming_events.series.labels)
  Object.assign(DASH, {
    leadsTotal: d.incoming_leads.total, eventsFromLeads: d.incoming_leads.events_from_leads, leadForecast: d.incoming_leads.forecasted_revenue / 100,
    eventsTotal: d.upcoming_events.total, eventsRevenue: d.upcoming_events.expected_revenue / 100,
  })
  for (const k of Object.keys(MINI_CAL)) delete MINI_CAL[k]
  Object.assign(MINI_CAL, d.mini_calendar)
  if (d.sales_goal) {
    const s = new Date(d.sales_goal.start + 'T12:00:00Z'), e = new Date(d.sales_goal.end + 'T12:00:00Z'), t = new Date(d.today + 'T12:00:00Z')
    Object.assign(SALES_GOAL, {
      start: usDate(d.sales_goal.start), end: usDate(d.sales_goal.end), actual: d.sales_goal.actual / 100, goal: d.sales_goal.goal / 100,
      today: t.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }),
      todayFraction: (t.getTime() - s.getTime()) / (e.getTime() - s.getTime() + 86400000),
    })
  }
}

/* ---------------- tasks ---------------- */
interface ApiTask { id: number; body: string; due_date: string | null; priority: 'High' | 'Medium' | 'Low'; assignee: Ref | null; subject: Ref | null; completed_at: string | null }
const toTask = (t: ApiTask): Task => ({
  id: t.id, title: t.body, due: t.due_date ?? '', priority: t.priority, assignee: t.assignee?.name ?? '', related: t.subject?.name ?? '', done: !!t.completed_at,
})
