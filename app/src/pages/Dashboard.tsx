import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip,
} from 'chart.js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCaretRight, faCheck, faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { faFaceSmile } from '@fortawesome/free-regular-svg-icons'
import { Button, PageHeader, Segmented, STATUS_COLOR, type Status } from '../components/ui'
import {
  EVENTS, INCOMING_LEADS_7D, INCOMING_LEADS_LABELS, MINI_CAL, OWNERS, SALES_GOAL,
  UPCOMING_EVENTS_7D, UPCOMING_EVENTS_LABELS,
} from '../data/seed'
import { EventsTable } from '../components/kit'
import { money, daysFromToday, LEADS, TODAY } from '../data/seed'
import { DASH } from '../api/store'
import { fmtSlash, useApi } from '../api/related'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip)
ChartJS.defaults.font.family = '"Inter", "Helvetica Neue", Helvetica, Arial, sans-serif'


function AreaChart({ labels, data, line, fill }: { labels: string[]; data: number[]; line: string; fill: string }) {
  return (
    <Line
      data={{ labels, datasets: [{ data, borderColor: line, backgroundColor: fill, fill: true, tension: 0.4, borderWidth: 2, pointRadius: 2.5, pointBackgroundColor: line }] }}
      options={{
        responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: '#e5e5e5' }, ticks: { color: '#666', font: { size: 12 } } },
          // the charts count leads / events, so the axis shows whole numbers only (no 0.2, 0.4 …)
          y: { beginAtZero: true, grid: { color: '#e5e5e5' }, ticks: { color: '#666', font: { size: 12 }, precision: 0 } },
        },
      }}
    />
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <li className="mb-[15px]">
      <h2 className="text-[20px] leading-[22px]">{value}</h2>
      <small className="text-body">{label}</small>
    </li>
  )
}

function ChartPanel({ title, sub, ranges, range, onRange, chart, stats }: {
  title: string; sub: string; ranges: string[]; range: string; onRange: (r: string) => void; chart: React.ReactNode; stats: React.ReactNode
}) {
  return (
    <section className="min-h-[283px] border-t border-line bg-white px-[10px] pt-[15px] pb-[10px]">
      <div className="flex flex-wrap items-start justify-between gap-[10px]">
        <div>
          <h2 className="text-[20px] leading-[22px]">{title}</h2>
          <h3 className="mt-[5px] text-[16px] leading-[17.6px]">{sub}</h3>
        </div>
        <Segmented options={ranges.map(r => ({ value: r, label: r }))} value={range} onChange={onRange} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-[30px] gap-y-[10px]">
        {/* the chart gives way on narrower screens so the figures never run over it; on phones they go under it */}
        <div className="h-[200px] max-w-[522px] min-w-[220px] flex-[1_1_220px]">{chart}</div>
        <ul className="m-0 shrink-0 list-none p-0 pt-[10px] whitespace-nowrap">{stats}</ul>
      </div>
    </section>
  )
}

function SalesGoal() {
  const pct = SALES_GOAL.actual / SALES_GOAL.goal
  return (
    <section className="border-t border-line bg-white px-[10px] pt-[15px] pb-[30px]">
      <h3 className="text-[16px] leading-[17.6px]">Monthly Event Sales Goals ({SALES_GOAL.start} - {SALES_GOAL.end})</h3>
      <div className="mt-[10px] flex items-end justify-between text-[12px]">
        <span>Company Goal</span>
        <span className="text-[14px]"><a href="#">{money(SALES_GOAL.actual)}</a><span className="mx-[9px] text-body">of</span><a href="#">{money(SALES_GOAL.goal)}</a></span>
      </div>
      <div className="relative mt-[2px] h-5 bg-track">
        <div className="h-full bg-goal" style={{ width: `${pct * 100}%` }} />
        <div className="absolute -top-[22px] bottom-[-14px] w-px bg-[#5c5f70]" style={{ left: `${SALES_GOAL.todayFraction * 100}%` }} />
        <div className="absolute top-[30px] -translate-x-1/2 rounded-[4px] bg-teal px-2 py-[3px] text-[9px] leading-[12.9px] font-semibold tracking-[1px] text-white uppercase" style={{ left: `${SALES_GOAL.todayFraction * 100}%` }}>
          {SALES_GOAL.today}
        </div>
      </div>
    </section>
  )
}

function MiniCalendar() {
  const [month, setMonth] = useState(() => new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1, 1))
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = new Date(first)
  start.setDate(1 - ((first.getDay() + 6) % 7)) // Monday-first grid
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d })
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7)).filter(w => w.some(d => d.getMonth() === month.getMonth()))
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const order: Status[] = ['closed', 'definite', 'prospect', 'tentative']
  return (
    <section className="mt-[17px] border-t border-line bg-white p-[10px]">
      <div className="-mx-[10px] mb-[15px] flex items-center justify-between border-b border-line px-[15px] pt-[5px] pb-[10px]">
        <Button variant="white" size="sm" className="h-[28px] px-[8px] text-[13px] text-primary" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
          <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" /> Prev
        </Button>
        <span className="text-[14px]">{month.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
        <Button variant="white" size="sm" className="h-[28px] px-[8px] text-[13px] text-primary" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
          Next <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
        </Button>
      </div>
      <table className="w-full table-fixed border-collapse text-[10px] leading-[14.3px]">
        <thead>
          <tr>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <th key={d} className="border border-[#ccc] font-bold">{d}</th>)}</tr>
        </thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map(d => {
                const other = d.getMonth() !== month.getMonth()
                const counts = MINI_CAL[iso(d)] ?? {}
                return (
                  <td key={iso(d)} className="h-[53px] border border-[#ccc] align-top" style={{ background: other && d < first ? '#f3f3f4' : undefined }}>
                    <div className="pr-[2px] text-right text-[#777]">{d.getDate()}</div>
                    {order.filter(s => counts[s]).map(s => (
                      <div key={s} className="mx-auto mb-[2px] w-[48px] rounded-[2px] text-center text-[9px] leading-[15px] font-bold text-white" style={{ background: STATUS_COLOR[s] }}>
                        {counts[s]}
                      </div>
                    ))}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function SectionPanel({ title, right, children, className = '' }: { title: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`border-t border-line bg-white ${className}`}>
      <header className="flex h-[45px] items-center justify-between border-b border-line px-[15px]">
        <h2 className="text-[20px] leading-[22px]">{title}</h2>
        {right}
      </header>
      <div className="p-[10px]">{children}</div>
    </section>
  )
}

const selectCls = 'h-[34px] rounded-[2px] border border-[#e5e6e7] bg-white px-3 text-[10px] text-body'

function EventsNext7() {
  return (
    <SectionPanel
      title="Events in the Next 7 Days"
      right={
        <div className="flex flex-wrap items-center gap-x-2 gap-y-[6px] text-[12px]">
          <label className="flex min-w-0 items-center gap-2"><span className="whitespace-nowrap">owner / manager</span>
            <select className={`${selectCls} w-[148px] min-w-0`}><option>Please Select</option>{OWNERS.map(o => <option key={o}>{o}</option>)}</select></label>
          <label className="flex min-w-0 items-center gap-2 sm:ml-3"><span>order</span>
            <select className={`${selectCls} w-[148px] min-w-0`}><option>Most Recent First</option><option>Least Recent First</option></select></label>
        </div>
      }
    >
      <EventsTable rows={EVENTS.filter(e => { const d = daysFromToday(e.date); return d > 0 && d <= 7 })} className="mt-[10px] mb-[25px]" />
    </SectionPanel>
  )
}

/** Leads still waiting to be converted that came in over the last 7 days, newest first (up to 8). */
function NewLeads() {
  const from = new Date(TODAY + 'T12:00:00Z'); from.setUTCDate(from.getUTCDate() - 7)
  const since = from.toISOString().slice(0, 10)
  const rows = LEADS.filter(l => (l.status ?? 'open') === 'open' && toIso(l.submitted) >= since).slice(0, 8)
  return (
    <SectionPanel title="New Leads">
      {rows.length === 0 ? <p className="my-[5px] text-[14px]">No new leads</p> : (
        <ul className="divide-y divide-line">
          {rows.map(l => (
            <li key={l.id} className="flex justify-between py-[7px] text-[14px]">
              <Link to={`/leads/${l.id}`} className="font-medium text-heading">{l.first} {l.last}</Link>
              <span className="text-[12px] text-muted">{l.eventDate ? `Event ${fmtSlash(l.eventDate)} · ` : ''}Submitted {l.submitted}</span>
            </li>
          ))}
        </ul>
      )}
    </SectionPanel>
  )
}
/** '12/8/2026 4:16 pm' (the list's Submitted text) -> '2026-12-08' */
const toIso = (s: string) => { const m = /^(\d+)\/(\d+)\/(\d{4})/.exec(s); return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : '' }

interface TaskRow { id: number; body: string; due_date: string | null; priority: string; overdue: boolean; subject: { id: number; name: string } | null; subject_type: string | null }
const PRIORITY = { High: 0, Medium: 1, Low: 2 } as Record<string, number>
/** "My Tasks due this Week" and "My Overdue Tasks": the signed-in user's open tasks. */
function MyTasks() {
  const nav = useNavigate()
  const [group, setGroup] = useState('none')
  const [open] = useApi<{ results: TaskRow[] }>('/tasks?view=outstanding&per_page=100')
  const [late] = useApi<{ results: TaskRow[] }>('/tasks?view=overdue&per_page=100')
  const weekEnd = new Date(TODAY + 'T12:00:00Z'); weekEnd.setUTCDate(weekEnd.getUTCDate() + 6)
  const end = weekEnd.toISOString().slice(0, 10)
  const order = (l: TaskRow[]) => group === 'none' ? l : [...l].sort((a, b) => (PRIORITY[a.priority] - PRIORITY[b.priority]) * (group === 'high' ? 1 : -1))
  const thisWeek = order((open?.results ?? []).filter(t => t.due_date && t.due_date <= end))
  const overdue = order(late?.results ?? [])
  const list = (rows: TaskRow[], empty: string, loaded: boolean): ReactNode => !loaded ? <p className="p-[10px] text-[14px] text-muted">Loading…</p>
    : rows.length === 0 ? <p className="p-[10px] text-[14px]">{empty}</p>
    : <ul className="divide-y divide-line px-[10px]">{rows.map(t => (
      <li key={t.id} className="flex justify-between gap-[10px] py-[7px] text-[14px]">
        <span>{t.body}{t.subject && t.subject_type && <Link to={`/${t.subject_type}s/${t.subject.id}`} className="ml-[6px] text-[12px]">{t.subject.name}</Link>}</span>
        <span className={`shrink-0 text-[12px] ${t.overdue ? 'text-[#ed5565]' : 'text-muted'}`}>{t.priority} · {fmtSlash(t.due_date)}</span>
      </li>
    ))}</ul>
  return (
    <section className="border-t border-line bg-white">
      <div className="flex justify-end gap-[10px] border-b border-line p-[5px_15px]">
        <select aria-label="Group tasks" value={group} onChange={e => setGroup(e.target.value)} className={`${selectCls} h-[30px] w-[134px]`}><option value="none">No Grouping</option><option value="high">Priority: High–Low</option><option value="low">Priority: Low–High</option></select>
        <Button size="sm" onClick={() => nav('/tasks')}><FontAwesomeIcon icon={faCheck} /> Add Task</Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2">
        <div>
          <h2 className="border-b border-line px-[15px] py-[11px] text-[20px] leading-[22px]">My Tasks <small className="text-[13px] text-[#777]">due this Week</small></h2>
          {list(thisWeek, 'No Tasks due this Week!', !!open)}
        </div>
        <div>
          <h2 className="border-b border-line px-[15px] py-[11px] text-[20px] leading-[22px]">My Overdue Tasks</h2>
          {list(overdue, 'No Overdue Tasks!', !!late)}
        </div>
      </div>
    </section>
  )
}

type Series = { labels: string[]; counts: number[] }
interface DashRange {
  incoming_leads: { series: Series; total: number; events_from_leads: number; forecasted_revenue: number }
  upcoming_events: { series: Series; total: number; expected_revenue: number }
}
const RANGE_KEY: Record<string, string> = { 'Last 7 Days': '7d', 'Last 30 Days': '30d', 'Last 6 Months': '6m', 'Next 7 Days': '7d', 'Next 30 Days': '30d', 'Next 6 Months': '6m' }
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)

export default function Dashboard() {
  const [leadsRange, setLeadsRange] = useState('Last 7 Days')
  const [eventsRange, setEventsRange] = useState('Next 7 Days')
  const lk = RANGE_KEY[leadsRange], ek = RANGE_KEY[eventsRange]
  // the 7-day figures come with every page load; other ranges are asked for when picked
  const [other] = useApi<DashRange>(lk !== '7d' || ek !== '7d' ? `/dashboard?leads_range=${lk}&events_range=${ek}` : null)
  const leads = lk !== '7d' && other ? { labels: other.incoming_leads.series.labels, counts: other.incoming_leads.series.counts, fromLeads: other.incoming_leads.events_from_leads, forecast: other.incoming_leads.forecasted_revenue / 100 }
    : { labels: INCOMING_LEADS_LABELS, counts: INCOMING_LEADS_7D, fromLeads: DASH.eventsFromLeads, forecast: DASH.leadForecast }
  const events = ek !== '7d' && other ? { labels: other.upcoming_events.series.labels, counts: other.upcoming_events.series.counts, revenue: other.upcoming_events.expected_revenue / 100 }
    : { labels: UPCOMING_EVENTS_LABELS, counts: UPCOMING_EVENTS_7D, revenue: DASH.eventsRevenue }
  return (
    <div className="pb-[40px]">
      <PageHeader title="Dashboard" />
      <div className="grid grid-cols-1 gap-[26px] px-[15px] md:grid-cols-2">
        <ChartPanel
          title="Incoming Leads" sub={`for the ${leadsRange.toLowerCase()}`} ranges={['Last 7 Days', 'Last 30 Days', 'Last 6 Months']} range={leadsRange} onRange={setLeadsRange}
          chart={<AreaChart labels={leads.labels} data={leads.counts} line="#d08b5b" fill="rgba(208,139,91,0.55)" />}
          stats={<>
            <Stat value={`${sum(leads.counts)} Leads`} label="Created in this period" />
            <Stat value={`${leads.fromLeads} Events`} label="Resulting from Leads" />
            <Stat value={money(leads.forecast)} label="Forecasted Revenue from Leads" />
          </>}
        />
        <ChartPanel
          title="Upcoming Events" sub={`for the ${eventsRange.toLowerCase()}`} ranges={['Next 7 Days', 'Next 30 Days', 'Next 6 Months']} range={eventsRange} onRange={setEventsRange}
          chart={<AreaChart labels={events.labels} data={events.counts} line="#98ac63" fill="rgba(152,172,99,0.6)" />}
          stats={<>
            <Stat value={`${sum(events.counts)} Events`} label="Definite/Closed Status" />
            <Stat value={money(events.revenue)} label="Expected Revenue from Events" />
          </>}
        />
      </div>

      <div className="mt-[27px] mb-[10px] pr-[9px] pl-[15px] text-right">
        <span className="cursor-default text-[14px] text-muted" title="Customizing the dashboard is not part of EventDesk yet">Show Customizable Panel <FontAwesomeIcon icon={faCaretRight} /></span>
      </div>

      {/* Side by side when the page has room for both, else stacked */}
      <div className="@container px-[15px]">
        <div className="grid grid-cols-1 gap-[30px] @min-[960px]:grid-cols-[minmax(0,1fr)_clamp(320px,42%,534px)]">
          <div className="min-w-0">
            <NewLeads />
          </div>
          <div className="min-w-0">
            <SalesGoal />
            <MiniCalendar />
          </div>
        </div>
      </div>

      <div className="mt-[25px] space-y-[25px] px-[15px]">
        <SectionPanel title="New Direct Book Events"><p className="my-[5px] text-[14px]">There are no Direct Book events.</p></SectionPanel>
        <EventsNext7 />
        <MyTasks />
      </div>
      <div className="mt-[60px] px-[20px]">
        <Button variant="white" size="sm" className="text-primary" title="Stretch, breathe, grab some water. Back in five!" onClick={() => alert('Break time! Stretch, breathe, grab some water. Back in five.')}>Break Time? <FontAwesomeIcon icon={faFaceSmile} /></Button>
      </div>
    </div>
  )
}
