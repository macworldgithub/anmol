import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faUser, faKey, faArrowRight, faCircleInfo, faArrowDown, faCaretDown, faBackwardStep, faForwardStep, faCaretLeft, faCaretRight } from '@fortawesome/free-solid-svg-icons'
import { BRAND } from '../../brand'
import { OWNERS } from '../../data/seed'
import { cx } from '../../components/kit'
import { Box, Checkbox, Crumb, GearMenu, Grip, LinkTabs, Notice, PBtn, SettingsGear, SettingsPage, Table, TrashSq, WBtn, inCls, selCls } from './common'

const ROOMS = ['Hotel', 'Banquets', 'Clubs', 'In House', 'Outdoors', 'Raw Banquets', 'Dining Room (Food Tastings)']
const ME = `${BRAND.user.first} ${BRAND.user.last}`

/* ---------------- Users ---------------- */
const TITLES = ['Event Coordinator', 'General Manager', 'Sales Associate', 'Accounting Supervisor', 'Email Marketing', 'Sales Team', 'President', 'Event Coordinator - In Training']
const ROLES = ['Admin', 'Junior Admin', 'Marketing', 'Sales Team', 'Event Leads']
const USERS = [...OWNERS, ME, `${BRAND.name} Sales`].sort().map((n, i) => ({
  name: n,
  email: `${n.toLowerCase().replace(/[^a-z]+/g, '.')}@eventdesk.example`,
  title: TITLES[i % TITLES.length],
  role: ROLES[(i * 3) % ROLES.length],
  created: ['March 02, 2026 11:37', 'August 29, 2025 16:29', 'May 13, 2021 01:10', 'October 31, 2019 15:11', 'December 16, 2025 13:33', 'June 19, 2026 21:34', 'August 10, 2022 20:11', 'January 29, 2024 11:55', 'October 31, 2019 15:17'][i % 9],
}))

export function Users() {
  const [q, setQ] = useState('')
  const rows = USERS.filter(u => u.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <SettingsPage title="Users">
      <Box className="px-[10px] pt-[20px] pb-[25px]">
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr] gap-x-[30px]">
          <label className="block"><span className="mb-[5px] block text-[14px] font-bold text-heading">Search by Name</span><input value={q} onChange={e => setQ(e.target.value)} className={cx(inCls, 'w-full')} /></label>
          <label className="block"><span className="mb-[5px] block text-[14px] font-bold text-heading">Filter by Location</span><select className={cx(selCls, 'w-full')}><option>All Locations</option><option>{BRAND.location}</option></select></label>
          <label className="block"><span className="mb-[5px] block text-[14px] font-bold text-heading">Filter by Role</span><select className={cx(selCls, 'w-full')}><option>All Roles</option>{ROLES.map(r => <option key={r}>{r}</option>)}</select></label>
          <div />
          <Checkbox label="Show Entire List" className="mt-[16px]" />
          <Checkbox label="Display Suspended Users" className="mt-[16px]" />
        </div>
      </Box>
      <Box className="px-[10px] pt-[6px] pb-[10px]">
        <div className="flex justify-end border-b border-line pb-[6px]"><PBtn><FontAwesomeIcon icon={faUser} />New User</PBtn></div>
        <table className="mt-[20px] w-full border-collapse">
          <thead><tr className="text-left text-[14px] text-heading">{['Name', 'Email', 'Title', 'Role', ''].map(h => <th key={h} className="border-b border-line px-[8px] py-[8px] font-bold">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((u, i) => (
              <tr key={u.name} className={cx('border-b border-[#e7eaec]', i % 2 === 0 && 'bg-[#f9f9f9]')}>
                <td className="px-[8px] py-[8px]"><a href="#" className="text-[14px] text-link">{u.name}</a><div className="text-[10px] text-body">created {u.created}</div></td>
                <td className="px-[8px] py-[8px] align-top text-[14px]">{u.email}</td>
                <td className="px-[8px] py-[8px] text-[10px]">{u.title}</td>
                <td className="px-[8px] py-[8px] text-[10px]"><b>{BRAND.location}: {u.role}</b> (1 location)</td>
                <td className="px-[8px] py-[8px] text-right"><WBtn sm><FontAwesomeIcon icon={faKey} className="text-[11px]" />Reset Password</WBtn></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Locations ---------------- */
export function Locations() {
  return (
    <SettingsPage title="Locations">
      <Box className="px-[15px] pt-[6px] pb-[20px]">
        <Notice tone="success">Need to add a location? Please <a href="#" className="text-[#3c763d]">submit a ticket.</a></Notice>
        <div className="mt-[20px] flex items-center border-b border-line pb-[8px]">
          <input placeholder="Search by name..." className={cx(inCls, 'w-[675px]')} /><PBtn sm className="h-[30px] px-[10px]">Apply</PBtn>
          <WBtn className="ml-auto text-heading">View Location and Room IDs</WBtn>
        </div>
        <Table className="mt-[18px]" head={['Name', 'Rooms']} rows={[[
          <><span className="mr-[6px] inline-block h-[10px] w-[10px] bg-[#c0392b]" /><a href="#">{BRAND.location}</a><div className="mt-[2px] pl-[16px]"><PBtn sm>Edit Details</PBtn></div></>,
          <>{ROOMS.slice(0, -1).join(', ')}, and {ROOMS.at(-1)}<div className="mt-[2px] flex gap-[4px]"><PBtn sm>Organize Rooms</PBtn><PBtn sm>Edit Room Details</PBtn></div></>,
        ]]} striped />
        <div className="mt-[20px] flex justify-end"><PBtn>Manage All Logos<FontAwesomeIcon icon={faArrowRight} className="ml-[6px]" /></PBtn></div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Custom Fields ---------------- */
type Cat = { name: string; fields: [string, string][]; split?: number; sortable?: boolean }
const EVENT_CATS: Cat[] = [
  { name: 'Custom Fields (No Category)', fields: [['Deposit Due Date', 'Date'], ['Balance Due Date', 'Date']], split: 1 },
  { name: 'Event Timing', sortable: true, split: 7, fields: [['Exit Time', 'Time'], ['Arrival Time', 'Time'], ['Appetizer Time', 'Time'], ['Main Course Time', 'Time'], ['Dessert Time', 'Time'], ['Cold Beverage Time', 'Time'], ['Hot Beverage Time', 'Time'], ['Shipping Date', 'Date'], ['Appetizer End', 'Time'], ['Main Course End', 'Time'], ['Dessert End', 'Time'], ['Post Dinner Time', 'Time'], ['Snack Time', 'Time']] },
  { name: 'Offsite/Delivery Info', sortable: true, split: 3, fields: [['Offsite Location Name', 'Text (short)*'], ['Offsite Location Address', 'Text (short)*'], ['Offsite Location Contact', 'Text (short)'], ['Offsite Location Phone', 'Text (short)'], ['Offsite Location Email', 'Text (short)'], ['Offsite Location Directions/Notes', 'Text (long)']] },
  { name: 'Style of Service', sortable: true, split: 3, fields: [['Appetizer', 'Multiselect'], ['Main Course', 'Multiselect'], ['Dessert', 'Multiselect'], ['Cold Beverages', 'Multiselect'], ['Hot Beverages', 'Multiselect'], ['Snacks', 'Multiselect']] },
]
const FIELD_TABS = ['Lead', 'Event', 'Booking', 'Account', 'Contact', 'Location']
const NO_CAT = 'Custom Fields (No Category)'
/* Per-tab categories, as on the reference (research/screenshots/64-custom-fields-*.png). Location field names are made up. */
const CATS_BY_TAB: Record<string, Cat[]> = {
  Lead: [], Account: [], Contact: [],
  Event: EVENT_CATS,
  Booking: [{ name: NO_CAT, fields: [['Deposit Due Date', 'Date'], ['Balance Due Date', 'Date']], split: 1 }],
  Location: [{ name: NO_CAT, fields: [] }, { name: 'Premises', sortable: true, split: 2, fields: [['Springfield', 'Rich Text'], ['Riverton', 'Rich Text'], ['Lakeside', 'Rich Text']] }],
}

export function CustomFields() {
  const [tab, setTab] = useState('Event')
  const cats = CATS_BY_TAB[tab]
  return (
    <SettingsPage title={`${tab} Fields`}>
      <div className="pl-[10px]"><LinkTabs bold tabs={FIELD_TABS.map(t => ({ key: t, label: `${t} Fields` }))} active={tab} onChange={setTab} /></div>
      <Box className="px-[15px] pt-[6px] pb-[35px]">
        <div className="-mx-[15px] flex items-center justify-between border-b border-line px-[15px] pb-[6px]">
          <Checkbox label="Show retired/deleted fields" className="text-[14px] text-muted" />
          <div className="flex gap-[14px]">{tab !== 'Lead' && <PBtn>+ New {tab} Field</PBtn>}<PBtn>+ New {tab} Category</PBtn></div>
        </div>
        <Notice className="mt-[16px]">You can set the arrangement of your custom fields per category. To do this, drag the fields into the order you would like. Note that custom fields are displayed in 2 columns on your events; the first half of the fields are in column 1 and the second half in column 2. The dark black line denotes where the columns are split.</Notice>
      </Box>
      {cats.length === 0 && <p className="pt-[25px] text-[14px] font-bold text-body">Create a field or field category to get started.</p>}
      {cats.map(c => (
        <Box key={c.name} className={cx('pt-[25px]', c.fields.length ? 'pb-[35px]' : 'pb-[25px]')}>
          <div className="flex items-center pb-[8px] pl-[25px]">
            <h2 className="w-[822px] text-[20px] leading-[22px]">{c.sortable && <Grip />}{c.name}</h2>
            <span className="text-[14px] font-bold text-heading">Type</span>
            {c.sortable && <div className="ml-auto flex gap-[10px] pr-[8px]"><WBtn>+ Add Field</WBtn><PBtn>Edit</PBtn><TrashSq /></div>}
          </div>
          {c.fields.length === 0 && <div className="border-t border-line" />}
          {c.fields.map(([n, t], i) => (
            <div key={n} className={cx('flex h-[41px] items-center border-t text-[14px]', i === c.split ? 'border-t-2 border-heading' : 'border-line', i % 2 === 0 && 'bg-[#f9f9f9]')}>
              <span className="w-[842px] pl-[5px]"><Grip />{n}</span>
              <span>{t.replace('*', '')}{t.endsWith('*') && <small className="ml-[4px] text-[10px]">(required)</small>}</span>
              <div className="ml-auto flex gap-[6px] pr-[3px]"><PBtn className="h-[34px]">Edit</PBtn><TrashSq /></div>
            </div>
          ))}
        </Box>
      ))}
    </SettingsPage>
  )
}

/* ---------------- Direct Book (tabbed) ---------------- */
const DB_TABS = [
  { key: 'configure', label: 'Configure', to: '/settings/direct_bookings/configure' },
  { key: 'hours', label: 'Hours', to: '/settings/direct_bookings/hours' },
  { key: 'capacity', label: 'Capacity', to: '/settings/direct_bookings/capacity' },
  { key: 'promo', label: 'Promo Codes', to: '/settings/promo_codes' },
  { key: 'forms', label: 'Forms', to: '/settings/direct_booking_forms' },
]
const DB_STYLES = ['On-Premise Event', 'Large Party Reservation', 'Full-Service Catering']
const LEAD_TIME: [string, number, number][] = [['On-Premise Event', 0, 0], ['Large Party Reservation', 0, 0], ['Full-Service Catering', 0, 0], ['Drop-Off Catering', 3, 60], ['Pick-Up Catering', 3, 60]]
const HRS = Array.from({ length: 25 }, (_, i) => `${i}:00 hrs`)

function DirectBook({ tab, children }: { tab: string; children: React.ReactNode }) {
  return (
    <div className="px-[15px] pb-[40px]">
      <SettingsGear />
      <Crumb>Direct Book</Crumb>
      <LinkTabs tabs={DB_TABS} active={tab} />
      <div className="border border-t-0 border-line bg-white px-[25px] pt-[25px] pb-[30px]">{children}</div>
    </div>
  )
}

function Side({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[400px_1fr] gap-[15px] px-[10px] pt-[25px]">
      <div><h3 className="text-[16px] leading-[20px] font-normal">{title}</h3><p className="mt-[8px] text-[14px] text-heading">{text}</p></div>
      <div>{children}</div>
    </div>
  )
}

/* Made-up blackout dates in the same style as the reference chips. */
const BLACKOUTS = ['2025-03-22', '2025-04-12', '2025-05-31', '2025-06-07', '2025-06-14', '2025-06-21', '2025-07-04', '2025-07-05', '2025-08-02', '2025-08-16', '2025-08-30', '2025-12-20', '2025-12-24', '2025-12-25', '2025-12-31', '2026-03-21', '2026-04-04', '2026-04-18', '2026-05-09', '2026-05-23', '2026-05-30', '2026-06-06', '2026-06-13', '2026-06-20', '2026-07-04', '2026-07-11', '2026-08-01', '2026-08-15', '2026-08-29', '2026-10-10']

/** Small read-only month calendar (Blackout Dates). */
function MiniMonth() {
  const days = Array.from({ length: 31 }, (_, i) => i + 1)
  const lead = 2 /* Dec 1, 2026 is a Tuesday */
  return (
    <div className="w-[215px] shrink-0 text-center text-[14px] text-heading">
      <div className="flex items-center justify-between px-[8px] pb-[8px]"><span className="text-[16px]">December 2026</span><span className="text-[10px] text-[#666]">◀ ▶</span></div>
      <div className="grid grid-cols-7 gap-y-[10px]">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => <span key={d} className="text-[12px] text-[#888]">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={'b' + i} />)}
        {days.map(d => <span key={d} className={d === 9 ? 'font-bold text-[#c9302c]' : ''}>{d}</span>)}
      </div>
    </div>
  )
}

export function DirectBookConfigure() {
  const [bt, setBt] = useState('On-Premise Events')
  return (
    <DirectBook tab="configure">
      <label className="block text-[14px] font-bold text-heading">Location</label>
      <div className="mt-[6px] flex gap-[6px]">
        <div className={cx(selCls, 'flex w-[660px] items-center justify-between bg-[#f9f9f9]')}><span>All locations <span className="ml-[3px] rounded-full bg-rv-chip px-[7px] py-[1px] text-[9px] text-rv-chip-text">defaults</span></span><FontAwesomeIcon icon={faCaretDown} className="text-[11px]" /></div>
        <PBtn sm className="px-[10px] text-[14px] leading-[26px]">Copy to locations</PBtn>
      </div>
      <Notice tone="warning" className="mt-[16px]">Please note you are viewing the default settings for all locations that do not have override settings applied.<br /><i>Default settings can only be edited by Customer Admins.</i></Notice>
      <h2 className="mt-[20px] border-y border-line px-[15px] py-[14px] text-[20px] leading-[22px]">General</h2>
      <Side title="Event duration limits" text="Configure the minimum and maximum event durations in hours for Direct Book events.">
        <div className="grid grid-cols-[500px_1fr_1fr] gap-x-[16px] border-b border-line px-[10px] pt-[28px] pb-[10px] text-[14px] font-bold text-heading"><span /><span>Minimum</span><span>Maximum</span></div>
        {DB_STYLES.map(s => (
          <div key={s} className="grid grid-cols-[500px_1fr_1fr] gap-x-[16px] border-b border-line px-[10px] py-[8px]">
            <b className="pt-[8px] text-[14px] text-heading">{s}</b>
            <div><select disabled className={cx(selCls, 'w-full bg-[#f2f2f2]')}>{HRS.map(h => <option key={h}>{h}</option>)}</select><Checkbox label="DO NOT Display End Time" className="mt-[10px] text-muted" /></div>
            <select disabled className={cx(selCls, 'w-full bg-[#f2f2f2]')}>{HRS.map(h => <option key={h}>{h}</option>)}</select>
          </div>
        ))}
      </Side>
      <Side title="Lead time limits" text="Configure the lead time required for Direct Book events in number of days. Leave the fields blank for no minimum or maximum.">
        <div className="grid grid-cols-[350px_1fr_1fr] gap-x-[16px] border-b border-line px-[10px] pt-[28px] pb-[10px] text-[14px] font-bold text-heading"><span /><span>Minimum</span><span>Maximum</span></div>
        {LEAD_TIME.map(([s, a, b]) => (
          <div key={s} className="grid grid-cols-[350px_1fr_1fr] gap-x-[16px] border-b border-line px-[10px] py-[8px]">
            <b className="pt-[8px] text-[14px] text-heading">{s}</b>
            <input disabled defaultValue={a} className={cx(inCls, 'bg-[#f2f2f2]')} /><input disabled defaultValue={b} className={cx(inCls, 'bg-[#f2f2f2]')} />
          </div>
        ))}
      </Side>
      <Side title="Billing Details" text="Select all that would apply for the event style in question. When an event request gets submitted, only the Billing Details available for that location will populate on the Direct Book event documents.">
        <div className="pt-[30px]">
          <LinkTabs tabs={['On-Premise Events', 'Large Party Reservation', 'Full-Service Catering', 'Drop-Off Catering', 'Pick-Up Catering'].map(k => ({ key: k, label: k }))} active={bt} onChange={setBt} />
          <div className="grid grid-cols-2 gap-[30px] border border-t-0 border-line px-[30px] py-[25px]">
            <div>
              <h3 className="text-[20px] leading-[22px] font-normal">Billing Details</h3>
              <p className="mt-[12px] text-[14px] text-heading">Choose all applicable billing details for the specified event style. Note: only billing details relevant to the event location will populate in your Direct Book documents.</p>
              <div className="mt-[14px] flex flex-col items-start gap-[4px]">{['Credit Card Processing Fee', 'Delivery', 'Family Style', 'Gratuity', 'Sales Tax'].map((b, i) => <Checkbox key={b} label={b} defaultChecked={i !== 2} className="flex text-muted" />)}</div>
            </div>
            <div>
              <h3 className="text-[20px] leading-[22px] font-normal">Room Rental</h3>
              <div className="mt-[16px] grid grid-cols-2 gap-[20px]"><Checkbox label="Enable Room Rental" className="text-muted" /><Checkbox label="Exclude Room Rental from F&B Minimum" defaultChecked className="text-muted" /></div>
            </div>
            <div className="col-span-2 pt-[30px]">
              <h3 className="text-[20px] leading-[22px] font-normal">F&B Minimum</h3>
              <p className="mt-[12px] text-[14px] text-heading">By selecting items, you are restricting the categories that will contribute to the F&B minimum amount for the specified event style. If no items are selected, all categories will be counted towards the F&B minimum amount. Note: only selections relevant to the event location will populate in your Direct Book documents.</p>
              <div className="mt-[14px] flex flex-col items-start gap-[4px]">{['Food', 'Beverage', 'Heading', 'Labor', 'Equipment', 'Delivery'].map(b => <Checkbox key={b} label={b} className="flex" />)}</div>
              <fieldset className="mt-[18px] rounded-[2px] border border-line px-[10px] pt-[4px] pb-[14px]">
                <legend className="px-[5px] text-[14px] text-heading">Unmet Minimum Applied Billing Details</legend>
                <p className="text-[14px] text-heading">Choose all applicable billing details for the specified event style that will apply towards the unmet F&B minimum. Note: only selections relevant to the event location will populate in your Direct Book documents.</p>
                <div className="mt-[10px] flex flex-col items-start gap-[4px] pl-[6px]">{['Credit Card Processing Fee', 'Delivery', 'Family Style', 'Gratuity', 'Sales Tax'].map(b => <Checkbox key={b} label={b} className="flex" />)}</div>
              </fieldset>
            </div>
          </div>
        </div>
      </Side>
      <Side title="Deposit" text="Set a deposit amount for each Direct Book event.">
        <div className="w-[508px] pt-[30px]">
          <div className="grid grid-cols-[147px_170px_1fr] border-b border-line px-[8px] pb-[6px] text-[14px] leading-[20px] font-bold text-heading"><span /><span>Full Payment Due<br />Upon Booking?</span><span>Percentage</span></div>
          {['On-Premise Event', 'Large Party Reservation', 'Full-Service Catering', 'Drop-Off Catering', 'Pick-Up Catering'].map(st => (
            <div key={st} className="grid h-[76px] grid-cols-[147px_170px_1fr] border-b border-line px-[8px] pt-[8px] text-[14px] text-heading">
              <span className="pr-[10px] leading-[20px]">{st}</span>
              <span><span className="relative inline-block h-[24px] w-[50px] rounded-full bg-[#cfcfcf]"><span className="absolute top-[2px] right-[2px] h-[20px] w-[20px] rounded-full bg-white" /></span></span>
              <span className="flex h-[34px]"><input disabled defaultValue="100" className={cx(inCls, 'w-[144px] bg-[#f2f2f2]')} /><span className="flex w-[38px] items-center justify-center border border-l-0 border-[#e5e6e7]">%</span></span>
            </div>
          ))}
        </div>
      </Side>
      <Side title="Blackout Dates" text="Dates selected here will be unavailable for online booking.">
        <div className="flex gap-[20px] pt-[10px]">
          <MiniMonth />
          <div className="flex max-w-[880px] flex-wrap content-start gap-x-[10px] gap-y-[5px]">{BLACKOUTS.map(d => <span key={d} className="bg-[#e6e6e6] px-[10px] py-[2px] text-[14px] leading-[18px] text-heading">{d}</span>)}</div>
        </div>
      </Side>
      <div className="mt-[20px] flex justify-end"><PBtn className="opacity-60">Save</PBtn></div>
    </DirectBook>
  )
}

export function DirectBookHours() {
  return (
    <DirectBook tab="hours">
      <h2 className="border-y border-line px-[15px] py-[12px] text-[20px] leading-[22px]">Location Hours</h2>
      <div className="grid grid-cols-[410px_1fr] gap-[30px] px-[10px] pt-[14px] pb-[40px]">
        <label className="block"><span className="mb-[6px] block text-[14px] font-bold text-heading">Location</span><select className={cx(selCls, 'w-[378px]')}><option>Select a Location</option><option>{BRAND.location}</option></select></label>
        <p className="pt-[10px] text-[14px] text-heading">Please select a location to set hours.</p>
      </div>
    </DirectBook>
  )
}

const CAP_STYLES = ['On-premise Event', 'Large Party Reservation', 'Pick-up Catering', 'Drop-Off Catering', 'Full-Service Catering']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/* research/screenshots/66-directbook-capacity-*.png */
export function DirectBookCapacity() {
  const [st, setSt] = useState(CAP_STYLES[0])
  const addBtn = 'h-[30px] cursor-pointer rounded-[3px] border border-line bg-white px-[10px] text-[14px] text-heading hover:bg-[#f4f4f4]'
  return (
    <DirectBook tab="capacity">
      <label className="block text-[14px] font-bold text-heading">Location</label>
      <div className="mt-[6px] flex items-center gap-[43px]">
        <div className={cx(selCls, 'flex w-[400px] items-center justify-between bg-[#f9f9f9]')}><span>All locations <span className="ml-[3px] rounded-full bg-rv-chip px-[7px] py-[1px] text-[9px] text-rv-chip-text">defaults</span></span><FontAwesomeIcon icon={faCaretDown} className="text-[11px]" /></div>
        <PBtn sm className="px-[10px] text-[14px] leading-[26px]">Copy to locations</PBtn>
      </div>
      <div className="mt-[22px] grid grid-cols-[388px_1fr] gap-[17px]">
        <div>{CAP_STYLES.map(x => (
          <button key={x} onClick={() => setSt(x)} className={cx('block h-[40px] w-full cursor-pointer border-l-[3px] px-[16px] text-left text-[14px] text-heading', x === st ? 'border-primary bg-[#f2f2f2] font-semibold' : 'border-transparent hover:bg-[#f7f7f7]')}>{x}</button>
        ))}</div>
        <div>
          <h2 className="text-[18px] leading-[22px] font-semibold text-heading">Default &amp; Seasonal Capacity Planning</h2>
          <p className="mt-[18px] text-[14px] text-body">Configure default capacity rules and seasonal overrides for this event style.</p>
          <h3 className="mt-[22px] text-[16px] font-semibold text-heading">Default</h3>
          <div className="mt-[14px] grid grid-cols-[304px_360px_1fr] border-b border-line px-[12px] pb-[8px] text-[14px] font-semibold text-heading"><span>Day of Week</span><span>Available Hours</span><span>Max. Events</span></div>
          {WEEKDAYS.map(d => (
            <div key={d} className="grid h-[49px] grid-cols-[304px_360px_1fr] items-start border-b border-line px-[12px] pt-[10px] text-[14px]">
              <span className="text-heading">{d}</span><i className="text-muted">No capacity set</i>
              <span className="flex justify-end"><button className={addBtn}>+ Add</button></span>
            </div>
          ))}
          <div className="mt-[32px] flex items-center justify-between border-t border-line pt-[18px]"><h3 className="text-[16px] font-semibold text-heading">Seasonal Overrides</h3><button className={addBtn}>+ Add</button></div>
          <div className="mt-[18px] flex items-center justify-between border-t border-line pt-[18px]"><h3 className="text-[18px] font-semibold text-heading">Auto-Approval</h3><button className={addBtn}>+ Add</button></div>
          <p className="mt-[12px] text-[14px] text-body">Automatically accept bookings that meet the criteria you define.</p>
        </div>
      </div>
      <div className="mt-[30px] flex justify-end gap-[10px] border-t border-line pt-[18px]">
        <PBtn className="opacity-60">Save</PBtn><WBtn className="text-muted">Cancel</WBtn>
      </div>
    </DirectBook>
  )
}

export function PromoCodes() {
  const [active, setActive] = useState(true)
  const pager = 'cursor-pointer px-[6px] text-[12px] text-[#888]'
  return (
    <DirectBook tab="promo">
      <div className="flex items-center justify-between">
        <div className="inline-flex">
          <button onClick={() => setActive(true)} className={cx('h-[30px] cursor-pointer rounded-l-[3px] border px-[8px] text-[14px]', active ? 'border-primary bg-primary text-white' : 'border-line bg-white text-heading')}>Active</button>
          <button onClick={() => setActive(false)} className={cx('h-[30px] cursor-pointer rounded-r-[3px] border px-[8px] text-[14px]', !active ? 'border-primary bg-primary text-white' : 'border-line bg-white text-heading')}>Inactive</button>
        </div>
        <PBtn sm className="px-[10px] text-[14px] leading-[26px]">+ Promo Code</PBtn>
      </div>
      <div className="mt-[16px] border border-line">
        <div className="grid grid-cols-[287px_127px_175px_160px_141px_222px_222px_1fr] border-b border-line bg-[#fafafa] text-[14px] font-bold text-heading">
          {['Promo Code', 'Status', 'Start Date', 'End Date', 'Discount', 'Conditions', 'Location(s)'].map(h => <div key={h} className="border-r border-line px-[8px] py-[6px]">{h}</div>)}
          <div className="px-[8px] py-[6px]">Redemptions <FontAwesomeIcon icon={faCircleInfo} className="text-[12px]" /></div>
        </div>
        <div className="py-[18px] text-center text-[14px] text-heading">No {active ? 'active' : 'inactive'} promo codes</div>
        <div className="flex items-center gap-[4px] border-t border-line bg-[#fafafa] px-[10px] py-[8px] text-[14px]">
          <FontAwesomeIcon icon={faBackwardStep} className={pager} /><FontAwesomeIcon icon={faCaretLeft} className={pager} /><FontAwesomeIcon icon={faCaretRight} className={pager} /><FontAwesomeIcon icon={faForwardStep} className={pager} />
          <select className="ml-[10px] h-[24px] w-[70px] border border-line bg-white px-[4px] text-[14px]"><option>25</option><option>50</option><option>100</option></select>
          <span className="ml-[6px]">per page</span><span className="ml-auto">0 - 0 of 0 codes</span>
        </div>
      </div>
    </DirectBook>
  )
}

export function DirectBookForms() {
  return (
    <DirectBook tab="forms">
      <div className="flex items-center">
        <input placeholder="Search by name..." className={cx(inCls, 'h-[26px] w-[810px] border-line')} />
        <div className="ml-auto flex gap-[6px]">
          <WBtn sm className="bg-[#f5f5f5] text-[14px] text-heading">Sort: Created <FontAwesomeIcon icon={faArrowDown} className="text-[11px]" /></WBtn>
          <WBtn sm className="bg-[#f5f5f5] text-[14px] text-heading">Filters</WBtn>
          <PBtn sm className="px-[8px] text-[14px] leading-[22px]">+ New Form</PBtn>
        </div>
      </div>
      <Table className="mt-[18px]" head={['Name', 'Events Submitted', 'Created', '']} rows={[[
        <><span className="text-heading">Party Trays - Order Online</span><div className="text-[10px] text-link">{BRAND.location}</div></>, '723', 'Fri, May 05, 2023',
        <div className="flex justify-end gap-[6px]"><WBtn sm className="text-heading">View Live Page</WBtn><WBtn sm className="text-heading">Setup Codes</WBtn><GearMenu items={['Edit', 'Duplicate', 'Archive']} /></div>,
      ]]} striped />
    </DirectBook>
  )
}
