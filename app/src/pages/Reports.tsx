import { useEffect, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChartColumn, faLightbulb, faXmark } from '@fortawesome/free-solid-svg-icons'
import { Button, Dropdown } from '../components/ui'
import { InfoAlert, cx, thCls } from '../components/kit'
import { ApiError, del, get, post } from '../api/client'
import { fmtSlash, useApi } from '../api/related'
import { fmt12, lookups, me } from '../api/store'

/** Reports the API can run (GET /reports/run/{report}). */
type ReportKey = 'events' | 'bookings' | 'payments' | 'event_payments' | 'booking_payments' | 'leads_by_source' | 'leads' | 'accounts' | 'contacts'
/** `report` is the API report the card runs; a card without one is not built in EventDesk yet. */
interface Report { title: string; desc: string; ranges: string[]; report?: ReportKey }
const NOT_YET = 'This report is not available in EventDesk yet'
const SECTIONS: { name: string; reports: Report[] }[] = [
  { name: 'Events', reports: [
    { title: 'Event Details Report', report: 'events', desc: 'View detailed event information filtered by date, status, room, and more. This report is useful for all manner of financial analysis.', ranges: ['This week', 'Next week', 'Next 3 months', 'MTD', 'YTD', 'Custom'] },
    { title: 'Event Picklist & Billing Items Report', desc: "View a breakdown of your events' menu and billing items. This report is useful for viewing menu items on a per-event basis.", ranges: ['This week', 'Next week', 'Next 3 months', 'Custom'] },
    { title: 'Menu Items & Menu Package Report', desc: "View a breakdown of your events' menu and billing items. This report is useful for viewing menu items on a per-event basis.", ranges: ['This week', 'Next week', 'Next 3 months', 'Direct Book Events', 'Custom'] },
    { title: 'Event Financial Report', desc: 'See event financial information rolled up by year, quarter, or month and compare it to last quarter or year. This is a great high-level financial report.', ranges: ['By quarter', 'By week', 'By month', 'By year', 'Custom'] },
    { title: 'Event Sales Summary Report', desc: 'View event sales (Actual Sales for Definite and Closed events) by Location or Manager for an entire year, grouped by month, quarter, etc.', ranges: ['By quarter', 'By week', 'By month', 'Custom'] },
    { title: 'Event Payments Report', report: 'event_payments', desc: 'Quickly determine which Events have outstanding or overdue payments. Also, see which Events have been paid and how much revenue they brought in.', ranges: ['Outstanding', 'Overdue', 'Paid', 'Custom'] },
  ] },
  { name: 'Bookings', reports: [
    { title: 'Booking Details Report', report: 'bookings', desc: 'View detailed booking information filtered by date, status, and more. This report is useful for all manner of financial analysis.', ranges: ['This week', 'Next week', 'Next 3 months', 'MTD', 'YTD', 'Custom'] },
    { title: 'Booking Payments Report', report: 'booking_payments', desc: 'Quickly determine which Bookings have outstanding or overdue payments. Also, see which Bookings have been paid and how much revenue they brought in.', ranges: ['Outstanding', 'Overdue', 'Paid', 'All', 'Custom'] },
  ] },
  { name: 'Transaction Reports', reports: [
    { title: 'Refund Transaction Report', desc: 'This report offers insights into refund activities, facilitating efficient tracking and analysis of financial transactions within the system.', ranges: ['Last week', 'Last month', 'MTD', 'Custom'] },
    { title: 'Credit Card Transaction Report', desc: 'This report serves as a streamlined ledger, providing users with essential data for reconciliation purposes.', ranges: ['Last week', 'Last month', 'MTD', 'Custom'] },
  ] },
  { name: 'Direct Book', reports: [
    { title: 'Direct Book Details Report', desc: 'View detailed Direct Book Event information filtered by date submitted, conversion status, event style, and more.', ranges: ['This week', 'Next week', 'Next 3 months', 'MTD', 'YTD', 'Custom'] },
    { title: 'Direct Book Submissions Report', desc: 'See all detailed information for Direct Book Form submissions including how many were submitted, accepted, and rejected.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
  { name: 'Email Deliverability', reports: [
    { title: 'Bounced Email Report', desc: "See which of your recipients' email addresses are bouncing and why, and clear an address once the problem on their end is fixed.", ranges: ['Last 30 days', 'Last year', 'Custom'] },
  ] },
  { name: 'Accounts and Contacts', reports: [
    { title: 'Accounts Report', report: 'accounts', desc: 'List all of your Accounts and their detailed information. Filter and group by city, state, and zipcode and more.', ranges: ['General Export', 'By zipcode', 'Custom'] },
    { title: 'Contacts Report', report: 'contacts', desc: 'List all of your Contacts and their detailed information. Filter and group by city, state, and zipcode and more.', ranges: ['General Export', 'By account', 'By zipcode', 'Custom'] },
    { title: 'Most Booked Contacts Report', desc: 'View your biggest accounts and contacts, ordered by number of Events and revenues earned.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
  { name: 'Leads', reports: [
    { title: 'Lead Details Report', report: 'leads', desc: 'View all detailed lead information. This is a good way to see a list of the leads you received over a period of time.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
    { title: 'Lead Conversions Report', report: 'leads_by_source', desc: 'See a daily breakdown of the number of leads received daily and how many were converted to Events, contacts, or lost.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
  { name: 'Additional Reports', reports: [
    { title: 'Activity Report', desc: 'View a list of activity that has happened across your site. Filter by user and the type of action.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
    { title: 'Task Report', desc: 'View a list of tasks that have been created or completed across your site. Filter by user and the type of task.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
]
const CARDS = SECTIONS.flatMap(s => s.reports)

/* ---------------- API shapes ---------------- */
type Cell = string | number | boolean | null
interface Table { report: string; columns: string[]; rows: Cell[][]; totals: Record<string, unknown> | null }
interface SavedReport { id: number; report: string; name: string; schedule: string; params: Record<string, unknown> | null; user_id: number; created_at: string }
type Span = { date_from?: string; date_to?: string; view?: string }
/** One run of a report: the card, the button that ran it, its dates and (for a saved report) its name. */
interface Run { card: Report; label: string; span: Span; name?: string }

const errText = (e: unknown) => e instanceof Error ? e.message : String(e)
const str = (v: unknown) => typeof v === 'string' && v ? v : undefined
const qs = (s: Span) => {
  const p = new URLSearchParams()
  if (s.date_from) p.set('date_from', s.date_from)
  if (s.date_to) p.set('date_to', s.date_to)
  if (s.view) p.set('view', s.view)
  const q = p.toString()
  return q ? `?${q}` : ''
}

/* ---------------- date ranges (venue's today, 'YYYY-MM-DD') ---------------- */
const todayIso = () => lookups.today || new Date().toISOString().slice(0, 10)
const utc = (d: string) => new Date(`${d}T00:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (d: string, n: number) => { const t = utc(d); t.setUTCDate(t.getUTCDate() + n); return iso(t) }
/** Same day n months away, clamped to the month's last day (Mar 31 - 1 month = Feb 28). */
const addMonths = (d: string, n: number) => {
  const t = utc(d)
  const day = t.getUTCDate()
  t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + n)
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
  t.setUTCDate(Math.min(day, last))
  return iso(t)
}
/** Dates for a range button. Buttons that aren't a date range (General Export, By zipcode, Outstanding…) run without dates. */
function spanFor(label: string, today: string): Span {
  const week = addDays(today, -utc(today).getUTCDay()) // Sunday of this week
  const month = `${today.slice(0, 7)}-01`
  switch (label) {
    case 'This week': return { date_from: week, date_to: addDays(week, 6) }
    case 'Next week': return { date_from: addDays(week, 7), date_to: addDays(week, 13) }
    case 'Last week': return { date_from: addDays(week, -7), date_to: addDays(week, -1) }
    case 'Next 3 months': return { date_from: today, date_to: addMonths(today, 3) }
    case 'MTD': return { date_from: month, date_to: today }
    case 'YTD': return { date_from: `${today.slice(0, 4)}-01-01`, date_to: today }
    case 'Last 6 months': return { date_from: addMonths(today, -6), date_to: today }
    case 'Last 2 years': return { date_from: addMonths(today, -24), date_to: today }
    case 'Last month': return { date_from: addMonths(month, -1), date_to: addDays(month, -1) }
    case 'Last 30 days': return { date_from: addDays(today, -30), date_to: today }
    case 'Last year': { const y = Number(today.slice(0, 4)) - 1; return { date_from: `${y}-01-01`, date_to: `${y}-12-31` } }
    case 'Outstanding': case 'Overdue': case 'Paid': case 'All': return { view: label.toLowerCase() }
    default: return {}
  }
}
/** A saved report re-runs its range as of today ("This week" is always the current week); Custom keeps its dates. */
const savedSpan = (s: SavedReport): Span => {
  const range = str(s.params?.range) ?? ''
  const fresh = spanFor(range, todayIso())
  return Object.keys(fresh).length ? fresh : { date_from: str(s.params?.date_from), date_to: str(s.params?.date_to), view: str(s.params?.view) }
}
const spanText = (s: Span) => s.date_from && s.date_to ? `${fmtSlash(s.date_from)} – ${fmtSlash(s.date_to)}`
  : s.date_from ? `From ${fmtSlash(s.date_from)}` : s.date_to ? `Through ${fmtSlash(s.date_to)}` : 'All dates'

/* ---------------- result cells ---------------- */
const isNum = (v: Cell) => typeof v === 'number' || (typeof v === 'string' && /^-?\$?[\d,]+(\.\d+)?%?$/.test(v))
const blank = (v: Cell) => v === null || v === ''
const show = (v: Cell) => {
  if (v === null) return ''
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (typeof v === 'number') return v.toLocaleString('en-US')
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return fmtSlash(v)
  if (/^\d{2}:\d{2}$/.test(v)) return fmt12(v)
  if (/^[a-z]+(_[a-z]+)+$/.test(v)) { const s = v.replace(/_/g, ' '); return s[0].toUpperCase() + s.slice(1) }
  return v
}

/** The report's result in a window over the page: table, totals, Export CSV, Save Report. */
function ResultModal({ run, onClose, onSaved }: { run: Run; onClose: () => void; onSaved: () => void }) {
  const report = run.card.report!
  const q = qs(run.span)
  const [res, setRes] = useState<{ table?: Table; err?: string } | null>(null)
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => {
    let live = true
    get<Table>(`/reports/run/${report}${q}`).then(t => { if (live) setRes({ table: t }) }, (e: unknown) => { if (live) setRes({ err: errText(e) }) })
    return () => { live = false }
  }, [report, q])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  const save = async () => {
    const name = window.prompt('Save this report as:', run.name ?? `${run.card.title} - ${run.label}`)
    if (name === null) return
    setSaveMsg(null)
    try {
      await post('/reports/saved', { report, name: name.trim(), schedule: 'none', params: { card: run.card.title, range: run.label, ...run.span } })
      setSaveMsg({ ok: true, text: 'Saved to your Saved Reports.' })
      onSaved()
    } catch (e) {
      setSaveMsg({ ok: false, text: e instanceof ApiError && e.fields.name ? `Name ${e.fields.name}` : errText(e) })
    }
  }
  const t = res?.table
  const numeric = t ? t.columns.map((c, i) => !/phone|reference/i.test(c) && t.rows.some(r => isNum(r[i])) && t.rows.every(r => blank(r[i]) || isNum(r[i]))) : []
  const totals = t?.totals ? Object.entries(t.totals).filter(([, v]) => v !== null && v !== '' && typeof v !== 'object') : []
  const title = run.name ?? run.card.title
  return (
    <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-black/40 px-[15px] py-[40px]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()} className="w-full max-w-[1100px] rounded-[4px] bg-white shadow-[0_5px_15px_rgba(0,0,0,0.5)]">
        <header className="flex items-start justify-between gap-[10px] border-b border-line px-[15px] py-[14px]">
          <div>
            <h2 className="text-[20px] leading-[22px]">{title}</h2>
            <p className="mt-[5px] text-[13px] text-muted">{[...new Set([run.name ? run.card.title : '', run.label, spanText(run.span)].filter(Boolean))].join(' · ')}</p>
          </div>
          <button onClick={onClose} className="cursor-pointer text-[18px] text-icon" aria-label="Close"><FontAwesomeIcon icon={faXmark} /></button>
        </header>
        <div className="max-h-[65vh] overflow-auto p-[15px]">
          {!res ? <p className="text-[14px] text-muted">Running report…</p>
            : res.err ? <p role="alert" className="text-[14px] text-[#a94442]">{res.err}</p>
            : !t?.rows.length ? <p className="text-[14px]">No results for this range.</p>
            : <>
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr>{t.columns.map((c, i) => <th key={c} className={cx(thCls, 'text-[13px] whitespace-nowrap', numeric[i] && 'text-right')}>{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {t.rows.map((r, ri) => (
                      <tr key={ri} className={cx('border-t border-line align-top', ri % 2 === 0 ? 'bg-[#f9f9f9]' : 'bg-white')}>
                        {r.map((v, i) => <td key={i} className={cx('p-2', numeric[i] && 'text-right whitespace-nowrap')}>{show(v)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {totals.length > 0 && (
                  <p className="mt-[10px] border-t border-line pt-[8px] text-right text-[14px] font-bold text-heading">
                    {totals.map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1).replace(/_/g, ' ')}: ${typeof v === 'number' ? v.toLocaleString('en-US') : String(v)}`).join('    ·    ')}
                  </p>
                )}
              </>}
        </div>
        <footer className="flex items-center justify-end gap-[8px] border-t border-line p-[12px]">
          {saveMsg && <p role={saveMsg.ok ? 'status' : 'alert'} className={cx('mr-auto text-[13px]', saveMsg.ok ? 'text-primary' : 'text-[#a94442]')}>{saveMsg.text}</p>}
          <a href={`/api/v1/exports/${report}.csv${q}`} download
            className="inline-flex h-[34px] cursor-pointer items-center gap-[6px] rounded-[3px] border border-primary bg-primary px-3 text-[14px] whitespace-nowrap text-white hover:bg-primary-hover hover:text-white hover:no-underline">Export CSV</a>
          <Button onClick={() => void save()}>Save Report</Button>
          <Button variant="white" onClick={onClose}>Close</Button>
        </footer>
      </div>
    </div>
  )
}

function ReportCard({ card, saved, err, onRun, onDelete }: {
  card: Report; saved: SavedReport[] | null; err?: string; onRun: (r: Run) => void; onDelete: (s: SavedReport) => void
}) {
  const [custom, setCustom] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [customErr, setCustomErr] = useState('')
  const live = !!card.report
  const runCustom = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (from && to && from > to) { setCustomErr('The From date must be on or before the To date.'); return }
    setCustomErr('')
    onRun({ card, label: 'Custom', span: { date_from: from || undefined, date_to: to || undefined } })
  }
  const box = 'mt-[3px] block h-[30px] rounded-[1px] border border-line-input bg-white px-[8px] text-[13px] font-normal text-body outline-none focus:border-primary'
  return (
    <div className="grid grid-cols-2 gap-[30px]">
      <div className="border-t border-line bg-white p-[10px] pt-[20px]">
        <h3 className="text-[16px] leading-[17.6px]">
          {live
            ? <a href="#" className="text-primary" onClick={e => { e.preventDefault(); onRun({ card, label: 'All dates', span: {} }) }}>{card.title}</a>
            : <span title={NOT_YET} aria-disabled="true" className="cursor-not-allowed text-[#999]">{card.title}</span>}
        </h3>
        <p className="mt-[30px] text-[14px]">{card.desc}</p>
        <div className="mt-[30px] mb-[10px] flex flex-wrap gap-[4px]">
          {card.ranges.map(x => live
            ? <Button key={x} variant="white" className={cx('border-line text-body', x === 'Custom' && custom && 'shadow-[inset_0_3px_5px_rgba(0,0,0,0.125)]')}
                onClick={() => x === 'Custom' ? setCustom(c => !c) : onRun({ card, label: x, span: spanFor(x, todayIso()) })}>{x}</Button>
            : <Button key={x} variant="white" aria-disabled="true" title={NOT_YET} className="cursor-not-allowed border-line text-[#999] hover:bg-white">{x}</Button>)}
        </div>
        {custom && (
          <form onSubmit={runCustom} aria-label={`${card.title} custom range`} className="mb-[10px] flex flex-wrap items-end gap-[8px] text-[13px] font-bold text-heading">
            <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} className={box} /></label>
            <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)} className={box} /></label>
            <Button size="sm" type="submit" className="py-[5px]">Run</Button>
            {customErr && <p role="alert" className="w-full font-normal text-[#a94442]">{customErr}</p>}
          </form>
        )}
      </div>
      <div className="self-start border-t border-line bg-white p-[10px] pt-[20px]">
        <h3 className="text-[16px] leading-[17.6px]">Saved Reports</h3>
        {err && <p role="alert" className="mt-[8px] text-[13px] text-[#a94442]">{err}</p>}
        {live && saved === null ? null : saved?.length ? (
          <div className="overflow-x-auto"><table className="mt-[15px] w-full min-w-[560px] text-[14px]">
            <thead><tr className="text-left font-bold text-heading"><th className="border-b border-line p-2">Report Name</th><th className="w-[160px] border-b border-line p-2">Schedule Status</th><th className="w-[80px] border-b border-line p-2 text-right">Actions</th></tr></thead>
            <tbody>
              {saved.map((s, i) => (
                <tr key={s.id} className={i % 2 === 0 ? 'bg-[#f9f9f9]' : 'bg-white'}>
                  <td className="p-2">
                    <a href="#" onClick={e => {
                      e.preventDefault()
                      onRun({ card, name: s.name, label: str(s.params?.range) ?? 'Saved report', span: savedSpan(s) })
                    }}>{s.name}</a>
                    <small className="block text-body">by {me?.name}</small>
                  </td>
                  <td className="p-2">{s.schedule !== 'none' && s.schedule[0].toUpperCase() + s.schedule.slice(1)}</td>
                  <td className="p-2 text-right"><a href="#" className="text-[#a94442]" aria-label={`Delete ${s.name}`} onClick={e => { e.preventDefault(); onDelete(s) }}>Delete</a></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <p className="mt-[12px] mb-[4px] text-[14px]">You do not have any saved reports for this type of report. To create one, start with one of the base reports listed to the left.</p>}
      </div>
    </div>
  )
}

export default function Reports() {
  const [saved, reloadSaved] = useApi<SavedReport[]>('/reports/saved')
  const [run, setRun] = useState<Run | null>(null)
  const [seq, setSeq] = useState(0)
  const [delErr, setDelErr] = useState<{ card: string; text: string } | null>(null)
  const start = (r: Run) => { setRun(r); setSeq(n => n + 1) }
  // Two cards share the payments report: a saved report shows on the card it was saved from (params.card).
  const cardOf = (s: SavedReport) => str(s.params?.card) ?? CARDS.find(c => c.report === s.report)?.title
  const savedFor = (c: Report) => !c.report ? [] : saved && saved.filter(s => s.report === c.report && cardOf(s) === c.title)
  const remove = async (card: string, s: SavedReport) => {
    if (!confirm(`Delete the saved report "${s.name}"?`)) return
    setDelErr(null)
    try { await del(`/reports/saved/${s.id}`); reloadSaved() } catch (e) { setDelErr({ card, text: errText(e) }) }
  }
  return (
    <div className="px-[15px] pb-[40px]">
      <h1 className="pt-[30px] pb-[20px] text-[30px] leading-[33px]">Reports<FontAwesomeIcon icon={faLightbulb} className="ml-[3px] -translate-y-[6px] text-[22px] text-avatar" /></h1>
      <InfoAlert className="py-[15px]">When exporting or sharing report data, please exercise caution to ensure that Guest or Client Personally Identifiable Information (PII) is not inadvertently disclosed.</InfoAlert>
      <div className="mt-[30px] flex justify-end">
        <Dropdown align="right" menuClassName="w-[320px] px-[15px] py-[10px]" trigger={() => <Button size="sm" className="py-[6px]"><FontAwesomeIcon icon={faChartColumn} />My Exported Reports</Button>}>
          <p className="text-[14px]">Exports download straight to your computer as CSV files. EventDesk does not keep a copy, so there are no exported reports stored here.</p>
        </Dropdown>
      </div>
      {SECTIONS.map(s => (
        <section key={s.name}>
          <h2 className="mt-[30px] mb-[10px] text-[20px] leading-[22px]">{s.name}</h2>
          <div className="space-y-[25px]">
            {s.reports.map(r => (
              <ReportCard key={r.title} card={r} saved={savedFor(r)} err={delErr?.card === r.title ? delErr.text : undefined}
                onRun={start} onDelete={x => void remove(r.title, x)} />
            ))}
          </div>
        </section>
      ))}
      {run && <ResultModal key={seq} run={run} onClose={() => setRun(null)} onSaved={reloadSaved} />}
    </div>
  )
}
