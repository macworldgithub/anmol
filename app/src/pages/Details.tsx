import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faLock, faLocationDot, faBuilding, faPaperclip, faFilePdf, faCheck, faBoxArchive, faShare, faXmark, faEllipsis,
  faGear, faCaretDown, faEye, faPen, faUser, faShareFromSquare, faStar, faPhone, faEnvelope as faEnvelopeSolid, faPlus,
} from '@fortawesome/free-solid-svg-icons'
import { faClock, faCalendar, faEnvelope } from '@fortawesome/free-regular-svg-icons'
import { Avatar, Button, Dropdown, MenuItem, Segmented, StatusBadge, StatusLetter, STATUS_COLOR } from '../components/ui'
import {
  AttachedFiles, Chip, EditActions, EventsTable, Fields, InfoAlert, PillTabs, SectionHead, TwoCol, cx, eventsForContact, thCls,
} from '../components/kit'
import { DiscussionGrid } from './Discussions'
import {
  ACCOUNTS, ACTIVITY, BOOKINGS, CONTACTS, DISCUSSIONS, DOCS, EVENTS, EVENT_STYLE_LABEL, LEADS, LOCATION, NOTES,
  accountById, contactById, initials, longDate, money, shortDate,
} from '../data/seed'
import { BRAND } from '../brand'

/* ---------- shared tab bodies ---------- */
function NotesTab({ notes = NOTES }: { notes?: typeof NOTES }) {
  return (
    <div className="p-[15px]">
      <div className="mb-[15px] flex justify-end"><Button size="sm"><FontAwesomeIcon icon={faPlus} />Add a Note</Button></div>
      {notes.length === 0 && <p className="text-[14px]">No Notes</p>}
      {notes.map((n, i) => (
        <div key={i} className="flex gap-[10px] border-b border-line py-[12px]">
          <Avatar initials={initials(n.author)} />
          <div><div className="text-[14px] font-semibold text-heading">{n.author} <small className="ml-[6px] font-normal text-muted">{n.date}</small></div><p className="mt-[4px] text-[14px]">{n.text}</p></div>
        </div>
      ))}
    </div>
  )
}

function LogTab() {
  return (
    <div className="p-[15px]">
      {ACTIVITY.map((a, i) => (
        <div key={i} className="border-b border-line py-[10px] text-[14px]"><strong className="text-heading">{a.who}</strong> {a.what}<small className="block text-muted">{a.when}</small></div>
      ))}
      <div className="mt-[15px]"><Button variant="white" size="sm" className="border-line">See All Activities</Button></div>
    </div>
  )
}

function TasksTab() {
  return (
    <div className="p-[15px]">
      <div className="mb-[10px] flex justify-end"><Button size="sm"><FontAwesomeIcon icon={faCheck} />Add Task</Button></div>
      <p className="text-[14px]">No Tasks</p>
    </div>
  )
}

function ContactCard({ id }: { id: number }) {
  const c = contactById(id)!
  return (
    <div className="flex gap-[4px]">
      <Avatar initials={initials(`${c.first} ${c.last}`)} />
      <div className="text-[14px] leading-[20px]">
        <Link to={`/contacts/${c.id}`} className="block text-body">{c.first} {c.last}</Link>
        <div>{c.phone}</div>
        <div>{c.email}</div>
      </div>
    </div>
  )
}

function PaymentsTab({ total, paid, date }: { total: number; paid: number; date: string }) {
  const [sub, setSub] = useState('payments')
  return (
    <div className="p-[10px]">
      <div className="flex border-b border-line">
        {[['payments', 'Payments'], ['cards', 'Credit Cards', 0], ['banks', 'Bank Accounts', 0]].map(([k, l, n]) => (
          <button key={k} onClick={() => setSub(k as string)} className={cx('mb-[-1px] flex cursor-pointer items-center gap-[4px] rounded-t-[4px] border px-[25px] py-[10px] text-[14px] font-semibold', sub === k ? 'border-line border-b-[#f6f6f6] bg-[#f6f6f6] text-heading' : 'border-transparent')}>
            {l}{n !== undefined && <span className="rounded-full bg-primary px-[6px] text-[10px] leading-[16px] text-white">{n}</span>}
          </button>
        ))}
      </div>
      {sub === 'payments' ? (
        <div className="mt-[10px] border border-line">
          <div className="flex items-center justify-between bg-[#f6f6f6] px-[10px] py-[10px]">
            <h3 className="text-[16px]"><FontAwesomeIcon icon={faFilePdf} className="mr-[6px]" />{BRAND.name} Template: 42436568 — <strong>{money(total)}</strong> <FontAwesomeIcon icon={faEye} className="text-[14px]" /></h3>
            <Button variant="white" size="sm" className="border-line"><FontAwesomeIcon icon={faGear} /><FontAwesomeIcon icon={faCaretDown} /></Button>
          </div>
          <table className="w-full text-[14px]">
            <thead><tr className="text-[12px] font-bold text-body uppercase">{['', 'Amount', 'Due', 'Paid', 'Status', 'Method', 'ID', ''].map((h, i) => <th key={i} className={cx('border-y border-line px-[10px] py-[8px]', i === 1 ? 'text-right' : 'text-left')}>{h}</th>)}</tr></thead>
            <tbody>
              <tr className="bg-[#ebf5e6] font-bold text-black"><td className="px-[10px] py-[8px]">Grand Total</td><td className="px-[10px] text-right">{money(total)}</td><td colSpan={6} /></tr>
              {paid > 0 && (
                <tr className="border-b border-black bg-[#ebf5e6]">
                  <td className="px-[10px] py-[8px]">Deposit amount</td><td className="px-[10px] text-right">-{money(paid)}</td><td /><td className="px-[10px]">{date}</td>
                  <td className="px-[10px]"><span className="rounded-[2px] bg-[#8a9a5b] px-[6px] py-[2px] text-[10px] font-bold text-white">Paid</span></td>
                  <td className="px-[10px]">Cash</td><td className="px-[10px]">39685066 <FontAwesomeIcon icon={faEye} /></td>
                  <td className="px-[10px] py-[4px]"><Button variant="white" size="sm" className="border-line"><FontAwesomeIcon icon={faGear} /><FontAwesomeIcon icon={faCaretDown} /></Button></td>
                </tr>
              )}
              <tr><td className="px-[10px] py-[8px] italic">Total Outstanding</td><td className="px-[10px] text-right font-bold text-black">{money(total - paid)}</td><td colSpan={6} /></tr>
            </tbody>
          </table>
          <div className="p-[10px]"><Button size="sm">Add a Payment</Button></div>
        </div>
      ) : <p className="p-[15px] text-[14px]">No saved {sub === 'cards' ? 'credit cards' : 'bank accounts'}.</p>}
      <div className="mt-[30px] text-right text-[12px]"><a href="#">Show deleted payments</a><div className="mt-[4px] text-[11px]"><FontAwesomeIcon icon={faEye} /> Indicates viewable by customers</div></div>
    </div>
  )
}

function DocsTab({ total }: { total: number }) {
  return (
    <div className="p-[10px]">
      <div className="mb-[20px] flex justify-end gap-[5px]">
        <Button size="sm"><FontAwesomeIcon icon={faPaperclip} />Print</Button>
        <Dropdown align="right" trigger={() => <Button size="sm">Add a document to this event<FontAwesomeIcon icon={faCaretDown} /></Button>}>
          {['Agreement', 'Event Order', 'Invoice', 'Kitchen Sheet', 'Proposal'].map(d => <MenuItem key={d}>{d}</MenuItem>)}
        </Dropdown>
      </div>
      <div className="border border-line">
        <div className="flex items-start justify-between px-[10px] py-[10px]">
          <div><h3 className="text-[18px] text-primary">{BRAND.name} Template: 42436568</h3><small className="text-[11px] text-heading">Grand Total: {money(total)}&nbsp;&nbsp;&nbsp; Amount Due: $0.00</small></div>
          <Button size="sm"><FontAwesomeIcon icon={faGear} /><FontAwesomeIcon icon={faCaretDown} /></Button>
        </div>
        {DOCS.map(d => (
          <div key={d.name} className="flex items-center justify-between border-t border-line bg-[#f9f9f9] px-[10px] py-[10px]">
            <div className="flex items-center gap-[6px]">
              <FontAwesomeIcon icon={faFilePdf} className="text-heading" />
              <span className="text-[17px] text-heading">{d.name}</span>
              <a href="#" className="text-[14px]"><FontAwesomeIcon icon={faPaperclip} /> PDF</a>
              {d.signed && <Chip><FontAwesomeIcon icon={faCheck} />Signed</Chip>}
              {d.versions && <Chip tone="teal"><FontAwesomeIcon icon={faBoxArchive} />{d.versions} Version</Chip>}
            </div>
            <div className="flex gap-[5px]">
              {d.share === 'share' && <Button variant="white" size="sm" className="border-line"><FontAwesomeIcon icon={faShare} />Share</Button>}
              {d.share === 'unshare' && <Button variant="white" size="sm" className="border-line"><FontAwesomeIcon icon={faXmark} />Unshare</Button>}
              <Button variant="white" size="sm" className="border-line"><FontAwesomeIcon icon={faEnvelope} />Link</Button>
              <Button variant="white" size="sm" className="border-line"><FontAwesomeIcon icon={faEllipsis} /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function DiscussionTab({ newLabel }: { newLabel: string }) {
  const [seg, setSeg] = useState('guest')
  return (
    <div className="p-[10px]">
      <div className="mb-[10px] flex items-center justify-between">
        <Segmented value={seg} onChange={setSeg} options={[{ value: 'guest', label: 'Guest' }, { value: 'staff', label: 'Staff' }, { value: 'pending', label: 'Pending' }, { value: 'drafts', label: 'Drafts' }]} />
        <Button size="sm"><FontAwesomeIcon icon={faPlus} />{newLabel}</Button>
      </div>
      <DiscussionGrid rows={seg === 'guest' ? DISCUSSIONS : []} />
    </div>
  )
}

const DetailGrid = ({ main, side }: { main: ReactNode; side: ReactNode }) => (
  <div className="grid grid-cols-[1fr_392px] gap-[30px] px-[15px] pb-[40px]"><div className="min-w-0">{main}</div><div>{side}</div></div>
)

function NotFound({ what }: { what: string }) {
  return <div className="p-[30px] text-[14px]">{what} not found. <Link to="/">Back to Dashboard</Link></div>
}

/* ---------- Event ---------- */
export function EventDetail() {
  const { id } = useParams()
  const e = EVENTS.find(x => String(x.id) === id)
  const [tab, setTab] = useState('details')
  if (!e) return <NotFound what="Event" />
  const c = contactById(e.contactId)!
  const acc = accountById(c.accountId)
  const booking = BOOKINGS.find(b => b.id === e.bookingId)
  const locked = e.status === 'closed'
  const paid = locked ? e.grandTotal : 0

  return (
    <div>
      <div className="border-b border-line px-[15px] pt-[12px] pb-[2px]">
        <h1 className="flex items-center gap-[8px] text-[30px] leading-[33px]"><StatusBadge status={e.status} className="px-[8px] py-[7px]" />{e.name}</h1>
        <p className="mt-[6px] text-[16px] text-heading">
          <FontAwesomeIcon icon={faClock} className="mr-[4px]" />{longDate(e.date)} • {e.start}{e.end && ` – ${e.end}`}
          <FontAwesomeIcon icon={faLocationDot} className="mr-[4px] ml-[18px]" />{LOCATION} • {EVENT_STYLE_LABEL[e.style]}
        </p>
        {locked && <p className="mt-[4px] mb-[2px] inline-block border border-heading px-[4px] text-[16px] text-heading"><FontAwesomeIcon icon={faLock} className="mr-[4px]" />This event is closed and is only editable by administrators.</p>}
      </div>
      <DetailGrid
        main={<>
          <section className="mt-[10px] bg-white p-[10px]">
            <div className="flex justify-end"><EditActions editTo={`/events/${e.id}/edit`} actions={['Share', 'Show on public calendar', 'Guest Portal', 'Guest Portal Links', 'Add Task', 'Copy', '-', 'Booking Actions', 'Add new Event to this Booking', 'Copy this Event to this Booking', '-', 'Delete']} /></div>
            <TwoCol className="-mt-[10px] pt-0 pl-[60px]" left={<Fields labelWidth={110} rows={[
              ['Event Name', e.name],
              ['Booking', booking ? <Link to={`/bookings/${booking.id}`} className="text-body">{booking.name}</Link> : '—'],
              ['Event Id', String(65266000 + e.id)],
              ['When', <>{longDate(e.date)}<div><FontAwesomeIcon icon={faClock} className="mr-[4px]" />{e.start}{e.end && ` — ${e.end}`}</div></>],
              ['Status', <><StatusBadge status={e.status} className="mr-[4px]" /><Button variant="white" size="xs" className="border-line">show status history</Button></>],
            ]} />} right={<Fields labelWidth={160} rows={[['Event Style', EVENT_STYLE_LABEL[e.style]], ['Offsite Address', e.offsite ?? '']]} />} />
          </section>

          <div className="mt-[25px]">
            <PillTabs value={tab} onChange={setTab} tabs={[
              { key: 'details', label: 'Details' }, { key: 'docs', label: 'Docs', count: DOCS.length }, { key: 'discussion', label: 'Discussion', count: DISCUSSIONS.length },
              { key: 'payments', label: 'Payments', count: paid ? 1 : 0 }, { key: 'tasks', label: 'Tasks' }, { key: 'notes', label: 'Notes', count: NOTES.length },
              { key: 'log', label: 'Log' }, { key: 'menu', label: 'Menu Selections' },
            ]} />
            <div className="bg-white">
              {tab === 'details' && <>
                <SectionHead>Contacts</SectionHead>
                <TwoCol left={<Fields rows={[['Account', <Link to={`/accounts/${acc?.id}`} className="text-body"><FontAwesomeIcon icon={faBuilding} className="mr-[4px]" />{acc?.name}</Link>]]} />} right={<div className="flex gap-[20px]"><span className="w-[130px] text-right text-[14px] font-bold text-heading">Contact</span><ContactCard id={c.id} /></div>} />
                <SectionHead>Additional Details</SectionHead>
                <TwoCol left={<Fields rows={[['# Expected Guests', e.guests ?? ''], ['# Guaranteed Guests', ''], ['Meal Periods', ''], ['Lead Source', e.leadSource], ['Lead', <><span className="mr-[4px] rounded-[2px] bg-rv-chip px-[4px] text-[10px] font-bold text-rv-chip-text">L</span>{c.first} {c.last}</>]]} />}
                  right={<Fields labelWidth={160} rows={[['Owner', e.owner], ['Created On', e.created], ['Updated At', e.updated]]} />} />
                <SectionHead>Financials</SectionHead>
                <TwoCol left={<Fields rows={[['F&B Minimum', ''], ['Rental Fee', '$0.00'], ['Forecast', '']]} />} right={<Fields labelWidth={160} rows={[['Grand Total', money(e.grandTotal)], ['Actual', money(e.actual)], ['Amount Due', money(e.grandTotal - paid)]]} />} />
              </>}
              {tab === 'docs' && <DocsTab total={e.grandTotal} />}
              {tab === 'discussion' && <DiscussionTab newLabel="New Guest Message" />}
              {tab === 'payments' && <PaymentsTab total={e.grandTotal} paid={paid} date="12/3/2026" />}
              {tab === 'tasks' && <TasksTab />}
              {tab === 'notes' && <NotesTab />}
              {tab === 'log' && <LogTab />}
              {tab === 'menu' && <p className="p-[15px] text-[14px]">No menu selections have been made for this event.</p>}
            </div>
          </div>
        </>}
        side={<>
          <AttachedFiles />
          <div className="mt-[45px] border border-line bg-white px-[8px] pt-[8px] pb-[22px]">
            <div className="text-[22px] font-bold text-heading">{BRAND.name.toLowerCase()}<span className="text-avatar">•</span></div>
            <div className="inline-block bg-avatar px-[6px] text-[24px] leading-[30px] font-extrabold tracking-[1px] text-white">TICKETS</div>
          </div>
        </>}
      />
    </div>
  )
}

/* ---------- Booking ---------- */
export function BookingDetail() {
  const { id } = useParams()
  const b = BOOKINGS.find(x => String(x.id) === id)
  const [tab, setTab] = useState('details')
  if (!b) return <NotFound what="Booking" />
  const evs = EVENTS.filter(e => e.bookingId === b.id)
  const acc = accountById(b.accountId)
  return (
    <div className="pb-[40px]">
      <div className="flex items-start justify-between px-[15px] pt-[12px]">
        <div>
          <h1 className="flex items-center gap-[8px] text-[30px] leading-[33px]"><StatusBadge status={b.status} className="px-[8px] py-[7px]" />{b.name}</h1>
          <p className="mt-[10px] text-[14px] text-heading">
            <FontAwesomeIcon icon={faCalendar} className="mr-[4px]" />{longDate(b.date)}
            <FontAwesomeIcon icon={faLocationDot} className="mr-[4px] ml-[12px]" />{LOCATION}
            <FontAwesomeIcon icon={faUser} className="mr-[4px] ml-[12px]" />{b.owner}
          </p>
        </div>
        <div className="pt-[8px] pr-[12px]"><EditActions editTo={`/bookings/${b.id}/edit`} actions={['Guest Portal', 'Guest Portal Links', 'Copy', '-', 'Delete']} /></div>
      </div>
      <div className="px-[35px] pt-[4px]">
        <PillTabs value={tab} onChange={setTab} tabs={[
          { key: 'details', label: 'Details' }, { key: 'events', label: 'Events', count: evs.length }, { key: 'discussion', label: 'Discussion' },
          { key: 'payments', label: 'Payments', count: b.deposit ? 1 : 0 }, { key: 'tasks', label: 'Tasks' }, { key: 'notes', label: 'Notes' }, { key: 'log', label: 'Log' }, { key: 'files', label: 'Attached Files' },
        ]} />
        <div className="bg-white pb-[20px]">
          {tab === 'details' && <>
            <SectionHead>Contacts</SectionHead>
            <TwoCol left={<Fields rows={[['Account', <Link to={`/accounts/${acc?.id}`}>{acc?.name}</Link>]]} />} right={<div className="flex gap-[20px]"><span className="w-[160px] text-right text-[14px] font-bold text-heading">Contact</span><div><Avatar initials={initials(`${contactById(b.contactId)?.first} ${contactById(b.contactId)?.last}`)} /><div className="text-[14px] leading-[20px] text-link"><Link to={`/contacts/${b.contactId}`} className="block">{contactById(b.contactId)?.first} {contactById(b.contactId)?.last}</Link><div>{contactById(b.contactId)?.phone}</div><div>{contactById(b.contactId)?.email}</div></div></div></div>} />
            <SectionHead>Additional Details</SectionHead>
            <div className="px-[15px] py-[20px]"><Fields rows={[['Created On', b.created], ['Updated At', b.updated], ['Status History', <Button variant="white" size="xs" className="border-line">Show Status History</Button>]]} /></div>
            <SectionHead>Financials</SectionHead>
            <TwoCol left={<Fields rows={[['Booking Deposit', ''], ['Total Deposit', money(b.deposit)], ['Total Rental Fee', '$0.00'], ['Total Forecast', '']]} />} right={<Fields labelWidth={160} rows={[['Total F&B Minimum', '$0.00'], ['Total Actual Amount', money(b.actual)], ['Booking Grand Total', money(b.grandTotal)]]} />} />
          </>}
          {tab === 'events' && <div className="p-[10px]">{evs.length ? <EventsTable rows={evs} /> : <p className="text-[14px]">No events</p>}</div>}
          {tab === 'discussion' && <DiscussionTab newLabel="New Guest Message" />}
          {tab === 'payments' && <PaymentsTab total={b.grandTotal} paid={b.deposit} date="12/3/2026" />}
          {tab === 'tasks' && <TasksTab />}
          {tab === 'notes' && <NotesTab notes={[]} />}
          {tab === 'log' && <LogTab />}
          {tab === 'files' && <div className="px-[15px]"><AttachedFiles /></div>}
        </div>
      </div>
    </div>
  )
}

/* ---------- Lead ---------- */
const isoOf = (s: string) => { const d = new Date(s.replace(/ at .*/, '')); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function LeadDetail() {
  const { id } = useParams()
  const l = LEADS.find(x => String(x.id) === id)
  const [tab, setTab] = useState('discussion')
  if (!l) return <NotFound what="Lead" />
  const sameDay = EVENTS.filter(e => e.date === isoOf(l.date))
  const dateLabel = new Date(isoOf(l.date) + 'T12:00:00').toLocaleDateString('en-US')
  return (
    <div>
      <div className="border-b border-line px-[15px] pt-[12px] pb-[2px]">
        <h1 className="text-[30px] leading-[33px]">{l.first} {l.last}</h1>
        <p className="mt-[6px] text-[16px] text-heading"><FontAwesomeIcon icon={faClock} className="mr-[4px]" />{l.date}{l.start && ` • ${l.start} – ${l.end}`}<FontAwesomeIcon icon={faLocationDot} className="mr-[4px] ml-[18px]" />{LOCATION}</p>
      </div>
      <DetailGrid
        main={<section className="mt-[10px] bg-white p-[10px] pb-[30px]">
          <InfoAlert className="py-[15px]">This lead can be converted to booking, event or contact.<div className="mt-[10px]"><Button><FontAwesomeIcon icon={faShareFromSquare} />Convert this Lead</Button></div></InfoAlert>
          <SectionHead className="border-0 px-0" right={<EditActions editTo={`/leads/${l.id}/edit`} actions={['Turn Down', 'Guest Portal', 'Add Task']} />}>Personal Details</SectionHead>
          <TwoCol className="pt-[10px]" left={<Fields rows={[['Name', `${l.first} ${l.last}`], ['Company', l.company ?? '']]} />} right={<Fields labelWidth={160} rows={[['Email', l.email], ['Email Opt-in?', 'No'], ['Phone', l.phone ?? '']]} />} />
          <SectionHead>Event Details</SectionHead>
          <TwoCol left={<Fields rows={[['Location', <><FontAwesomeIcon icon={faLocationDot} className="mr-[4px]" />{LOCATION}</>], ['When', <>{l.date}{l.start && <div><FontAwesomeIcon icon={faClock} className="mr-[4px]" />{l.start} — {l.end}</div>}</>], ['Event Style', EVENT_STYLE_LABEL[l.style]]]} />}
            right={<Fields labelWidth={160} rows={[['Contact Preference', l.preference], ['Number of People', l.guests ?? ''], ['Nature of Event', l.nature ?? '']]} />} />
          <SectionHead>Lead Details</SectionHead>
          <TwoCol left={<Fields rows={[['Lead Form', l.form], ['Submitted', l.submitted], ['Owner', l.owner]]} />} right={<Fields labelWidth={160} rows={[['Internal?', 'No'], ['Source', l.source], ['Referred By', l.referredBy ?? '']]} />} />
          {l.info && <div className="px-[15px]"><Fields rows={[['Additional Information', <span className="leading-[28px]">{l.info}</span>]]} /></div>}
          <div className="mt-[30px]">
            <PillTabs value={tab} onChange={setTab} tabs={[{ key: 'discussion', label: 'Discussion', count: l.comments }, { key: 'tasks', label: 'Tasks', count: 0 }, { key: 'notes', label: 'Notes', count: l.notes }, { key: 'log', label: 'Log' }]} />
            {tab === 'discussion' && <DiscussionTab newLabel="New Guest Message" />}
            {tab === 'tasks' && <TasksTab />}
            {tab === 'notes' && <NotesTab notes={NOTES.slice(0, l.notes)} />}
            {tab === 'log' && <LogTab />}
          </div>
        </section>}
        side={<>
          <AttachedFiles />
          <section className="mt-[40px] border-t border-line bg-white p-[10px]">
            <h2 className="border-b border-line px-[5px] pt-[10px] pb-[12px] text-[20px] leading-[22px]">Events for {dateLabel}</h2>
            <div className="space-y-[2px] pt-[10px]">
              {sameDay.length === 0 && <p className="text-[14px]">No events on this date.</p>}
              {sameDay.map(e => (
                <Link key={e.id} to={`/events/${e.id}`} className="block p-[4px_5px] text-[11px] leading-[18px] text-white hover:no-underline" style={{ background: STATUS_COLOR[e.status] }}>
                  <div className="flex justify-between font-bold"><span>{e.name}</span><span className="font-normal"><FontAwesomeIcon icon={faClock} className="mr-[3px]" />{e.start}</span></div>
                  <div>{e.room}</div>
                  {e.guests && <div>{e.guests} expected</div>}
                </Link>
              ))}
            </div>
          </section>
        </>}
      />
    </div>
  )
}

/* ---------- Contact ---------- */
function GearMenu({ items, editTo }: { items: string[]; editTo?: string }) {
  const nav = useNavigate()
  return (
    <div className="flex gap-[5px]">
      <Button onClick={() => editTo && nav(editTo)}><FontAwesomeIcon icon={faPen} className="text-[12px]" />Edit</Button>
      <Dropdown align="right" trigger={() => <Button><FontAwesomeIcon icon={faGear} /><FontAwesomeIcon icon={faCaretDown} className="text-[11px]" /></Button>}>
        {items.map(i => <MenuItem key={i}>{i}</MenuItem>)}
      </Dropdown>
    </div>
  )
}

function RelatedTabs({ tabs, contactIds }: { tabs: string[]; contactIds: number[] }) {
  const evs = EVENTS.filter(e => contactIds.includes(e.contactId))
  const bks = BOOKINGS.filter(b => contactIds.includes(b.contactId))
  const counts: Record<string, number | undefined> = { Events: evs.length, Bookings: bks.length, Contacts: contactIds.length }
  const [tab, setTab] = useState(tabs[0])
  return (
    <div className="mt-[25px]">
      <PillTabs value={tab} onChange={setTab} tabs={tabs.map(t => ({ key: t, label: t, count: counts[t] }))} />
      <div className="bg-white">
        {(tab === 'Events' || tab === 'Bookings') && <div className="flex justify-end p-[15px] pb-0"><Button size="sm">View Report</Button></div>}
        {tab === 'Events' && <div className="p-[10px]"><EventsTable rows={evs} /></div>}
        {tab === 'Bookings' && (
          <table className="m-[10px] w-[calc(100%-20px)] border-collapse">
            <thead><tr><th className={cx(thCls, 'w-[66px]')} /><th className={thCls}>Name</th><th className={thCls}>When</th><th className={thCls}>Actual</th></tr></thead>
            <tbody>{bks.map(b => <tr key={b.id} className="border-t border-line bg-[#f9f9f9]"><td className="p-2"><StatusLetter status={b.status} /></td><td className="p-2"><Link to={`/bookings/${b.id}`} className="font-medium text-heading">{b.name}</Link></td><td className="p-2 text-[14px]">{longDate(b.date)}</td><td className="p-2 text-[14px]">{money(b.actual)}</td></tr>)}</tbody>
          </table>
        )}
        {tab === 'Contacts' && <div className="grid grid-cols-2 gap-[15px] p-[15px]">{contactIds.map(id => <ContactCard key={id} id={id} />)}</div>}
        {tab === 'Discussion' && <DiscussionTab newLabel="New Guest Message" />}
        {tab === 'Tasks' && <TasksTab />}
        {tab === 'Notes' && <NotesTab notes={[]} />}
        {tab === 'Log' && <LogTab />}
      </div>
    </div>
  )
}

export function ContactDetail() {
  const { id } = useParams()
  const c = CONTACTS.find(x => String(x.id) === id)
  if (!c) return <NotFound what="Contact" />
  const acc = accountById(c.accountId)
  const name = `${c.first} ${c.last}`
  return (
    <div>
      <h1 className="flex items-center gap-[6px] px-[15px] pt-[8px] pb-[30px] text-[30px] leading-[33px]"><Avatar initials={initials(name)} size={50} fontSize={20} />{name}</h1>
      <DetailGrid
        main={<>
          <section className="border-t border-line bg-white p-[10px] pb-[20px]">
            <SectionHead className="border-0 px-0 pt-[5px]" right={<GearMenu items={['Add Task', 'Delete']} editTo={`/contacts/${c.id}/edit`} />}>Contact Details</SectionHead>
            <TwoCol className="pt-[10px]" left={<Fields labelWidth={160} rows={[['Name', name], ['Account', <Link to={`/accounts/${acc?.id}`} className="text-body">{acc?.name}</Link>], ['Sources', <><span className="mr-[4px] rounded-[2px] bg-rv-chip px-[4px] text-[10px] font-bold text-rv-chip-text">L</span>{name}<Chip tone="mint">{c.source}</Chip></>], ['Main', c.phone]]} />}
              right={<Fields labelWidth={140} rows={[['Email', <a href="#">{c.email}</a>], ['Email Opt-in?', 'No'], ['Owner', c.owner]]} />} />
          </section>
          <RelatedTabs tabs={['Events', 'Bookings', 'Discussion', 'Tasks', 'Notes', 'Log']} contactIds={[c.id]} />
        </>}
        side={<AttachedFiles upload={false} />}
      />
      <span className="hidden">{eventsForContact(c.id).length}{shortDate('2026-12-08')}</span>
    </div>
  )
}

/* ---------- Account ---------- */
export function AccountDetail() {
  const { id } = useParams()
  const a = ACCOUNTS.find(x => String(x.id) === id)
  if (!a) return <NotFound what="Account" />
  const primary = contactById(a.contactIds[0])
  const evCount = EVENTS.filter(e => a.contactIds.includes(e.contactId)).length
  return (
    <div>
      <div className="border-b border-line px-[15px] pt-[12px] pb-[14px]">
        <h1 className="text-[30px] leading-[33px]">{a.name}</h1>
        {primary && (
          <p className="mt-[6px] flex gap-[18px] text-[16px]">
            <Link to={`/contacts/${primary.id}`}><FontAwesomeIcon icon={faStar} className="mr-[4px] text-heading" />{primary.first} {primary.last}</Link>
            <a href="#"><FontAwesomeIcon icon={faEnvelopeSolid} className="mr-[4px] text-heading" />{primary.email}</a>
            <a href="#"><FontAwesomeIcon icon={faPhone} className="mr-[4px] text-heading" />{primary.phone}</a>
          </p>
        )}
      </div>
      <DetailGrid
        main={<>
          <section className="mt-[10px] border-t border-line bg-white pb-[20px]">
            <SectionHead className="px-[10px]" right={<GearMenu items={['Add Task', 'Merge', 'Delete']} editTo={`/accounts/${a.id}/edit`} />}>Account Details</SectionHead>
            <TwoCol className="pt-[10px]" left={<Fields labelWidth={160} rows={[['Name', a.name], ['Market Segment', a.segment ?? ''], ['Sources', primary ? <><span className="mr-[4px] rounded-[2px] bg-rv-chip px-[4px] text-[10px] font-bold text-rv-chip-text">L</span><span className="text-[12px]">{primary.first} {primary.last}</span></> : '']]} />}
              right={<Fields labelWidth={160} rows={[['Website', a.website ?? ''], ['Owner', a.owner], ['# Primary Events', evCount], ['YTD Revenue', money(a.ytd)], ['All Time Revenue', money(a.allTime)], ['Forecasted Revenue', money(a.forecast)]]} />} />
          </section>
          <RelatedTabs tabs={['Events', 'Bookings', 'Contacts', 'Notes', 'Tasks', 'Log']} contactIds={a.contactIds} />
        </>}
        side={<AttachedFiles upload={false} />}
      />
    </div>
  )
}
