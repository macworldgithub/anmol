import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faLock, faLocationDot, faBuilding, faPaperclip, faCheck, faBoxArchive, faShare, faXmark, faEllipsis,
  faGear, faCaretDown, faEye, faPen, faUser, faStar, faPhone, faEnvelope as faEnvelopeSolid, faPlus, faCircleQuestion,
} from '@fortawesome/free-solid-svg-icons'
import { faClock, faCalendar, faEnvelope, faLightbulb, faFilePdf as faFilePdfRegular } from '@fortawesome/free-regular-svg-icons'
import { Avatar, Button, Dropdown, MenuItem, StatusBadge, StatusLetter, STATUS_COLOR, type Status } from '../components/ui'
import {
  AttachedFiles, Chip, EditActions, EventsTable, NameHover, Pager, usePaged, Fields, InfoAlert, PillTabs, SectionHead, TwoCol, cx, eventsForContact, thCls,
} from '../components/kit'
import { DiscussionGrid } from './Discussions'
import {
  ACCOUNTS, BOOKINGS, CONTACTS, EVENTS, EVENT_STYLE_LABEL, LEADS, LOCATION,
  accountById, contactById, type EventRow, initials, longDate, money, shortDate,
} from '../data/seed'
import { BRAND } from '../brand'
import { ApiError, del, post } from '../api/client'
import { MenuSelections } from './EventMenu'
import { customField, fmt12, fmtShortStamp, lookups, me, parseDate, parseMoney, refresh, refreshEvent } from '../api/store'
import { LAID_OUT_EVENT_CFS } from '../data/options'
import { DateInput } from '../components/pickers'
import { LeadActionDialog, type LeadDialog } from './leadActions'
import {
  fmtSlash, fmtStamp, toDiscussionRow, useApi,
  type ApiActivity, type ApiDiscussion, type ApiDocument, type ApiNote, type ApiPayment, type ApiPayments, type ApiTaskRow, type Subject,
} from '../api/related'

/* ---------- shared tab bodies (loaded from the API for the record `on`) ---------- */
type On = { kind: Subject; id: number }
const areaCls = 'w-full rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] py-[6px] text-[14px] text-body outline-none focus:border-primary'

/** Small inline editor that opens under a tab's Add button. */
function InlineAdd({ label, onSave, onClose, fields }: {
  label: string; onClose: () => void; onSave: (v: Record<string, string>) => Promise<unknown>
  fields: { name: string; label: string; type?: 'text' | 'textarea' | 'date' | 'select'; options?: string[] }[]
}) {
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const v = Object.fromEntries(Array.from(new FormData(e.currentTarget).entries()).map(([k, x]) => [k, String(x)]))
    setBusy(true); setErr('')
    try { await onSave(v); onClose() } catch (x) {
      setErr(x instanceof ApiError && Object.keys(x.fields).length ? Object.entries(x.fields).map(([k, m]) => `${k.replace(/_/g, ' ')} ${m}`).join('; ') : x instanceof Error ? x.message : String(x))
    } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="mb-[15px] border border-line bg-[#f9f9f9] p-[10px]" aria-label={label}>
      {err && <p role="alert" className="mb-[8px] text-[13px] text-[#a94442]">{err}</p>}
      {fields.map(f => (
        <label key={f.name} className="mb-[8px] block text-[13px] font-bold text-heading">{f.label}
          {f.type === 'textarea' ? <textarea name={f.name} rows={3} className={cx(areaCls, 'mt-[3px] block font-normal')} autoFocus />
            : f.type === 'select' ? <select name={f.name} className={cx(areaCls, 'mt-[3px] block h-[34px] font-normal')}>{f.options!.map(o => <option key={o}>{o}</option>)}</select>
            : <input name={f.name} type={f.type ?? 'text'} className={cx(areaCls, 'mt-[3px] block h-[34px] font-normal')} />}
        </label>
      ))}
      <div className="flex gap-[5px]"><Button size="sm" type="submit" disabled={busy}>Save</Button><Button size="sm" variant="white" className="border-line" type="button" onClick={onClose}>Cancel</Button></div>
    </form>
  )
}

/** Loads every list a record's tabs show, so the tab counts are right before a tab is opened. */
function useRelated(on: On | null) {
  const base = on ? `/${on.kind}/${on.id}` : null
  const money = on && (on.kind === 'events' || on.kind === 'bookings')
  const [notes, reloadNotes] = useApi<ApiNote[]>(base && `${base}/notes`)
  const [tasks, reloadTasks] = useApi<ApiTaskRow[]>(base && `${base}/tasks`)
  const [log, reloadLog] = useApi<ApiActivity[]>(base && `${base}/activities`)
  const [discussions, reloadDisc] = useApi<ApiDiscussion[]>(base && `${base}/discussions`)
  const [payments, reloadPay] = useApi<ApiPayments>(money ? `${base}/payments?include_deleted=true` : null)
  const [docs, reloadDocs] = useApi<ApiDocument[]>(on?.kind === 'events' ? `${base}/documents` : null)
  return {
    on, notes, tasks, log, discussions, payments, docs,
    reload: { notes: () => { reloadNotes(); reloadLog() }, tasks: reloadTasks, discussions: () => { reloadDisc(); reloadLog() }, payments: () => { reloadPay(); reloadLog() }, docs: () => { reloadDocs(); reloadLog() } },
  }
}
type Related = ReturnType<typeof useRelated>

function NotesTab({ rel }: { rel: Related }) {
  const [adding, setAdding] = useState(false)
  const notes = rel.notes ?? []
  return (
    <div className="p-[15px]">
      <div className="mb-[15px] flex justify-end"><Button size="sm" onClick={() => setAdding(true)}><FontAwesomeIcon icon={faPlus} />Add a Note</Button></div>
      {adding && <InlineAdd label="New note" fields={[{ name: 'body', label: 'Note', type: 'textarea' }]} onClose={() => setAdding(false)}
        onSave={v => post(`/${rel.on!.kind}/${rel.on!.id}/notes`, { body: v.body }).then(rel.reload.notes)} />}
      {rel.notes && notes.length === 0 && <p className="text-[14px]">No Notes</p>}
      {notes.map(n => (
        <div key={n.id} className="group flex gap-[10px] border-b border-line py-[12px]">
          <Avatar initials={initials(n.author?.name ?? '')} />
          <div className="flex-1"><div className="text-[14px] font-semibold text-heading">{n.author?.name} <small className="ml-[6px] font-normal text-muted">{fmtStamp(n.created_at)}</small></div><p className="mt-[4px] text-[14px] whitespace-pre-line">{n.body}</p></div>
          <button aria-label="Delete note" className="invisible cursor-pointer self-start text-[12px] text-muted group-hover:visible" onClick={() => { if (confirm('Delete this note?')) void del(`/notes/${n.id}`).then(rel.reload.notes) }}><FontAwesomeIcon icon={faXmark} /></button>
        </div>
      ))}
    </div>
  )
}

function LogTab({ rel }: { rel: Related }) {
  const [all, setAll] = useState(false)
  const log = rel.log ?? []
  return (
    <div className="p-[15px]">
      {rel.log && log.length === 0 && <p className="text-[14px]">No activity yet</p>}
      {(all ? log : log.slice(0, 20)).map(a => (
        <div key={a.id} className="border-b border-line py-[10px] text-[14px]"><strong className="text-heading">{a.actor_name}</strong> {a.summary}<small className="block text-muted">{fmtStamp(a.created_at)}</small></div>
      ))}
      <div className="mt-[15px]"><Button variant="white" size="sm" className="border-line" onClick={() => setAll(true)}>See All Activities</Button></div>
    </div>
  )
}

function TasksTab({ rel, startAdding = false }: { rel: Related; startAdding?: boolean }) {
  const [adding, setAdding] = useState(startAdding)
  const tasks = rel.tasks ?? []
  const save = (v: Record<string, string>) => post('/tasks', {
    body: v.body, due_date: parseDate(v.due_date), priority: v.priority, assigned_to: me?.id ?? null,
    subject_type: rel.on!.kind.replace(/s$/, ''), subject_id: rel.on!.id,
  }).then(() => { rel.reload.tasks(); void refresh() })
  return (
    <div className="p-[15px]">
      <div className="mb-[10px] flex justify-end"><Button size="sm" onClick={() => setAdding(true)}><FontAwesomeIcon icon={faCheck} />Add Task</Button></div>
      {adding && <InlineAdd label="New task" onClose={() => setAdding(false)} onSave={save} fields={[
        { name: 'body', label: 'Task', type: 'textarea' }, { name: 'due_date', label: 'Due Date', type: 'date' }, { name: 'priority', label: 'Priority', type: 'select', options: ['Medium', 'High', 'Low'] },
      ]} />}
      {tasks.length === 0 ? <p className="text-[14px]">No Tasks</p> : tasks.map(t => (
        <div key={t.id} className="flex items-center gap-[10px] border-b border-line py-[8px] text-[14px]">
          <input type="checkbox" aria-label="Complete" checked={!!t.completed_at} onChange={() => void post(`/tasks/${t.id}/${t.completed_at ? 'reopen' : 'complete'}`).then(rel.reload.tasks)} />
          <span className={cx('flex-1', t.completed_at && 'text-muted line-through')}>{t.body}</span>
          <span className={cx('text-[12px]', t.overdue ? 'text-[#ed5565]' : 'text-muted')}>{fmtSlash(t.due_date)}</span>
          <span className="w-[140px] max-w-[30%] text-[12px]">{t.assignee?.name}</span>
        </div>
      ))}
    </div>
  )
}

function ContactCard({ id }: { id: number }) {
  const c = contactById(id)
  if (!c) return null
  return (
    <div className="flex min-w-0 gap-[4px]">
      <Avatar initials={initials(`${c.first} ${c.last}`)} />
      <div className="min-w-0 text-[14px] leading-[20px] [overflow-wrap:anywhere]">
        <NameHover kind="contact" id={c.id} className="block">{c.first} {c.last}</NameHover>
        <a href="#" className="block">{c.phone}</a>
        <a href="#" className="block">{c.email}</a>
      </div>
    </div>
  )
}

const PAY_COLS = [327, 100, 75, 142, 125, 137, 182]

function PaymentsTab({ rel }: { rel: Related }) {
  const [sub, setSub] = useState('payments')
  const [adding, setAdding] = useState(false)
  const [showDeleted, setShowDeleted] = useState(false)
  const p = rel.payments
  const total = p ? p.grand_total / 100 : 0
  const list = (p?.payments ?? []).filter(x => showDeleted || !x.deleted_at)
  const gear = (pay?: ApiPayment) => (
    <Dropdown align="right" trigger={() => <Button variant="white" size="sm" className="h-[30px] w-[45px] justify-center border-line px-0"><FontAwesomeIcon icon={faGear} className="text-[12px]" /><FontAwesomeIcon icon={faCaretDown} className="text-[10px]" /></Button>}>
      {pay && !pay.deleted_at ? <MenuItem onClick={() => { if (confirm('Delete this payment?')) void del(`/payments/${pay.id}`).then(rel.reload.payments) }}>Delete</MenuItem> : <MenuItem onClick={() => setAdding(true)}>Add a Payment</MenuItem>}
    </Dropdown>
  )
  const save = (v: Record<string, string>) => post(`/${rel.on!.kind}/${rel.on!.id}/payments`, {
    amount: parseMoney(v.amount), payment_method: v.payment_method, paid_on: parseDate(v.paid_on), description: v.description || 'Payment', reference: '',
  }).then(rel.reload.payments)
  return (
    <div className="p-[10px] pt-[15px]">
      <div className="flex flex-wrap border-b border-line">
        {[['payments', 'Payments'], ['cards', 'Credit Cards', 0], ['banks', 'Bank Accounts', 0]].map(([k, l, n]) => (
          <button key={k} onClick={() => setSub(k as string)} className={cx('mb-[-1px] flex cursor-pointer items-center gap-[4px] rounded-t-[4px] border px-[12px] py-[10px] text-[14px] font-semibold whitespace-nowrap sm:px-[25px]', sub === k ? 'border-line border-b-[#f6f6f6] bg-[#f6f6f6] text-heading' : 'border-transparent')}>
            {l}{n !== undefined && <span className="rounded-full bg-primary px-[6px] text-[10px] leading-[16px] text-white">{n}</span>}
          </button>
        ))}
      </div>
      {sub === 'payments' ? (
        <div className="mt-[10px] border border-line">
          <div className="flex min-h-[51px] items-center justify-between gap-[10px] bg-[#f6f6f6] px-[10px] py-[6px]">
            <h3 className="min-w-0 text-[17px]"><FontAwesomeIcon icon={faFilePdfRegular} className="mr-[6px]" />{BRAND.name} Template: 42436568 — <strong>{money(total)}</strong> <FontAwesomeIcon icon={faEye} className="text-[14px]" /></h3>
            {gear()}
          </div>
          {/* The reference's column widths (px, in its 1238px table) in a box at least 1200px wide; in a narrower box the
              same shares of the row, and under 760px the table scrolls sideways */}
          <div className="@container overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed text-[14px]">
            <colgroup>{PAY_COLS.map((w, i) => <col key={i} className="w-[var(--pc)] @min-[1200px]:w-[var(--px)]" style={{ '--pc': `${(w / 1238 * 100).toFixed(2)}%`, '--px': `${w}px` } as CSSProperties} />)}<col /></colgroup>
            <thead><tr className="h-[32px] text-[12px] font-bold text-[#777] uppercase">{['', 'Amount', 'Due', 'Paid', 'Status', 'Method', 'ID', ''].map((h, i) => <th key={i} className={cx('border-y border-line px-[10px]', i === 1 ? 'pr-[16px] text-right' : i === 3 ? 'text-center' : 'text-left')}>{h}</th>)}</tr></thead>
            <tbody>
              <tr className="h-[35px] border-b border-[#dcebd5] bg-[#ebf5e6] font-bold text-black"><td className="px-[10px]">Grand Total</td><td className="px-[10px] text-right">{money(total)}</td><td colSpan={6} /></tr>
              {list.map(x => (
                <tr key={x.id} className={cx('h-[39px] border-b border-black bg-[#ebf5e6]', x.deleted_at && 'text-muted line-through')}>
                  <td className="px-[10px]">{x.description === 'Deposit' ? 'Deposit amount' : x.description}</td><td className="px-[10px] text-right">-{money(x.amount / 100)}</td><td /><td className="px-[10px] text-center">{fmtSlash(x.paid_on)}</td>
                  <td className="px-[10px]"><span className="rounded-[2px] bg-[#8a9a5b] px-[6px] py-[2px] text-[10px] font-bold text-white">{x.deleted_at ? 'Deleted' : x.status}</span></td>
                  <td className="px-[10px]">{x.payment_method}</td><td className="px-[10px]">{39685065 + x.id} <FontAwesomeIcon icon={faEye} /></td>
                  <td className="px-[10px]">{gear(x)}</td>
                </tr>
              ))}
              <tr className="h-[29px]"><td className="px-[10px] text-black italic">Total Outstanding</td><td className="px-[10px] text-right font-bold text-black">{money(p ? p.total_outstanding / 100 : 0)}</td><td colSpan={6} /></tr>
            </tbody>
          </table>
          </div>
          <div className="p-[10px]">
            {adding && <InlineAdd label="New payment" onClose={() => setAdding(false)} onSave={save} fields={[
              { name: 'amount', label: 'Amount' }, { name: 'payment_method', label: 'Method', type: 'select', options: ['Cash', 'Check', 'Credit Card', 'Bank Transfer', 'Other'] },
              { name: 'paid_on', label: 'Paid On', type: 'date' }, { name: 'description', label: 'Description' },
            ]} />}
            <Button size="sm" className="h-[31px] px-[10px]" onClick={() => setAdding(true)}>Add a Payment</Button>
          </div>
        </div>
      ) : <p className="p-[15px] text-[14px]">No saved {sub === 'cards' ? 'credit cards' : 'bank accounts'}.</p>}
      <div className="mt-[30px] text-right text-[12px]"><a href="#" onClick={e => { e.preventDefault(); setShowDeleted(s => !s) }}>{showDeleted ? 'Hide deleted payments' : 'Show deleted payments'}</a><div className="mt-[4px] text-[11px]"><FontAwesomeIcon icon={faEye} /> Indicates viewable by customers</div></div>
    </div>
  )
}

function DocsTab({ rel, total, due }: { rel: Related; total: number; due: number }) {
  const docs = rel.docs ?? []
  const add = (name: string) => void post(`/events/${rel.on!.id}/documents`, { name }).then(rel.reload.docs)
  return (
    <div className="p-[10px]">
      <div className="mb-[20px] flex justify-end gap-[5px]">
        <Button size="sm" onClick={() => window.print()}><FontAwesomeIcon icon={faPaperclip} />Print</Button>
        <Dropdown align="right" trigger={() => <Button size="sm">Add a document to this event<FontAwesomeIcon icon={faCaretDown} /></Button>}>
          {['Agreement', 'Event Order', 'Invoice', 'Kitchen Sheet', 'Proposal'].map(d => <MenuItem key={d} onClick={() => add(d)}>{d}</MenuItem>)}
        </Dropdown>
      </div>
      <div className="border border-line">
        <div className="flex items-start justify-between gap-[10px] px-[10px] py-[10px]">
          <div className="min-w-0"><h3 className="text-[18px] text-primary">{BRAND.name} Template: 42436568</h3><small className="text-[11px] text-heading">Grand Total: {money(total)}&nbsp;&nbsp;&nbsp; Amount Due: {money(due)}</small></div>
          <Button size="sm" disabled title={`Template options are not part of ${BRAND.name} yet`}><FontAwesomeIcon icon={faGear} /><FontAwesomeIcon icon={faCaretDown} /></Button>
        </div>
        {docs.map(d => (
          <div key={d.id} className="flex flex-wrap items-center justify-between gap-[8px] border-t border-line bg-[#f9f9f9] px-[10px] py-[10px]">
            <div className="flex flex-wrap items-center gap-[4px]">
              <FontAwesomeIcon icon={faFilePdfRegular} className="text-primary" />
              <span className="text-[17px] text-heading">{d.name}</span>
              <span className="cursor-default text-[14px] text-muted" title={`PDF copies of documents are not part of ${BRAND.name} yet; use Print`}><FontAwesomeIcon icon={faPaperclip} /> PDF</span>
              {d.signed && <Chip tone="teal"><FontAwesomeIcon icon={faCheck} />Signed</Chip>}
              {d.versions > 0 && <Chip tone="teal"><FontAwesomeIcon icon={faBoxArchive} />{d.versions} Version</Chip>}
            </div>
            <div className="ml-auto flex gap-[5px]">
              {DOC_SHAREABLE.has(d.name) && <Button variant="white" size="sm" className="border-line" onClick={() => void post(`/documents/${d.id}/share`).then(rel.reload.docs)}>{d.shared ? <><FontAwesomeIcon icon={faXmark} />Unshare</> : <><FontAwesomeIcon icon={faShare} />Share</>}</Button>}
              <Button variant="white" size="sm" className="border-line" disabled title={`Emailing a document link is not part of ${BRAND.name} yet`}><FontAwesomeIcon icon={faEnvelope} />Link</Button>
              <Dropdown align="right" trigger={() => <Button variant="white" size="sm" className="border-line"><FontAwesomeIcon icon={faEllipsis} /></Button>}>
                <MenuItem onClick={() => { if (confirm(`Delete ${d.name}?`)) void del(`/documents/${d.id}`).then(rel.reload.docs) }}>Delete</MenuItem>
              </Dropdown>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
/** Customer-facing documents get a Share button; internal sheets do not (as on the reference event). */
const DOC_SHAREABLE = new Set(['Agreement', 'Event Order', 'Invoice', 'Proposal'])

function DiscussionTab({ rel, newLabel, startAdding = false }: { rel: Related; newLabel: string; startAdding?: boolean }) {
  const [seg, setSeg] = useState('guest')
  const [adding, setAdding] = useState(startAdding)
  const opts = [['guest', 'Guest'], ['staff', 'Staff'], ['pending', 'Pending'], ['drafts', 'Drafts']]
  const all = rel.discussions ?? []
  const rows = all.filter(d => seg === 'pending' ? d.state === 'pending' : seg === 'drafts' ? d.state === 'draft' : d.state === 'sent' && d.audience === seg).map(d => toDiscussionRow(d))
  const save = (v: Record<string, string>) => post('/discussions', {
    subject: v.subject, body: v.body, audience: seg === 'staff' ? 'staff' : 'guest', subject_type: rel.on!.kind.replace(/s$/, ''), subject_id: rel.on!.id,
  }).then(rel.reload.discussions)
  return (
    <div className="p-[10px] pr-[5px]">
      <div className="mb-[10px] flex flex-wrap items-center justify-between gap-[10px]">
        <div className="flex items-center gap-[14px]">
          <div className="inline-flex">
            {opts.map(([k, l], i) => (
              <button key={k} onClick={() => setSeg(k)} className={cx('h-[30px] cursor-pointer border border-line-input px-[7px] text-[14px] leading-[20px]', i > 0 && '-ml-px', i === 0 && 'rounded-l-[3px]', i === opts.length - 1 && 'rounded-r-[3px]', seg === k ? 'border-primary bg-primary text-white' : 'bg-white text-body')}>{l}</button>
            ))}
          </div>
          <button aria-label="AI assistant" className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full border-[3px] border-[#16154b] bg-white text-[16px] text-primary"><FontAwesomeIcon icon={faLightbulb} /></button>
        </div>
        <Button className="h-[28px] px-[10px] py-0 text-[14px]" onClick={() => setAdding(true)}><FontAwesomeIcon icon={faPlus} />{seg === 'staff' ? 'New Staff Message' : newLabel}</Button>
      </div>
      {adding && <InlineAdd label="New message" onClose={() => setAdding(false)} onSave={save} fields={[{ name: 'subject', label: 'Subject' }, { name: 'body', label: 'Message', type: 'textarea' }]} />}
      <DiscussionGrid compact rows={rows} onChanged={rel.reload.discussions} />
    </div>
  )
}

/** Stored custom field value of an event as the detail page shows it ('6:00 PM', '1/5/2027', 'Buffet, Platted'). */
function cfv(e: EventRow, label: string): string {
  const v = e.cf?.[label], c = customField('event', label)
  if (Array.isArray(v)) return v.join(', ')
  if (typeof v !== 'string' || !v) return ''
  return c?.field_type === 'time' ? fmt12(v).toUpperCase() : c?.field_type === 'date' ? fmtSlash(v) : v
}

/** A detail row only when the record has a value (Tripleseat leaves empty optional fields out). */
const opt = (label: string, v?: string): [string, ReactNode][] => (v ? [[label, v]] : [])

const DetailGrid = ({ main, side }: { main: ReactNode; side: ReactNode }) => (
  // The side column (files, ads) sits beside the record when the page is at least 1000px wide, else under it.
  <div className="@container px-[15px] pb-[40px]">
    <div className="grid grid-cols-1 gap-x-[30px] @min-[1000px]:grid-cols-[minmax(0,1fr)_clamp(260px,30%,392px)]"><div className="min-w-0">{main}</div><div className="min-w-0">{side}</div></div>
  </div>
)

const Help = () => <FontAwesomeIcon icon={faCircleQuestion} className="ml-[1px] text-[14px] text-[#444]" />

function NotFound({ what }: { what: string }) {
  return <div className="p-[30px] text-[14px]">{what} not found. <Link to="/">Back to Dashboard</Link></div>
}

/** Lead an event was converted from: "L" chip + the lead's name, linked to the lead. */
function LeadName({ id }: { id: number }) {
  const [lead] = useApi<{ first_name: string; last_name: string }>(`/leads/${id}`)
  return <Link to={`/leads/${id}`}><span className="mr-[4px] rounded-[2px] bg-rv-chip px-[4px] text-[10px] font-bold text-rv-chip-text">L</span>{lead ? `${lead.first_name} ${lead.last_name}`.trim() : `Lead #${id}`}</Link>
}

const STATUS_OF: Record<string, Status> = { Pending: 'pending', Prospect: 'prospect', Tentative: 'tentative', Definite: 'definite', Closed: 'closed', Lost: 'lost', Waitlist: 'waitlist', 'Wait List': 'waitlist' }

/** Status history under "Status", as Tripleseat lists it: newest first ("Prospect to Tentative on 11/29/2026 at 4:16 pm
 *  by …"), ending with the status the event started with. Built from the event's log. */
function StatusHistory({ log, now }: { log: ApiActivity[] | null; now: Status }) {
  if (!log) return <div className="mt-[6px] text-[13px] text-muted">Loading…</div>
  const at = (iso: string) => { const [d, t, ap] = fmtShortStamp(iso).split(' '); return <> on <strong>{d}</strong> at <strong>{t} {ap}</strong></> }
  const sorted = [...log].sort((a, b) => b.created_at.localeCompare(a.created_at))
  const changes = sorted.flatMap(a => {
    const m = a.action === 'status_changed' ? /from (.+) to (.+)$/.exec(a.summary) : null
    const from = m ? STATUS_OF[m[1]] : undefined, to = m ? STATUS_OF[m[2]] : undefined
    return from && to ? [{ a, from, to }] : []
  })
  const start = sorted.findLast(a => a.action === 'created' || a.action === 'copied')
  const first: Status = changes.length ? changes[changes.length - 1].from : now
  const badge = (s: Status) => <StatusBadge status={s} className="mx-[2px]" />
  return (
    <div className="mt-[6px] space-y-[4px] text-[12px] text-[#777]" aria-label="Status history">
      {changes.map(({ a, from, to }) => <div key={a.id}>{badge(from)} to {badge(to)}{at(a.created_at)} by {a.actor_name}</div>)}
      <div>{badge(first)}{start && <>{at(start.created_at)} by {start.actor_name}</>}</div>
    </div>
  )
}

type EventDialog = { kind: 'copy'; sameBooking: boolean } | { kind: 'delete' }

/** The event page's Copy / Copy this Event to this Booking / Delete windows. */
function EventActionDialog({ e, what, onClose }: { e: EventRow; what: EventDialog; onClose: () => void }) {
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const booking = BOOKINGS.find(b => b.id === e.bookingId)
  const title = what.kind === 'delete' ? 'Delete Event' : what.sameBooking ? 'Copy this Event to this Booking' : 'Copy Event'
  const submit = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const date = parseDate(String(new FormData(ev.currentTarget).get('event_date') ?? ''))
    setBusy(true); setErr('')
    try {
      if (what.kind === 'delete') {
        await del(`/events/${e.id}`)
        await refresh(); nav('/events')
        return
      }
      if (!date) { setErr('Event Date is invalid'); setBusy(false); return }
      const copy = await post<{ id: number }>(`/events/${e.id}/copy`, { event_date: date, same_booking: what.sameBooking })
      await refresh(); nav(`/events/${copy.id}`); onClose()
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x)); setBusy(false)
    }
  }
  return (
    <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-black/30 px-[12px] pt-[min(120px,12vh)] pb-[20px]" onClick={() => !busy && onClose()}>
      <form role="dialog" aria-label={title} onSubmit={submit} onClick={x => x.stopPropagation()} className="w-[480px] max-w-full rounded-[3px] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.25)]">
        <header className="flex items-center justify-between border-b border-line px-[15px] py-[12px]">
          <h2 className="text-[18px] leading-[22px]">{title}</h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="cursor-pointer text-[16px] text-icon"><FontAwesomeIcon icon={faXmark} /></button>
        </header>
        <div className="space-y-[10px] px-[15px] py-[14px] text-[14px]">
          {what.kind === 'delete' ? <>
            <p>Are you sure you want to delete <b>{e.name}</b>?</p>
            <p className="text-muted">It is removed from the event lists, the calendar and its booking. It is not removed from Tripleseat.</p>
          </> : <>
            <p>Makes a new event named <b>Copy of {e.name}</b> with the same details, contact, areas, financials, custom fields and Style of Service. Its status starts as Prospect.</p>
            <div className="flex items-center gap-[10px]"><span className="w-[90px] font-bold text-heading">Event Date</span>
              <DateInput name="event_date" defaultValue={`${+e.date.slice(5, 7)}/${+e.date.slice(8, 10)}/${e.date.slice(0, 4)}`} width={200} /></div>
            <p className="text-muted">{what.sameBooking ? <>The copy is added to the booking <b>{booking?.name ?? e.name}</b>.</> : 'A new booking is made for the copy.'}</p>
          </>}
          {err && <p role="alert" className="text-[#a94442]">{err}</p>}
        </div>
        <footer className="flex justify-end gap-[8px] border-t border-line p-[12px]">
          <Button type="button" variant="white" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy} className={what.kind === 'delete' ? 'border-[#d43f3a] bg-[#d9534f]' : undefined}>{busy ? 'Working…' : what.kind === 'delete' ? 'Delete' : 'Copy'}</Button>
        </footer>
      </form>
    </div>
  )
}

const NO_BOOKING = { 'Add new Event to this Booking': 'This event has no booking', 'Copy this Event to this Booking': 'This event has no booking' }
const NOT_IN_EVENTDESK = {
  'Show on public calendar': 'EventDesk has no public calendar yet',
  'Guest Portal': 'The Guest Portal is not part of EventDesk yet',
  'Guest Portal Links': 'The Guest Portal is not part of EventDesk yet',
}

/* ---------- Event ---------- */
export function EventDetail() {
  const { id } = useParams()
  const e = EVENTS.find(x => String(x.id) === id)
  const nav = useNavigate()
  const [tab, setTab] = useState('details')
  const [startAdding, setStartAdding] = useState(false)
  const [history, setHistory] = useState(false)
  const [dialog, setDialog] = useState<EventDialog | null>(null)
  const rel = useRelated(e ? { kind: 'events', id: e.id } : null)
  // The menu and the payments set the event's money on the server: show what it worked out
  const [, setMoneyTick] = useState(0)
  const reloadMoney = () => { if (e) void refreshEvent(e.id).then(() => setMoneyTick(n => n + 1)).catch(() => {}) }
  const paidNow = rel.payments?.paid
  useEffect(() => { if (paidNow !== undefined && e?.moneyLocked) reloadMoney() }, [paidNow])
  if (!e) return <NotFound what="Event" />
  const openTab = (t: string, adding = false) => { setTab(t); setStartAdding(adding) }
  const onAction = (a: string) => {
    if (a === 'Share') openTab('discussion', true)
    else if (a === 'Add Task') openTab('tasks', true)
    else if (a === 'Copy') setDialog({ kind: 'copy', sameBooking: false })
    else if (a === 'Copy this Event to this Booking') setDialog({ kind: 'copy', sameBooking: true })
    else if (a === 'Add new Event to this Booking') nav(`/events/new?booking_id=${e.bookingId ?? ''}&start_date=${e.date}`)
    else if (a === 'Delete') setDialog({ kind: 'delete' })
  }
  // An event may have no contact yet (e.g. created through the API); show blanks instead of failing.
  const c = contactById(e.contactId)
  const acc = c ? accountById(c.accountId) : undefined
  const booking = BOOKINGS.find(b => b.id === e.bookingId)
  const locked = e.status === 'closed'
  const extraCfs = lookups.custom_fields.filter(c => c.record_type === 'event' && !LAID_OUT_EVENT_CFS.has(c.name))
  const paid = rel.payments ? rel.payments.paid / 100 : 0
  // Tripleseat's "Amount Due" line is the whole amount to pay (the Grand Total); "Paid" and "Remaining" follow it.
  // (The stored amount_due is what is left, as on Tripleseat's locked edit form.)
  const due = e.grandTotal || e.amountDue || 0

  return (
    <div>
      <div className="border-b border-line px-[15px] pt-[12px] pb-[2px]">
        <h1 className="flex items-center gap-[8px] text-[30px] leading-[33px]"><StatusBadge status={e.status} className="px-[8px] py-[7px]" />{e.name}</h1>
        <p className="mt-[6px] text-[15px] text-[#58595b] [&_svg]:text-[13px] [&_svg]:text-[#777]">
          <FontAwesomeIcon icon={faClock} className="mr-[4px]" />{longDate(e.date)} • {e.start}{e.end && ` – ${e.end}`}
          <FontAwesomeIcon icon={faLocationDot} className="mr-[4px] ml-[18px]" />{LOCATION} • {EVENT_STYLE_LABEL[e.style]}
        </p>
        {due - paid > 0.005 && <p className="mt-[4px] mb-[2px] inline-block border border-primary px-[5px] text-[15px] leading-[21px] text-primary">{money(due - paid)} in outstanding payments</p>}
        {locked && <p className="mt-[4px] mb-[2px] inline-block border border-heading px-[4px] text-[16px] text-heading"><FontAwesomeIcon icon={faLock} className="mr-[4px]" />This event is closed and is only editable by administrators.</p>}
      </div>
      <DetailGrid
        main={<>
          <section className="mt-[10px] bg-white p-[10px]">
            <div className="flex justify-end"><EditActions editTo={`/events/${e.id}/edit`} onAction={onAction} unavailable={e.bookingId ? NOT_IN_EVENTDESK : { ...NOT_IN_EVENTDESK, ...NO_BOOKING }}
              actions={['Share', 'Show on public calendar', 'Guest Portal', 'Guest Portal Links', 'Add Task', '-', 'Copy', '-', 'Booking Actions:', 'Add new Event to this Booking', 'Copy this Event to this Booking', '-', 'Delete']} /></div>
            <TwoCol leftWidth={471} className="pt-[12px] pb-[22px] @min-[600px]:pl-[50px]" left={<Fields labelWidth={110} rows={[
              ['Event Name', e.name],
              ['Booking', booking ? <Link to={`/bookings/${booking.id}`}>{booking.name}</Link> : '—'],
              ['Event Id', String(e.id)],
              ['When', <>{longDate(e.date)}{(e.start || e.end) && <div className="text-[#888]"><FontAwesomeIcon icon={faClock} className="mr-[4px]" />{e.start}{e.end && ` to ${e.end}`}</div>}
                {(e.setup || e.teardown) && <div className="text-[13px] text-[#888]">{[e.setup && `Setup from ${e.setup}`, e.teardown && `Teardown until ${e.teardown}`].filter(Boolean).join(' · ')}</div>}</>],
              ['Status', <><StatusBadge status={e.status} className="mr-[4px]" /><Button variant="white" size="xs" className="border-line text-[#31625b]" aria-expanded={history} onClick={() => setHistory(h => !h)}>{history ? 'hide status history' : 'show status history'}</Button>
                {history && <StatusHistory log={rel.log} now={e.status} />}</>],
              ...(e.status === 'lost' ? [['Lost Reason', <>{e.lostReason ?? ''}{e.lostDetails && <div className="text-[#888]">{e.lostDetails}</div>}</>] as [string, ReactNode]] : []),
            ]} />} right={<Fields labelWidth={160} rows={[['Event Style', EVENT_STYLE_LABEL[e.style]], ['Offsite Address', e.offsite
              ? <a target="_blank" rel="noopener" className="whitespace-pre-line" href={`https://maps.google.com/maps?f=q&hl=en&q=${encodeURIComponent(e.offsite.replace(/\n/g, ' '))}`}>{e.offsite}</a> : '']]} />} />
          </section>

          <div className="mt-[25px]">
            <PillTabs value={tab} onChange={t => openTab(t)} tabs={[
              // Tripleseat shows a count only when there is something
              { key: 'details', label: 'Details' }, { key: 'docs', label: 'Docs', count: rel.docs?.length || undefined }, { key: 'discussion', label: 'Discussion', count: rel.discussions?.length || undefined },
              { key: 'payments', label: 'Payments', count: rel.payments?.payments.filter(p => !p.deleted_at).length || undefined }, { key: 'tasks', label: 'Tasks' }, { key: 'notes', label: 'Notes', count: rel.notes?.length || undefined },
              { key: 'log', label: 'Log' }, { key: 'menu', label: 'Menu Selections' },
            ]} />
            <div className="bg-white">
              {tab === 'details' && <>
                <SectionHead>Contacts</SectionHead>
                <TwoCol left={<Fields rows={[['Account', acc ? <NameHover kind="account" id={acc.id}><FontAwesomeIcon icon={faBuilding} className="mr-[4px]" />{acc.name}</NameHover> : '—']]} />} right={<div className="flex gap-[12px] sm:gap-[20px]"><span className="w-[130px] max-w-[42%] shrink-0 text-right text-[14px] font-bold text-heading">Contact</span>{c ? <ContactCard id={c.id} /> : <span>—</span>}</div>} />
                <SectionHead>Additional Details</SectionHead>
                <TwoCol left={<Fields rows={[['# Expected Guests', e.guests ?? ''], ['# Guaranteed Guests', e.guaranteed ?? ''], ['Meal Periods', (e.meals ?? []).join(', ')], ['Lead Source', e.leadSources?.[0] ?? ''], ...(e.leadId ? [['Lead', <LeadName id={e.leadId} />] as [string, ReactNode]] : [])]} />}
                  right={<Fields labelWidth={160} rows={[['Owner', e.owner], ['Created On', e.created], ['Updated At', e.updated]]} />} />
                <SectionHead>Financials</SectionHead>
                <TwoCol left={<Fields rows={[
                  ['F&B Minimum', e.fnbMin ? money(e.fnbMin) : ''], ['Rental Fee', e.rentalFee ? money(e.rentalFee) : ''], ['Forecast', ''],
                  // Tripleseat: the menu document schedules the deposit, shown "Unpaid" until paid (same green badge)
                  ['Deposit', e.deposit ? <>{money(e.deposit)}{(paid >= e.deposit || e.moneyLocked) &&
                    <span className="ml-[6px] rounded-full bg-primary px-[8px] py-[2px] text-[11px] font-bold text-white">{paid >= e.deposit ? 'Paid' : 'Unpaid'}</span>}</> : ''],
                  ['Actual Amount', money(e.actual)],
                ]} />} right={<Fields labelWidth={160} rows={[
                  ['Grand Total', money(e.grandTotal)],
                  ['Amount Due', money(due)],
                  ['', <span className="text-[#888]">{paid > 0.005 ? `-${money(paid)}` : money(0)} Paid <FontAwesomeIcon icon={faCircleQuestion} className="ml-[2px] text-[14px] text-primary" /></span>],
                  ['', <span className="text-[#888]">{money(Math.max(0, due - paid))} Remaining <FontAwesomeIcon icon={faCircleQuestion} className="ml-[2px] text-[14px] text-primary" /></span>],
                  ['Price Per Person', e.perPerson ? money(e.perPerson) : ''],
                ]} />} />
                <SectionHead>Custom Fields</SectionHead>
                <TwoCol left={<Fields rows={[['Deposit Due Date', cfv(e, 'Deposit Due Date')], ...extraCfs.filter((_, i) => i % 2 === 1).map(c => [c.name, cfv(e, c.name)] as [string, ReactNode])]} />}
                  right={<Fields labelWidth={160} rows={[['Balance Due Date', cfv(e, 'Balance Due Date')], ...extraCfs.filter((_, i) => i % 2 === 0).map(c => [c.name, cfv(e, c.name)] as [string, ReactNode])]} />} />
                <SectionHead>Offsite/Delivery Info</SectionHead>
                <TwoCol className="pl-[0px]" left={<Fields rows={[
                  ['Offsite Location Name', cfv(e, 'Offsite Location Name')],
                  ['Offsite Location Address', cfv(e, 'Offsite Location Address')],
                  ['Offsite Location Contact', cfv(e, 'Offsite Location Contact')],
                ]} />} right={<Fields labelWidth={160} rows={[
                  ['Offsite Location Phone', cfv(e, 'Offsite Location Phone')],
                  ['Offsite Location Email', cfv(e, 'Offsite Location Email')],
                  ['Offsite Location Directions/Notes', cfv(e, 'Offsite Location Directions/Notes')],
                ]} />} />
                <SectionHead>Event Timing</SectionHead>
                <TwoCol left={<Fields rows={[
                  ['Exit Time', cfv(e, 'Exit Time')], ['Arrival Time', cfv(e, 'Arrival Time')], ['Appetizer Time', cfv(e, 'Appetizer Time')], ['Main Course Time', cfv(e, 'Main Course Time')],
                  ['Dessert Time', cfv(e, 'Dessert Time')], ['Cold Beverage Time', cfv(e, 'Cold Beverage Time')], ['Hot Beverage Time', cfv(e, 'Hot Beverage Time')],
                ]} />} right={<Fields labelWidth={160} rows={[
                  ['Shipping Date', cfv(e, 'Shipping Date')], ['Appetizer End', cfv(e, 'Appetizer End')], ['Main Course End', cfv(e, 'Main Course End')], ['Dessert End', cfv(e, 'Dessert End')], ['Post Dinner Time', cfv(e, 'Post Dinner Time')], ['Snack Time', cfv(e, 'Snack Time')],
                ]} />} />
                <SectionHead>Style of Service</SectionHead>
                <TwoCol className="pb-[45px]" left={<Fields rows={[['Appetizer', cfv(e, 'Appetizer')], ['Main Course', cfv(e, 'Main Course')], ['Dessert', cfv(e, 'Dessert')]]} />} right={<Fields labelWidth={160} rows={[['Cold Beverages', cfv(e, 'Cold Beverages')], ['Hot Beverages', cfv(e, 'Hot Beverages')], ['Snacks', cfv(e, 'Snacks')]]} />} />
              </>}
              {tab === 'docs' && <DocsTab rel={rel} total={e.grandTotal} due={e.grandTotal - paid} />}
              {tab === 'discussion' && <DiscussionTab rel={rel} newLabel="New Guest Message" startAdding={startAdding} />}
              {tab === 'payments' && <PaymentsTab rel={rel} />}
              {tab === 'tasks' && <TasksTab rel={rel} startAdding={startAdding} />}
              {tab === 'notes' && <NotesTab rel={rel} />}
              {tab === 'log' && <LogTab rel={rel} />}
              {tab === 'menu' && <MenuSelections eventId={e.id} cf={e.cf} onMoney={reloadMoney} />}
            </div>
          </div>
        </>}
        side={<>
          <AttachedFiles on={{ kind: 'events', id: e.id }} />
          <div className="mt-[45px] border border-line bg-white px-[8px] pt-[8px] pb-[22px]">
            <div className="text-[22px] font-bold text-heading">{BRAND.name.toLowerCase()}<span className="text-avatar">•</span></div>
            <div className="inline-block bg-avatar px-[6px] text-[24px] leading-[30px] font-extrabold tracking-[1px] text-white">TICKETS</div>
          </div>
        </>}
      />
      {dialog && <EventActionDialog e={e} what={dialog} onClose={() => setDialog(null)} />}
    </div>
  )
}

/* ---------- Booking ---------- */
export function BookingDetail() {
  const { id } = useParams()
  const b = BOOKINGS.find(x => String(x.id) === id)
  const [tab, setTab] = useState('details')
  const rel = useRelated(b ? { kind: 'bookings', id: b.id } : null)
  const nav = useNavigate()
  const remove = useDelete(`/bookings/${id}`, 'this booking and its events', '/bookings')
  if (!b) return <NotFound what="Booking" />
  const onAction = async (a: string) => {
    if (a === 'Delete') return remove()
    if (a === 'Copy' && confirm(`Make a copy of ${b.name}? The copy starts as Prospect.`)) {
      try { const c = await post<{ id: number }>(`/bookings/${b.id}/copy`); await refresh(); nav(`/bookings/${c.id}`) } catch (x) { alert(x instanceof Error ? x.message : String(x)) }
    }
  }
  const evs = EVENTS.filter(e => e.bookingId === b.id)
  const acc = accountById(b.accountId)
  return (
    <div className="pb-[40px]">
      <div className="flex flex-wrap items-start justify-between gap-[10px] px-[15px] pt-[12px]">
        <div className="min-w-0">
          <h1 className="flex items-center gap-[8px] text-[30px] leading-[33px]"><StatusBadge status={b.status} className="px-[8px] py-[7px]" />{b.name}</h1>
          <p className="mt-[10px] text-[14px] text-heading">
            <FontAwesomeIcon icon={faCalendar} className="mr-[4px]" />{longDate(b.date)}
            <FontAwesomeIcon icon={faLocationDot} className="mr-[4px] ml-[12px]" />{LOCATION}
            <FontAwesomeIcon icon={faUser} className="mr-[4px] ml-[12px]" />{b.owner}
          </p>
        </div>
        <div className="pt-[8px] pr-[12px]"><EditActions editTo={`/bookings/${b.id}/edit`} onAction={a => void onAction(a)} unavailable={NOT_IN_EVENTDESK} actions={['Guest Portal', 'Guest Portal Links', 'Copy', '-', 'Delete']} /></div>
      </div>
      <div className="px-[15px] pt-[4px] sm:px-[35px]">
        <PillTabs value={tab} onChange={setTab} tabs={[
          { key: 'details', label: 'Details' }, { key: 'events', label: 'Events', count: evs.length }, { key: 'discussion', label: 'Discussion' },
          { key: 'payments', label: 'Payments', count: rel.payments ? rel.payments.payments.filter(p => !p.deleted_at).length : (b.deposit ? 1 : 0) }, { key: 'tasks', label: 'Tasks' }, { key: 'notes', label: 'Notes' }, { key: 'log', label: 'Log' }, { key: 'files', label: 'Attached Files' },
        ]} />
        <div className="bg-white pb-[20px]">
          {tab === 'details' && <>
            <SectionHead>Contacts</SectionHead>
            <TwoCol leftWidth={684} left={<Fields rows={[['Account', <Link to={`/accounts/${acc?.id}`} className="text-primary"><FontAwesomeIcon icon={faBuilding} className="mr-[6px] text-[13px]" />{acc?.name}</Link>]]} />} right={<div className="flex gap-[12px] sm:gap-[20px]"><span className="w-[160px] max-w-[42%] shrink-0 text-right text-[14px] font-bold text-heading">Contact</span><div><Avatar initials={initials(`${contactById(b.contactId)?.first} ${contactById(b.contactId)?.last}`)} /><div className="text-[14px] leading-[20px] text-link"><Link to={`/contacts/${b.contactId}`} className="block">{contactById(b.contactId)?.first} {contactById(b.contactId)?.last}</Link><div>{contactById(b.contactId)?.phone}</div><div>{contactById(b.contactId)?.email}</div></div></div></div>} />
            <SectionHead>Additional Details</SectionHead>
            <div className="px-[15px] py-[20px]"><Fields rows={[['Created On', b.created], ['Updated At', b.updated], ['Status History', <Button variant="white" size="xs" className="border-line">Show Status History</Button>]]} /></div>
            <SectionHead>Financials</SectionHead>
            <TwoCol left={<Fields rows={[['Booking Deposit', ''], ['Total Deposit', money(b.deposit)], ['Total Rental Fee', '$0.00'], ['Total Forecast', '']]} />} right={<Fields labelWidth={160} rows={[['Total F&B Minimum', '$0.00'], ['Total Actual Amount', money(b.actual)], ['Booking Grand Total', money(b.grandTotal)]]} />} />
          </>}
          {tab === 'events' && <div className="p-[10px]">{evs.length ? <EventsTable rows={evs} /> : <p className="text-[14px]">No events</p>}</div>}
          {tab === 'discussion' && <DiscussionTab rel={rel} newLabel="New Guest Message" />}
          {tab === 'payments' && <PaymentsTab rel={rel} />}
          {tab === 'tasks' && <TasksTab rel={rel} />}
          {tab === 'notes' && <NotesTab rel={rel} />}
          {tab === 'log' && <LogTab rel={rel} />}
          {tab === 'files' && <div className="px-[15px]"><AttachedFiles on={{ kind: 'bookings', id: b.id }} /></div>}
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
  const [startAdding, setStartAdding] = useState(false)
  const [dialog, setDialog] = useState<LeadDialog | null>(null)
  const rel = useRelated(l ? { kind: 'leads', id: l.id } : null)
  if (!l) return <NotFound what="Lead" />
  const iso = l.eventDate ?? (l.date ? isoOf(l.date) : '')
  const sameDay = iso ? EVENTS.filter(e => e.date === iso) : []
  const dateLabel = iso ? fmtSlash(iso) : ''
  const open = (l.status ?? 'open') === 'open'
  const convContact = CONTACTS.find(c => c.id === l.convertedContactId)
  const convEvent = EVENTS.find(e => e.id === l.convertedEventId)
  const onAction = (a: string) => {
    if (a === 'Turn Down') setDialog('turn_down')
    else if (a === 'Add Task') { setTab('tasks'); setStartAdding(true) }
  }
  return (
    <div>
      <div className="border-b border-line px-[15px] pt-[12px] pb-[2px]">
        <h1 className="text-[30px] leading-[33px]">{l.first} {l.last}</h1>
        <p className="mt-[6px] text-[15px] text-[#58595b] [&_svg]:text-[13px] [&_svg]:text-[#777]"><FontAwesomeIcon icon={faClock} className="mr-[4px]" />{l.date}{l.start && ` • ${l.start} – ${l.end}`}<FontAwesomeIcon icon={faLocationDot} className="mr-[4px] ml-[18px]" />{LOCATION}</p>
      </div>
      <DetailGrid
        main={<>
        <section className="mt-[10px] bg-white p-[10px] pb-[30px]">
          {open ? <InfoAlert className="py-[15px]">This lead can be converted to booking, event or contact.<div className="mt-[10px]"><Button onClick={() => setDialog('convert')}><FontAwesomeIcon icon={faShare} />Convert this Lead</Button></div></InfoAlert>
            : <InfoAlert className="py-[15px]">{l.status === 'turned_down' ? <>This lead was turned down.{l.turnedDownReason && <> Reason: {l.turnedDownReason}</>}</>
              : <>This lead was converted{l.convertedEventId ? <> to the event <Link to={`/events/${l.convertedEventId}`}>{convEvent?.name ?? `#${l.convertedEventId}`}</Link></> : null}
                {l.convertedContactId ? <>{l.convertedEventId ? ' and' : ' to'} the contact <Link to={`/contacts/${l.convertedContactId}`}>{convContact ? `${convContact.first} ${convContact.last}` : `#${l.convertedContactId}`}</Link></> : null}.</>}</InfoAlert>}
          <SectionHead className="border-0 px-0" right={<EditActions editTo={`/leads/${l.id}/edit`} onAction={onAction} unavailable={{ ...NOT_IN_EVENTDESK, ...(open ? {} : { 'Turn Down': 'Only leads that are not converted can be turned down' }) }} actions={['Turn Down', 'Guest Portal', 'Add Task']} />}>Personal Details</SectionHead>
          <TwoCol className="pt-[10px]" left={<Fields rows={[['Name', `${l.first} ${l.last}`], ['Company', l.company ?? '']]} />} right={<Fields labelWidth={160} rows={[['Email', l.email], ['Email Opt-in?', l.optIn ? 'Yes' : 'No'], ['Phone', l.phone ?? '']]} />} />
          <SectionHead className="-mx-[10px] mt-[10px]">Event Details</SectionHead>
          <TwoCol left={<Fields rows={[['Location', <><FontAwesomeIcon icon={faLocationDot} className="mr-[4px]" />{LOCATION}</>], ['When', <>{l.date}{l.start && <div><FontAwesomeIcon icon={faClock} className="mr-[4px]" />{l.start} — {l.end}</div>}</>], ['Event Style', EVENT_STYLE_LABEL[l.style]]]} />}
            right={<Fields labelWidth={160} rows={[['Contact Preference', l.preference], ['Number of People', l.guests ?? ''], ['Nature of Event', l.nature ?? '']]} />} />
          <SectionHead className="-mx-[10px] mt-[10px]">Lead Details</SectionHead>
          <TwoCol left={<Fields rows={[['Lead Form', l.form], ['Submitted', l.submitted], ['Owner', l.owner]]} />} right={<Fields labelWidth={160} rows={[['Internal?', 'No'], ['Source', l.source], ['Referred By', l.referredBy ?? '']]} />} />
          {l.info && <div className="px-[15px]"><Fields rows={[['Additional Information', <span className="leading-[28px]">{l.info}</span>]]} /></div>}
        </section>
        <section className="mt-[25px]">
            <PillTabs value={tab} onChange={setTab} tabs={[{ key: 'discussion', label: 'Discussion', count: rel.discussions ? rel.discussions.reduce((n, d) => n + d.message_count, 0) : l.comments }, { key: 'tasks', label: 'Tasks', count: rel.tasks?.length ?? 0 }, { key: 'notes', label: 'Notes', count: rel.notes?.length ?? l.notes }, { key: 'log', label: 'Log' }]} />
            <div className="bg-white">
              {tab === 'discussion' && <DiscussionTab rel={rel} newLabel="New Guest Message" />}
              {tab === 'tasks' && <TasksTab rel={rel} startAdding={startAdding} />}
              {tab === 'notes' && <NotesTab rel={rel} />}
              {tab === 'log' && <LogTab rel={rel} />}
            </div>
        </section>
        {dialog && <LeadActionDialog lead={l} what={dialog} onClose={() => setDialog(null)} />}</>}
        side={<>
          <AttachedFiles on={{ kind: 'leads', id: l.id }} />
          <section className="mt-[40px] border-t border-line bg-white p-[10px]">
            <h2 className="border-b border-line px-[5px] pt-[10px] pb-[12px] text-[20px] leading-[22px]">{dateLabel ? `Events for ${dateLabel}` : 'Events'}</h2>
            <div className="space-y-[2px] pt-[10px]">
              {sameDay.length === 0 && <p className="text-[14px]">{dateLabel ? 'No events on this date.' : 'This lead has no event date.'}</p>}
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
function GearMenu({ items, editTo, onAction, unavailable = {} }: { items: string[]; editTo?: string; onAction?: (a: string) => void; unavailable?: Record<string, string> }) {
  const nav = useNavigate()
  return (
    <div className="flex gap-[5px]">
      <Button onClick={() => editTo && nav(editTo)}><FontAwesomeIcon icon={faPen} className="text-[12px]" />Edit</Button>
      <Dropdown align="right" trigger={() => <Button aria-label="More actions"><FontAwesomeIcon icon={faGear} /><FontAwesomeIcon icon={faCaretDown} className="text-[11px]" /></Button>}>
        {items.map(i => <MenuItem key={i} disabled={i in unavailable} title={unavailable[i]} onClick={() => onAction?.(i)} className={i === 'Delete' ? 'text-[#a94442]' : undefined}>{i}</MenuItem>)}
      </Dropdown>
    </div>
  )
}

/** Confirms, deletes the record through the API, reloads the lists and opens the list page. Refusals (e.g. a contact
 *  that is on events) are shown as the server words them. */
function useDelete(path: string, what: string, listTo: string) {
  const nav = useNavigate()
  return async () => {
    if (!confirm(`Delete ${what}? It is removed from ${BRAND.name} only, not from Tripleseat.`)) return
    try { await del(path); await refresh(); nav(listTo) } catch (x) { alert(x instanceof Error ? x.message : String(x)) }
  }
}
const MERGE_UNAVAILABLE = { Merge: `Merging accounts is not part of ${BRAND.name} yet` }

function RelatedTabs({ on, tabs, contactIds, evWidths, tab: shown, onTab, startAdding }: {
  on: On; tabs: string[]; contactIds: number[]; evWidths?: [number, number, number, number]; tab?: string; onTab?: (t: string) => void; startAdding?: boolean
}) {
  const rel = useRelated(on)
  const evs = EVENTS.filter(e => contactIds.includes(e.contactId))
  const bks = BOOKINGS.filter(b => contactIds.includes(b.contactId))
  const counts: Record<string, number | undefined> = { Events: evs.length, Bookings: bks.length, Contacts: contactIds.length, Tasks: rel.tasks?.length, Notes: rel.notes?.length }
  const [own, setOwn] = useState(tabs[0])
  const tab = shown ?? own, setTab = onTab ?? setOwn
  const pg = usePaged(evs, 6)
  return (
    <div className="mt-[25px]">
      <PillTabs value={tab} onChange={setTab} tabs={tabs.map(t => ({ key: t, label: t, count: counts[t] }))} />
      <div className="bg-white">
        {(tab === 'Events' || tab === 'Bookings') && <div className="flex justify-end p-[15px] pb-0"><Button size="sm">View Report</Button></div>}
        {tab === 'Events' && <div className="p-[10px] pb-[32px]"><EventsTable rows={pg.rows} widths={evWidths} /><Pager page={pg.page} pages={pg.pages} onChange={pg.setPage} /></div>}
        {tab === 'Bookings' && (
          <div className="m-[10px] overflow-x-auto"><table className="w-full min-w-[480px] border-collapse">
            <thead><tr><th className={cx(thCls, 'w-[66px]')} /><th className={thCls}>Name</th><th className={thCls}>When</th><th className={thCls}>Actual</th></tr></thead>
            <tbody>{bks.map(b => <tr key={b.id} className="border-t border-line bg-[#f9f9f9]"><td className="p-2"><StatusLetter status={b.status} /></td><td className="p-2"><Link to={`/bookings/${b.id}`} className="font-medium text-heading">{b.name}</Link></td><td className="p-2 text-[14px]">{longDate(b.date)}</td><td className="p-2 text-[14px]">{money(b.actual)}</td></tr>)}</tbody>
          </table></div>
        )}
        {tab === 'Contacts' && <div className="grid grid-cols-1 gap-[15px] p-[15px] sm:grid-cols-2">{contactIds.map(id => <ContactCard key={id} id={id} />)}</div>}
        {tab === 'Discussion' && <DiscussionTab rel={rel} newLabel="New Guest Message" />}
        {tab === 'Tasks' && <TasksTab rel={rel} startAdding={startAdding} />}
        {tab === 'Notes' && <NotesTab rel={rel} />}
        {tab === 'Log' && <LogTab rel={rel} />}
      </div>
    </div>
  )
}

export function ContactDetail() {
  const { id } = useParams()
  const c = CONTACTS.find(x => String(x.id) === id)
  const [tab, setTab] = useState('Events')
  const [adding, setAdding] = useState(false)
  const remove = useDelete(`/contacts/${id}`, 'this contact', '/contacts')
  if (!c) return <NotFound what="Contact" />
  const acc = accountById(c.accountId)
  const name = `${c.first} ${c.last}`
  const onAction = (a: string) => { if (a === 'Add Task') { setTab('Tasks'); setAdding(true) } else if (a === 'Delete') void remove() }
  const fromLead = LEADS.find(l => l.convertedContactId === c.id)
  const phones = c.phones?.length ? c.phones : [c.phone]
  const emails = c.emails?.length ? c.emails : [c.email]
  return (
    <div>
      <h1 className="flex items-center gap-[6px] px-[15px] pt-[8px] pb-[30px] text-[30px] leading-[33px]"><Avatar initials={initials(name)} size={50} fontSize={20} />{name}</h1>
      <DetailGrid
        main={<>
          <section className="border-t border-line bg-white p-[10px] pb-[20px]">
            <SectionHead className="border-0 px-0 pt-[5px]" right={<GearMenu items={['Add Task', 'Delete']} editTo={`/contacts/${c.id}/edit`} onAction={onAction} />}>Contact Details</SectionHead>
            <TwoCol className="pt-[10px] pb-[12px] pl-0" left={<Fields labelWidth={160} rows={[
              ['Name', name], ...opt('Title', c.title), ['Account', acc ? <Link to={`/accounts/${acc.id}`}>{acc.name}</Link> : ''], ...opt('Contact Type', c.type),
              // the lead the contact came from; a contact made by hand has none
              ['Sources', fromLead || c.source ? <><span className="mr-[4px] rounded-[2px] bg-rv-chip px-[4px] text-[10px] font-bold text-rv-chip-text">L</span>{fromLead ? <Link to={`/leads/${fromLead.id}`}>{name}</Link> : name}{c.source && <Chip tone="mint">{c.source}</Chip>}</> : ''],
              ...phones.map((p, i) => [i ? 'Phone' : 'Main', p] as [string, ReactNode]),
            ]} />}
              right={<Fields labelWidth={160} rows={[
                ...emails.map((m, i) => [i ? 'Other Email' : 'Email', <a href={`mailto:${m}`}>{m}</a>] as [string, ReactNode]), ['Email Opt-in?', c.optIn ? 'Yes' : 'No'], ['Owner', c.owner],
                ...(c.websites ?? []).map(w => ['Website', <a href={/^https?:/i.test(w) ? w : `http://${w}`} target="_blank" rel="noopener">{w}</a>] as [string, ReactNode]),
                ...(c.addresses ?? []).map(a => ['Address', <span className="whitespace-pre-line">{a}</span>] as [string, ReactNode]),
              ]} />} />
            {c.description && <div className="pr-[15px]"><Fields labelWidth={160} rows={[['Additional Information', <span className="whitespace-pre-line">{c.description}</span>]]} /></div>}
          </section>
          <RelatedTabs on={{ kind: 'contacts', id: c.id }} tabs={['Events', 'Bookings', 'Discussion', 'Tasks', 'Notes', 'Log']} contactIds={[c.id]} evWidths={[53, 423, 268, 198]} tab={tab} onTab={t => { setTab(t); setAdding(false) }} startAdding={adding} />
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
  const [tab, setTab] = useState('Events')
  const [adding, setAdding] = useState(false)
  const remove = useDelete(`/accounts/${id}`, 'this account', '/accounts')
  if (!a) return <NotFound what="Account" />
  const onAction = (x: string) => { if (x === 'Add Task') { setTab('Tasks'); setAdding(true) } else if (x === 'Delete') void remove() }
  const primary = contactById(a.contactIds[0])
  const evCount = EVENTS.filter(e => a.contactIds.includes(e.contactId)).length
  return (
    <div>
      <div className="border-b border-line px-[15px] pt-[12px] pb-[14px]">
        <h1 className="text-[30px] leading-[33px]">{a.name}</h1>
        {primary && (
          <p className="mt-[6px] flex flex-wrap gap-x-[18px] gap-y-[4px] text-[16px]">
            <Link to={`/contacts/${primary.id}`}><FontAwesomeIcon icon={faStar} className="mr-[4px] text-heading" />{primary.first} {primary.last}</Link>
            <a href="#"><FontAwesomeIcon icon={faEnvelopeSolid} className="mr-[4px] text-heading" />{primary.email}</a>
            <a href="#"><FontAwesomeIcon icon={faPhone} className="mr-[4px] text-heading" />{primary.phone}</a>
          </p>
        )}
      </div>
      <DetailGrid
        main={<>
          <section className="mt-[10px] border-t border-line bg-white pb-[20px]">
            <SectionHead className="px-[10px] pb-[2px]" right={<GearMenu items={['Add Task', 'Merge', 'Delete']} editTo={`/accounts/${a.id}/edit`} onAction={onAction} unavailable={MERGE_UNAVAILABLE} />}>Account Details</SectionHead>
            <TwoCol className="pt-[5px] pb-[12px] pl-[10px]" left={<Fields labelWidth={160} rows={[
              ['Name', a.name], ['Market Segment', a.segment ?? ''], ['Sources', primary ? <><span className="mr-[4px] rounded-[2px] bg-rv-chip px-[4px] text-[10px] font-bold text-rv-chip-text">L</span><span className="text-[12px]">{primary.first} {primary.last}</span></> : ''],
              ...(a.phones ?? []).map((p, i) => [i ? 'Phone' : 'Main', p] as [string, ReactNode]),
              ...(a.addresses ?? []).map(x => ['Address', <span className="whitespace-pre-line">{x}</span>] as [string, ReactNode]),
            ]} />}
              right={<Fields labelWidth={160} rows={[['Website', a.website ?? ''], ['Owner', a.owner], ['# Primary Events', evCount], [<>YTD Revenue <Help /></>, money(a.ytd)], [<>All Time Revenue <Help /></>, money(a.allTime)], [<>Forecasted Revenue <Help /></>, money(a.forecast)]]} />} />
            {a.description && <div className="px-[10px]"><Fields labelWidth={160} rows={[['Additional Information', <span className="whitespace-pre-line">{a.description}</span>]]} /></div>}
          </section>
          <RelatedTabs on={{ kind: 'accounts', id: a.id }} tabs={['Events', 'Bookings', 'Contacts', 'Notes', 'Tasks', 'Log']} contactIds={a.contactIds} evWidths={[60, 464, 302, 226]} tab={tab} onTab={t => { setTab(t); setAdding(false) }} startAdding={adding} />
        </>}
        side={<AttachedFiles upload={false} />}
      />
    </div>
  )
}
