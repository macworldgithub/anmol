import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGear, faXmark, faTrashCan, faUpDownLeftRight, faCaretDown } from '@fortawesome/free-solid-svg-icons'
import { cx } from '../../components/kit'
import { Dropdown, MenuItem } from '../../components/ui'
import { errText } from '../../api/settings'
import { ApiError } from '../../api/client'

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
    ['Serviceware', '/settings/serviceware'],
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
      <aside className={cx('fixed top-0 right-0 bottom-0 z-[1101] w-[min(280px,100vw)] overflow-y-auto bg-white shadow-[-4px_0_12px_rgba(0,0,0,0.15)] transition-transform', open ? 'translate-x-0' : 'translate-x-full')}>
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
export function SettingsPage({ title, children, crumb, titleGap = 32 }: { title?: ReactNode; children: ReactNode; crumb?: string; titleGap?: number }) {
  return (
    <div className="pr-[7px] pl-[15px] pb-[40px]">
      <SettingsGear />
      {crumb && <Crumb className="-mr-[7px]">{crumb}</Crumb>}
      {title && <h1 className="pt-[13px] text-[30px] leading-[33px] [overflow-wrap:anywhere]" style={{ paddingBottom: titleGap }}>{title}</h1>}
      {children}
    </div>
  )
}

export function Crumb({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <nav className={cx('-mx-[15px] mb-[25px] bg-[#f3f3f1] px-[30px] py-[8px] text-[14px]', className)}>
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
    <div className="flex flex-wrap border-b border-line">
      {tabs.map(t => {
        const cls = cx('-mb-px block border px-[8px] py-[4px] text-[14px] leading-[20px] hover:no-underline', bold && 'px-[25px] py-[10px] font-bold',
          t.key === active ? 'rounded-t-[3px] border-line border-b-white bg-white text-primary' : cx('border-transparent', bold ? 'text-body' : 'text-heading'))
        return t.to
          ? <Link key={t.key} to={t.to} className={cls}>{t.label}</Link>
          : <button key={t.key} onClick={() => onChange?.(t.key)} className={cx(cls, 'cursor-pointer')}>{t.label}</button>
      })}
    </div>
  )
}

export function PBtn({ children, className, sm, onClick }: { children: ReactNode; className?: string; sm?: boolean; onClick?: () => void }) {
  return <button onClick={onClick} className={cx('inline-flex cursor-pointer items-center gap-[3px] rounded-[3px] border border-primary bg-primary text-white whitespace-nowrap hover:bg-primary-hover', sm ? 'px-[6px] py-[1px] text-[12px] leading-[18px]' : 'h-[34px] px-[12px] text-[14px]', className)}>{withPlus(children)}</button>
}
/** Turns a leading text "+ " into a bold Font Awesome plus sitting right next to the label. */
function withPlus(children: ReactNode): ReactNode {
  if (typeof children === 'string' && children.startsWith('+ ')) return <><b className="text-[1.2em] leading-none font-extrabold">+</b>{children.slice(2)}</>
  return children
}
export function WBtn({ children, className, sm, onClick }: { children: ReactNode; className?: string; sm?: boolean; onClick?: () => void }) {
  return <button onClick={onClick} className={cx('inline-flex cursor-pointer items-center gap-[5px] rounded-[3px] border border-line bg-white text-primary whitespace-nowrap hover:bg-[#f4f4f4]', sm ? 'px-[8px] py-[3px] text-[12px] leading-[18px]' : 'h-[34px] px-[12px] text-[14px]', className)}>{withPlus(children)}</button>
}
export function TrashSq({ className, onClick, label = 'Delete' }: { className?: string; onClick?: () => void; label?: string }) {
  return <button aria-label={label} onClick={onClick} className={cx('inline-flex h-[30px] w-[31px] cursor-pointer items-center justify-center rounded-[3px] border border-line bg-white text-[#b34949] hover:bg-[#f4f4f4]', className)}><FontAwesomeIcon icon={faTrashCan} className="text-[12px]" /></button>
}
/** 4-way "move" drag handle, flush against the name. `big` = teal one before category titles. */
export const Grip = ({ big }: { big?: boolean }) => <FontAwesomeIcon icon={faUpDownLeftRight} className={cx('mr-[4px] cursor-move', big ? 'text-[18px] text-primary' : 'text-[13px] text-[#999]')} />

export function GearMenu({ items, onSelect, label }: { items: string[]; onSelect?: (item: string) => void; label?: string }) {
  return (
    <Dropdown align="right" trigger={() => (
      <button aria-label={label} className="inline-flex h-[30px] cursor-pointer items-center gap-[3px] rounded-[3px] border border-line bg-white px-[8px] text-[13px] text-heading hover:bg-[#f4f4f4]">
        <FontAwesomeIcon icon={faGear} /><FontAwesomeIcon icon={faCaretDown} className="text-[10px]" />
      </button>
    )}>
      {items.map(i => <MenuItem key={i} onClick={() => onSelect?.(i)}>{i}</MenuItem>)}
    </Dropdown>
  )
}

export function Checkbox({ label, defaultChecked, disabled, className, checked, onChange }: { label: ReactNode; defaultChecked?: boolean; disabled?: boolean; className?: string; checked?: boolean; onChange?: (on: boolean) => void }) {
  return (
    <label className={cx('inline-flex cursor-pointer items-center gap-[8px] text-[14px] text-body', disabled && 'cursor-default', className)}>
      <input type="checkbox" defaultChecked={checked === undefined ? defaultChecked : undefined} checked={checked} onChange={onChange && (e => onChange(e.target.checked))} disabled={disabled} className="h-[16px] w-[16px] cursor-pointer accent-primary disabled:cursor-default disabled:accent-[#8fa9a5]" />{label}
    </label>
  )
}

export const selCls = 'h-[34px] rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none focus:border-primary disabled:bg-[#eee] disabled:opacity-100'
export const inCls = 'h-[34px] rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none placeholder:text-[#999] focus:border-primary disabled:bg-[#eee] disabled:opacity-100'

/** Simple table: bold #5c5f70 header, ~47px rows, light separators, no border under the last row. */
export function Table({ head, rows, className, striped, headCls, cellCls }: { head: ReactNode[]; rows: ReactNode[][]; className?: string; striped?: boolean; headCls?: string; cellCls?: string }) {
  return (
    <table className={cx('w-full border-collapse text-[14px]', className)}>
      <thead><tr>{head.map((h, i) => <th key={i} className={cx('border-b border-line px-[8px] py-[8px] text-left font-bold text-body', headCls)}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={i} className={cx('border-b border-[#e7eaec] last:border-b-0', striped && i % 2 === 0 && 'bg-[#f9f9f9]')}>
          {r.map((c, j) => <td key={j} className={cx('px-[8px] py-[12px] align-middle leading-[22px]', cellCls)}>{c}</td>)}
        </tr>
      ))}</tbody>
    </table>
  )
}

export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'success' | 'warning'; children: ReactNode; className?: string }) {
  const t = tone === 'success' ? 'border-[#d6e9c6] bg-[#dff0d8] text-[#3c763d]' : tone === 'warning' ? 'border-[#faebcc] bg-[#fcf8e3] text-[#8a6d3b]' : 'border-info-line bg-info-bg text-info-text'
  return <div className={cx('rounded-[4px] border p-[15px] text-[14px] leading-[20px]', t, className)}>{children}</div>
}

/* ---------------- editing helpers (only shown after a click) ---------------- */

/** Red one-line error under an action (e.g. the server's "you don't have permission" message). */
export const ErrLine = ({ err, className }: { err?: string; className?: string }) =>
  err ? <p role="alert" className={cx('my-[6px] text-[13px] text-[#a94442]', className)}>{err}</p> : null

/** Runs an API call and keeps its error message, tagged with where it happened (`at`) so it shows next to that action. */
export function useAct() {
  const [e, setE] = useState({ at: '', msg: '' })
  const run = async (f: () => Promise<unknown>, at = '') => {
    setE({ at: '', msg: '' })
    try { await f(); return true } catch (x) { setE({ at, msg: errText(x) }); return false }
  }
  const errFor = (at = '') => (e.at === at ? e.msg : '')
  return { run, errFor }
}
export type Act = ReturnType<typeof useAct>

/** Ask before deleting, then run it; a failure shows at `at`. */
export const confirmRun = (act: Act, what: string, f: () => Promise<unknown>, at = '') => {
  if (confirm(`Delete ${what}?`)) void act.run(f, at)
}

export type EditField = { name: string; label: string; type?: 'text' | 'textarea' | 'date' | 'number' | 'password' | 'email' | 'select' | 'checkbox'; options?: (string | [string, string])[]; value?: string | boolean; rows?: number }
const areaCls = 'w-full rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] py-[6px] text-[14px] text-body outline-none focus:border-primary'

/** Small inline form that opens under the button that asked for it. `onSave` gets the field values as strings ('on'/'' for checkboxes). */
export function InlineEdit({ label, fields, onSave, onClose, extra, className }: {
  label: string; fields: EditField[]; onSave: (v: Record<string, string>) => Promise<unknown>; onClose: () => void; extra?: ReactNode; className?: string
}) {
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const v: Record<string, string> = {}
    for (const f of fields) v[f.name] = f.type === 'checkbox' ? (fd.get(f.name) ? 'on' : '') : String(fd.get(f.name) ?? '')
    setBusy(true); setErr('')
    try { await onSave(v); onClose() } catch (x) {
      // field errors use the form's own labels ("Guests per server… must be greater than 0", not "every must…")
      const label = (k: string) => fields.find(f => f.name === k)?.label.replace(/\s*\(.*\)$/, '')
      setErr(x instanceof ApiError && Object.keys(x.fields).length && Object.keys(x.fields).every(label)
        ? Object.entries(x.fields).map(([k, m]) => `${label(k)} ${m}`).join('; ') : errText(x))
    } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} aria-label={label} className={cx('my-[10px] border border-line bg-[#f9f9f9] p-[10px] text-left text-[14px] font-normal', className)}>
      <div className="mb-[8px] text-[14px] font-bold text-heading">{label}</div>
      <ErrLine err={err} className="mb-[8px]" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-x-[12px]">
        {fields.map((f, i) => f.type === 'checkbox'
          ? <label key={f.name} className="mb-[8px] flex items-center gap-[6px] self-end text-[13px] text-heading"><input type="checkbox" name={f.name} defaultChecked={!!f.value} className="h-[16px] w-[16px] accent-primary" />{f.label}</label>
          : (
            <label key={f.name} className={cx('mb-[8px] block text-[13px] font-bold text-heading', f.type === 'textarea' && 'col-span-full')}>{f.label}
              {f.type === 'textarea' ? <textarea name={f.name} rows={f.rows ?? 3} defaultValue={String(f.value ?? '')} className={cx(areaCls, 'mt-[3px] block font-normal')} autoFocus={i === 0} />
                : f.type === 'select' ? <select name={f.name} defaultValue={String(f.value ?? '')} className={cx(areaCls, 'mt-[3px] block h-[34px] font-normal')}>{f.options!.map(o => { const [val, l] = typeof o === 'string' ? [o, o] : o; return <option key={val} value={val}>{l}</option> })}</select>
                : <input name={f.name} type={f.type ?? 'text'} defaultValue={String(f.value ?? '')} autoFocus={i === 0} className={cx(areaCls, 'mt-[3px] block h-[34px] font-normal')} />}
            </label>
          ))}
      </div>
      <div className="flex flex-wrap gap-[5px]">
        <button type="submit" disabled={busy} className="h-[30px] cursor-pointer rounded-[3px] border border-primary bg-primary px-[10px] text-[13px] text-white hover:bg-primary-hover disabled:opacity-60">Save</button>
        <button type="button" onClick={onClose} className="h-[30px] cursor-pointer rounded-[3px] border border-line bg-white px-[10px] text-[13px] text-heading hover:bg-[#f4f4f4]">Cancel</button>
        {extra}
      </div>
    </form>
  )
}

/** Which inline editor is open on a page: null, 'new', or a row key. */
export function useOpen<K = string | number>() {
  const [open, setOpen] = useState<K | 'new' | null>(null)
  const toggle = (k: K | 'new') => setOpen(o => (o === k ? null : k))
  return { open, setOpen, toggle, close: () => setOpen(null) }
}
