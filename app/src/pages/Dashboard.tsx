import { useState } from 'react'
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
import { money, daysFromToday } from '../data/seed'
import { DASH } from '../api/store'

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
          y: { beginAtZero: true, grid: { color: '#e5e5e5' }, ticks: { color: '#666', font: { size: 12 } } },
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

function ChartPanel({ title, sub, ranges, chart, stats }: {
  title: string; sub: string; ranges: string[]; chart: React.ReactNode; stats: React.ReactNode
}) {
  const [range, setRange] = useState(ranges[0])
  return (
    <section className="h-[283px] border-t border-line bg-white px-[10px] pt-[15px]">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-[20px] leading-[22px]">{title}</h2>
          <h3 className="mt-[5px] text-[16px] leading-[17.6px]">{sub}</h3>
        </div>
        <Segmented options={ranges.map(r => ({ value: r, label: r }))} value={range} onChange={setRange} />
      </div>
      <div className="mt-2 flex">
        <div className="h-[200px] w-[522px] shrink-0">{chart}</div>
        <ul className="m-0 ml-[30px] list-none p-0 pt-[10px]">{stats}</ul>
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
  const [month, setMonth] = useState(new Date(2026, 11, 1))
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
        <div className="flex items-center gap-2 text-[12px]">
          <span>owner / manager</span>
          <select className={`${selectCls} w-[148px]`}><option>Please Select</option>{OWNERS.map(o => <option key={o}>{o}</option>)}</select>
          <span className="ml-3">order</span>
          <select className={`${selectCls} w-[148px]`}><option>Most Recent First</option><option>Least Recent First</option></select>
        </div>
      }
    >
      <EventsTable rows={EVENTS.filter(e => { const d = daysFromToday(e.date); return d > 0 && d <= 7 })} className="mt-[10px] mb-[25px]" />
    </SectionPanel>
  )
}

export default function Dashboard() {
  return (
    <div className="pb-[40px]">
      <PageHeader title="Dashboard" />
      <div className="grid grid-cols-2 gap-[26px] px-[15px]">
        <ChartPanel
          title="Incoming Leads" sub="for the last 7 days" ranges={['Last 7 Days', 'Last 30 Days', 'Last 6 Months']}
          chart={<AreaChart labels={INCOMING_LEADS_LABELS} data={INCOMING_LEADS_7D} line="#d08b5b" fill="rgba(208,139,91,0.55)" />}
          stats={<>
            <Stat value={`${INCOMING_LEADS_7D.reduce((a, b) => a + b, 0)} Leads`} label="Created in this period" />
            <Stat value={`${DASH.eventsFromLeads} Events`} label="Resulting from Leads" />
            <Stat value={money(DASH.leadForecast)} label="Forecasted Revenue from Leads" />
          </>}
        />
        <ChartPanel
          title="Upcoming Events" sub="for the next 7 days" ranges={['Next 7 Days', 'Next 30 Days', 'Next 6 Months']}
          chart={<AreaChart labels={UPCOMING_EVENTS_LABELS} data={UPCOMING_EVENTS_7D} line="#98ac63" fill="rgba(152,172,99,0.6)" />}
          stats={<>
            <Stat value={`${UPCOMING_EVENTS_7D.reduce((a, b) => a + b, 0)} Events`} label="Definite/Closed Status" />
            <Stat value={money(DASH.eventsRevenue)} label="Expected Revenue from Events" />
          </>}
        />
      </div>

      <div className="mt-[27px] mb-[10px] pr-[9px] pl-[15px] text-right">
        <a href="#" className="text-[14px]">Show Customizable Panel <FontAwesomeIcon icon={faCaretRight} /></a>
      </div>

      <div className="grid grid-cols-[1fr_534px] gap-[30px] px-[15px]">
        <div>
          <SectionPanel title="New Leads"><p className="my-[5px] text-[14px]">No new leads</p></SectionPanel>
        </div>
        <div>
          <SalesGoal />
          <MiniCalendar />
        </div>
      </div>

      <div className="mt-[25px] space-y-[25px] px-[15px]">
        <SectionPanel title="New Direct Book Events"><p className="my-[5px] text-[14px]">There are no Direct Book events.</p></SectionPanel>
        <EventsNext7 />
        <section className="border-t border-line bg-white">
          <div className="flex justify-end gap-[10px] border-b border-line p-[5px_15px]">
            <select className={`${selectCls} h-[30px] w-[134px]`}><option>No Grouping</option><option>Priority: High–Low</option><option>Priority: Low–High</option></select>
            <Button size="sm"><FontAwesomeIcon icon={faCheck} /> Add Task</Button>
          </div>
          <div className="grid grid-cols-2">
            <div>
              <h2 className="border-b border-line px-[15px] py-[11px] text-[20px] leading-[22px]">My Tasks <small className="text-[13px] text-[#777]">due this Week</small></h2>
              <p className="p-[10px] text-[14px]">No Tasks due this Week!</p>
            </div>
            <div>
              <h2 className="border-b border-line px-[15px] py-[11px] text-[20px] leading-[22px]">My Overdue Tasks</h2>
              <p className="p-[10px] text-[14px]">No Overdue Tasks!</p>
            </div>
          </div>
        </section>
      </div>
      <div className="mt-[60px] px-[20px]">
        <Button variant="white" size="sm" className="text-primary">Break Time? <FontAwesomeIcon icon={faFaceSmile} /></Button>
      </div>
    </div>
  )
}
