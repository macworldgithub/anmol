// Filters drawer of the Events list (and the shared part the Bookings list uses).
import {
  CheckList, FilterRange, FilterSelect, PickList, Reveal, passes, type FilterValues, STYLE_FILTERS, StatusPill,
} from '../components/kit'
import { LOCATION, OWNERS, STATUSES, EVENT_STYLE_LABEL, whereOf, type EventRow } from '../data/seed'
import { customField, lookups } from '../api/store'
import { SERVICE_FIELDS } from './eventExports'

/** Values chosen in a "pick" filter (checked = only these). Empty means no filter. */
export const picked = (f: FilterValues, key: string) => f[key] ?? []
export const ORDER = ['Most Recent Events First', 'Least Recent Events First']
const cfKey = (f: string) => `Style of Service: ${f}`
const pickNames = (kind: string) => lookups.picklists.filter(p => p.kind === kind).map(p => p.name)

/** Every user who owns events (from the database; the fixed list missed users added later). */
const ownerNames = () => {
  const names = lookups.users.map(u => u.name)
  return [...new Set(names.length ? names : OWNERS)].sort()
}
/** Areas plus the off-site "rooms" the list shows (Pick-Up, Drop-Off, Full-Service). */
export const roomNames = () => {
  const names = lookups.rooms.map(r => r.name)
  return [...new Set([...(names.length ? names : ['Banquets', 'Clubs', 'Dining Room (Food Tastings)', 'Hotel', 'In House']), 'Pick-Up', 'Drop-Off', 'Full-Service'])]
}

/** The status / style / owner / room sections (shared with the Bookings list). */
export function baseEventFilterSections() {
  return [
    { title: 'Status', body: <CheckList items={STATUSES.map(s => ({ key: s, label: <StatusPill status={s} /> }))} /> },
    { title: 'Locations & Rooms', body: <CheckList items={[LOCATION, ...roomNames()]} /> },
    { title: 'Owners', body: <CheckList items={ownerNames()} /> },
    { title: 'Event Style', body: <CheckList items={STYLE_FILTERS} /> },
  ]
}

/** Filters drawer for the Events list, in the live order: Status, Locations & Rooms, Owners, Event Style, Order by,
 *  Advanced Filters and Custom Fields (Style of Service). */
export function eventFilterSections() {
  return [
    ...baseEventFilterSections(),
    { title: 'Order by', body: <FilterSelect options={ORDER} /> },
    {
      title: 'Advanced Filters', body: (
        <Reveal link="Show" keys={['Type of Event', 'Setup Type', 'Expected Guests']}>
          <div><h5 className="mb-[4px] text-[13px] font-bold">Type of Event</h5><PickList fkey="Type of Event" items={pickNames('event_type')} /></div>
          <div><h5 className="mb-[4px] text-[13px] font-bold">Setup Type</h5><PickList fkey="Setup Type" items={pickNames('setup_type')} /></div>
          <div><h5 className="mb-[4px] text-[13px] font-bold">Expected Guests</h5><FilterRange fkey="Expected Guests" label="Expected Guests" /></div>
        </Reveal>
      ),
    },
    {
      title: 'Custom Fields', body: (
        <Reveal link="Click to modify" keys={SERVICE_FIELDS.map(cfKey)}>
          <p className="text-[12px] text-muted">Style of Service: show events with any checked value.</p>
          {SERVICE_FIELDS.map(f => (
            <div key={f}><h5 className="mb-[4px] text-[13px] font-bold">{f}</h5><PickList fkey={cfKey(f)} items={customField('event', f)?.options ?? []} /></div>
          ))}
        </Reveal>
      ),
    },
  ]
}

/** True when the event matches the drawer's filters. */
export function matches(e: EventRow, f: FilterValues) {
  if (!(passes(f, 'Status', e.status) && passes(f, 'Event Style', EVENT_STYLE_LABEL[e.style]) && passes(f, 'Owners', e.owner))) return false
  if (!passes(f, 'Locations & Rooms', LOCATION)) return false
  const where = whereOf(e)
  if (where && !passes(f, 'Locations & Rooms', where)) return false
  const types = picked(f, 'Type of Event'), setups = picked(f, 'Setup Type')
  if (types.length && !types.includes(e.eventType ?? '')) return false
  if (setups.length && !setups.includes(e.setupType ?? '')) return false
  const [min, max] = picked(f, 'Expected Guests')
  if (min && (e.guests ?? -1) < Number(min)) return false
  if (max && (e.guests ?? Infinity) > Number(max)) return false
  for (const field of SERVICE_FIELDS) {
    const want = picked(f, cfKey(field))
    if (!want.length) continue
    const have = e.cf?.[field]
    if (!Array.isArray(have) || !have.some(v => want.includes(String(v)))) return false
  }
  return true
}

