import { createContext, useContext, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ApiError, api, del, post } from '../api/client'
import { useApi } from '../api/related'
import { Link, useNavigate } from 'react-router-dom'
import { twMerge } from 'tailwind-merge'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
  faEye, faCaretDown, faSliders, faXmark, faCircleInfo, faFile, faGear, faPen, faUser,
} from '@fortawesome/free-solid-svg-icons'
import { faClock } from '@fortawesome/free-regular-svg-icons'
import { Avatar, Button, Dropdown, MenuItem, StatusLetter, type Status } from './ui'
import { ACCOUNTS, CONTACTS, EVENTS, LOCATION, contactName, accountOfContact, initials, longDate, money, whereOf, type EventRow } from '../data/seed'

/** Joins class names; later Tailwind classes override earlier conflicting ones (tailwind-merge). */
export const cx = (...c: (string | false | undefined | null)[]) => twMerge(c.filter(Boolean).join(' '))

/* ---------- toolbar (white band under the page title) ---------- */
export function Toolbar({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-[10px] bg-white px-[10px] py-[20px]">
      <div className="flex min-w-0 flex-wrap items-center gap-[10px]">{left}</div>
      <div className="flex min-w-0 flex-wrap items-center gap-[10px]">{right}</div>
    </div>
  )
}

/** Green "👁 Upcoming Events ▾" view switcher. */
export function ViewDropdown<T extends string>({ value, options, onChange, icon = faEye }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; icon?: IconDefinition
}) {
  const label = options.find(o => o.value === value)?.label ?? value
  return (
    <Dropdown trigger={() => (
      <Button><FontAwesomeIcon icon={icon} className="text-[13px]" /><span className="-ml-[2px]">{label}</span><FontAwesomeIcon icon={faCaretDown} className="-ml-[3px] text-[11px]" /></Button>
    )}>
      {options.map(o => <MenuItem key={o.value} onClick={() => onChange(o.value)}>{o.label}</MenuItem>)}
    </Dropdown>
  )
}

export function SearchBox({ value, onChange, placeholder = 'Search by Name...', width = 225 }: {
  value: string; onChange: (v: string) => void; placeholder?: string; width?: number
}) {
  return (
    <input
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      style={{ width }}
      className="h-[34px] max-w-full min-w-0 rounded-[1px] border border-line-input bg-white px-3 text-[14px] text-body outline-none placeholder:text-[#999] focus:border-primary"
    />
  )
}

/* ---------- filters drawer ---------- */
export interface FilterSection { title: string; body: ReactNode }
/** Section title -> keys the user unchecked. An empty object shows everything. */
export type FilterValues = Record<string, string[]>
type SavedFilter = { id: number; name: string; filters: FilterValues }

const FilterCtx = createContext<{ values: FilterValues; set: (title: string, off: string[]) => void } | null>(null)
const SectionCtx = createContext('')

/** True when `key` passes the `title` section of applied filters. */
export const passes = (f: FilterValues, title: string, key?: string | null) => !(f[title]?.length) || !f[title].includes(key ?? '')

/** Filters drawer. Check lists inside it are tracked; Apply hands the result to `onApply`. With `page`, the
 *  "Favorites" section lists the user's saved filter sets and saves the current one (stored per user). */
export function FiltersButton({ sections, page, onApply }: { sections: FilterSection[]; page?: string; onApply?: (f: FilterValues) => void }) {
  const [open, setOpen] = useState(false)
  const [applied, setApplied] = useState<FilterValues>({})
  const [draft, setDraft] = useState<FilterValues>({})
  const [saved, reloadSaved] = useApi<SavedFilter[]>(page && open ? `/sidebar_filters?page=${page}` : null)
  const [err, setErr] = useState('')
  const apply = (f: FilterValues) => { setApplied(f); setDraft(f); onApply?.(f); setOpen(false) }
  const saveAs = async () => {
    const name = window.prompt('Save current filters as:')?.trim()
    if (!name) return
    setErr('')
    try { await post('/sidebar_filters', { page, name, filters: draft }); reloadSaved() } catch (e) { setErr(e instanceof ApiError && e.fields.name ? `Name ${e.fields.name}` : e instanceof Error ? e.message : String(e)) }
  }
  const favorites = (
    <div className="space-y-[4px] text-[13px]">
      {saved?.map(f => (
        <div key={f.id} className="group flex items-center justify-between">
          <a href="#" onClick={e => { e.preventDefault(); apply(f.filters) }}>{f.name}</a>
          <button aria-label={`Delete ${f.name}`} className="invisible cursor-pointer text-muted group-hover:visible" onClick={() => void del(`/sidebar_filters/${f.id}`).then(reloadSaved)}><FontAwesomeIcon icon={faXmark} /></button>
        </div>
      ))}
      <a href="#" className="text-[13px]" onClick={e => { e.preventDefault(); void saveAs() }}>Save current filters as…</a>
      {err && <p role="alert" className="text-[#a94442]">{err}</p>}
    </div>
  )
  return (
    <>
      <Button onClick={() => { setDraft(applied); setOpen(true) }}><FontAwesomeIcon icon={faSliders} className="text-[13px]" />Filters</Button>
      {open && (
        <div className="fixed inset-0 z-[1100]" onClick={() => setOpen(false)}>
          <aside onClick={e => e.stopPropagation()} className="absolute top-0 right-0 bottom-0 flex w-[min(340px,100vw)] flex-col bg-white shadow-[-4px_0_16px_rgba(0,0,0,0.15)]">
            <header className="flex items-center justify-between border-b border-line px-[15px] py-[14px]">
              <h2 className="text-[20px] leading-[22px]">Filters</h2>
              <button onClick={() => setOpen(false)} className="cursor-pointer text-[18px] text-icon" aria-label="Close"><FontAwesomeIcon icon={faXmark} /></button>
            </header>
            <FilterCtx.Provider value={{ values: draft, set: (t, off) => setDraft(d => ({ ...d, [t]: off })) }}>
              <div className="flex-1 space-y-[18px] overflow-y-auto p-[15px]">
                {sections.map(s => (
                  <div key={s.title}>
                    <h4 className="mb-[8px] text-[14px] font-bold">{s.title}</h4>
                    <SectionCtx.Provider value={s.title}>{page && s.title === 'Favorites' ? favorites : s.body}</SectionCtx.Provider>
                  </div>
                ))}
              </div>
            </FilterCtx.Provider>
            <footer className="flex justify-end gap-[8px] border-t border-line p-[12px]">
              <Button variant="white" onClick={() => apply({})}>Clear</Button>
              <Button onClick={() => apply(draft)}>Apply Filters</Button>
            </footer>
          </aside>
        </div>
      )}
    </>
  )
}

export function CheckList({ items }: { items: (string | { label: ReactNode; key: string })[] }) {
  const ctx = useContext(FilterCtx), title = useContext(SectionCtx)
  const off = ctx?.values[title] ?? []
  return (
    <div className="space-y-[4px]">
      {items.map(i => {
        const key = typeof i === 'string' ? i : i.key
        return (
          <label key={key} className="flex cursor-pointer items-center gap-[8px] text-[13px]">
            {ctx
              ? <input type="checkbox" className="accent-primary" checked={!off.includes(key)} onChange={e => ctx.set(title, e.target.checked ? off.filter(k => k !== key) : [...off, key])} />
              : <input type="checkbox" className="accent-primary" defaultChecked />} {typeof i === 'string' ? i : i.label}
          </label>
        )
      })}
    </div>
  )
}

/** Checkboxes where checking narrows the list to the checked values (Advanced Filters, Custom Fields). */
export function PickList({ items, fkey }: { items: string[]; fkey?: string }) {
  const ctx = useContext(FilterCtx), title = useContext(SectionCtx)
  const key = fkey ?? title
  const on = ctx?.values[key] ?? []
  if (!items.length) return <p className="text-[13px] text-muted">No values yet</p>
  return (
    <div className="space-y-[4px]">
      {items.map(i => (
        <label key={i} className="flex cursor-pointer items-center gap-[8px] text-[13px]">
          <input type="checkbox" className="accent-primary" checked={on.includes(i)} onChange={e => ctx?.set(key, e.target.checked ? [...on, i] : on.filter(k => k !== i))} /> {i}
        </label>
      ))}
    </div>
  )
}

/** One-choice filter (e.g. "Order by"); the first option is the default. */
export function FilterSelect({ options, fkey }: { options: string[]; fkey?: string }) {
  const ctx = useContext(FilterCtx), title = useContext(SectionCtx)
  const key = fkey ?? title
  return (
    <select aria-label={key} value={ctx?.values[key]?.[0] ?? options[0]} onChange={e => ctx?.set(key, e.target.value === options[0] ? [] : [e.target.value])}
      className="h-[30px] w-full cursor-pointer rounded-[1px] border border-line-input bg-white px-[8px] text-[13px] text-body outline-none focus:border-primary">
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  )
}

/** "From / To" number boxes (stored as [min, max]). */
export function FilterRange({ fkey, label }: { fkey: string; label: string }) {
  const ctx = useContext(FilterCtx)
  const [min = '', max = ''] = ctx?.values[fkey] ?? []
  const set = (a: string, b: string) => ctx?.set(fkey, a || b ? [a, b] : [])
  const box = 'h-[30px] w-[90px] rounded-[1px] border border-line-input px-[8px] text-[13px] outline-none focus:border-primary'
  return (
    <div className="flex items-center gap-[6px] text-[13px]">
      <input aria-label={`${label} from`} inputMode="numeric" placeholder="From" value={min} onChange={e => set(e.target.value.replace(/\D/g, ''), max)} className={box} />
      <span>to</span>
      <input aria-label={`${label} to`} inputMode="numeric" placeholder="To" value={max} onChange={e => set(min, e.target.value.replace(/\D/g, ''))} className={box} />
    </div>
  )
}

/** A link ("Show", "Click to modify") that opens more filter controls under it. Starts open when one of them is in use. */
export function Reveal({ link, keys, children }: { link: string; keys: string[]; children: ReactNode }) {
  const ctx = useContext(FilterCtx)
  const [open, setOpen] = useState(() => keys.some(k => (ctx?.values[k] ?? []).length > 0))
  return (
    <>
      <a href="#" className="text-[13px]" onClick={e => { e.preventDefault(); setOpen(o => !o) }}>{open ? 'Hide' : link}</a>
      {open && <div className="mt-[8px] space-y-[12px] border-l-2 border-line pl-[10px]">{children}</div>}
    </>
  )
}

export function StatusPill({ status }: { status: Status }) {
  return <span className="inline-block rounded-[3px] px-[8px] py-[2px] text-[10px] font-bold tracking-[0.5px] text-white uppercase" style={{ background: `var(--color-st-${status})` }}>{status}</span>
}

export const STYLE_FILTERS = ['On-Premise Event', 'Large Party Reservation', 'Full-Service Catering', 'Pick-Up Catering', 'Drop-Off Catering']

/* ---------- list panels ---------- */
export function ListPanel({ title, children, className }: { title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('border-t border-line bg-white', className)}>
      <h3 className="border-b border-line px-[15px] pt-[11px] pb-[15px] text-[16px] leading-[17.6px]">{title}</h3>
      <div className="p-[10px]">{children}</div>
    </section>
  )
}

export function EmptyGrid({ children }: { children: ReactNode }) {
  return <p className="mb-[10px] px-[5px] py-[5px] text-[14px]">{children}</p>
}

export const thCls = 'border-b border-[#ddd] p-2 text-left text-[14px] font-bold'

/** Status | Name | Who | When | Where table used on Dashboard, Events and contact/account pages. */
export function EventsTable({ rows, className, widths }: { rows: EventRow[]; className?: string; widths?: [number, number, number, number] }) {
  // `widths` are the reference's column widths (px) in its 1238px-wide table (a 1920px screen). In a box at least
  // 1200px wide they are used as they are, as on the reference; in a narrower box they become shares of the row, so the
  // table shrinks instead of spilling. Below 640px the table scrolls sideways inside its box instead of widening the page.
  const col = (i: number) => widths
    ? { className: 'w-[var(--pc)] @min-[1200px]:w-[var(--px)]', style: { '--pc': `${(widths[i] / 1238 * 100).toFixed(2)}%`, '--px': `${widths[i]}px` } as CSSProperties }
    : undefined
  return (
    <div className="@container overflow-x-auto">
    <table className={cx('w-full min-w-[640px] border-collapse', widths && 'table-fixed', className)}>
      <thead>
        <tr>
          <th className={cx(thCls, 'w-[66px]')} style={widths ? { width: widths[0] } : undefined}><span className="sr-only">Status</span></th>
          <th className={cx(thCls, 'w-[39%]', col(1)?.className)} style={col(1)?.style}>Name</th>
          <th className={cx(thCls, 'w-[20%]', col(2)?.className)} style={col(2)?.style}>Who</th>
          <th className={cx(thCls, 'w-[15%]', col(3)?.className)} style={col(3)?.style}>When</th>
          <th className={thCls}>Where</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((e, i) => {
          const who = contactName(e.contactId)
          return (
            <tr key={e.id} className={cx('border-t border-line align-top', i % 2 === 0 ? 'bg-[#f9f9f9]' : 'bg-white')}>
              <td className="py-[10px] pl-[8px]"><StatusLetter status={e.status} /></td>
              <td className="p-2">
                <Link to={`/events/${e.id}`} className="block text-[14px] leading-[15.4px] font-medium text-heading">{e.name}</Link>
                <small className="mt-[5px] block text-muted">
                  {e.guests !== undefined && <><FontAwesomeIcon icon={faUser} className="mr-1 text-[11px] text-[#888]" />{e.guests} exp. guests&nbsp;&nbsp;&nbsp;</>}
                  {money(e.actual)} Actual
                </small>
              </td>
              <td className="p-2">
                <div className="flex gap-[3px]">
                  <Avatar initials={initials(who)} />
                  <div>
                    <Link to={`/contacts/${e.contactId}`} className="block text-[14px] leading-[15.4px] font-medium text-heading">{who}</Link>
                    <small className="text-muted">{accountOfContact(e.contactId)?.name}</small>
                  </div>
                </div>
              </td>
              <td className="p-2">
                <h4 className="text-[14px] leading-[15.4px]">{longDate(e.date)}</h4>
                <small className="mt-1 block"><FontAwesomeIcon icon={faClock} className="mr-1" />{e.start}{e.end && ` — ${e.end}`}</small>
              </td>
              <td className="p-2">
                <h4 className="text-[14px] leading-[15.4px]">{whereOf(e)}</h4>
                <small className="text-muted">{LOCATION}</small>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
    </div>
  )
}

/* ---------- pager ---------- */
/** Slices rows into pages; use with <Pager>. Resets to a valid page when the row count shrinks. */
export function usePaged<T>(rows: T[], size: number) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const cur = Math.min(page, pages)
  return { rows: rows.slice((cur - 1) * size, cur * size), page: cur, pages, setPage }
}

/** Small pager "‹ 1 2 3 4 5 … N ›" with the current page in a grey box. Hidden when there is one page. */
export function Pager({ page, pages, onChange, className }: { page: number; pages: number; onChange: (p: number) => void; className?: string }) {
  if (pages <= 1) return null
  const shown: (number | '…')[] = []
  const head = Math.min(pages, Math.max(5, page + 1))
  for (let i = 1; i <= head; i++) shown.push(i)
  if (head < pages - 1) shown.push('…')
  if (head < pages) shown.push(pages)
  // Measured from the live pager: 16px per digit, a 27x28 box for the current page, "…" 32px wide, thin ‹ › arrows.
  const item = 'flex h-[28px] cursor-pointer items-center justify-center text-[13px] leading-none text-[#5c5f70]'
  return (
    <nav aria-label="Pagination" className={cx('flex items-center pt-[20px] pb-[11px] pl-[17px] font-[Arial,Helvetica,sans-serif]', className)}>
      <button aria-label="Previous page" disabled={page === 1} onClick={() => onChange(page - 1)} className={cx(item, 'mr-[8px] w-[10px] text-[16px] disabled:cursor-default disabled:text-[#b9bcc7]')}>‹</button>
      {shown.map((n, i) => n === '…'
        ? <span key={`e${i}`} className="w-[32px] text-center text-[13px] text-[#5c5f70]">…</span>
        : <button key={n} onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}
            className={cx(item, n === page ? 'w-[27px] rounded-[4px] bg-[#cbd8d6]' : String(n).length > 1 ? 'w-[26px]' : 'w-[16px]')}>{n}</button>)}
      <button aria-label="Next page" disabled={page === pages} onClick={() => onChange(page + 1)} className={cx(item, 'w-[10px] text-[16px] disabled:cursor-default disabled:text-[#b9bcc7]')}>›</button>
    </nav>
  )
}

/** Name link that shows a profile card on hover (account or contact). */
export function NameHover({ kind, id, children, className }: { kind: 'account' | 'contact'; id: number; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  const acc = kind === 'account' ? ACCOUNTS.find(a => a.id === id) : ACCOUNTS.find(a => a.id === CONTACTS.find(c => c.id === id)?.accountId)
  const con = kind === 'contact' ? CONTACTS.find(c => c.id === id) : undefined
  const name = kind === 'account' ? acc?.name : `${con?.first} ${con?.last}`
  const phone = con?.phone ?? CONTACTS.find(c => c.id === acc?.contactIds[0])?.phone
  const owner = (con ?? acc)?.owner
  const to = `/${kind === 'account' ? 'accounts' : 'contacts'}/${id}`
  const row = (label: string, value: ReactNode, cls?: string) => (
    <div className={cx('flex gap-[10px] text-[14px] leading-[26px]', cls)}><span className="w-[60px] shrink-0 font-bold text-[#555]">{label}</span><span className="min-w-0">{value}</span></div>
  )
  return (
    <span className="relative inline-block" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <Link to={to} className={className}>{children}</Link>
      {open && (
        <div className="absolute top-full left-0 z-30 w-[min(432px,calc(100vw-24px))] pt-[6px]">
          <div className="relative rounded-[2px] border border-[#ddd] bg-white p-[20px] pb-[18px] text-left font-normal shadow-[0_3px_10px_rgba(0,0,0,0.18)]">
            <button aria-label="Close" onClick={() => setOpen(false)} className="absolute top-[20px] right-[20px] h-[30px] w-[29px] cursor-pointer rounded-[3px] bg-primary text-[16px] leading-none font-bold text-white">×</button>
            <h3 className="text-[24px] leading-[30px] font-normal text-[#555]">{name}</h3>
            <Link to={to} className="mt-[2px] inline-block rounded-[3px] bg-primary px-[12px] py-[4px] text-[14px] leading-[20px] font-semibold text-white hover:no-underline">View</Link>
            <hr className="mt-[16px] mb-[12px] border-[#ddd]" />
            {row('Phone', phone && <><a href="#">{phone}</a> <span className="ml-[3px] rounded-[3px] bg-rv-chip px-[8px] py-[3px] text-[12px] leading-none font-bold text-[#555]">Main</span></>)}
            <div className="grid grid-cols-2">
              {row('Address', '')}
              {row('Website', acc?.website && <a href="#">{acc.website}</a>)}
            </div>
            {row('Owner', owner)}
          </div>
        </div>
      )}
    </span>
  )
}

export const eventsForContact = (id: number) => EVENTS.filter(e => e.contactId === id)

/* ---------- tabs ---------- */
export interface TabDef { key: string; label: string; count?: number }

/** Detail-page tabs: bordered buttons, active = green fill + white text, count pills. */
export function PillTabs({ tabs, value, onChange }: { tabs: TabDef[]; value: string; onChange: (k: string) => void }) {
  return (
    <div className="flex flex-wrap border-b border-line">
      {tabs.map(t => {
        const active = t.key === value
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={cx(
              'mb-[-1px] flex cursor-pointer items-center gap-[4px] border border-line px-[10px] py-[7px] text-[14px] leading-[20px] font-semibold whitespace-nowrap',
              active ? 'border-primary bg-primary text-white' : 'border-b-line bg-white text-body hover:bg-[#f4f4f4]',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cx('inline-flex h-[21px] min-w-[21px] items-center justify-center rounded-full px-[6px] text-[11px] font-semibold', active ? 'bg-white text-primary' : 'bg-primary text-white')}>{t.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Bootstrap nav-tabs (Directory, Profile, Payments sub-tabs). */
export function NavTabs({ tabs, value, onChange, className, tabCls }: { tabs: TabDef[]; value: string; onChange: (k: string) => void; className?: string; tabCls?: string }) {
  return (
    <div className={cx('flex flex-wrap border-b border-line', className)}>
      {tabs.map(t => {
        const active = t.key === value
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={cx(
              'mr-[2px] mb-[-1px] flex cursor-pointer items-center gap-[5px] rounded-t-[4px] border px-[25px] py-[10px] text-[14px] leading-[20px] font-semibold whitespace-nowrap max-sm:px-[14px]',
              tabCls,
              active ? 'border-line border-b-white bg-white text-heading' : 'border-transparent text-body hover:bg-[#eee]',
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="inline-flex h-[21px] min-w-[21px] items-center justify-center rounded-full bg-primary px-[6px] text-[11px] font-semibold text-white">{t.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- detail pages ---------- */
export function SectionHead({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-center justify-between gap-x-[10px] gap-y-[8px] border-b border-line px-[15px] pt-[16px] pb-[10px]', className)}>
      <h2 className="text-[20px] leading-[22px] text-primary">{children}</h2>
      {right}
    </div>
  )
}

/** Two-column definition list: bold right-aligned label, value (Bootstrap's dl-horizontal, as on the reference: a
 *  label too long for its column ends in "…" and shows in full on hover). Labels give up room before values do, and
 *  in a box under 300px wide each label sits above its value. */
export function Fields({ rows, labelWidth = 160 }: { rows: [ReactNode, ReactNode][]; labelWidth?: number }) {
  return (
    <div className="@container">
      <dl className="m-0" style={{ '--lw': `${labelWidth}px` } as CSSProperties}>
        {rows.map(([k, v], i) => (
          <div key={i} className="flex min-h-[28px] flex-col @min-[300px]:flex-row @min-[300px]:gap-[20px]">
            <dt title={typeof k === 'string' ? k : undefined}
              className="text-[14px] leading-[20px] font-bold text-[#555] @min-[300px]:w-[var(--lw)] @min-[300px]:max-w-[42%] @min-[300px]:shrink-0 @min-[300px]:truncate @min-[300px]:text-right">{k}</dt>
            <dd className="m-0 mb-[6px] min-w-0 flex-1 text-[14px] leading-[20px] [overflow-wrap:anywhere] whitespace-pre-line @min-[300px]:mb-0">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Left and right halves of a detail section. The left keeps the reference's `leftWidth` while there is room, never
 *  more than half; when the section itself is narrower than 600px the halves stack. */
export function TwoCol({ left, right, className, leftWidth = 521 }: { left: ReactNode; right: ReactNode; className?: string; leftWidth?: number }) {
  return (
    <div className="@container">
      <div className={cx('grid grid-cols-1 gap-y-[4px] pt-[14px] pr-0 pb-[4px] pl-[10px] @min-[600px]:grid-cols-[min(var(--left),50%)_minmax(0,1fr)]', className)}
        style={{ '--left': `${leftWidth}px` } as CSSProperties}>
        <div className="min-w-0">{left}</div><div className="min-w-0">{right}</div>
      </div>
    </div>
  )
}

/** Edit button + "Actions" menu. '-' draws a divider and a name ending in ':' a heading; `onAction` runs a picked item,
 *  and items in `unavailable` are greyed out with the reason as their tooltip. */
export function EditActions({ actions, editTo, onAction, unavailable = {} }: {
  actions: string[]; editTo?: string; onAction?: (action: string) => void; unavailable?: Record<string, string>
}) {
  const nav = useNavigate()
  return (
    <div className="flex gap-[5px]">
      <Button onClick={() => editTo && nav(editTo)}><FontAwesomeIcon icon={faPen} className="text-[12px]" />Edit</Button>
      <Dropdown align="right" menuClassName="min-w-[230px] whitespace-nowrap" trigger={() => <Button><FontAwesomeIcon icon={faGear} className="text-[13px]" />Actions<FontAwesomeIcon icon={faCaretDown} className="-ml-[3px] text-[11px]" /></Button>}>
        {actions.map((a, i) => a === '-' ? <div key={`d${i}`} className="my-[5px] h-px bg-[#e5e5e5]" />
          : a.endsWith(':') ? <div key={a} className="px-[20px] pt-[3px] pb-[2px] text-[12px] leading-[18px] text-[#777]">{a.slice(0, -1)}</div>
          : <MenuItem key={a} disabled={a in unavailable} title={unavailable[a]} onClick={() => onAction?.(a)} className={a === 'Delete' ? 'text-[#a94442]' : undefined}>{a}</MenuItem>)}
      </Dropdown>
    </div>
  )
}

export function InfoAlert({ children, className, noIcon }: { children: ReactNode; className?: string; noIcon?: boolean }) {
  return (
    <div className={cx('rounded-[4px] border border-info-line bg-info-bg p-[15px] text-[14px] text-info-text', className)}>
      {!noIcon && <FontAwesomeIcon icon={faCircleInfo} className="mr-[5px]" />}{children}
    </div>
  )
}

/** "Attached files" box. With `on`, lists the record's stored files and uploads new ones (GridFS). */
export function AttachedFiles({ upload = true, on }: { upload?: boolean; on?: { kind: string; id: number } }) {
  const path = on ? `/${on.kind}/${on.id}/files` : null
  const [files, reload] = useApi<{ id: number; filename: string; size: number }[]>(path)
  const [err, setErr] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const send = async (list: FileList | null) => {
    if (!path || !list?.length) return
    const fd = new FormData()
    Array.from(list).forEach(f => fd.append('file', f))
    setErr('')
    try { await api(path, { form: fd }); reload() } catch (e) { setErr(e instanceof Error ? e.message : String(e)) }
    if (input.current) input.current.value = ''
  }
  return (
    <div className="pt-[20px]">
      <h4 className="text-[14px] leading-[20px] font-medium">Attached files</h4>
      {files?.length ? (
        <ul className="mt-[6px] space-y-[3px] text-[14px]">
          {files.map(f => (
            <li key={f.id} className="group flex items-center gap-[6px]">
              <a href={`/api/v1/files/${f.id}`} className="truncate">{f.filename}</a><small className="text-muted">{Math.max(1, Math.round(f.size / 1024))} KB</small>
              <button aria-label={`Remove ${f.filename}`} className="invisible cursor-pointer text-[12px] text-muted group-hover:visible" onClick={() => { if (confirm(`Remove ${f.filename}?`)) void del(`/files/${f.id}`).then(reload) }}>✕</button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-[6px] text-[14px]">No Files</p>}
      {err && <p role="alert" className="mt-[6px] text-[13px] text-[#a94442]">{err}</p>}
      {upload && <>
        <input ref={input} type="file" multiple hidden aria-label="Choose a file" onChange={e => void send(e.target.files)} />
        <Button variant="white" size="sm" className="mt-[10px]" onClick={() => input.current?.click()}><FontAwesomeIcon icon={faFile} />Choose a File</Button>
      </>}
    </div>
  )
}

export function Chip({ children, tone = 'outline' }: { children: ReactNode; tone?: 'outline' | 'mint' | 'teal' }) {
  if (tone === 'mint') return <span className="ml-[4px] inline-block rounded-[2px] bg-rv-chip px-[8px] py-[1px] text-[10px] leading-[15px] font-semibold text-rv-chip-text">{children}</span>
  if (tone === 'teal') return <span className="inline-flex items-center gap-[4px] border border-teal px-[4px] text-[11px] leading-[15px] text-teal">{children}</span>
  return <span className="inline-flex items-center gap-[4px] border border-heading px-[5px] text-[12px] leading-[18px] text-heading">{children}</span>
}
