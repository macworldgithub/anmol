import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCalendarDays, faCircleExclamation } from '@fortawesome/free-solid-svg-icons'
import { faClock } from '@fortawesome/free-regular-svg-icons'
import { parseDate, parseTime } from '../api/store'
import { cx } from './kit'

/* Date and time inputs that work like the live app's: a two-month calendar (jQuery UI datepicker: Monday first,
   month/year lists, Today/Done) and a half-hour time list (its "timeselect"). Both stay plain text inputs, so typing
   still works and the form reads them by name. */

const inputCls = 'h-[34px] w-full max-w-full rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none focus:border-primary'
const addonCls = 'flex h-[34px] w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-l-[1px] border border-r-0 border-[#e5e6e7] bg-white text-[14px] text-body'

/** Sets an uncontrolled input's value and tells the form (draft autosave) it changed. */
function setInput(el: HTMLInputElement, v: string) {
  if (el.value === v) return
  el.value = v
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}
/** Another input of the same form, by name. */
const sibling = (el: HTMLInputElement | null, name?: string) =>
  name && el?.form ? (el.form.elements.namedItem(name) as HTMLInputElement | null) : null

/** Closes a popup on a mouse press outside `box`. */
function useOutside(box: React.RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) close() }
    document.addEventListener('mousedown', down)
    return () => document.removeEventListener('mousedown', down)
  }, [box, open, close])
}

/** Where a popup of this size fits next to `el`: above when there is no room below, right-aligned at the screen edge. */
function place(el: HTMLElement, w: number, h: number) {
  const r = el.getBoundingClientRect()
  const below = window.innerHeight - r.bottom - 60 // the Create/Cancel bar
  return { up: below < h && r.top > below, right: r.left + w > window.innerWidth - 10 && r.right - w > 0 }
}

/* ---------------- time ---------------- */

const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m }
const fromMin = (n: number) => { const x = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}` }
/** '18:30' -> '6:30pm', the live app's time format. */
/** '6:00pm' -> '6:00 PM': how Tripleseat shows an event's saved start and end time on its edit form */
const capsTime = (v: string) => v.replace(/\s*(am|pm)$/i, m => ' ' + m.trim().toUpperCase())
const SAVED_CAPS = /^\d{1,2}:\d{2} [AP]M$/
const show12 = (hm: string) => { const [h, m] = hm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}` }
/** A typed time in that format ('6pm' -> '6:00pm'); text that isn't a time is left as typed. When a time was typed
 *  after one that was already there ('7:00pm10pm', typing into an end time that filled itself in), the last one wins. */
const tidyTime = (s?: string) => {
  const v = (s ?? '').trim()
  const t = parseTime(v) ?? parseTime(/^\d{1,2}(?::?\d{2})?\s*(?:am|pm)\s*(\d.*)$/i.exec(v)?.[1])
  return t ? show12(t) : (s ?? '')
}

/** A time field with the half-hour list. `after` names the start time when this is an end time: its list then starts
 *  half an hour after the start and shows the length ("7:00pm (1 hour)"). `moves` names the end time when this is a
 *  start time: picking a start moves the end too, keeping the length (an hour when there was none). */
export function TimeInput({ name, defaultValue, width, addon = true, after, moves, caps }: {
  name?: string; defaultValue?: string; width?: number; addon?: boolean; after?: string; moves?: string; caps?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<{ v: string; label: string }[]>([])
  const [hover, setHover] = useState(-1)
  const [cur, setCur] = useState(-1)
  const [pos, setPos] = useState({ up: false, right: false })
  const scrollTo = useRef(0)
  /** the value when the field got focus (a start time moves its end time by the change) */
  const before = useRef<string>('')

  const show = () => {
    const el = input.current
    if (!el) return
    const from = parseTime(sibling(el, after)?.value)
    const first = from ? toMin(from) + 30 : 0
    const next = Array.from({ length: 48 }, (_, i) => {
      const v = show12(fromMin(first + i * 30))
      return { v, label: from && i % 2 === 1 ? `${v} (${Math.ceil(i / 2)} hours)` : v } // "(1 hours)" as Tripleseat writes it
    })
    const now = parseTime(el.value)
    const at = now ? next.findIndex(x => parseTime(x.v) === now) : -1
    setItems(next); setCur(at); setHover(-1)
    scrollTo.current = at >= 0 ? at : from ? 0 : 26 // Tripleseat scrolls to item 26 at 20px a row, so about 9:00am shows first
    setPos(place(el, 160, 152))
    setOpen(true)
  }
  useLayoutEffect(() => { if (open && list.current) list.current.scrollTop = Math.max(0, (scrollTo.current - 3) * 20) }, [open])
  useOutside(box, open, () => setOpen(false))

  /** A start time moved: move its end time too, keeping the length. */
  const follow = () => {
    const el = input.current, end = sibling(el, moves), now = parseTime(el?.value)
    if (!el || !end || !now) return
    const was = parseTime(before.current), endWas = parseTime(end.value)
    if (was === now && endWas) return
    const len = was && endWas ? ((toMin(endWas) - toMin(was)) % 1440 + 1440) % 1440 : 60
    setInput(end, show12(fromMin(toMin(now) + len)))
    before.current = el.value
  }
  const pick = (v: string) => {
    const el = input.current
    if (!el) return
    setInput(el, v); setOpen(false); follow()
  }
  const move = (d: number) => {
    const i = Math.min(items.length - 1, Math.max(0, (hover < 0 ? cur : hover) + d))
    setHover(i)
    if (list.current) list.current.scrollTop = Math.max(0, (i - 3) * 20)
  }
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) show(); else move(e.key === 'ArrowDown' ? 1 : -1); return }
    if (e.key === 'Enter') { if (open && hover >= 0) { e.preventDefault(); pick(items[hover].v) } return }
    if (open) setOpen(false) // typing closes the list, like the live app
  }
  const onBlur = () => {
    const el = input.current
    setOpen(false)
    if (!el) return
    const t = tidyTime(el.value)
    if (t !== el.value && !SAVED_CAPS.test(el.value)) setInput(el, t)
    follow()
  }

  return (
    <div ref={box} className="relative flex max-w-full" style={width ? { width } : undefined}>
      {addon && <span className={addonCls} onMouseDown={e => { e.preventDefault(); input.current?.focus(); show() }}><FontAwesomeIcon icon={faClock} className="text-[13px]" /></span>}
      <input ref={input} name={name} defaultValue={caps ? capsTime(tidyTime(defaultValue)) : tidyTime(defaultValue)} autoComplete="off" aria-label={name ? undefined : 'Time'}
        onFocus={() => { before.current = input.current?.value ?? ''; show() }} onClick={() => { if (!open) show() }} onKeyDown={onKey} onBlur={onBlur}
        className={cx(inputCls, 'min-w-0 flex-1')} />
      {open && (
        <div ref={list} role="listbox" onMouseDown={e => e.preventDefault()}
          className={cx('absolute z-[1000] h-[152px] w-[160px] overflow-x-hidden overflow-y-scroll border border-[#ccc] bg-white text-[#333] shadow-[0_5px_10px_rgba(0,0,0,0.2)]',
            pos.up ? 'bottom-full mb-[2px]' : 'top-full mt-[2px]', pos.right ? 'right-0' : 'left-0')}>
          {items.map((x, i) => (
            <div key={x.v} role="option" aria-selected={i === hover} onMouseEnter={() => setHover(i)} onClick={() => pick(x.v)}
              className={cx('h-[25px] cursor-pointer px-[8px] text-[14px] leading-[25px] whitespace-nowrap uppercase',
                i === hover ? 'bg-[#88e5d3] text-white' : i === cur ? 'bg-[#4780a2] text-white' : 'text-[#676a6c]')}>{x.label}</div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------------- date ---------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS: [string, string][] = [['Mo', 'Monday'], ['Tu', 'Tuesday'], ['We', 'Wednesday'], ['Th', 'Thursday'], ['Fr', 'Friday'], ['Sa', 'Saturday'], ['Su', 'Sunday']]
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
/** '2026-12-08' -> '12/8/2026' */
const usDate = (v: string) => { const [y, m, d] = v.split('-'); return `${+m}/${+d}/${y}` }
const localToday = () => { const n = new Date(); return iso(n.getFullYear(), n.getMonth(), n.getDate()) }

/** A date field with the two-month calendar. `min` (ISO) greys out earlier days, like a new event's date;
 *  `onDate` gets the ISO date (or '' when cleared) whenever it changes. */
export function DateInput({ name, defaultValue, width, blank, min, onDate }: {
  name?: string; defaultValue?: string; width?: number; blank?: boolean; min?: string; onDate?: (iso: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState<string | null>(() => parseDate(defaultValue))
  const [view, setView] = useState<[number, number]>([0, 0]) // year, month of the left calendar
  const [pos, setPos] = useState({ up: false, right: false })
  const [bad, setBad] = useState(false)
  useOutside(box, open, () => setOpen(false))

  const minY = min ? +min.slice(0, 4) : 0, minM = min ? +min.slice(5, 7) - 1 : 0
  const atStart = (y: number, m: number) => !!min && (y < minY || (y === minY && m <= minM))
  const show = () => {
    const el = input.current
    if (!el) return
    const cur = parseDate(el.value) ?? sel ?? (min && min > localToday() ? min : localToday())
    setView([+cur.slice(0, 4), +cur.slice(5, 7) - 1])
    // phones show one month (see below), so the pop-up is half as wide there
    setPos(place(el, window.innerWidth < 640 ? 266 : 524, 290))
    setOpen(true)
  }
  const choose = (v: string) => {
    const el = input.current
    if (!el) return
    setInput(el, usDate(v)); setSel(v); setBad(false); setOpen(false); onDate?.(v)
  }
  const step = (d: number) => setView(([y, m]) => { const n = y * 12 + m + d; return [Math.floor(n / 12), n % 12] })
  const typed = () => {
    const el = input.current
    if (!el) return
    const v = parseDate(el.value)
    setSel(v)
    if (v) { setView([+v.slice(0, 4), +v.slice(5, 7) - 1]); setBad(false) }
    onDate?.(v ?? '')
  }

  const month = (y: number, m: number, first: boolean) => {
    const lead = (new Date(y, m, 1).getDay() + 6) % 7 // Monday first
    const days = new Date(y, m + 1, 0).getDate()
    const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
    while (cells.length % 7) cells.push(null)
    const today = localToday()
    const years = Array.from({ length: 21 }, (_, i) => y - 10 + i).filter(x => !min || x >= minY)
    const months = MONTHS.map((n, i) => [n, i] as const).filter(([, i]) => !min || y > minY || i >= minM)
    const arrow = 'absolute top-[3px] flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-[4px] text-[15.4px] font-bold text-[#222] hover:bg-[#f1efec] disabled:cursor-default disabled:opacity-30'
    const pick = 'h-[21px] cursor-pointer rounded-[1px] border border-[#e5e6e7] bg-white text-[14px] font-bold text-[#222] outline-none focus:border-[#1ab394]'
    return (
      <div className={cx('w-[256px] px-[2px]', first ? 'sm:border-r sm:border-[#ccc]' : 'max-sm:hidden')}>
        <div className="relative flex h-[32px] items-center justify-center text-[#222]">
          {first ? (<>
            <button type="button" title="Prev" aria-label="Previous month" disabled={atStart(y, m)} onClick={() => step(-1)} className={cx(arrow, 'left-[3px]')}>«</button>
            {/* on phones the second month is hidden, so the first one carries the "next" arrow */}
            <button type="button" title="Next" aria-label="Next month" onClick={() => step(1)} className={cx(arrow, 'right-[3px] sm:hidden')}>»</button>
          </>) : (
            <button type="button" title="Next" aria-label="Next month" onClick={() => step(1)} className={cx(arrow, 'right-[3px]')}>»</button>
          )}
          {first ? (
            <span className="flex gap-[4px]">
              <select aria-label="Month" value={m} onChange={e => setView([y, +e.target.value])} className={cx(pick, 'w-[84px]')}>
                {months.map(([n, i]) => <option key={n} value={i}>{n}</option>)}
              </select>
              <select aria-label="Year" value={y} onChange={e => { const ny = +e.target.value; setView([ny, ny === minY && min && m < minM ? minM : m]) }} className={cx(pick, 'w-[78px]')}>
                {years.map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            </span>
          ) : <span className="text-[15.4px] leading-[28px] font-bold uppercase">{MONTH_NAMES[m]} {y}</span>}
        </div>
        <table className="mx-auto mb-[5px] w-[95%] border-collapse text-center text-[13.86px]">
          <thead><tr>{DAYS.map(([d, full]) => <th key={d} scope="col" className="px-[4px] py-[9.7px] leading-[20px] font-bold text-black"><span title={full}>{d}</span></th>)}</tr></thead>
          <tbody>
            {Array.from({ length: cells.length / 7 }, (_, r) => (
              <tr key={r}>{cells.slice(r * 7, r * 7 + 7).map((d, c) => {
                if (d === null) return <td key={c} className="p-[1px]" />
                const v = iso(y, m, d), off = !!min && v < min
                return (
                  <td key={c} className="p-[1px]">
                    <button type="button" disabled={off} onClick={() => choose(v)} aria-label={usDate(v)} aria-pressed={v === sel}
                      className={cx('mx-auto block h-[30px] w-[30px] rounded-[4px] text-center text-[13.86px] leading-[15px]',
                        off ? 'cursor-default text-[#c8c8c8]'
                          : v === sel ? 'cursor-pointer bg-[#88e5d3] text-white hover:bg-[#305f58]'
                            : v === today ? 'cursor-pointer bg-[#f1efec] text-black'
                              : 'cursor-pointer text-black hover:bg-[#f1efec]')}>{d}</button>
                  </td>
                )
              })}</tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  const [y, m] = view
  const next = m === 11 ? [y + 1, 0] : [y, m + 1]
  return (
    <div className="max-w-full" style={width ? { width } : undefined}>
      {/* focus moving to another field closes the calendar (a click outside is handled by useOutside) */}
      <div ref={box} className="relative flex" onBlur={e => { const to = e.relatedTarget as Node | null; if (to && !box.current?.contains(to)) setOpen(false) }}>
        <span className={addonCls} onMouseDown={e => { e.preventDefault(); input.current?.focus(); show() }}>
          <FontAwesomeIcon icon={faCalendarDays} className={blank ? 'text-[11px] text-[#999]' : 'text-[13px]'} />
        </span>
        <input ref={input} name={name} defaultValue={defaultValue} autoComplete="off"
          onFocus={show} onClick={() => { if (!open) show() }} onInput={typed}
          onKeyDown={e => { if (e.key === 'Escape' || e.key === 'Tab') setOpen(false); if (e.key === 'Enter' && open) { e.preventDefault(); setOpen(false) } }}
          onBlur={() => { const v = input.current?.value.trim() ?? ''; setBad(!!v && !parseDate(v)) }}
          className={cx(inputCls, 'min-w-0 flex-1')} />
        {open && (
          <div role="dialog" aria-label="Choose a date"
            className={cx('absolute z-[1000] w-[524px] rounded-[5px] border max-sm:w-[266px] border-[#ccc] bg-white px-[3px] pt-[3px] text-[15.4px] leading-[22px] shadow-[0_5px_10px_rgba(0,0,0,0.2)]',
              pos.up ? 'bottom-full mb-[2px]' : 'top-full mt-[2px]', pos.right ? 'right-0' : 'left-0')}>
            <div className="flex">{month(y, m, true)}{month(next[0], next[1], false)}</div>
            <div className="mt-[6px] flex justify-between px-[3px] pb-[6px]">
              <PickerBtn onClick={() => { const t = localToday(); if (!min || t >= min) choose(t); else setView([minY, minM]) }}>Today</PickerBtn>
              <PickerBtn primary onClick={() => setOpen(false)}>Done</PickerBtn>
            </div>
          </div>
        )}
      </div>
      {bad && (
        <span className="mt-[6px] inline-flex items-center gap-[4px] rounded-[3px] bg-[#c9302c] px-[6px] py-[2px] text-[11px] font-bold text-white">
          <FontAwesomeIcon icon={faCircleExclamation} />Invalid date or time
        </span>
      )}
    </div>
  )
}

function PickerBtn({ children, primary, onClick }: { children: ReactNode; primary?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      data-primary={primary || undefined}
      className="h-[22px] cursor-pointer rounded-[3px] bg-[#31625b] px-[5px] py-[1px] text-[12px] leading-[18px] text-white hover:bg-[#305f58]">
      {children}
    </button>
  )
}
