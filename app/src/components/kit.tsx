import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
  faEye, faCaretDown, faSliders, faXmark, faCircleInfo, faFile, faGear, faPen, faUser,
} from '@fortawesome/free-solid-svg-icons'
import { faClock } from '@fortawesome/free-regular-svg-icons'
import { Avatar, Button, Dropdown, MenuItem, StatusLetter, type Status } from './ui'
import { EVENTS, LOCATION, contactName, accountOfContact, initials, longDate, money, type EventRow } from '../data/seed'

export const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

/* ---------- toolbar (white band under the page title) ---------- */
export function Toolbar({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-[10px] bg-white px-[10px] py-[20px]">
      <div className="flex items-center gap-[10px]">{left}</div>
      <div className="flex items-center gap-[10px]">{right}</div>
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
      className="h-[34px] rounded-[1px] border border-line-input bg-white px-3 text-[14px] text-body outline-none placeholder:text-[#999] focus:border-primary"
    />
  )
}

/* ---------- filters drawer ---------- */
export interface FilterSection { title: string; body: ReactNode }

export function FiltersButton({ sections }: { sections: FilterSection[] }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}><FontAwesomeIcon icon={faSliders} className="text-[13px]" />Filters</Button>
      {open && (
        <div className="fixed inset-0 z-[1100]" onClick={() => setOpen(false)}>
          <aside onClick={e => e.stopPropagation()} className="absolute top-0 right-0 bottom-0 flex w-[340px] flex-col bg-white shadow-[-4px_0_16px_rgba(0,0,0,0.15)]">
            <header className="flex items-center justify-between border-b border-line px-[15px] py-[14px]">
              <h2 className="text-[20px] leading-[22px]">Filters</h2>
              <button onClick={() => setOpen(false)} className="cursor-pointer text-[18px] text-icon" aria-label="Close"><FontAwesomeIcon icon={faXmark} /></button>
            </header>
            <div className="flex-1 space-y-[18px] overflow-y-auto p-[15px]">
              {sections.map(s => (
                <div key={s.title}>
                  <h4 className="mb-[8px] text-[14px] font-bold">{s.title}</h4>
                  {s.body}
                </div>
              ))}
            </div>
            <footer className="flex justify-end gap-[8px] border-t border-line p-[12px]">
              <Button variant="white" onClick={() => setOpen(false)}>Clear</Button>
              <Button onClick={() => setOpen(false)}>Apply Filters</Button>
            </footer>
          </aside>
        </div>
      )}
    </>
  )
}

export function CheckList({ items }: { items: (string | { label: ReactNode; key: string })[] }) {
  return (
    <div className="space-y-[4px]">
      {items.map(i => {
        const key = typeof i === 'string' ? i : i.key
        return (
          <label key={key} className="flex cursor-pointer items-center gap-[8px] text-[13px]">
            <input type="checkbox" className="accent-primary" defaultChecked /> {typeof i === 'string' ? i : i.label}
          </label>
        )
      })}
    </div>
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
  return <p className="mb-[10px] px-[5px] py-[6px] text-[14px]">{children}</p>
}

export const thCls = 'border-b border-[#ddd] p-2 text-left text-[14px] font-bold'

/** Status | Name | Who | When | Where table used on Dashboard, Events and contact/account pages. */
export function EventsTable({ rows, className }: { rows: EventRow[]; className?: string }) {
  return (
    <table className={cx('w-full border-collapse', className)}>
      <thead>
        <tr>
          <th className={cx(thCls, 'w-[66px]')}><span className="sr-only">Status</span></th>
          <th className={cx(thCls, 'w-[39%]')}>Name</th>
          <th className={cx(thCls, 'w-[20%]')}>Who</th>
          <th className={cx(thCls, 'w-[15%]')}>When</th>
          <th className={thCls}>Where</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(e => {
          const who = contactName(e.contactId)
          return (
            <tr key={e.id} className="border-t border-line bg-[#f9f9f9] align-top">
              <td className="py-[10px] pl-[8px]"><StatusLetter status={e.status} /></td>
              <td className="p-2">
                <Link to={`/events/${e.id}`} className="block text-[14px] leading-[15.4px] font-medium text-heading">{e.name}</Link>
                <small className="mt-[5px] block text-muted">
                  {e.guests !== undefined && <><FontAwesomeIcon icon={faUser} className="mr-1 text-[11px] text-primary" />{e.guests} exp. guests&nbsp;&nbsp;&nbsp;</>}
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
                <h4 className="text-[14px] leading-[15.4px]">{e.room}</h4>
                <small className="text-muted">{LOCATION}</small>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export const eventsForContact = (id: number) => EVENTS.filter(e => e.contactId === id)

/* ---------- tabs ---------- */
export interface TabDef { key: string; label: string; count?: number }

/** Detail-page tabs: bordered buttons, active = green fill + white text, count pills. */
export function PillTabs({ tabs, value, onChange }: { tabs: TabDef[]; value: string; onChange: (k: string) => void }) {
  return (
    <div className="flex border-b border-line">
      {tabs.map(t => {
        const active = t.key === value
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={cx(
              'mb-[-1px] flex cursor-pointer items-center gap-[4px] border border-line px-[10px] py-[7px] text-[14px] leading-[20px] font-semibold',
              active ? 'border-primary bg-primary text-white' : 'border-b-line bg-white text-body hover:bg-[#f4f4f4]',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cx('inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-[5px] text-[10px] font-bold', active ? 'bg-white text-primary' : 'bg-primary text-white')}>{t.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Bootstrap nav-tabs (Directory, Profile, Payments sub-tabs). */
export function NavTabs({ tabs, value, onChange, className }: { tabs: TabDef[]; value: string; onChange: (k: string) => void; className?: string }) {
  return (
    <div className={cx('flex border-b border-line', className)}>
      {tabs.map(t => {
        const active = t.key === value
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={cx(
              'mr-[2px] mb-[-1px] flex cursor-pointer items-center gap-[5px] rounded-t-[4px] border px-[25px] py-[10px] text-[14px] leading-[20px] font-semibold',
              active ? 'border-line border-b-white bg-white text-heading' : 'border-transparent text-body hover:bg-[#eee]',
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-[5px] text-[10px] font-bold text-white">{t.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- detail pages ---------- */
export function SectionHead({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex items-center justify-between border-b border-line px-[15px] pt-[16px] pb-[10px]', className)}>
      <h2 className="text-[20px] leading-[22px] text-primary">{children}</h2>
      {right}
    </div>
  )
}

/** Two-column definition list: bold right-aligned label, value. */
export function Fields({ rows, labelWidth = 160 }: { rows: [ReactNode, ReactNode][]; labelWidth?: number }) {
  return (
    <dl className="m-0">
      {rows.map(([k, v], i) => (
        <div key={i} className="flex min-h-[28px] gap-[20px]">
          <dt className="shrink-0 text-right text-[14px] leading-[20px] font-bold text-heading" style={{ width: labelWidth }}>{k}</dt>
          <dd className="m-0 min-w-0 flex-1 text-[14px] leading-[20px] whitespace-pre-line">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function TwoCol({ left, right, className }: { left: ReactNode; right: ReactNode; className?: string }) {
  return <div className={cx('grid grid-cols-2 gap-[20px] px-[15px] pt-[18px] pb-[12px]', className)}>{left}<div>{right}</div></div>
}

export function EditActions({ actions, editTo }: { actions: string[]; editTo?: string }) {
  const nav = useNavigate()
  return (
    <div className="flex gap-[5px]">
      <Button onClick={() => editTo && nav(editTo)}><FontAwesomeIcon icon={faPen} className="text-[12px]" />Edit</Button>
      <Dropdown align="right" trigger={() => <Button><FontAwesomeIcon icon={faGear} className="text-[13px]" />Actions<FontAwesomeIcon icon={faCaretDown} className="-ml-[3px] text-[11px]" /></Button>}>
        {actions.map(a => a === '-' ? <div key={Math.random()} className="my-[5px] h-px bg-[#e5e5e5]" /> : <MenuItem key={a}>{a}</MenuItem>)}
      </Dropdown>
    </div>
  )
}

export function InfoAlert({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-[4px] border border-info-line bg-info-bg p-[15px] text-[14px] text-info-text', className)}>
      <FontAwesomeIcon icon={faCircleInfo} className="mr-[5px]" />{children}
    </div>
  )
}

export function AttachedFiles({ upload = true }: { upload?: boolean }) {
  return (
    <div className="pt-[20px]">
      <h4 className="text-[14px] leading-[20px] font-semibold">Attached files</h4>
      <p className="mt-[6px] text-[14px]">No Files</p>
      {upload && <Button variant="white" size="sm" className="mt-[10px]"><FontAwesomeIcon icon={faFile} />Choose a File</Button>}
    </div>
  )
}

export function Chip({ children, tone = 'outline' }: { children: ReactNode; tone?: 'outline' | 'mint' | 'teal' }) {
  if (tone === 'mint') return <span className="ml-[4px] inline-block rounded-[2px] bg-rv-chip px-[8px] py-[1px] text-[10px] leading-[15px] font-semibold text-rv-chip-text">{children}</span>
  if (tone === 'teal') return <span className="inline-flex items-center gap-[4px] border border-teal px-[4px] text-[11px] leading-[15px] text-teal">{children}</span>
  return <span className="inline-flex items-center gap-[4px] border border-heading px-[5px] text-[12px] leading-[18px] text-heading">{children}</span>
}
