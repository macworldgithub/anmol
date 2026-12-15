import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCalendarDays, faChevronLeft, faChevronRight, faCircleExclamation } from '@fortawesome/free-solid-svg-icons'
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
export function TimeInput({ name, defaultValue, width, addon = true, after, moves }: {
  name?: string; defaultValue?: string; width?: number; addon?: boolean; after?: string; moves?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<{ v: string; label: string }[]>([])
  const [hover, setHover] = useState(-1)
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
      const hrs = Math.ceil(i / 2)
      return { v, label: from && i % 2 === 1 ? `${v} (${hrs} hour${hrs === 1 ? '' : 's'})` : v }
    })
    const cur = parseTime(el.value)
    const at = cur ? next.findIndex(x => parseTime(x.v) === cur) : -1
    setItems(next); setHover(at)
    scrollTo.current = at >= 0 ? at : from ? 0 : 26 // 1:00pm, like the live list
    setPos(place(el, 160, 200))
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
    const i = Math.min(items.length - 1, Math.max(0, (hover < 0 ? -1 : hover) + d))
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
    if (t !== el.value) setInput(el, t)
    follow()
  }

  return (
    <div ref={box} className="relative flex max-w-full" style={width ? { width } : undefined}>
      {addon && <span className={addonCls} onMouseDown={e => { e.preventDefault(); input.current?.focus(); show() }}><FontAwesomeIcon icon={faClock} className="text-[13px]" /></span>}
      <input ref={input} name={name} defaultValue={tidyTime(defaultValue)} autoComplete="off" aria-label={name ? undefined : 'Time'}
        onFocus={() => { before.current = input.current?.value ?? ''; show() }} onClick={() => { if (!open) show() }} onKeyDown={onKey} onBlur={onBlur}
        className={cx(inputCls, 'min-w-0 flex-1')} />
      {open && (
        <div ref={list} role="listbox" onMouseDown={e => e.preventDefault()}
          className={cx('absolute z-[1000] max-h-[200px] w-[200px] overflow-y-auto border border-[#c2c2c2] bg-white py-[2px] shadow-[0_6px_12px_rgba(0,0,0,0.175)]',
            pos.up ? 'bottom-full mb-[2px]' : 'top-full mt-[2px]', pos.right ? 'right-0' : 'left-0')}>
          {items.map((x, i) => (
            <div key={x.v} role="option" aria-selected={i === hover} onMouseEnter={() => setHover(i)} onClick={() => pick(x.v)}
              className={cx('h-[20px] cursor-pointer truncate px-[10px] text-[13px] leading-[20px]', i === hover ? 'bg-primary text-white' : 'text-body')}>{x.label}</div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------------- date ---------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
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
    setPos(place(el, 480, 290))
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
    return (
      <div className="w-[224px]">
        <div className="relative flex h-[30px] items-center justify-center rounded-[3px] bg-[#f5f5f5] text-[13px] font-bold text-heading">
          {first ? (
            <button type="button" title="Prev" aria-label="Previous month" disabled={atStart(y, m)} onClick={() => step(-1)}
              className="absolute left-[4px] flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-[3px] text-primary hover:bg-white disabled:cursor-default disabled:opacity-30"><FontAwesomeIcon icon={faChevronLeft} className="text-[11px]" /></button>
          ) : (
            <button type="button" title="Next" aria-label="Next month" onClick={() => step(1)}
              className="absolute right-[4px] flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-[3px] text-primary hover:bg-white"><FontAwesomeIcon icon={faChevronRight} className="text-[11px]" /></button>
          )}
          {first ? (
            <span className="flex gap-[4px]">
              <select aria-label="Month" value={m} onChange={e => setView([y, +e.target.value])} className="h-[22px] cursor-pointer rounded-[2px] border border-[#ccc] bg-white px-[2px] text-[12px] font-normal">
                {months.map(([n, i]) => <option key={n} value={i}>{n}</option>)}
              </select>
              <select aria-label="Year" value={y} onChange={e => { const ny = +e.target.value; setView([ny, ny === minY && min && m < minM ? minM : m]) }} className="h-[22px] cursor-pointer rounded-[2px] border border-[#ccc] bg-white px-[2px] text-[12px] font-normal">
                {years.map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            </span>
          ) : <span>{MONTHS[m]} {y}</span>}
        </div>
        <table className="mt-[4px] w-full border-collapse text-center text-[12px]">
          <thead><tr>{DAYS.map(([d, full], i) => <th key={d} scope="col" className={cx('h-[24px] font-bold', i > 4 ? 'text-heading' : 'text-body')}><span title={full}>{d}</span></th>)}</tr></thead>
          <tbody>
            {Array.from({ length: cells.length / 7 }, (_, r) => (
              <tr key={r}>{cells.slice(r * 7, r * 7 + 7).map((d, c) => {
                if (d === null) return <td key={c} />
                const v = iso(y, m, d), off = !!min && v < min
                return (
                  <td key={c} className="p-[1px]">
                    <button type="button" disabled={off} onClick={() => choose(v)} aria-label={usDate(v)} aria-pressed={v === sel}
                      className={cx('h-[26px] w-full rounded-[2px] border text-[12px]',
                        off ? 'cursor-default border-transparent text-[#c8c8c8]'
                          : v === sel ? 'cursor-pointer border-primary bg-primary font-bold text-white'
                            : v === today ? 'cursor-pointer border-[#fcd77a] bg-[#fff6d5] text-heading hover:border-primary'
                              : 'cursor-pointer border-[#eee] bg-[#fafafa] text-heading hover:border-primary hover:bg-white')}>{d}</button>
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
      <div ref={box} className="relative flex">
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
            className={cx('absolute z-[1000] w-[480px] rounded-[3px] border border-[#c2c2c2] bg-white p-[8px] shadow-[0_6px_12px_rgba(0,0,0,0.175)]',
              pos.up ? 'bottom-full mb-[2px]' : 'top-full mt-[2px]', pos.right ? 'right-0' : 'left-0')}>
            <div className="flex justify-between gap-[12px]">{month(y, m, true)}{month(next[0], next[1], false)}</div>
            <div className="mt-[8px] flex justify-between border-t border-[#eee] pt-[8px]">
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
      className={cx('h-[26px] cursor-pointer rounded-[3px] border px-[10px] text-[12px]', primary ? 'border-primary bg-primary text-white hover:bg-primary-hover' : 'border-line bg-white text-primary hover:bg-[#f4f4f4]')}>
      {children}
    </button>
  )
}
