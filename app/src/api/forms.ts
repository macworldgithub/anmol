// Turns the create/edit forms' inputs into API requests. Each save returns the page to open next.
// Edits send the stored record with the form's values on top, because PUT replaces the whole form.
import { ApiError, get, post, put } from './client'
import { STYLE_KEY, lookups, parseDate, parseIntOrNull, parseMoney, parseTime, pickId, refresh, roomId, userId, type CfValue } from './store'

type Rec = Record<string, unknown>
const PLACEHOLDERS = new Set(['Please Select', 'Please select', 'Select an option', ''])

/** Reads one form's values; select placeholders count as empty. */
function reader(fd: FormData) {
  const str = (k: string) => { const v = fd.get(k); return typeof v === 'string' && !PLACEHOLDERS.has(v.trim()) ? v.trim() : '' }
  return {
    str,
    has: (k: string) => fd.has(k),
    bool: (k: string) => fd.get(k) !== null,
    all: (k: string) => fd.getAll(k).filter((v): v is string => typeof v === 'string' && !PLACEHOLDERS.has(v)),
    /** Dates/times/numbers that don't parse are sent as typed, so the server names the bad field. */
    date: (k: string) => parseDate(str(k)) ?? (str(k) || null),
    time: (k: string) => parseTime(str(k)) ?? (str(k) || null),
    int: (k: string) => { const n = parseIntOrNull(str(k)); return Number.isNaN(n) ? str(k) : n },
    money: (k: string) => parseMoney(str(k)),
    owner: () => userId(str('owner')),
    /** Every "Lead Sources" select (the first one plus any added with "+ Add a Lead Source"). */
    sources: () => [...new Set(fd.getAll('lead_source').map(v => pickId('lead_source', String(v))).filter((x): x is number => x !== null))]
      .map(id => ({ lead_source_id: id, lead_source_other: '' })),
    managers: () => [...new Set(fd.getAll('managers').map(v => userId(String(v))).filter((x): x is number => x !== null))],
    ids: (k: string) => [...new Set(fd.getAll(k).map(Number).filter(n => Number.isInteger(n) && n > 0))],
    /** Values of the custom field inputs (named cf_<id>) present in this form. */
    customFields: (record: string): CfValue[] => lookups.custom_fields.filter(c => c.record_type === record && fd.has(`cf_${c.id}`)).map(c => {
      const raw = fd.getAll(`cf_${c.id}`).map(String).filter(v => v !== '__present__')
      const v = raw[0]?.trim() ?? ''
      const value = c.field_type === 'multi_select' ? raw : c.field_type === 'time' ? (parseTime(v) ?? v) : c.field_type === 'date' ? (parseDate(v) ?? v) : v
      return { custom_field_id: c.id, value }
    }),
  }
}

async function upsert(path: string, id: string | number | undefined, body: Rec, merge?: (current: Rec) => Rec): Promise<Rec> {
  if (id === undefined) return post<Rec>(path, { ...body, ...merge?.({}) })
  const current = await get<Rec>(`${path}/${id}`)
  return put<Rec>(`${path}/${id}`, { ...current, ...body, ...merge?.(current) })
}
/** Form custom field values over the stored ones, so fields the form doesn't show keep their values. */
const mergeCf = (current: Rec, fromForm: CfValue[]) => {
  const keep = ((current.custom_field_values as CfValue[] | undefined) ?? []).filter(v => !fromForm.some(f => f.custom_field_id === v.custom_field_id))
  return [...keep, ...fromForm.filter(f => Array.isArray(f.value) ? f.value.length : f.value !== '')]
}

async function done(kind: string, saved: Rec) {
  await refresh()
  return `/${kind}/${saved.id}`
}

export async function saveLead(fd: FormData, id?: number) {
  const f = reader(fd)
  const body: Rec = {
    first_name: f.str('first_name'), last_name: f.str('last_name'), company: f.str('company'), email_address: f.str('email_address'),
    email_opt_in: f.bool('email_opt_in'), phone_number: f.str('phone_number'), phone_number_extension: f.str('phone_number_extension'),
    event_style: STYLE_KEY[f.str('event_style')] ?? 'onpremise', event_date: f.date('event_date'), start_time: f.time('start_time'), end_time: f.time('end_time'),
    event_description: f.str('event_description'), guest_count: f.int('guest_count'), selected_lead_sources: f.sources(),
    referral_source_id: pickId('referral_source', f.str('referral_source')), owned_by: f.owner(), managing_user_ids: f.managers(), additional_information: f.str('additional_information'),
  }
  return done('leads', await upsert('/leads', id, body))
}

function offsite(f: ReturnType<typeof reader>) {
  const a = { address1: f.str('address1'), address2: f.str('address2'), city: f.str('city'), state: f.str('state'), zip_code: f.str('zip_code'), country: '', address_type: '' }
  return a.address1 || a.city || a.zip_code ? a : null
}

export async function saveEvent(fd: FormData, id?: number) {
  const f = reader(fd)
  const style = STYLE_KEY[f.str('event_style')] ?? 'onpremise'
  const body: Rec = {
    name: f.str('name'), event_date: f.date('event_date') ?? '', start_time: f.time('start_time'), end_time: f.time('end_time'), event_style: style,
    guest_count: f.int('guest_count'), guaranteed_guest_count: f.int('guaranteed_guest_count'),
    event_type_id: pickId('event_type', f.str('event_type')), setup_type_id: pickId('setup_type', f.str('setup_type')),
    owned_by: f.owner(), managing_user_ids: f.managers(), selected_lead_sources: f.sources(), ticketed_event: f.str('ticketed_event') === 'true',
    contact_ids: f.ids('contact_ids'),
    food_and_beverage_min: f.money('food_and_beverage_min'), rental_fee: f.money('rental_fee'), deposit_amount: f.money('deposit_amount'),
    actual_amount: f.money('actual_amount'), grand_total: f.money('grand_total'), amount_due: f.money('amount_due'), price_per_person: f.money('price_per_person'),
    payment_type: f.str('payment_type'), description: f.str('description'),
  }
  const status = f.str('status')
  if (status) body.status = status
  if (f.has('meal_ids')) body.meal_ids = f.all('meal_ids').map(n => pickId('meal_period', n)).filter((x): x is number => x !== null)
  else body.meal_ids = []
  // Setup / Teardown times (shown after "+ Add Setup / Teardown Time")
  if (f.has('setup_time')) { body.setup_time = f.time('setup_time'); body.teardown_time = f.time('teardown_time') }
  // "Edit or Reassign": another booking; blank keeps the current one (or makes a new one for a new event)
  if (f.str('booking_id')) body.booking_id = Number(f.str('booking_id'))
  // A lost event needs a reason, like the live form.
  if (status === 'lost') {
    const reason = pickId('lost_reason', f.str('lost_reason'))
    if (reason === null) throw new ApiError(422, 'validation', 'Lost Reason is required', { lost_reason_id: "can't be blank" })
    body.lost_reason_id = reason
    body.lost_reason_details = f.str('lost_reason_details')
  }
  // Off-site styles show an address instead of the Area(s) checkboxes.
  if (f.has('address1')) { body.offsite_address = offsite(f); body.delivery_instructions = f.str('delivery_instructions') }
  else {
    const rooms = f.all('room').map(roomId).filter((r): r is number => r !== null)
    // Tripleseat refuses an On-Premise event without a room ("At least one room must be selected").
    if (!rooms.length) throw new ApiError(422, 'validation', 'Pick at least one Area', { room_ids: 'must have at least one room selected' })
    body.room_ids = rooms
  }
  const cf = f.customFields('event')
  return done('events', await upsert('/events', id, body, cur => ({ custom_field_values: mergeCf(cur, cf) })))
}

export async function saveBooking(fd: FormData, id: number) {
  const f = reader(fd)
  const body: Rec = {
    name: f.str('name'), start_date: f.date('start_date'), end_date: f.date('end_date'), owned_by: f.owner(), managing_user_ids: f.managers(), selected_lead_sources: f.sources(),
    booking_deposit: f.money('booking_deposit'), description: f.str('description'),
  }
  return done('bookings', await upsert('/bookings', id, body))
}

/** The Website/Address/Owner block shared by the contact and account forms. */
function addressBlock(f: ReturnType<typeof reader>): Rec {
  const address = { address1: f.str('address1'), address2: f.str('address2'), city: f.str('city'), state: f.str('state'), zip_code: f.str('zip_code'), country: f.str('country'), address_type: f.str('address_type') }
  return {
    websites: f.str('website') ? [{ url: f.str('website') }] : [],
    addresses: address.address1 || address.city || address.zip_code ? [address] : [],
    owned_by: f.owner(), managing_user_ids: f.managers(), description: f.str('description'),
  }
}
const phones = (f: ReturnType<typeof reader>) =>
  f.str('phone_number') ? [{ number: f.str('phone_number'), extension: f.str('phone_number_extension'), phone_number_type: f.str('phone_number_type') || 'Main' }] : []

export async function saveContact(fd: FormData, id?: number) {
  const f = reader(fd)
  const body: Rec = {
    first_name: f.str('first_name'), last_name: f.str('last_name'), title: f.str('title'), primary: f.bool('primary'), contact_type: f.str('contact_type'),
    phone_numbers: phones(f), email_addresses: f.str('email_address') ? [{ address: f.str('email_address') }] : [], email_opt_in: f.bool('email_opt_in'),
    twitter_account: f.str('twitter_account'), facebook_account: f.str('facebook_account'), instagram_account: f.str('instagram_account'),
    linkedin_account: f.str('linkedin_account'), ...addressBlock(f),
  }
  return done('contacts', await upsert('/contacts', id, body))
}

export async function saveAccount(fd: FormData, id?: number) {
  const f = reader(fd)
  const body: Rec = { name: f.str('name'), phone_numbers: phones(f), ...addressBlock(f) }
  return done('accounts', await upsert('/accounts', id, body))
}
