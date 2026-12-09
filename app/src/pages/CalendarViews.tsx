import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faDownload, faSquareMinus, faSquarePlus } from '@fortawesome/free-solid-svg-icons'
import { faComment } from '@fortawesome/free-regular-svg-icons'
import { STATUS_COLOR } from '../components/ui'
import { cx } from '../components/kit'
import { BRAND } from '../brand'
import type { EventRow } from '../data/seed'

/* Week / Day / Timeline views (reference: research/screenshots/51..53). */

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const us = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** "4:00 pm" -> minutes after midnight */
const mins = (t: string) => {
  const m = t.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i)
  if (!m) return 0
  let h = +m[1] % 12
  if (m[3].toLowerCase() === 'pm') h += 12
  return h * 60 + (m[2] ? +m[2] : 0)
}
const span = (e: EventRow) => { const s = mins(e.start); const en = e.end ? mins(e.end) : s + 60; return [s, Math.max(en, s + 30)] as const }
const hm = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}`

const HOUR_PX = 42
const FIRST = 6, LAST = 22 // 6am .. 10pm rows
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`

export function weekStart(d: Date) { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return s }

function Block({ e, top, height, left = 0, width = 100 }: { e: EventRow; top: number; height: number; left?: number; width?: number }) {
  const [s, en] = span(e)
  const c = STATUS_COLOR[e.status]
  return (
    <Link to={`/events/${e.id}`} className="absolute overflow-hidden border text-[14px] leading-[20px] text-heading hover:no-underline hover:brightness-95"
      style={{ top, height, left: `calc(${left}% + 2px)`, width: `calc(${width}% - 4px)`, borderColor: c, background: `color-mix(in srgb, ${c} 35%, white)` }}>
      <div className="px-[2px] text-white" style={{ background: c }}>{hm(s)} - {hm(en)}</div>
      <div className="px-[2px]">{e.name}</div>
      {e.guests !== undefined && height > 60 && <div className="px-[2px] text-[11px]">{e.guests} Guests</div>}
    </Link>
  )
}

/** Lay out overlapping events side by side within a column. */
function layout(evs: EventRow[]) {
  const sorted = [...evs].sort((a, b) => span(a)[0] - span(b)[0])
  const cols: number[] = []
  const placed = sorted.map(e => {
    const [s, en] = span(e)
    let c = cols.findIndex(end => end <= s)
    if (c === -1) { c = cols.length; cols.push(en) } else cols[c] = en
    return { e, c }
  })
  const n = Math.max(cols.length, 1)
  return placed.map(p => ({ ...p, n }))
}

function HourGrid({ days, events, notesRow }: { days: Date[]; events: EventRow[]; notesRow: boolean }) {
  const hours = Array.from({ length: LAST - FIRST + 1 }, (_, i) => FIRST + i)
  return (
    <div className="border border-[#ddd]">
      {days.length > 1 && (
        <div className="grid border-b border-[#ddd]" style={{ gridTemplateColumns: `45px repeat(${days.length}, 1fr)` }}>
          <div />
          {days.map(d => <div key={iso(d)} className="border-l border-[#ddd] py-[2px] text-center text-[14px] font-bold text-heading">{DOW[d.getDay()]} {d.getMonth() + 1}/{d.getDate()}/{String(d.getFullYear()).slice(2)}</div>)}
        </div>
      )}
      {notesRow && (
        <div className="grid border-b border-[#ddd]" style={{ gridTemplateColumns: `45px repeat(${days.length}, 1fr)` }}>
          <div className="pr-[2px] text-right text-[14px] font-bold text-heading">Notes</div>
          {days.map(d => <div key={iso(d)} className="border-l border-[#ddd] px-[8px]"><FontAwesomeIcon icon={faComment} className="text-[10px] text-primary" /></div>)}
        </div>
      )}
      <div className="relative grid" style={{ gridTemplateColumns: `45px repeat(${days.length}, 1fr)` }}>
        <div>{hours.map(h => <div key={h} className="border-b border-[#ddd] pr-[4px] text-right text-[14px] leading-[20px] text-heading" style={{ height: HOUR_PX }}>{hourLabel(h)}</div>)}</div>
        {days.map(d => {
          const dayEv = layout(events.filter(e => e.date === iso(d)))
          return (
            <div key={iso(d)} className="relative border-l border-[#ddd]">
              {hours.map(h => <div key={h} className="border-b border-[#ddd]" style={{ height: HOUR_PX, backgroundImage: 'linear-gradient(to bottom, transparent 50%, #f0f0f0 50%, #f0f0f0 calc(50% + 1px), transparent calc(50% + 1px))' }} />)}
              {dayEv.map(({ e, c, n }) => {
                const [s, en] = span(e)
                const top = ((s - FIRST * 60) / 60) * HOUR_PX
                return <Block key={e.id} e={e} top={Math.max(top, 0)} height={((en - s) / 60) * HOUR_PX} left={(c / n) * 100} width={100 / n} />
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function WeekView({ cursor, events }: { cursor: Date; events: EventRow[] }) {
  const s = weekStart(cursor)
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return d })
  return <HourGrid days={days} events={events} notesRow />
}

export function DayView({ cursor, events }: { cursor: Date; events: EventRow[] }) {
  return (
    <>
      <div className="mb-[8px] flex items-center justify-between border-b-2 border-[#999] px-[8px] pb-[4px] text-[12px] text-heading">
        0 Notes for {us(cursor)}
        <button className="cursor-pointer rounded-[3px] border border-line bg-white px-[5px] text-[12px] text-link hover:bg-[#f4f4f4]">+ New Note</button>
      </div>
      <HourGrid days={[cursor]} events={events} notesRow={false} />
    </>
  )
}

const AREAS = ['Drop-Off Catering', 'Full-Service Catering', 'Pick-Up Catering', 'Hotel', 'Banquets', 'Clubs', 'In House', 'Outdoors', 'Raw Banquets', 'Dining Room (Food Tastings)', 'Unassigned']
const STYLE_AREA: Record<string, string> = { dropoff: 'Drop-Off Catering', catering: 'Full-Service Catering', pickup: 'Pick-Up Catering' }
const areaOf = (e: EventRow) => (AREAS.includes(e.room) ? e.room : STYLE_AREA[e.style] ?? 'Unassigned')

export function TimelineView({ cursor, events }: { cursor: Date; events: EventRow[] }) {
  const [open, setOpen] = useState(true)
  const hours = Array.from({ length: 18 }, (_, i) => 6 + i) // 6am .. 11pm
  const COL = 100 / hours.length
  const dayEv = events.filter(e => e.date === iso(cursor))
  const row = 'flex h-[37px] items-center border-b border-[#ddd]'
  const Lanes = ({ children }: { children?: React.ReactNode }) => (
    <div className="relative flex h-full flex-1">
      {hours.map(h => <div key={h} className="h-full flex-1 border-l border-[#ddd]" style={{ backgroundImage: 'linear-gradient(to right, transparent 50%, #eee 50%, #eee calc(50% + 1px), transparent calc(50% + 1px))' }} />)}
      {children}
    </div>
  )
  return (
    <>
      <div className="border border-[#ddd]">
        <div className={cx(row, 'font-bold text-heading')}>
          <div className="w-[333px] shrink-0 border-r-2 border-[#ddd] px-[25px] text-[14px]">Areas</div>
          <div className="flex h-full flex-1">{hours.map(h => <div key={h} className="flex flex-1 items-center border-l border-[#ddd] px-[6px] text-[14px]">{hourLabel(h)}</div>)}</div>
        </div>
        <div className={row}>
          <div className="w-[333px] shrink-0 border-r-2 border-[#ddd] px-[25px] text-[14px] text-heading">Notes <a href="#" className="ml-[6px] text-[12px]">Add note</a></div>
          <Lanes />
        </div>
        <div className={row}>
          <button onClick={() => setOpen(o => !o)} className="flex h-full w-[333px] shrink-0 cursor-pointer items-center gap-[4px] border-r-2 border-[#ddd] px-[10px] text-left text-[14px] text-heading">
            <FontAwesomeIcon icon={open ? faSquareMinus : faSquarePlus} className="text-[12px] text-[#888]" />{BRAND.location}
          </button>
          <Lanes />
        </div>
        {open && AREAS.map(a => (
          <div key={a} className={row}>
            <div className="w-[333px] shrink-0 border-r-2 border-[#ddd] pl-[38px] text-[14px] text-heading">{a}</div>
            <Lanes>
              {dayEv.filter(e => areaOf(e) === a).map(e => {
                const [s, en] = span(e)
                const left = ((s - 6 * 60) / 60) * COL
                const c = STATUS_COLOR[e.status]
                return (
                  <Link key={e.id} to={`/events/${e.id}`} className="absolute top-[4px] h-[28px] overflow-hidden border px-[4px] text-[12px] leading-[26px] whitespace-nowrap text-heading hover:no-underline"
                    style={{ left: `${Math.max(left, 0)}%`, width: `${((en - s) / 60) * COL}%`, borderColor: c, background: `color-mix(in srgb, ${c} 35%, white)` }}>
                    {hm(s)} {e.name}
                  </Link>
                )
              })}
            </Lanes>
          </div>
        ))}
        <div className="flex h-[184px]"><div className="w-[333px] shrink-0 border-r-2 border-[#ddd]" /><Lanes /></div>
      </div>
      <div className="mt-[12px] flex justify-end">
        <button className="h-[34px] cursor-pointer rounded-[3px] border border-line bg-white px-[12px] text-[14px] text-heading hover:bg-[#f4f4f4]"><FontAwesomeIcon icon={faDownload} className="mr-[5px]" />Export</button>
      </div>
    </>
  )
}
