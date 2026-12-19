import { useEffect, useRef, useState, type ReactNode } from 'react'
import { get } from '../api/client'
import { useParams, useSearchParams } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleQuestion, faUsers, faPenToSquare, faClock, faStar, faTrashCan, faLock } from '@fortawesome/free-solid-svg-icons'
import {
  AddBtn, AddMore, AddonInput, Check, EditBtn, FormCard, FormPage, FormSection, Halves, Input, MultiSelect, Req, Row, Select, TagSelect,
  SideBox, StatusRadios, TextArea, Toggle, TrashBtn, useBad,
} from '../components/form'
import { BRAND } from '../brand'
import { REQUIRED_EVENT_FIELDS, saveAccount, saveBooking, saveContact, saveEvent, saveLead } from '../api/forms'
import { customField, fmt12, lookups, me, userName, type ApiCustomField } from '../api/store'
import { TimeInput } from '../components/pickers'
import { ACCOUNTS, BOOKINGS, CONTACTS, EVENTS, LEADS, OWNERS, TODAY, accountOfContact, contactName, type EventRow } from '../data/seed'
import { STATUS_COLOR } from '../components/ui'
import { EVENT_STYLES, LEAD_SOURCES, REFERRED_BY, EVENT_TYPES, SETUP_TYPES, DEPOSIT_TYPES, AREAS, PHONE_TYPES, ADDRESS_TYPES, CONTACT_TYPES, STATES, COUNTRIES, SERVICE, LAID_OUT_EVENT_CFS } from '../data/options'

/* Option lists copied from the reference forms (generic venue settings, no client data). */
const BRAND_ME = `${BRAND.user.first} ${BRAND.user.last}`
/** The signed-in user's name (the default owner of a new record). */
const myName = () => me?.name ?? BRAND_ME
/** Every user who can own a record, from the database. */
const ownerOpts = () => {
  const names = lookups.users.filter(u => !u.name.endsWith(' Sales')).map(u => u.name)
  return [...new Set(names.length ? names : [...OWNERS, BRAND_ME])].sort()
}

/** Input name and stored display value of an event custom field (Event Timing, Offsite info, Style of Service, due dates). */
const cfName = (label: string) => { const c = customField('event', label); return c ? `cf_${c.id}` : undefined }
function cfShown(ev: EventRow | undefined, label: string): string | undefined {
  const v = ev?.cf?.[label], c = customField('event', label)
  if (typeof v !== 'string' || !v) return undefined
  return c?.field_type === 'time' ? fmt12(v) : c?.field_type === 'date' ? usDate(v) : v
}
const cfList = (ev: EventRow | undefined, label: string) => { const v = ev?.cf?.[label]; return Array.isArray(v) ? v.map(String) : undefined }
const CONTACT_OPTS = () => CONTACTS.map(c => ({ value: String(c.id), label: `${c.first} ${c.last}` })).sort((a, b) => a.label.localeCompare(b.label))
const Managers = ({ initial = [] }: { initial?: string[] }) => <AddMore label="Add a Manager" name="managers" options={ownerOpts()} initial={initial} btnClass="mt-[7px]" />
/** Stored amount for an edit form ('1234.50'); blank when zero or unknown, like an untouched field. */
const amount = (v?: number) => (v ? v.toFixed(2) : undefined)
/** An amount Tripleseat works out from the event's menu document and locks on its edit form ("$2,634.00" and a
 *  lock); the stored value still goes with the form (the server keeps the worked-out one). */
const LockedAmount = ({ name, value }: { name: string; value?: number }) => (
  <span className="inline-flex items-center">
    {'$' + (value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
    <FontAwesomeIcon icon={faLock} title="Worked out from the menu" className="ml-[6px] text-[13px] text-primary" />
    <input type="hidden" name={name} value={amount(value) ?? ''} />
  </span>
)
const usDate = (iso: string) => { const [y, m, d] = iso.split('-'); return `${+m}/${+d}/${y}` }
/** 'Sat, Jan 9, 2027' (or '... at 7:05 am') -> '2027-01-09' */
const isoOf = (s: string) => { const d = new Date(s.replace(/ at .*/, '').replace(/ \d+:\d+ [ap]m$/, '')); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const STYLE_LABEL = { onpremise: 'On-Premise Event', largeparty: 'On-Premise Event', catering: 'Full-Service Catering', pickup: 'Pick-Up Catering', dropoff: 'Drop-Off Catering' } as const

/** Right-hand "Events for <date>" box shared by the lead and event forms. */
function DaySideBox({ date, exclude }: { date: string; exclude?: EventRow['id'] }) {
  const list = EVENTS.filter(e => e.date === date && e.id !== exclude)
  return (
    <SideBox title={`Events for ${usDate(date)}`}>
      {list.length === 0 ? 'No events were found for the selected date.' : (
        <div className="space-y-[6px]">{list.map(e => (
          <div key={e.id} className="px-[6px] py-[4px] text-[11px] leading-[15px] text-white" style={{ background: STATUS_COLOR[e.status] }}>
            <div className="flex justify-between gap-[6px] font-bold"><span>{e.name}</span><span className="shrink-0"><FontAwesomeIcon icon={faClock} className="mr-[3px]" />{e.start}</span></div>
            <div>{e.room}</div>{e.guests !== undefined && <div>{e.guests} expected</div>}
          </div>
        ))}</div>
      )}
    </SideBox>
  )
}

/** Active picklist names of one kind, from the database (lost reasons, meal periods). */
const picks = (kind: string) => lookups.picklists.filter(p => p.kind === kind && (p as { active?: boolean }).active !== false).map(p => p.name)

/** One "Style of Service" list: the field's options from the database (plus any value already on the event), and
 *  "+ Add New Value", which adds a typed value to the list and selects it. Saving keeps it as a new option. */
function ServiceStyleField({ label, fallback, ev, canAdd }: { label: string; fallback: string[]; ev?: EventRow; canAdd: boolean }) {
  const name = cfName(label)
  const stored = cfList(ev, label) ?? []
  const base = customField('event', label)?.options ?? fallback
  const [opts, setOpts] = useState(() => [...new Set([...base, ...stored])])
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const sel = useRef<HTMLSelectElement>(null)
  const pending = useRef<string | null>(null)
  useEffect(() => {
    const v = pending.current
    if (!v || !sel.current) return
    pending.current = null
    for (const o of Array.from(sel.current.options)) if (o.value === v) o.selected = true
    sel.current.dispatchEvent(new Event('change', { bubbles: true }))
  }, [opts])
  const add = () => {
    const v = text.trim().replace(/\s+/g, ' ')
    if (!v) return
    const have = opts.find(o => o.toLowerCase() === v.toLowerCase())
    pending.current = have ?? v
    setOpts(o => have ? [...o] : [...o, v])
    setText(''); setAdding(false)
  }
  return (
    <>
      <MultiSelect selectRef={sel} name={name} label={label} options={opts} defaultValue={stored} />
      {name && <input type="hidden" name={name} value="__present__" />}
      {canAdd && (adding ? (
        <div className="mt-[4px] mb-[8px] flex w-[282px] max-w-full gap-[5px]">
          <input aria-label={`New ${label} value`} autoFocus value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } if (e.key === 'Escape') setAdding(false) }}
            placeholder="New value" className="h-[30px] min-w-0 flex-1 rounded-[1px] border border-[#e5e6e7] px-[8px] text-[13px] outline-none focus:border-primary" />
          <button type="button" onClick={add} className="h-[30px] cursor-pointer rounded-[3px] border border-primary bg-primary px-[10px] text-[12px] text-white">Add</button>
          <button type="button" onClick={() => setAdding(false)} className="h-[30px] cursor-pointer rounded-[3px] border border-line bg-white px-[8px] text-[12px] text-primary">Cancel</button>
        </div>
      ) : <div><AddBtn className="mt-[3px] mb-[8px]" onClick={() => setAdding(true)}>Add New Value</AddBtn></div>)}
    </>
  )
}

/** A stored contact/account for its edit form (null while loading). */
type DirRec = {
  name?: string; first_name?: string; last_name?: string; account_id?: number | null; title?: string; primary?: boolean; contact_type?: string; email_opt_in?: boolean; description?: string
  phone_numbers?: { number: string; extension: string; phone_number_type: string }[]; email_addresses?: { address: string }[]; websites?: { url: string }[]
  addresses?: { address1: string; address2: string; city: string; state: string; zip_code: string; country: string; address_type: string }[]
  managing_user_ids?: number[]; twitter_account?: string; facebook_account?: string; instagram_account?: string; linkedin_account?: string; owner?: { name: string } | null
}
function useRecord(path?: string) {
  const [rec, setRec] = useState<DirRec | null>(null)
  useEffect(() => { if (path) get<DirRec>(path).then(setRec) }, [path])
  return rec
}

function AdditionalInfo({ value }: { value?: string }) {
  return (
    <FormCard>
      <FormSection title="Additional Information" />
      <div className="px-[5px] pt-[10px]"><TextArea name="description" rows={4} defaultValue={value} /></div>
    </FormCard>
  )
}

/** Owner names are the users' names exactly as Tripleseat lists them; a new record defaults to the signed-in user.
 *  ("(Next Time)" is part of one Tripleseat user's real name, so nothing is ever added to a name here.) */
function OwnerManagers({ owner, managers }: { owner?: string; roundRobin?: boolean; managers?: string[] }) {
  const who = owner || myName()
  const opts = ownerOpts().includes(who) ? ownerOpts() : [...ownerOpts(), who].sort()
  return (
    <>
      <Row label="Owner"><Select name="owner" options={opts} defaultValue={who} width={282} /></Row>
      <Row label="Managers"><Managers initial={managers} /></Row>
    </>
  )
}

/* ---------------- New / Edit Lead ---------------- */
export function LeadForm({ edit = false }: { edit?: boolean }) {
  const { id } = useParams()
  const l = edit ? LEADS.find(x => String(x.id) === id) ?? LEADS[LEADS.length - 1] : undefined
  const [date, setDate] = useState(l ? isoOf(l.date) : '')
  return (
    <FormPage
      title={l ? 'Edit Lead' : 'New Lead'}
      submit={l ? 'Update' : 'Create'}
      onSubmitTo={l ? `/leads/${l.id}` : '/leads'}
      onSave={fd => saveLead(fd, l?.id)}
      side={date ? <DaySideBox date={date} /> : <SideBox title="No Events Found">Select a date and location.</SideBox>}
    >
      <FormCard>
        <FormSection title="Personal Details" />
        <div className="pt-[10px]">
          <Halves lw={156} rw={156}
            left={<>
              <Row label="First Name"><Input name="first_name" autoFocus defaultValue={l?.first} /></Row>
              <Row label="Last Name"><Input name="last_name" defaultValue={l?.last} /></Row>
              <Row label="Company"><Input name="company" defaultValue={l?.company} /></Row>
            </>}
            right={<>
              <Row label="Email"><Input name="email_address" defaultValue={l?.email} /></Row>
              <Row label=""><div className="pt-[7px] pb-[3px]"><Check name="email_opt_in" label="Opt in for Mass Emails (e.g., newsletters)?" /></div></Row>
              <Row label="Phone"><div className="flex gap-[10px] lg:gap-[30px]"><div className="min-w-0 flex-[3_1_0%]" style={{ maxWidth: 282 }}><Input name="phone_number" defaultValue={l?.phone} /></div><div className="min-w-[64px] flex-1"><Input name="phone_number_extension" placeholder="Ext" /></div></div></Row>
            </>}
          />
        </div>
        <div><FormSection title="Event Details" /></div>
        <div className="pt-[10px]">
          <Halves lw={156} rw={156}
            left={<>
              <Row label="Location" static>{BRAND.location}</Row>
              <Row label="Event style"><Select name="event_style" options={EVENT_STYLES} width={282} defaultValue={l && STYLE_LABEL[l.style]} /></Row>
              <Row label="Date" help={`e.g., ${usDate(TODAY)}`}><AddonInput name="event_date" addon="date" width={282} defaultValue={l ? usDate(isoOf(l.date)) : undefined} onDate={setDate} /></Row>
              <Row label="Start Time" help="e.g., 2pm"><AddonInput name="start_time" addon="time" moves="end_time" defaultValue={l?.start} /></Row>
              <Row label="End Time" help="e.g., 6pm"><AddonInput name="end_time" addon="time" after="start_time" defaultValue={l?.end} /></Row>
            </>}
            right={<>
              <Row label="Nature of Event"><Input name="event_description" defaultValue={l?.nature} /></Row>
              <Row label="Guest count"><Input name="guest_count" width={178} defaultValue={l?.guests !== undefined ? String(l.guests) : undefined} /></Row>
            </>}
          />
        </div>
        <div><FormSection title="Lead Details" /></div>
        <div className="pt-[10px]">
          <Halves lw={156} rw={156}
            left={<>
              <Row label="Lead Sources">
                <div className="flex justify-between gap-[5px]"><Select name="lead_source" options={LEAD_SOURCES} width={320} defaultValue={l && (l.source === 'Web Lead' ? LEAD_SOURCES[5] : l.source)} /><TrashBtn /></div>
                <AddMore label="Add a Lead Source" name="lead_source" options={LEAD_SOURCES.filter(o => !/^Please/.test(o))} width={320} btnClass="mt-[5px]" />
              </Row>
              <Row label="Referred By"><Select name="referral_source" options={REFERRED_BY} width={282} defaultValue={l?.referredBy} /></Row>
            </>}
            right={<OwnerManagers owner={l?.owner} roundRobin={!l} />}
          />
        </div>
        <div><FormSection title="Additional Information" /></div>
        <div className="px-[5px] pt-[10px]"><TextArea name="additional_information" rows={4} defaultValue={l?.info} /></div>
      </FormCard>
    </FormPage>
  )
}

/* ---------------- New / Edit Event ---------------- */
/** An Event Timing custom field: a time with the half-hour list (plain text when the field isn't a time field). */
function CfTime({ label, ev }: { label: string; ev?: EventRow }) {
  return customField('event', label)?.field_type === 'time'
    ? <TimeInput name={cfName(label)} width={282} addon={false} caps defaultValue={cfShown(ev, label)} />
    : <Input name={cfName(label)} width={282} defaultValue={cfShown(ev, label)} />
}

/** Fields added later in Settings > Custom Fields show under "Custom Fields" with an input for their type. */
const extraCfs = () => lookups.custom_fields.filter(c => c.record_type === 'event' && !LAID_OUT_EVENT_CFS.has(c.name))
/** Area(s): the venue's rooms from Settings > Locations, in their order (not the pick-up/drop-off/full-service pseudo areas). */
const areaOpts = () => { const r = lookups.rooms.filter(x => !x.pseudo).map(x => x.name); return r.length ? r : AREAS }

function CfInput({ c, ev }: { c: ApiCustomField; ev?: EventRow }) {
  const name = `cf_${c.id}`, v = ev?.cf?.[c.name]
  const s = typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : ''
  switch (c.field_type) {
    case 'date': return <AddonInput name={name} addon="blank-date" width={282} defaultValue={s ? usDate(s) : undefined} />
    case 'time': return <TimeInput name={name} width={282} addon={false} caps defaultValue={s ? fmt12(s) : undefined} />
    case 'textarea': case 'rich_text': return <TextArea name={name} rows={2} defaultValue={s} />
    case 'select': return <Select name={name} label={c.name} options={['', ...c.options]} width={282} defaultValue={s || undefined} />
    case 'multi_select': {
      const on = Array.isArray(v) ? v.map(String) : []
      return <div className="space-y-[5px] pt-[7px]"><input type="hidden" name={name} value="__present__" />{c.options.map(o => <Check key={o} name={name} value={o} label={o} defaultChecked={on.includes(o)} />)}</div>
    }
    case 'checkbox': return <div className="pt-[7px]"><input type="hidden" name={name} value="__present__" /><Check name={name} value="Yes" label="" defaultChecked={!!s && s !== 'false' && s !== 'No'} /></div>
    default: return <Input name={name} width={282} defaultValue={s} />
  }
}

/** The "?" after Forecast: the live app's help box for the field. */
function ForecastHelp() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', down)
    return () => document.removeEventListener('mousedown', down)
  }, [open])
  return (
    <span ref={box} className="relative inline-block">
      <button type="button" aria-label="About Forecast" aria-expanded={open} onClick={e => { e.preventDefault(); setOpen(o => !o) }} className="cursor-pointer align-[-1px]">
        <FontAwesomeIcon icon={faCircleQuestion} className="text-[13px] text-primary" />
      </button>
      {open && (
        <span role="dialog" aria-label="Forecast" className="absolute top-[22px] left-[-20px] z-[1000] block w-[340px] rounded-[3px] border border-[#bbb] bg-white px-[20px] pt-[16px] pb-[18px] text-left text-[14px] leading-[20px] font-normal text-[#292943] shadow-[0_0_22px_rgba(136,136,136,0.6)]">
          <button type="button" aria-label="Close" onClick={e => { e.preventDefault(); setOpen(false) }} className="absolute top-[4px] right-[10px] cursor-pointer text-[20px] leading-none text-[#9a9ca5] hover:text-body">×</button>
          <span className="block pr-[10px]">This field shows the estimated revenue for the event, calculated automatically from settings based on the event type, guest count, and menu item categories.</span>
          <span className="mt-[10px] block">Forecast values come directly from Advanced Location Settings and update as key event details change.</span>
        </span>
      )}
    </span>
  )
}

/** The client's live app refuses an event without these custom fields (when the venue has them). */
const needed = (label: string) => (REQUIRED_EVENT_FIELDS as readonly string[]).includes(label) && !!cfName(label)
/** "Contacts *": an event needs a contact (and through it an account), like the live app. Red after a refused save. */
function ContactsTitle() {
  const noContact = useBad('contact_ids'), noAccount = useBad('account')
  const bad = noContact || noAccount
  return <h2 className={`text-[20px] leading-[22px] ${bad ? 'text-[#a94442]' : 'text-primary'}`}>Contacts<Req /></h2>
}

export function EventForm({ edit = false }: { edit?: boolean }) {
  const { id } = useParams()
  const ev = edit ? EVENTS.find(e => String(e.id) === id) : undefined
  // "Add new Event to this Booking" opens the new form with ?booking_id=…&start_date=YYYY-MM-DD
  const [query] = useSearchParams()
  const qBooking = ev ? undefined : BOOKINGS.find(b => String(b.id) === query.get('booking_id'))
  const qDate = !ev && /^\d{4}-\d{2}-\d{2}$/.test(query.get('start_date') ?? '') && query.get('start_date')! >= TODAY ? query.get('start_date')! : undefined
  const [date, setDate] = useState(ev?.date ?? qDate ?? TODAY)
  const contact = ev ? contactName(ev.contactId) : ''
  const account = ev ? accountOfContact(ev.contactId)?.name : ''
  const [style, setStyle] = useState<string>(ev ? STYLE_LABEL[ev.style] : EVENT_STYLES[0])
  const offsite = style !== EVENT_STYLES[0]
  const timeLabel = style === 'Drop-Off Catering' ? 'Drop-Off Time' : style === 'Pick-Up Catering' ? 'Pick-Up Time' : undefined
  const [keepContact, setKeepContact] = useState(true)
  const [status, setStatus] = useState(ev?.status)
  const [setupShown, setSetupShown] = useState(!!(ev?.setup || ev?.teardown))
  const [pickBooking, setPickBooking] = useState(!!qBooking)
  const [typedName, setTypedName] = useState(ev?.name ?? '')
  // Tripleseat greys "+ Add Setup / Teardown Time" until the event has both times
  const [times, setTimes] = useState({ start: !!ev?.start, end: !!ev?.end })
  const timesIn = (e: React.FormEvent<HTMLDivElement>) => {
    const t = e.target as HTMLInputElement
    if (t.name === 'start_time' || t.name === 'end_time') {
      const end = t.form?.elements.namedItem('end_time') as HTMLInputElement | null
      const start = t.form?.elements.namedItem('start_time') as HTMLInputElement | null
      setTimes({ start: !!start?.value.trim(), end: !end || !!end.value.trim() })
    }
  }
  if (edit && !ev) return <div className="p-[30px] text-[14px]">Event not found.</div>

  return (
    <FormPage
      title={ev ? `Editing ${ev.name}` : 'New Event'}
      submit={ev ? 'Update' : 'Create'}
      onSubmitTo={ev ? `/events/${ev.id}` : '/events'}
      onSave={fd => saveEvent(fd, ev?.id)}
      footerNote={ev && <><FontAwesomeIcon icon={faPenToSquare} className="mr-[4px]" />Last updated by {ev.owner} on {ev.updated.replace(/ (\d+:\d+ [ap]m)$/, ' at $1')}</>}
      side={date ? <DaySideBox date={date} exclude={ev?.id} /> : <SideBox title="No Events Found">Select a date and location.</SideBox>}
    >
      <div className="bg-white">
        <div className="px-[10px] pt-[5px] pb-[5px]">
          <div className="flex flex-wrap items-center justify-between gap-x-[16px] gap-y-[6px] px-[5px] pt-[16px] pb-[10px]">
            <h2 className="text-[20px] leading-[22px] text-primary">Event Details</h2>
            <h2 className="flex items-center pr-[15px] text-[20px] leading-[22px] text-primary">Ticketed Event<Toggle name="ticketed_event" defaultOn={ev?.ticketed} /></h2>
          </div>
          <div className="-mx-[10px] border-t border-[#e7eaec]" />
          <div className="pt-[10px]">
            <Halves lw={156} rw={156}
              left={<>
                <Row label="Event Name" required field="name"><div onInput={e => setTypedName((e.target as HTMLInputElement).value)}><Input name="name" autoFocus defaultValue={ev?.name} /></div></Row>
                <Row label="Booking" className="mb-[10px]" field="booking_id">
                  {pickBooking ? (
                    <select name="booking_id" aria-label="Booking" defaultValue={ev?.bookingId ? String(ev.bookingId) : qBooking ? String(qBooking.id) : ''} className="h-[34px] w-full cursor-pointer rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none focus:border-primary">
                      <option value="">{ev ? 'Keep the current booking' : 'Create a new booking for this event'}</option>
                      {[...BOOKINGS].sort((a, b) => a.name.localeCompare(b.name)).map(b => <option key={b.id} value={b.id}>{b.name}{b.date ? ` (${usDate(b.date)})` : ''}</option>)}
                    </select>
                  ) : <>
                    {ev ? <div className="pt-[7px] text-[14px] leading-[20px] text-link">{BOOKINGS.find(b => b.id === ev.bookingId)?.name ?? ev.name}</div>
                      : <div className="pt-[7px] text-[14px] leading-[20px]" title="A new booking is made with this name">{typedName.trim() || <i className="text-[#999]">Enter event name...</i>}</div>}
                    <EditBtn className="mt-[8px]" onClick={() => setPickBooking(true)}>Edit or Reassign</EditBtn>
                  </>}
                </Row>
                <Row label="Date" required field="event_date" help={`e.g., ${usDate(TODAY)}`}><AddonInput name="event_date" addon="date" width={282} defaultValue={usDate(ev?.date ?? qDate ?? TODAY)} onDate={setDate} /></Row>
                <div onInput={timesIn} onChange={timesIn}>
                {/* one Start Time row for every style (Pick-Up/Drop-Off only rename it), so a typed time survives a style change */}
                <Row label={timeLabel ?? 'Start Time'} required field="start_time" help="e.g., 6pm"><AddonInput name="start_time" addon="time" moves={timeLabel ? undefined : 'end_time'} caps defaultValue={ev?.start} /></Row>
                {!timeLabel && <Row label="End Time" required field="end_time" help="e.g., 10pm"><AddonInput name="end_time" addon="time" after="start_time" caps defaultValue={ev?.end} /></Row>}
                {setupShown ? <>
                  <Row label="Setup Start" help="e.g., 4pm"><AddonInput name="setup_time" addon="time" defaultValue={ev?.setup} /></Row>
                  <Row label="Teardown End" help="e.g., 11pm"><AddonInput name="teardown_time" addon="time" defaultValue={ev?.teardown} /></Row>
                </> : <Row label="" className="mt-[13px]"><AddBtn disabled={!(times.start && (timeLabel || times.end))} title={times.start && (timeLabel || times.end) ? undefined : 'Enter the start and end time first'} onClick={() => setSetupShown(true)}>Add Setup / Teardown Time</AddBtn></Row>}
                </div>
                <Row label="Status"><StatusRadios value={ev?.status === 'pending' ? undefined : ev?.status} onChange={setStatus} /></Row>
                {status === 'lost' && <>
                  <Row label="Lost Reason" required field="lost_reason_id"><Select name="lost_reason" label="Lost Reason" options={['Please select', ...picks('lost_reason')]} width={282} defaultValue={ev?.lostReason} /></Row>
                  <Row label="Lost Reason Explanation"><TextArea name="lost_reason_details" rows={2} defaultValue={ev?.lostDetails} /></Row>
                </>}
              </>}
              right={<>
                <Row label="Event style"><Select name="event_style" options={EVENT_STYLES} defaultValue={style} onChange={setStyle} /></Row>
                {offsite ? <>
                  <Row label="Offsite Venue"><Select options={['Please select']} /></Row>
                  <Row label="Street Address" field="Offsite Location Address"><Input name="address1" defaultValue={ev?.offsiteAddress?.address1} /></Row>
                  <Row label="Address Line 2"><Input name="address2" defaultValue={ev?.offsiteAddress?.address2} /></Row>
                  <Row label="City"><Input name="city" defaultValue={ev?.offsiteAddress?.city} /></Row>
                  <Row label="State/Province"><Input name="state" defaultValue={ev?.offsiteAddress?.state} /></Row>
                  <Row label="Postal Code"><Input name="zip_code" defaultValue={ev?.offsiteAddress?.zip_code} /></Row>
                  <Row label="Delivery instructions"><TextArea name="delivery_instructions" rows={2} defaultValue={ev?.deliveryInstructions} /></Row>
                </> : (
                  <Row label="Area(s)" required field="room_ids">
                    <div className="space-y-[5px] pt-[7px]">{areaOpts().map(a => <Check key={a} name="room" value={a} label={a} defaultChecked={ev ? (ev.rooms ?? [ev.room]).includes(a) : false} />)}</div>
                  </Row>
                )}
              </>}
            />
          </div>
          <div className="flex items-center gap-[10px] px-[5px] pt-[5px] pb-[10px]">
            <ContactsTitle />
            <span className="text-[10px] italic text-body">Click on a contact for details or to change the primary</span>
          </div>
          <div className="-mx-[10px] border-t border-[#e7eaec]" />
          <div className="-mx-[5px] pt-[14px] pb-[12px]">
            {ev && keepContact && (
              <div className="mb-[8px] flex items-center gap-[5px]">
                <span className="inline-flex h-[34px] items-center gap-[6px] rounded-[3px] border border-line px-[10px] text-[14px] text-link">
                  <FontAwesomeIcon icon={faStar} className="text-[12px] text-heading" />{contact} of {account}
                </span>
                <TrashBtn onClick={() => setKeepContact(false)} />
                <input type="hidden" name="contact_ids" value={ev.contactId} />
              </div>
            )}
            <div><AddMore label="Add a Contact" name="contact_ids" options={CONTACT_OPTS()} initial={(ev?.contactIds ?? []).slice(1).map(String)} /></div>
          </div>
        </div>
      </div>

      <FormCard className="border-t border-[#e7eaec] pt-[10px]">
        <Halves lw={259} rw={156}
          left={<>
            <Row label="Expected Guests"><Input name="guest_count" width={178} defaultValue={ev?.guests ? String(ev.guests) : undefined} /></Row>
            <Row label="Guaranteed Guests"><Input name="guaranteed_guest_count" width={178} defaultValue={ev?.guaranteed !== undefined ? String(ev.guaranteed) : undefined} /></Row>
            <Row label="Meal Periods"><TagSelect name="meal_ids" label="Meal Periods" options={picks('meal_period')} defaultValue={ev?.meals} /></Row>
            <Row label="Type of Event"><Select name="event_type" options={EVENT_TYPES} width={282} defaultValue={ev?.eventType} /></Row>
            <Row label="Setup Type"><Select name="setup_type" options={SETUP_TYPES} width={282} defaultValue={ev?.setupType} /></Row>
          </>}
          right={<>
            <OwnerManagers owner={ev?.owner} roundRobin={!ev} managers={ev?.managers} />
            <Row label="Lead Sources">
              <div className="flex justify-between gap-[5px]"><Select name="lead_source" options={LEAD_SOURCES} width={320} defaultValue={ev && (ev.leadSource === 'Web Lead' ? LEAD_SOURCES[5] : ev.leadSource)} /><TrashBtn onClick={e => { const sel = e.currentTarget.parentElement?.querySelector('select'); if (sel) { sel.value = LEAD_SOURCES[0]; sel.dispatchEvent(new Event('change', { bubbles: true })) } }} /></div>
              <AddMore label="Add a Lead Source" name="lead_source" options={LEAD_SOURCES.filter(o => !/^Please/.test(o))} initial={(ev?.leadSources ?? []).slice(1).map(n => n === 'Web Lead' ? LEAD_SOURCES[5] : n)} width={320} btnClass="mt-[5px]" />
            </Row>
          </>}
        />

        <div><FormSection title="Event Financials" /></div>
        <div className="pt-[10px]">
          <Halves lw={259} rw={156}
            left={<>
              <Row label="F&B Minimum"><AddonInput name="food_and_beverage_min" addon="$" width={282} defaultValue={amount(ev?.fnbMin)} /></Row>
              <Row label="Rental Fee"><AddonInput name="rental_fee" addon="$" width={282} defaultValue={amount(ev?.rentalFee)} /></Row>
              <Row label={<>Forecast <ForecastHelp /></>} static>&nbsp;</Row>
              {ev?.moneyLocked ? <>
                <Row label="Deposit amount" static><LockedAmount name="deposit_amount" value={ev.deposit} /></Row>
                <Row label="Actual amount" static><LockedAmount name="actual_amount" value={ev.actual} /></Row>
              </> : <>
                <Row label="Deposit amount"><AddonInput name="deposit_amount" addon="$" width={282} defaultValue={amount(ev?.deposit)} /></Row>
                <Row label="Actual amount"><AddonInput name="actual_amount" addon="$" width={282} defaultValue={amount(ev?.actual)} /></Row>
              </>}
            </>}
            right={<>
              {ev?.moneyLocked ? <>
                <Row label="Grand total" static><LockedAmount name="grand_total" value={ev.grandTotal} /></Row>
                <Row label="Amount due" static><LockedAmount name="amount_due" value={ev.amountDue} /></Row>
              </> : <>
                <Row label="Grand total"><AddonInput name="grand_total" addon="$" width={282} defaultValue={amount(ev?.grandTotal)} /></Row>
                <Row label="Amount due"><AddonInput name="amount_due" addon="$" width={282} defaultValue={amount(ev?.amountDue)} /></Row>
              </>}
              <Row label="Price per person"><AddonInput name="price_per_person" addon="$" width={282} defaultValue={amount(ev?.perPerson)} /></Row>
              <Row label="Deposit Type"><Select name="payment_type" options={DEPOSIT_TYPES} width={282} defaultValue={ev?.paymentType} /></Row>
            </>}
          />
        </div>

        <div><FormSection title="Custom Fields" /></div>
        <div className="pt-[10px]">
          <Halves lw={259} rw={156}
            left={<>
              <Row label="Deposit Due Date"><AddonInput name={cfName('Deposit Due Date')} addon="blank-date" width={282} defaultValue={cfShown(ev, 'Deposit Due Date')} /></Row>
              {extraCfs().filter((_, i) => i % 2 === 1).map(c => <Row key={c.id} label={c.name}><CfInput c={c} ev={ev} /></Row>)}
            </>}
            right={<>
              <Row label="Balance Due Date"><AddonInput name={cfName('Balance Due Date')} addon="blank-date" width={282} defaultValue={cfShown(ev, 'Balance Due Date')} /></Row>
              {extraCfs().filter((_, i) => i % 2 === 0).map(c => <Row key={c.id} label={c.name}><CfInput c={c} ev={ev} /></Row>)}
            </>}
          />
        </div>

        <div><FormSection title="Offsite/Delivery Info" /></div>
        <div className="pt-[10px]">
          <Halves lw={259} rw={250}
            left={<>
              <Row label="Offsite Location Name" required={needed('Offsite Location Name')} field="Offsite Location Name"><Input name={cfName('Offsite Location Name')} width={282} defaultValue={cfShown(ev, 'Offsite Location Name')} /></Row>
              <Row label="Offsite Location Address" required={needed('Offsite Location Address')} field="Offsite Location Address"><Input name={cfName('Offsite Location Address')} width={282} defaultValue={cfShown(ev, 'Offsite Location Address')} /></Row>
              <Row label="Offsite Location Contact" required={needed('Offsite Location Contact')} field="Offsite Location Contact"><Input name={cfName('Offsite Location Contact')} width={282} defaultValue={cfShown(ev, 'Offsite Location Contact')} /></Row>
            </>}
            right={<>
              <Row label="Offsite Location Phone" required={needed('Offsite Location Phone')} field="Offsite Location Phone"><Input name={cfName('Offsite Location Phone')} width={282} defaultValue={cfShown(ev, 'Offsite Location Phone')} /></Row>
              <Row label="Offsite Location Email"><Input name={cfName('Offsite Location Email')} width={282} defaultValue={cfShown(ev, 'Offsite Location Email')} /></Row>
              <Row label="Offsite Location Directions/Notes"><Input name={cfName('Offsite Location Directions/Notes')} width={282} defaultValue={cfShown(ev, 'Offsite Location Directions/Notes')} /></Row>
            </>}
          />
        </div>

        <div><FormSection title="Event Timing" /></div>
        <div className="pt-[10px]">
          <Halves lw={259} rw={250}
            left={<>{['Exit Time', 'Arrival Time', 'Appetizer Time', 'Main Course Time', 'Dessert Time', 'Cold Beverage Time', 'Hot Beverage Time'].map(l => <Row key={l} label={l}><CfTime label={l} ev={ev} /></Row>)}</>}
            right={<>
              <Row label="Shipping Date"><AddonInput name={cfName('Shipping Date')} addon="blank-date" width={282} defaultValue={cfShown(ev, 'Shipping Date')} /></Row>
              {['Appetizer End', 'Main Course End', 'Dessert End', 'Post Dinner Time', 'Snack Time'].map(l => <Row key={l} label={l}><CfTime label={l} ev={ev} /></Row>)}
            </>}
          />
        </div>

        <div><FormSection title="Style of Service" /></div>
        <div className="pt-[10px]">
          <Halves lw={259} rw={250}
            left={<>{SERVICE.filter((_, i) => i % 2 === 0).map(([l, o]) => <Row key={l} label={l}><ServiceStyleField label={l} fallback={o} ev={ev} canAdd={l !== 'Dessert'} /></Row>)}</>}
            right={<>{SERVICE.filter((_, i) => i % 2 === 1).map(([l, o]) => <Row key={l} label={l}><ServiceStyleField label={l} fallback={o} ev={ev} canAdd={l !== 'Snacks'} /></Row>)}</>}
          />
        </div>

        <div><FormSection title="Additional Information" /></div>
        <div className="px-[5px] pt-[10px]"><TextArea name="description" rows={3} defaultValue={ev?.description} /></div>
      </FormCard>
    </FormPage>
  )
}

/* ---------------- New Contact ---------------- */
function WideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-[25px] bg-white px-[10px] pt-[20px] pb-[20px]">
      <h2 className="px-[15px] pt-[5px] pb-[10px] text-[20px] leading-[22px] text-primary">{title}</h2>
      <div className="border-t border-[#e7eaec]" />
      <div className="pt-[10px]">{children}</div>
    </div>
  )
}
const TrashRight = ({ children, onTrash }: { children: ReactNode; onTrash?: () => void }) => <div className="flex justify-between gap-[10px]">{children}<TrashBtn onClick={onTrash} /></div>

/** "+ Add another …": the same inputs repeated, read back in order with FormData.getAll. The trash button removes a
 *  row; on the last row it clears it instead. */
let rowKey = 0
function Repeat<T>({ initial, add, addClass, addWrap, children }: {
  initial: T[]; add: string; addClass?: string; addWrap?: (btn: ReactNode) => ReactNode; children: (v: T | undefined, remove: () => void, i: number) => ReactNode
}) {
  const [rows, setRows] = useState(() => (initial.length ? initial : [undefined]).map(v => ({ key: rowKey++, v })))
  const remove = (k: number) => setRows(r => r.length > 1 ? r.filter(x => x.key !== k) : [{ key: rowKey++, v: undefined }])
  return (
    <>
      {rows.map((r, i) => <div key={r.key} className={i > 0 ? 'mt-[10px]' : undefined}>{children(r.v, () => remove(r.key), i)}</div>)}
      {(addWrap ?? (b => b))(<AddBtn className={addClass} onClick={() => setRows(r => [...r, { key: rowKey++, v: undefined }])}>{add}</AddBtn>)}
    </>
  )
}
type Phone = { number: string; extension: string; phone_number_type: string }
type Address = { address1: string; address2: string; city: string; state: string; zip_code: string; country: string; address_type: string }

function PhoneRows({ initial }: { initial?: Phone[] }) {
  return (
    <Repeat initial={initial ?? []} add="Add another Phone Number" addClass="mt-[12px]">
      {(ph, remove) => <>
        <Input name="phone_number" defaultValue={ph?.number} />
        <div className="mt-[5px] flex gap-[5px]"><Input name="phone_number_extension" width={100} placeholder="Ext" defaultValue={ph?.extension} /><Select name="phone_number_type" options={PHONE_TYPES} width={100} defaultValue={ph?.phone_number_type || undefined} /><div className="ml-auto shrink-0"><TrashBtn onClick={remove} /></div></div>
      </>}
    </Repeat>
  )
}

function AddressBlock({ rec }: { rec?: DirRec }) {
  return (
    <>
      <Row label="Website">
        <Repeat initial={rec?.websites ?? []} add="Add another Website" addClass="mt-[12px]">
          {(w, remove) => <TrashRight onTrash={remove}><Input name="website" width={386} defaultValue={w?.url} /></TrashRight>}
        </Repeat>
      </Row>
      <Repeat<Address> initial={rec?.addresses ?? []} add="Add another Address" addClass="mt-[3px] mb-[6px]" addWrap={b => <Row label="">{b}</Row>}>
        {(a, remove, i) => <div className={i > 0 ? 'border-t border-[#e7eaec] pt-[10px]' : undefined}>
          <Row label="Address 1"><TrashRight onTrash={remove}><Input name="address1" width={438} defaultValue={a?.address1} /></TrashRight></Row>
          <Row label="Address 2" className="pt-[5px]"><Input name="address2" width={438} defaultValue={a?.address2} /></Row>
          <Row label="City"><Input name="city" width={386} defaultValue={a?.city} /></Row>
          <Row label="State"><Select name="state" options={STATES} width={386} defaultValue={a?.state || undefined} /></Row>
          <Row label="Zip"><Input name="zip_code" width={178} defaultValue={a?.zip_code} /></Row>
          <Row label="Country"><Select name="country" options={COUNTRIES} width={386} defaultValue={a?.country || undefined} /></Row>
          <Row label="Type"><Select name="address_type" options={ADDRESS_TYPES} width={178} defaultValue={a?.address_type || undefined} /></Row>
        </div>}
      </Repeat>
      <Row label="Owner"><Select name="owner" options={ownerOpts()} defaultValue={rec?.owner ? rec.owner.name : myName()} width={386} /></Row>
      <Row label="Managers"><Managers initial={(rec?.managing_user_ids ?? []).map(userName).filter(Boolean)} /></Row>
    </>
  )
}

/** The contact's account: shown by name; "Change Account" searches the accounts. With none picked, a new contact gets
 *  an account named after the person (as on Tripleseat). */
function AccountPicker({ initial }: { initial?: number | null }) {
  const [id, setId] = useState<number | null>(initial ?? null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const current = ACCOUNTS.find(a => a.id === id)
  const hits = q.trim().length ? ACCOUNTS.filter(a => a.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 8) : []
  return (
    <div className="mb-[25px] bg-white px-[25px] pt-[25px] pb-[25px]">
      <h2 className="text-[20px] leading-[22px] text-primary">Account</h2>
      {id !== null && <input type="hidden" name="account_id" value={id} />}
      <p className="mt-[8px] text-[14px]">{current ? current.name : 'No account selected'}</p>
      {open ? (
        <div className="mt-[8px] w-[438px]">
          <input aria-label="Search accounts" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search accounts by name..."
            onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); if (e.key === 'Escape') setOpen(false) }}
            className="h-[34px] w-full rounded-[1px] border border-[#e5e6e7] px-[12px] text-[14px] outline-none focus:border-primary" />
          <div className="border border-t-0 border-[#e5e6e7] bg-white">
            {hits.map(a => <button key={a.id} type="button" onClick={() => { setId(a.id); setOpen(false); setQ('') }} className="block w-full cursor-pointer px-[12px] py-[6px] text-left text-[14px] hover:bg-[#f4f4f4]">{a.name}</button>)}
            {q.trim() && !hits.length && <p className="px-[12px] py-[6px] text-[13px] text-muted">No accounts match.</p>}
          </div>
          <div className="mt-[6px] flex gap-[6px]">
            {id !== null && <button type="button" onClick={() => { setId(null); setOpen(false) }} className="cursor-pointer text-[12px] text-primary">Remove account</button>}
            <button type="button" onClick={() => setOpen(false)} className="cursor-pointer text-[12px] text-primary">Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="mt-[8px] cursor-pointer rounded-[3px] border border-line bg-white px-[10px] py-[5px] text-[12px] text-primary hover:bg-[#f4f4f4]">
          <FontAwesomeIcon icon={faUsers} className="mr-[5px] text-[11px]" />Change Account
        </button>
      )}
    </div>
  )
}

export function ContactForm({ edit = false }: { edit?: boolean }) {
  const { id } = useParams()
  const rec = useRecord(edit ? `/contacts/${id}` : undefined)
  if (edit && !rec) return null
  const r = rec ?? undefined
  const social = { Twitter: r?.twitter_account, Facebook: r?.facebook_account, Instagram: r?.instagram_account, LinkedIn: r?.linkedin_account } as Record<string, string | undefined>
  return (
    <FormPage title={r ? `Editing ${`${r.first_name} ${r.last_name}`.trim()}` : 'New Contact'} submit={r ? 'Update' : 'Create'} onSubmitTo="/contacts" onSave={fd => saveContact(fd, r ? Number(id) : undefined)}>
      <AccountPicker initial={r?.account_id} />
      <WideCard title="Contact Details">
        <Halves lw={208} rw={205}
          left={<>
            <Row label="First Name"><Input name="first_name" autoFocus defaultValue={r?.first_name} /></Row>
            <Row label="Last Name"><Input name="last_name" defaultValue={r?.last_name} /></Row>
            <Row label="Title"><Input name="title" defaultValue={r?.title} /></Row>
            <Row label=""><div className="pt-[7px] pb-[3px]"><Check name="primary" label="Is Primary Contact for Account?" defaultChecked={r?.primary} /></div></Row>
            <Row label="Contact Type"><Select name="contact_type" options={CONTACT_TYPES} defaultValue={r?.contact_type || undefined} /></Row>
            <Row label="Phone"><PhoneRows initial={r?.phone_numbers} /></Row>
            <div className="mx-[20px] mt-[6px] mb-[10px] border-b border-[#e7eaec] pb-[2px] text-[16px] leading-[20px] font-medium text-heading">Social Media</div>
            {[['Twitter', 'http://twitter.com/'], ['Facebook', 'http://facebook.com/'], ['Instagram', 'http://instagram.com/'], ['LinkedIn', 'http://linkedin.com/in/']].map(([l, pre]) => (
              <Row key={l} label={l}><div className="flex items-center gap-[4px]"><span className="text-[14px]">{pre}</span><Input name={`${l.toLowerCase()}_account`} width={200} defaultValue={social[l]} /></div></Row>
            ))}
          </>}
          right={<>
            <Row label="Email">
              <Repeat initial={r?.email_addresses ?? []} add="Add another Email" addClass="mt-[12px]">
                {(m, remove) => <TrashRight onTrash={remove}><Input name="email_address" width={490} defaultValue={m?.address} /></TrashRight>}
              </Repeat>
            </Row>
            <Row label=""><div className="pt-[12px] pb-[0px]"><Check name="email_opt_in" label="Opt in for Mass Emails (e.g., newsletters)?" defaultChecked={r?.email_opt_in} /></div></Row>
            <AddressBlock rec={r} />
          </>}
        />
      </WideCard>
      <AdditionalInfo value={r?.description} />
    </FormPage>
  )
}

/* ---------------- New Account ---------------- */
export function AccountForm({ edit = false }: { edit?: boolean }) {
  const { id } = useParams()
  const rec = useRecord(edit ? `/accounts/${id}` : undefined)
  if (edit && !rec) return null
  const r = rec ?? undefined
  return (
    <FormPage title={r ? `Editing ${r.name}` : 'New Account'} submit={r ? 'Update' : 'Create'} onSubmitTo="/accounts" onSave={fd => saveAccount(fd, r ? Number(id) : undefined)}>
      <WideCard title="Account Details">
        <Halves lw={208} rw={205}
          left={<>
            <Row label="Name"><Input name="name" autoFocus defaultValue={r?.name} /></Row>
            <Row label="Phone"><PhoneRows initial={r?.phone_numbers} /></Row>
          </>}
          right={<AddressBlock rec={r} />}
        />
        <div className="-mx-[10px] mt-[10px] border-t border-[#e7eaec]" />
        <h2 className="px-[5px] pt-[38px] pb-[20px] text-[20px] leading-[22px] text-primary">Additional Information</h2>
        <TextArea name="description" rows={4} defaultValue={r?.description} />
      </WideCard>
    </FormPage>
  )
}

/* ---------------- Edit Booking (research/screenshots/61-booking-edit-a.png) ---------------- */
export function BookingForm() {
  const { id } = useParams()
  const b = BOOKINGS.find(x => String(x.id) === id) ?? BOOKINGS[0]
  const contact = contactName(b.contactId)
  const account = accountOfContact(b.contactId)?.name
  return (
    <FormPage title={`Editing ${b.name}`} submit="Update" onSubmitTo={`/bookings/${b.id}`} onSave={fd => saveBooking(fd, b.id)}>
      <FormCard className="pb-[20px]">
        <FormSection title="Booking Details" />
        <div className="pt-[10px]">
          <Halves lw={208} rw={208}
            left={<>
              <Row label="Name"><Input name="name" autoFocus defaultValue={b.name} /></Row>
              <Row label="Date Range">
                <div className="flex items-center gap-[0px]">
                  <div className="flex-1"><Input name="start_date" defaultValue={usDate(b.date)} /></div>
                  <span className="w-[38px] text-center text-[14px]">to</span>
                  <div className="flex-1"><Input name="end_date" defaultValue={usDate(b.endDate ?? b.date)} /></div>
                </div>
              </Row>
            </>}
            right={<>
              <Row label="Primary Location"><Select options={[BRAND.location]} /></Row>
              <Row label="Owner"><Select name="owner" options={ownerOpts()} defaultValue={b.owner} width={386} /></Row>
              <Row label="Lead Sources">
                <div className="flex justify-between gap-[5px]"><Select name="lead_source" options={LEAD_SOURCES} width={438} /><TrashBtn /></div>
                <AddMore label="Add a Lead Source" name="lead_source" options={LEAD_SOURCES.filter(o => !/^Please/.test(o))} width={438} btnClass="mt-[5px]" />
              </Row>
              <Row label="Managers"><Managers /></Row>
              <Row label="Contact">
                <div className="pt-[2px]">
                  <span className="inline-flex h-[30px] items-center gap-[5px] rounded-[3px] border border-line px-[8px] text-[12px] text-link">
                    <FontAwesomeIcon icon={faStar} className="text-[11px] text-heading" />{contact} of {account}
                    <FontAwesomeIcon icon={faTrashCan} className="text-[11px] text-[#c9302c]" />
                  </span>
                </div>
                <AddBtn className="mt-[10px]">Add a Contact</AddBtn>
              </Row>
            </>}
          />
        </div>
        <div className="pt-[25px]"><FormSection title="Booking Financials" /></div>
        <div className="pt-[10px]">
          <Halves lw={347} rw={348}
            left={<>
              <Row label="Deposit amount"><AddonInput name="booking_deposit" addon="$" width={386} defaultValue={amount(b.bookingDeposit)} /></Row>
              <Row label="F&B Minimum"><AddonInput addon="$" width={386} /></Row>
            </>}
            right={null}
          />
        </div>
        <div className="pt-[25px]"><FormSection title="Custom Fields" /></div>
        <div className="pt-[10px]">
          <Halves lw={347} rw={348}
            left={<Row label="Deposit Due Date"><AddonInput addon="blank-date" width={386} /></Row>}
            right={<Row label="Balance Due Date"><AddonInput addon="blank-date" width={386} /></Row>}
          />
        </div>
        <h2 className="pt-[22px] pb-[18px] text-[20px] leading-[22px] text-primary">Additional Information</h2>
        <TextArea name="description" rows={3} defaultValue={b.description} />
      </FormCard>
    </FormPage>
  )
}
