import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGear, faXmark, faTrashCan, faGripVertical, faCaretDown } from '@fortawesome/free-solid-svg-icons'
import { cx } from '../../components/kit'
import { Dropdown, MenuItem } from '../../components/ui'

/** Every settings subpage: route, label, group. Used by the Settings index and the gear drawer. */
export const SETTINGS_NAV: [string, [string, string][]][] = [
  ['Settings & Setup', [
    ['Users', '/settings/users'], ['Locations', '/settings/locations'], ['Custom Fields', '/settings/custom_fields'],
    ['Automations', '/settings/automations'], ['Sales Goals', '/settings/sales_goals'], ['File Library', '/settings/file_library'],
  ]],
  ['Direct Book', [
    ['Configuration', '/settings/direct_bookings/configure'], ['Location Hours', '/settings/direct_bookings/hours'],
    ['Direct Book Forms', '/settings/direct_booking_forms'], ['Promo Codes', '/settings/promo_codes'],
  ]],
  ['Discussions', [
    ['Email Notifications', '/settings/notifications'], ['Email Templates', '/settings/email_templates'], ['Discussion Groups', '/settings/discussion_groups'],
  ]],
  ['Documents and Menus', [
    ['Documents', '/settings/template_documents'], ['Billing Details', '/settings/billings'], ['Content Templates', '/settings/template_categories'],
    ['Menu Item Categories', '/settings/line_item_categories'], ['Picklists', '/settings/picklist_categories'], ['Menus', '/settings/menus'],
  ]],
  ['Leads', [['Lead Forms', '/settings/lead_forms'], ['Venue Marketplace', '/settings/public_listings']]],
]

/** Floating gear (top right) that slides out the settings navigation. */
export function SettingsGear() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Settings menu"
        className="fixed top-[71px] right-0 z-[950] flex h-[36px] w-[46px] cursor-pointer items-center justify-start rounded-l-full bg-primary pl-[13px] text-white hover:bg-primary-hover">
        <FontAwesomeIcon icon={faGear} className="text-[16px]" />
      </button>
      {open && <div className="fixed inset-0 z-[1100] bg-black/20" onClick={() => setOpen(false)} />}
      <aside className={cx('fixed top-0 right-0 bottom-0 z-[1101] w-[280px] overflow-y-auto bg-white shadow-[-4px_0_12px_rgba(0,0,0,0.15)] transition-transform', open ? 'translate-x-0' : 'translate-x-full')}>
        <div className="flex items-center justify-between border-b border-line px-[20px] py-[16px]">
          <Link to="/settings" onClick={() => setOpen(false)} className="text-[18px] font-medium text-heading">Settings</Link>
          <button onClick={() => setOpen(false)} aria-label="Close" className="cursor-pointer text-[16px] text-body"><FontAwesomeIcon icon={faXmark} /></button>
        </div>
        {SETTINGS_NAV.map(([g, items]) => (
          <div key={g} className="border-b border-line px-[20px] py-[12px]">
            <div className="mb-[6px] text-[12px] font-bold tracking-[0.5px] text-muted uppercase">{g}</div>
            {items.map(([l, to]) => (
              <NavLink key={to} to={to} onClick={() => setOpen(false)}
                className={({ isActive }) => cx('block py-[4px] text-[14px]', isActive ? 'font-semibold text-primary' : 'text-body')}>{l}</NavLink>
            ))}
          </div>
        ))}
      </aside>
    </>
  )
}

/** Title-only settings page wrapper (h1 30px Archivo + gear). */
export function SettingsPage({ title, children, crumb }: { title?: ReactNode; children: ReactNode; crumb?: string }) {
  return (
    <div className="px-[15px] pb-[40px]">
      <SettingsGear />
      {crumb && <Crumb>{crumb}</Crumb>}
      {title && <h1 className="pt-[13px] pb-[32px] text-[30px] leading-[33px]">{title}</h1>}
      {children}
    </div>
  )
}

export function Crumb({ children }: { children: ReactNode }) {
  return (
    <nav className="-mx-[15px] mb-[25px] bg-[#f3f3f1] px-[30px] py-[8px] text-[14px]">
      <Link to="/settings" className="text-body">Settings</Link><span className="mx-[6px] text-[#ccc]">/</span><span className="text-muted">{children}</span>
    </nav>
  )
}

/** Plain white box. */
export function Box({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('mb-[25px] bg-white p-[10px]', className)}>{children}</div>
}

/** Bootstrap-like tabs: active tab is white with border, others plain links. */
export function LinkTabs({ tabs, active, onChange, bold }: { tabs: { key: string; label: string; to?: string }[]; active: string; onChange?: (k: string) => void; bold?: boolean }) {
  return (
    <div className="flex border-b border-line">
      {tabs.map(t => {
        const cls = cx('-mb-px block border px-[8px] py-[8px] text-[14px] leading-[20px] hover:no-underline', bold && 'px-[25px] py-[10px] font-bold',
          t.key === active ? 'rounded-t-[3px] border-line border-b-white bg-white text-primary' : cx('border-transparent', bold ? 'text-body' : 'text-heading'))
        return t.to
          ? <Link key={t.key} to={t.to} className={cls}>{t.label}</Link>
          : <button key={t.key} onClick={() => onChange?.(t.key)} className={cx(cls, 'cursor-pointer')}>{t.label}</button>
      })}
    </div>
  )
}

export function PBtn({ children, className, sm, onClick }: { children: ReactNode; className?: string; sm?: boolean; onClick?: () => void }) {
  return <button onClick={onClick} className={cx('inline-flex cursor-pointer items-center gap-[5px] rounded-[3px] border border-primary bg-primary text-white whitespace-nowrap hover:bg-primary-hover', sm ? 'px-[6px] py-[1px] text-[12px] leading-[18px]' : 'h-[34px] px-[12px] text-[14px]', className)}>{children}</button>
}
export function WBtn({ children, className, sm, onClick }: { children: ReactNode; className?: string; sm?: boolean; onClick?: () => void }) {
  return <button onClick={onClick} className={cx('inline-flex cursor-pointer items-center gap-[5px] rounded-[3px] border border-line bg-white text-primary whitespace-nowrap hover:bg-[#f4f4f4]', sm ? 'px-[8px] py-[3px] text-[12px] leading-[18px]' : 'h-[34px] px-[12px] text-[14px]', className)}>{children}</button>
}
export function TrashSq() {
  return <button aria-label="Delete" className="inline-flex h-[34px] w-[38px] cursor-pointer items-center justify-center rounded-[3px] border border-line bg-white text-[#c9302c] hover:bg-[#f4f4f4]"><FontAwesomeIcon icon={faTrashCan} className="text-[13px]" /></button>
}
export const Grip = () => <FontAwesomeIcon icon={faGripVertical} className="mr-[8px] cursor-move text-[12px] text-[#aaa]" />

export function GearMenu({ items }: { items: string[] }) {
  return (
    <Dropdown align="right" trigger={() => (
      <button className="inline-flex h-[30px] cursor-pointer items-center gap-[3px] rounded-[3px] border border-line bg-white px-[8px] text-[13px] text-heading hover:bg-[#f4f4f4]">
        <FontAwesomeIcon icon={faGear} /><FontAwesomeIcon icon={faCaretDown} className="text-[10px]" />
      </button>
    )}>
      {items.map(i => <MenuItem key={i}>{i}</MenuItem>)}
    </Dropdown>
  )
}

export function Checkbox({ label, defaultChecked, className }: { label: ReactNode; defaultChecked?: boolean; className?: string }) {
  return (
    <label className={cx('inline-flex cursor-pointer items-center gap-[8px] text-[14px] text-body', className)}>
      <input type="checkbox" defaultChecked={defaultChecked} className="h-[16px] w-[16px] cursor-pointer accent-primary" />{label}
    </label>
  )
}

export const selCls = 'h-[34px] rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none focus:border-primary'
export const inCls = 'h-[34px] rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none placeholder:text-[#999] focus:border-primary'

/** Simple table with bold header and light row separators. */
export function Table({ head, rows, className, striped }: { head: ReactNode[]; rows: ReactNode[][]; className?: string; striped?: boolean }) {
  return (
    <table className={cx('w-full border-collapse text-[14px]', className)}>
      <thead><tr>{head.map((h, i) => <th key={i} className="border-b border-line px-[8px] py-[8px] text-left font-bold text-heading">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={i} className={cx('border-b border-[#e7eaec]', striped && i % 2 === 0 && 'bg-[#f9f9f9]')}>
          {r.map((c, j) => <td key={j} className="px-[8px] py-[8px] align-top">{c}</td>)}
        </tr>
      ))}</tbody>
    </table>
  )
}

export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'success' | 'warning'; children: ReactNode; className?: string }) {
  const t = tone === 'success' ? 'border-[#d6e9c6] bg-[#dff0d8] text-[#3c763d]' : tone === 'warning' ? 'border-[#faebcc] bg-[#fcf8e3] text-[#8a6d3b]' : 'border-info-line bg-info-bg text-info-text'
  return <div className={cx('rounded-[2px] border p-[15px] text-[14px] leading-[20px]', t, className)}>{children}</div>
}
