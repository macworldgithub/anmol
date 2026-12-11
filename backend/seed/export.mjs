// Exports the front end's FAKE demo data (app/src/data/seed.ts + options.ts) into seed/*.json for `eventdesk seed`.
// Run from backend/: `node seed/export.mjs`. Needs Node 22.15+ (TypeScript type stripping + module.registerHooks).
import { registerHooks } from 'node:module'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The app imports files without extensions ('./seed'); resolve them to .ts like Vite does.
registerHooks({
  resolve(spec, ctx, next) {
    try { return next(spec, ctx) } catch (e) {
      if (spec.startsWith('.')) return next(spec + '.ts', ctx)
      throw e
    }
  },
})

const here = dirname(fileURLToPath(import.meta.url))
const S = { ...(await import('../../app/src/data/seed.ts')), ...(await import('../../app/src/data/fixtures.ts')) }
const O = await import('../../app/src/data/options.ts')
const { BRAND } = await import('../../app/src/brand.ts')
const SD = await import('../../app/src/data/settingsData.ts')

const out = {}
const put = (name, rows) => { out[name] = rows }

/* ---------- time helpers (venue time zone America/Chicago) ---------- */
const TZ = 'America/Chicago'
const offsetMin = (utcMs) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(utcMs)).map(x => [x.type, x.value]))
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return (asUtc - utcMs) / 60000
}
/** local wall time in Chicago -> ISO UTC string with ms */
const localIso = (y, mo, d, h = 12, mi = 0) => {
  const guess = Date.UTC(y, mo - 1, d, h, mi)
  const ms = guess - offsetMin(guess) * 60000
  return new Date(ms).toISOString()
}
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 }
/** '4:00 pm' -> '16:00' */
const t24 = (s) => {
  if (!s) return null
  const m = s.trim().match(/^(\d{1,2}):(\d{2})\s*([ap])m$/i)
  if (!m) throw new Error('bad time ' + s)
  let h = +m[1] % 12; if (m[3].toLowerCase() === 'p') h += 12
  return `${String(h).padStart(2, '0')}:${m[2]}`
}
/** 'Sun, Nov 15, 2026 2:03 pm' | '12/8/2026 10:44 am' | 'Thu, Nov 19, 2026 at 7:05 am' | 'March 02, 2026 11:37' -> parts */
const parseStamp = (s) => {
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}:\d{2}\s*[ap]m)$/i)
  if (m) { const [h, mi] = t24(m[4]).split(':'); return localIso(+m[3], +m[1], +m[2], +h, +mi) }
  m = s.match(/^(?:\w{3}, )?(\w+) (\d{1,2}), (\d{4})(?: at)? (\d{1,2}:\d{2}(?:\s*[ap]m)?)$/i)
  if (m) {
    const tm = /[ap]m$/i.test(m[4]) ? t24(m[4]) : m[4].padStart(5, '0')
    const [h, mi] = tm.split(':')
    return localIso(+m[3], MONTHS[m[1].toLowerCase()], +m[2], +h, +mi)
  }
  throw new Error('bad stamp ' + s)
}
/** 'Fri, Jan 1, 2027 12:00 pm' | 'Sat, Mar 20, 2027' -> { date, time } */
const parseLeadDate = (s) => {
  const m = s.match(/^\w{3}, (\w{3}) (\d{1,2}), (\d{4})(?: (\d{1,2}:\d{2} [ap]m))?$/)
  if (!m) throw new Error('bad lead date ' + s)
  return { date: `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`, time: m[4] ? t24(m[4]) : null }
}
const cents = (n) => Math.round((n ?? 0) * 100)
const meta = (created, updated = created, by = null) => ({ created_at: created, updated_at: updated, created_by: by, updated_by: by, deleted_at: null })
const NOW_SEED = '2026-12-08T18:00:00.000Z'

/* ---------- users ---------- */
const PASSWORD = process.env.SEED_PASSWORD || 'eventdesk-demo-2026'
const userByName = new Map()
const users = O.USERS.map((u, i) => {
  const [first, ...rest] = u.name.split(' ')
  const id = i + 1
  userByName.set(u.name, id)
  return {
    id, first_name: first, last_name: rest.join(' '), title: u.title, email: u.email, alternate_emails: [], phone_numbers: [],
    role: u.role, location_ids: [1], preferences: {
      // Defaults as the My Profile page shows them.
      dark_mode_setting: 'light', calendar_month_view_event_title: 'Event Name and Room Name', calendar_timeline_views_event_title: 'Event Name, Location Name, and Room Name',
      cc_self_for_discussions: false, include_email_body_in_response: false,
      event_parts: ['Documents', 'Discussion', 'Payments', 'Tasks', 'Notes', 'Recent Activity', 'Menu Selections', 'Ticketing'],
      booking_parts: ['Events', 'Documents', 'Discussion', 'Payments', 'Tasks', 'Notes', 'Recent Activity', 'Cvent'],
      lead_parts: ['Booking Events', 'Discussion', 'Tasks', 'Notes', 'Recent Activity', 'Contact Events', 'Cvent'],
      email_signature: `${u.name}\n${BRAND.company}`, out_of_office: false, out_of_office_message: '',
      digest_emails: ['daily_events'], notify: ['new_lead', 'guest_reply', 'payment', 'document_signed', 'task_due'],
    },
    avatar_file_id: null, avatar_color: u.name === O.ME ? '#f4a3c0' : '#c8c7c3', active: true,
    ...meta(parseStamp(u.created)), password: PASSWORD,
  }
})
put('users', users)
const uid = (name) => { const id = userByName.get(name); if (!id) throw new Error('unknown user ' + name); return id }

/* ---------- location, rooms ---------- */
put('locations', [{ id: 1, name: BRAND.location, company: BRAND.company, address: { address1: '100 Example Ave', address2: '', city: 'Chicago', state: 'Illinois', zip_code: '60601', country: 'United States', address_type: 'Main' }, phone: '(312) 555-0100', time_zone: TZ, ...meta(NOW_SEED) }])
const roomNames = [...O.ROOMS, 'Pick-Up', 'Drop-Off', 'Full-Service']
const roomId = new Map(roomNames.map((n, i) => [n, i + 1]))
put('rooms', roomNames.map((name, i) => ({ id: i + 1, location_id: 1, name, capacity: null, position: i + 1, pseudo: i >= O.ROOMS.length, ...meta(NOW_SEED) })))

/* ---------- picklists ---------- */
const pick = []
const addPick = (kind, names, group = '') => names.filter(n => n && !/^please select|^select an option/i.test(n)).forEach(n => pick.push({ id: pick.length + 1, kind, name: n, position: pick.filter(p => p.kind === kind).length + 1, group, active: true, ...meta(NOW_SEED) }))
addPick('event_type', O.EVENT_TYPES)
addPick('setup_type', O.SETUP_TYPES)
addPick('lead_source', O.LEAD_SOURCES)
addPick('referral_source', O.REFERRED_BY)
addPick('deposit_type', O.DEPOSIT_TYPES)
addPick('contact_type', O.CONTACT_TYPES)
addPick('meal_period', ['Breakfast', 'Brunch', 'Lunch', 'Dinner', 'Late Night'])
addPick('lost_reason', ['Price', 'Date not available', 'Chose another venue', 'Event cancelled', 'No response', 'Other'])
addPick('market_segment', ['Corporate', 'Social', 'Wedding', 'Non-Profit', 'Religious'])
for (const [course, values] of O.SERVICE) addPick('service_style', values, course)
put('picklists', pick)
const sourceId = (name) => {
  const alias = { 'Referral': 'Refferal', 'Web Lead': `${BRAND.name} Web Lead` }
  const n = alias[name] ?? name
  return pick.find(p => p.kind === 'lead_source' && p.name === n)?.id ?? null
}
const sources = (name) => {
  if (!name || name === 'No Lead Source') return []
  const id = sourceId(name)
  return [id ? { lead_source_id: id, lead_source_other: '' } : { lead_source_id: null, lead_source_other: name }]
}

/* ---------- lead form ---------- */
put('lead_forms', [{ id: 1, name: `${BRAND.location} Lead Form`, location_id: 1, public_key: 'demo-lead-form', active: true, round_robin_user_ids: [uid('Hassan Ali'), uid('Sana Iqbal'), uid('Usman Tariq'), uid('Bilal Ahmed')], next_owner_index: 0, ...meta(NOW_SEED) }])

/* ---------- accounts, contacts ---------- */
const accCreated = (id) => localIso(2026, 1 + (id % 11), 1 + (id % 27), 10, 0)
put('accounts', S.ACCOUNTS.map(a => ({
  id: a.id, name: a.name, phone_numbers: [], websites: a.website ? [{ url: a.website }] : [], addresses: [], market_segment: a.segment ?? '',
  lead_source: '', owned_by: uid(a.owner), managing_user_ids: [], description: '', custom_field_values: [], ...meta(accCreated(a.id)),
})))
put('contacts', S.CONTACTS.map(c => ({
  id: c.id, first_name: c.first, last_name: c.last, title: '', account_id: c.accountId, primary: S.ACCOUNTS.find(a => a.id === c.accountId)?.contactIds[0] === c.id,
  contact_type: '', phone_numbers: c.phone ? [{ number: c.phone, extension: '', phone_number_type: 'Main' }] : [], email_addresses: [{ address: c.email }],
  email_opt_in: false, websites: [], addresses: [], twitter_account: '', facebook_account: '', instagram_account: '', linkedin_account: '',
  lead_source: c.source ?? '', owned_by: uid(c.owner), managing_user_ids: [], description: '', custom_field_values: [], starred: !!c.star, ...meta(accCreated(c.id)),
})))

/* ---------- bookings, events ---------- */
put('bookings', S.BOOKINGS.map(b => {
  const evs = S.EVENTS.filter(e => e.bookingId === b.id).map(e => e.date).sort()
  return {
    id: b.id, name: b.name, status: b.status, location_id: 1, account_id: b.accountId, contact_id: b.contactId,
    // A booking keeps its own date range (editable on the booking form); it only widens to cover its events.
    start_date: b.date, end_date: [b.date, ...evs].sort().at(-1), owned_by: uid(b.owner), managing_user_ids: [], selected_lead_sources: [],
    booking_deposit: cents(b.deposit), description: '', custom_field_values: [], ...meta(parseStamp(b.created), parseStamp(b.updated)),
  }
}))
const offsiteAddress = (s) => {
  if (!s) return null
  const [line1, line2 = ''] = s.split('\n')
  const m = line2.match(/^(.*?),\s*(.*?)\s+(\d{5})$/)
  return { address1: line1, address2: '', city: m?.[1] ?? line2, state: m?.[2] ?? '', zip_code: m?.[3] ?? '', country: 'United States', address_type: 'Main' }
}
const bookingIds = new Set(S.BOOKINGS.map(b => b.id))
put('events', S.EVENTS.map(e => {
  if (!roomId.has(e.room)) throw new Error('unknown room ' + e.room)
  return {
    // Some replica events point at a booking id the replica never defines (7000 + id % 100); store those as unbooked.
    id: e.id, name: e.name, booking_id: bookingIds.has(e.bookingId) ? e.bookingId : null, location_id: 1, event_date: e.date, start_time: t24(e.start), end_time: t24(e.end),
    setup_time: null, teardown_time: null, status: e.status, lost_reason_id: null, lost_reason_details: '', event_style: e.style,
    room_ids: [roomId.get(e.room)], offsite_venue_id: null, offsite_address: offsiteAddress(e.offsite), delivery_instructions: '',
    contact_ids: [e.contactId], guest_count: e.guests ?? null, guaranteed_guest_count: null, meal_ids: [], event_type_id: null, setup_type_id: null,
    owned_by: uid(e.owner), managing_user_ids: [], selected_lead_sources: sources(e.leadSource), lead_id: null, ticketed_event: false,
    food_and_beverage_min: 0, rental_fee: 0, deposit_amount: 0, actual_amount: cents(e.actual), grand_total: cents(e.grandTotal),
    amount_due: 0, price_per_person: 0, payment_type: '', custom_field_values: [], description: '', is_public: false,
    ...meta(parseStamp(e.created), parseStamp(e.updated)),
  }
}))

/* ---------- leads (+ the notes and comments their list chips count) ---------- */
const notes = [], discussions = [], messages = []
const NOTE_TEXT = ['Called and left a voicemail.', 'Sent menu and pricing.', 'Guest asked about parking.', 'Follow up next week.', 'Asked for a tasting date.', 'Confirmed guest count range.', 'Shared package options.', 'Requested floor plan.', 'Budget discussed on the phone.']
put('leads', S.LEADS.map((l, i) => {
  const d = parseLeadDate(l.date)
  const submitted = parseStamp(l.submitted)
  for (let k = 0; k < l.notes; k++) notes.push({ id: notes.length + 1, body: NOTE_TEXT[(l.id + k) % NOTE_TEXT.length], notable_type: 'lead', notable_id: l.id, ...meta(submitted, submitted, uid(l.owner)) })
  if (l.comments > 0) {
    const did = discussions.length + 1
    discussions.push({ id: did, subject: `Your event inquiry with ${BRAND.location}`, audience: 'guest', subject_type: 'lead', subject_id: l.id, participants: [l.owner, `${l.first} ${l.last}`], starred_by: [], archived_by: [], read_by: [], state: 'sent', automated: false, message_count: l.comments, last_preview: 'Thank you for your inquiry. We would love to host your event...', last_message_at: submitted, ...meta(submitted, submitted, uid(l.owner)) })
    for (let k = 0; k < l.comments; k++) messages.push({ id: messages.length + 1, discussion_id: did, author_id: k % 2 ? null : uid(l.owner), author_name: k % 2 ? `${l.first} ${l.last}` : l.owner, body: k % 2 ? 'Thanks, that works for us.' : 'Thank you for your inquiry. We would love to host your event.', created_at: submitted })
  }
  return {
    id: l.id, first_name: l.first, last_name: l.last, company: l.company ?? '', email_address: l.email, email_opt_in: false, phone_number: l.phone ?? '',
    phone_number_extension: '', location_id: 1, event_style: l.style, event_date: d.date, start_time: d.time ?? t24(l.start), end_time: t24(l.end),
    event_description: l.nature ?? '', guest_count: l.guests ?? null, offsite_address: null, delivery_instructions: '',
    selected_lead_sources: sources(l.source), referral_source_id: l.referredBy ? pick.find(p => p.kind === 'referral_source' && p.name === l.referredBy)?.id ?? null : null,
    referral_source_other: '', owned_by: uid(l.owner), managing_user_ids: [], contact_preference: l.preference ?? '', additional_information: l.info ?? '',
    status: 'open', lead_form_id: 1, submitted_at: submitted, turned_down_reason: '', converted_contact_id: null, converted_booking_id: null, converted_event_id: null,
    ...meta(submitted),
  }
}))

/* ---------- converted leads behind the dashboard's "Incoming Leads" panel ----------
 * The live dashboard counts every lead submitted in the 7 days before today, converted ones included
 * (25 leads, 15 events resulting from them, $135,827.51 forecast). Converted leads are not on the default
 * "Not Converted" list, so these extra fake leads don't change the Leads page. Their events are existing ones. */
{
  const TARGET = { '2026-12-01': 4, '2026-12-02': 7, '2026-12-03': 7, '2026-12-04': 1, '2026-12-05': 3, '2026-12-06': 0, '2026-12-07': 3 }
  const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
  const have = {}
  for (const l of out.leads) { const d = localDay(l.submitted_at); have[d] = (have[d] ?? 0) + 1 }
  const F = ['Noor', 'Idris', 'Lena', 'Rayan', 'Mira', 'Tomas', 'Hana', 'Kareem', 'Sofia', 'Yara', 'Bastian', 'Inez', 'Dario', 'Leila', 'Malik', 'Ophelia']
  const L = ['Aziz', 'Brandt', 'Corvin', 'Dhillon', 'Eastman', 'Faraday', 'Ghani', 'Holloway', 'Ismail', 'Jarrah', 'Kessler', 'Lund', 'Mirza', 'Nolan', 'Osei', 'Prentice']
  const owners = ['Hassan Ali', 'Sana Iqbal', 'Usman Tariq', 'Bilal Ahmed']
  const extra = []
  for (const [day, want] of Object.entries(TARGET)) {
    const need = want - (have[day] ?? 0)
    if (need < 0) throw new Error(`more open leads than the dashboard shows on ${day}`)
    const [y, m, d] = day.split('-').map(Number)
    for (let k = 0; k < need; k++) extra.push({ submitted: localIso(y, m, d, 9 + k, (k * 17) % 60) })
  }
  // 15 upcoming generated events become the events "resulting from leads"
  const pool = out.events.filter(e => e.id >= 2000 && e.status !== 'lost').filter((_, i) => i % 7 === 3).slice(0, 15)
  if (pool.length !== 15) throw new Error('not enough events for converted leads')
  pool.forEach((e, i) => {
    const x = extra[i % extra.length]
    ;(x.events ??= []).push(e)
  })
  const FORECAST = 13582751
  const sum = pool.reduce((a, e) => a + e.grand_total, 0)
  pool.at(-1).grand_total += FORECAST - sum
  if (pool.at(-1).grand_total <= 0) throw new Error('forecast adjustment went negative')
  extra.forEach((x, i) => {
    const id = 950 + i, owner = owners[i % owners.length]
    const first = F[i % F.length], last = L[(i * 5) % L.length]
    const ev = x.events?.[0]
    for (const e of x.events ?? []) e.lead_id = id
    out.leads.push({
      id, first_name: first, last_name: last, company: '', email_address: `${first}.${last}@example.com`.toLowerCase(), email_opt_in: false,
      phone_number: `(312) 555-${String(200 + i).padStart(4, '0')}`, phone_number_extension: '', location_id: 1, event_style: ev?.event_style ?? 'onpremise',
      event_date: ev?.event_date ?? '2027-06-12', start_time: ev?.start_time ?? null, end_time: ev?.end_time ?? null, event_description: 'Wedding',
      guest_count: ev?.guest_count ?? 120, offsite_address: null, delivery_instructions: '', selected_lead_sources: sources('Web Lead'), referral_source_id: null,
      referral_source_other: '', owned_by: uid(owner), managing_user_ids: [], contact_preference: 'Email', additional_information: '',
      status: ev ? 'converted_booking' : 'converted_contact', lead_form_id: 1, submitted_at: x.submitted, turned_down_reason: '',
      converted_contact_id: ev ? ev.contact_ids[0] : null, converted_booking_id: ev?.booking_id ?? null, converted_event_id: ev?.id ?? null,
      ...meta(x.submitted),
    })
  })
}

/* ---------- the detail-page samples (event 1009: discussions, notes, log, documents) ---------- */
const ev1009 = S.EVENTS.find(e => e.id === 1009)
const yearOf = (md) => { const m = md.match(/^(\w{3}) (\d{1,2})$/); return localIso(2026, MONTHS[m[1].toLowerCase()], +m[2], 10, 0) }
for (const d of S.DISCUSSIONS) {
  const did = discussions.length + 1, at = yearOf(d.date)
  discussions.push({ id: did, subject: d.subject, audience: 'guest', subject_type: 'event', subject_id: 1009, participants: d.who.split(', '), starred_by: [], archived_by: [], read_by: [], state: 'sent', automated: !!d.auto, message_count: Math.max(d.count, 1), last_preview: d.preview, last_message_at: at, ...meta(at, at, uid(ev1009.owner)) })
  for (let k = 0; k < Math.max(d.count, 1); k++) messages.push({ id: messages.length + 1, discussion_id: did, author_id: uid(ev1009.owner), author_name: ev1009.owner, body: d.preview, created_at: at })
}
for (const n of S.NOTES) { const at = parseStamp(n.date); notes.push({ id: notes.length + 1, body: n.text, notable_type: 'event', notable_id: 1009, ...meta(at, at, uid(n.author)) }) }
put('notes', notes); put('discussions', discussions); put('messages', messages)
put('activities', S.ACTIVITY.map((a, i) => ({ id: i + 1, subject_type: 'event', subject_id: 1009, action: a.what.startsWith('changed status') ? 'status_changed' : a.what.startsWith('created this') ? 'created' : 'updated', summary: a.what, changes: [], actor_id: uid(a.who), actor_name: a.who, created_at: parseStamp(a.when) })))
const docs = []
for (const e of S.EVENTS) for (const d of S.DOCS) docs.push({ id: docs.length + 1, event_id: e.id, template_id: null, name: d.name, signed: !!d.signed, versions: d.versions ?? 0, shared: d.share === 'unshare', ...meta(parseStamp(e.created), parseStamp(e.created), uid(e.owner)) })
put('documents', docs)
put('payments', [{ id: 1, payable_type: 'event', payable_id: 1009, amount: cents(ev1009.grandTotal), payment_method: 'Cash', reference: '', paid_on: '2026-12-03', description: 'Deposit', status: 'Paid', ...meta(parseStamp('Thu, Dec 3, 2026 1:10 pm'), parseStamp('Thu, Dec 3, 2026 1:10 pm'), uid(ev1009.owner)) }])
put('tasks', [])

/* ---------- sidebar, calendar, goals ---------- */
const me = uid(O.ME)
const kindOf = { E: 'event', B: 'booking', L: 'lead', C: 'contact', A: 'account' }
put('recent_views', S.RECENTLY_VIEWED.map((r, i) => ({ user_id: me, kind: kindOf[r.type], record_id: +r.to.split('/').pop(), name: r.name, viewed_at: new Date(Date.parse(NOW_SEED) - i * 60000).toISOString() })))
put('venue_settings', [
  { _id: 'calendar', holidays: Object.entries(S.HOLIDAYS).map(([date, name]) => ({ date, name })), blocked_dates: S.BLOCKED },
  { _id: 'sales_goals', company: [{ start: '2026-12-01', end: '2026-12-31', goal: cents(S.SALES_GOAL.goal) }] },
])

/* ---------- settings: catalog lists, custom fields, Direct Book, goals ---------- */
{
  const recs = []
  const rec = (section, name, data = {}, active = true) => recs.push({ id: recs.length + 1, section, name, position: recs.filter(r => r.section === section).length + 1, active, data, ...meta(NOW_SEED) })
  for (const [kind, name, trigger, timing, locations, styles] of SD.AUTOMATIONS) rec('automation', name, { kind, trigger, timing, locations, event_styles: styles })
  for (const [name, updated] of SD.PICKLISTS) rec('picklist_category', name, { updated_at: parseStamp(`${updated} 12:00 pm`) })
  for (const n of SD.MENUS) rec('menu', n)
  for (const n of SD.PACKAGES) rec('menu_package', n)
  for (const n of SD.ITEMS) rec('menu_item', n)
  for (const n of SD.FOLDERS) rec('file_folder', n, { pages: SD.PAGES[n] ?? 1 })
  for (const [folder, files] of Object.entries(SD.FILES)) for (const f of files) rec('library_file', f, { folder })
  rec('email_template', 'Default Contact Email', { group: 'Contact Templates' })
  for (const n of SD.EVENT_TEMPLATES) rec('email_template', n, { group: 'General Event Templates' })
  for (const [n, internal] of SD.LAYOUTS) rec('template_document', n, { internal })
  for (const n of SD.BILLING_DETAILS) rec('billing_detail', n)
  for (const n of SD.ITEM_CATEGORIES) rec('line_item_category', n)
  for (const n of SD.TEMPLATE_FOLDERS) rec('template_category', n)
  for (const [n, submitted, created] of SD.DIRECT_BOOK_FORMS) rec('direct_book_form', n, { events_submitted: submitted, created, location: BRAND.location })
  for (const t of SD.WARE_TEMPLATES) rec('ware_template', t.name, { style: t.style, ware: t.ware, item: t.item, lines: t.lines.join('\n'), sauces: t.sauces ?? 0 })
  for (const [n, d] of SD.WARE_RULES) rec('ware_rule', n, d)
  for (const n of SD.WARE_DEMO_ITEMS) rec('menu_item', n)
  // Catering calculator (backend/src/catering.rs): the Excel's food table (seed/food_items.json, made by
  // seed/food_items.py) and the rules for what the Excel does not say. Every food item can be picked on a menu.
  const food = JSON.parse(readFileSync(join(here, 'food_items.json'), 'utf8'))
  for (const f of food) rec('food_item', f.item, f)
  rec('food_rule', 'Catering rules', SD.FOOD_RULES)
  const picked = new Set(recs.filter(r => r.section === 'menu_item').map(r => r.name.toLowerCase()))
  for (const f of food) if (!picked.has(f.item.toLowerCase())) { picked.add(f.item.toLowerCase()); rec('menu_item', f.item) }
  put('settings_records', recs)

  const cats = [], fields = []
  const TYPE = { 'Date': 'date', 'Time': 'time', 'Text (short)': 'text', 'Text (short)*': 'text', 'Text (long)': 'textarea', 'Multiple Selection': 'multi_select', 'Rich Text': 'rich_text', 'Number': 'number', 'Currency': 'currency', 'Checkbox': 'checkbox' }
  const service = Object.fromEntries(O.SERVICE)
  for (const [tab, list] of Object.entries(SD.CATS_BY_TAB)) {
    const record_type = tab.toLowerCase()
    for (const c of list) {
      let category_id = null
      if (c.name !== SD.NO_CAT) { category_id = cats.length + 1; cats.push({ id: category_id, record_type, name: c.name, position: cats.filter(x => x.record_type === record_type).length + 1, ...meta(NOW_SEED) }) }
      c.fields.forEach(([name, type], i) => {
        const field_type = TYPE[type]
        if (!field_type) throw new Error('unknown field type ' + type)
        fields.push({ id: fields.length + 1, record_type, category_id, name, field_type, options: field_type === 'multi_select' ? (service[name] ?? []) : [], position: i + 1, retired: false, ...meta(NOW_SEED) })
      })
    }
  }
  put('custom_field_categories', cats)
  put('custom_fields', fields)

  const hrs = (min, max) => ({ min_duration_hours: min, max_duration_hours: max, hide_end_time: false })
  out.venue_settings.push(
    { _id: 'direct_book', durations: { 'On-Premise Event': hrs(0, 0), 'Large Party Reservation': hrs(0, 0), 'Full-Service Catering': hrs(0, 0) },
      lead_times: Object.fromEntries(SD.LEAD_TIME.map(([style, min, max]) => [style, { min_days: min, max_days: max }])),
      room_rental: { enabled: false, exclude_from_fnb_minimum: false }, full_payment_on_booking: { 'On-Premise Event': false, 'Large Party Reservation': false, 'Full-Service Catering': false, 'Drop-Off Catering': false, 'Pick-Up Catering': false }, deposit_percentage: 100 },
    { _id: 'blackout_dates', dates: SD.ALL_BLACKOUTS },
  )
  const goals = out.venue_settings.find(v => v._id === 'sales_goals')
  goals.users = SD.GOAL_ROWS.map(([name, cells]) => ({ user_id: uid(name), months: SD.MONTHS.map(([m], i) => ({ month: m, actual: cents(cells[i][0]), goal: cents(cells[i][1]) })) }))
}

mkdirSync(here, { recursive: true })
for (const [name, rows] of Object.entries(out)) writeFileSync(join(here, `${name}.json`), JSON.stringify(rows, null, 1) + '\n')
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.length}`).join(', '))
