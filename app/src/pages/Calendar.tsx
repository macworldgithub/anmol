import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { DayView, TimelineView, WeekView, us, weekStart } from './CalendarViews'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCalendarDays, faCaretDown, faChevronLeft, faChevronRight, faFileExcel, faPencil, faBan, faComment, faEye, faFileLines } from '@fortawesome/free-solid-svg-icons'
import { Button, STATUS_COLOR } from '../components/ui'
import { CheckList, FiltersButton, passes, type FilterValues, SearchBox, STYLE_FILTERS, StatusPill, ViewDropdown, cx } from '../components/kit'
import { BLOCKED, EVENTS, HOLIDAYS, LOCATION, OWNERS, STATUSES, TODAY, EVENT_STYLE_LABEL } from '../data/seed'
import { roomNames } from './eventFilters'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
type Mode = 'month' | 'week' | 'day' | 'timeline'
const MODES: Mode[] = ['month', 'week', 'day', 'timeline']
const modeFromHash = (h: string): Mode => (MODES.find(m => h.startsWith(`#/${m}`)) ?? 'month')
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** "4:00 pm" -> "4p", "10:30 am" -> "10:30a" */
const shortTime = (t: string) => t.replace(':00', '').replace(/\s?(a|p)m$/, '$1')
const trunc = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '...' : s)

export default function Calendar() {
  const [month, setMonth] = useState(new Date(2026, 11, 1))
  const [cursor, setCursor] = useState(new Date(TODAY + 'T12:00:00'))
  const [q, setQ] = useState('')
  const loc = useLocation()
  const nav = useNavigate()
  const mode = modeFromHash(loc.hash)
  const setMode = (m: string) => nav({ hash: `#/${m}` })
  useEffect(() => { if (!loc.hash) nav({ hash: '#/month' }, { replace: true }) }, [loc.hash, nav])
  const [styles, setStyles] = useState('all')

  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = new Date(first)
  start.setDate(1 - ((first.getDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d })
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7)).filter(w => w.some(d => d.getMonth() === month.getMonth()))
  const shift = (n: number) => {
    if (mode === 'month') return setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))
    const d = new Date(cursor); d.setDate(d.getDate() + n * (mode === 'week' ? 7 : 1)); setCursor(d)
  }
  const unit = mode === 'month' ? 'Month' : mode === 'week' ? 'Week' : 'Day'
  const today = () => { setMonth(new Date(2026, 11, 1)); setCursor(new Date(TODAY + 'T12:00:00')) }
  const ws = weekStart(cursor); const we = new Date(ws); we.setDate(ws.getDate() + 6)
  const [f, setF] = useState<FilterValues>({})
  const events = EVENTS.filter(e => e.name.toLowerCase().includes(q.toLowerCase()))
    .filter(e => passes(f, 'Status', e.status) && passes(f, 'Event Style', EVENT_STYLE_LABEL[e.style]) && passes(f, 'Owners', e.owner) && passes(f, 'Locations & Rooms', e.room) && passes(f, 'Locations & Rooms', LOCATION) && (styles === 'all' || (styles === 'catering') === (e.style !== 'onpremise' && e.style !== 'largeparty')))

  return (
    <div className="min-h-[calc(100vh-54px)] bg-white px-[10px] pt-[5px] pb-[20px]">
      <div className="flex flex-wrap items-center justify-between gap-[10px] px-[10px]">
        <div className="flex flex-wrap gap-[10px]">
          <ViewDropdown icon={faEye} value={mode} onChange={setMode} options={[{ value: 'month', label: 'Month View' }, { value: 'week', label: 'Week View' }, { value: 'day', label: 'Day View' }, { value: 'timeline', label: 'Timeline View' }]} />
          <ViewDropdown icon={faFileLines} value={styles} onChange={setStyles} options={[{ value: 'all', label: 'All Event Styles' }, { value: 'onsite', label: 'On-Site Events' }, { value: 'catering', label: 'Catering Events' }]} />
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-[10px]">
          <SearchBox value={q} onChange={setQ} width={196} />
          <button className="flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-full bg-primary text-[12px] text-white" title="Color key"><FontAwesomeIcon icon={faPencil} /></button>
          <FiltersButton page="calendar" onApply={setF} sections={[
            { title: 'Favorites', body: <a href="#" className="text-[13px]">Save current filters as…</a> },
            { title: 'Status', body: <CheckList items={STATUSES.map(s => ({ key: s, label: <StatusPill status={s} /> }))} /> },
            { title: 'Locations & Rooms', body: <CheckList items={[LOCATION, ...roomNames()]} /> },
            { title: 'Owners', body: <CheckList items={OWNERS} /> },
            { title: 'Event Style', body: <CheckList items={STYLE_FILTERS} /> },
            { title: 'Color By', body: <div className="space-y-[4px] text-[13px]">{['Room', 'Location', 'Status', 'Event Style'].map(c => <label key={c} className="flex items-center gap-[8px]"><input type="radio" name="colorby" defaultChecked={c === 'Status'} className="accent-primary" />{c}</label>)}</div> },
            { title: 'Advanced Filters', body: <a href="#" className="text-[13px]">Show</a> },
          ]} />
        </div>
      </div>

      <div className="mt-[5px] flex flex-wrap items-center justify-between gap-[8px] px-[10px]">
        <Button variant="white" size="sm" className="text-heading" onClick={() => shift(-1)}><FontAwesomeIcon icon={faChevronLeft} className="text-[9px]" />Previous {unit}</Button>
        {mode !== 'month' ? (
          <div className="flex items-center gap-[5px]">
            <div className="flex h-[34px] items-center border border-[#e5e6e7] text-[14px] text-body">
              <span className="flex h-full w-[36px] items-center justify-center border-r border-[#e5e6e7] text-heading"><FontAwesomeIcon icon={faCalendarDays} className="text-[12px]" /></span>
              {mode === 'week'
                ? <span className="bg-white px-[6px] leading-[32px]">{us(ws)} - {us(we)}</span>
                : <><span className="border-r border-[#e5e6e7] px-[6px] leading-[32px]">{cursor.toLocaleDateString('en-US', { weekday: 'short' })}</span><span className="w-[88px] px-[6px]">{us(cursor)}</span></>}
            </div>
            <Button size="sm" className="py-[6px]" onClick={today}>Today</Button>
          </div>
        ) : (
        <div className="flex items-center gap-[5px]">
          <select value={month.getMonth()} onChange={e => setMonth(new Date(month.getFullYear(), +e.target.value, 1))} className="h-[34px] w-[95px] border border-[#e5e6e7] px-[4px] text-[14px] text-[#888]">
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
          <select value={month.getFullYear()} onChange={e => setMonth(new Date(+e.target.value, month.getMonth(), 1))} className="h-[34px] w-[72px] border border-[#e5e6e7] px-[4px] text-[14px] text-[#888]">
            {[2025, 2026, 2027, 2028].map(y => <option key={y}>{y}</option>)}
          </select>
          <Button size="sm" className="py-[6px]" onClick={today}>Today</Button>
        </div>
        )}
        <Button variant="white" size="sm" className="text-heading" onClick={() => shift(1)}>Next {unit}<FontAwesomeIcon icon={faChevronRight} className="text-[9px]" /></Button>
      </div>

      {mode !== 'month' && (
        <div className="mt-[10px] overflow-x-auto border-t border-[#ddd] pt-[14px]">
          {mode === 'week' && <WeekView cursor={cursor} events={events} />}
          {mode === 'day' && <DayView cursor={cursor} events={events} />}
          {mode === 'timeline' && <TimelineView cursor={cursor} events={events} />}
        </div>
      )}
      {mode === 'month' && <>
      <div className="mt-[5px] h-[8px] bg-[#f4f4f0]" />
      {/* On phones the month scrolls sideways so each day stays readable */}
      <div className="overflow-x-auto">
      <table className="mt-[8px] w-full min-w-[700px] table-fixed border-collapse font-[Arial,Helvetica,sans-serif]">
        <thead>
          <tr>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <th key={d} className="border border-[#ddd] text-[14px] leading-[20px] font-bold text-heading">{d}</th>)}</tr>
        </thead>
        <tbody>
          {weeks.map((w, wi) => (
            <tr key={wi}>
              {w.map(d => {
                const weekHoliday = w.some(x => HOLIDAYS[iso(x)])
                const key = iso(d)
                const other = d.getMonth() !== month.getMonth()
                const isToday = key === TODAY
                const holiday = HOLIDAYS[key]
                const blocked = BLOCKED.includes(key)
                const dayEvents = events.filter(e => e.date === key)
                return (
                  <td key={key} className={cx('h-[100px] border border-[#ddd] align-top', other && 'bg-[#eee]', isToday && 'bg-[#fcfce3]')}>
                    <div className="flex items-start justify-between px-[4px] pt-[2px]">
                      {blocked
                        ? <span className="text-[9px] leading-[14px] text-[#777]"><FontAwesomeIcon icon={faBan} className="mr-[2px]" />Blocked - Seek Approval</span>
                        : <FontAwesomeIcon icon={faComment} className="mt-[5px] text-[9px] text-primary" />}
                      <span className="text-[14px] leading-[20px] text-heading">{d.getDate()}</span>
                    </div>
                    <div className="space-y-[1px] px-[2px] pt-[3px] pb-[6px]">
                      {weekHoliday && !holiday && <div className="h-[20px]" />}
                      {holiday && (
                        <div className="bg-[#bde8f7] px-[4px] py-[1px] text-[12px] leading-[18px] text-body"><FontAwesomeIcon icon={faCalendarDays} className="mr-[4px] text-[10px]" />{holiday}</div>
                      )}
                      {dayEvents.map(e => (
                        <Link key={e.id} to={`/events/${e.id}`} className="block px-[3px] py-[4px] text-[11px] leading-[16px] font-bold text-white hover:no-underline hover:brightness-95" style={{ background: STATUS_COLOR[e.status] }}>
                          {shortTime(e.start)} {trunc(e.name, 22)} •{!['Pick-Up', 'Drop-Off', 'Full-Service'].includes(e.room) && ` ${trunc(e.room, 21)}`}{e.guests !== undefined && ` (${e.guests})`}
                        </Link>
                      ))}
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="mt-[10px] flex justify-end"><Button variant="white" className="border-line"><FontAwesomeIcon icon={faFileExcel} />Export</Button></div>
      </>}
      <span className="hidden"><FontAwesomeIcon icon={faCaretDown} /></span>
    </div>
  )
}
