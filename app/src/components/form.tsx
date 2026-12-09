import { createContext, useContext, useState, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { faTrashCan, faCalendarDays, faClock, faPencil } from '@fortawesome/free-solid-svg-icons'
import { useNavigate } from 'react-router-dom'
import { cx } from './kit'
import { STATUS_COLOR, type Status } from './ui'

/* Measured from the reference create/edit forms (research/raw/21..25-*.mhtml):
   inputs 34px tall, 1px #e5e6e7 border, radius 1px, padding 6px 12px, 14px text #5c5f70;
   labels 14px/700 right-aligned; rows 39px apart; section titles 20px/500 #31625b. */

export const inputCls = 'h-[34px] w-full rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none focus:border-primary'
const lineCls = 'border-[#e7eaec]'

/** Page title + bottom-docked Create/Cancel bar. */
export function FormPage({ title, children, submit = 'Create', side, onSubmitTo, footerNote }: {
  title: ReactNode; children: ReactNode; submit?: string; side?: ReactNode; onSubmitTo: string; footerNote?: ReactNode
}) {
  const nav = useNavigate()
  return (
    <form className="px-[15px] pb-[90px]" onSubmit={e => { e.preventDefault(); nav(onSubmitTo) }}>
      <h1 className="pt-[13px] pb-[29px] text-[30px] leading-[33px]">{title}</h1>
      {side ? (
        <div className="grid grid-cols-[3fr_1fr] items-start gap-[30px]">
          <div className="min-w-0">{children}</div>
          {side}
        </div>
      ) : children}
      <div className="fixed right-0 bottom-0 z-[900] flex h-[55px] items-center gap-[5px] border-t border-line bg-white px-[20px]" style={{ left: 'var(--shell-left, 210px)' }}>
        <button type="submit" className="h-[34px] cursor-pointer rounded-[3px] border border-primary bg-primary px-[12px] text-[14px] text-white hover:bg-primary-hover">{submit}</button>
        <button type="button" onClick={() => nav(-1)} className="h-[34px] cursor-pointer rounded-[3px] border border-line bg-white px-[12px] text-[14px] text-primary hover:bg-[#f4f4f4]">Cancel</button>
        {footerNote && <div className="mr-[420px] ml-auto text-[13px] text-body">{footerNote}</div>}
      </div>
    </form>
  )
}

/** White form box (ibox-content: padding 15px 10px). */
export function FormCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('mb-[25px] bg-white px-[10px] pt-[15px] pb-[15px]', className)}>{children}</div>
}

/** Section title with a full-width rule under it. */
export function FormSection({ title, right, hint, children }: { title: ReactNode; right?: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <div className="flex items-center justify-between px-[5px] pt-[5px] pb-[10px]">
        <h2 className="text-[20px] leading-[22px] text-primary">
          {title}
          {hint && <small className="ml-[10px] text-[10px] leading-none font-normal text-body italic">{hint}</small>}
        </h2>
        {right}
      </div>
      <div className={cx('-mx-[10px] border-t', lineCls)} />
      {children && <div className="pt-[10px]">{children}</div>}
    </>
  )
}

const Ctx = createContext({ w: 140, pr: 15 })

/** Two halves with a thin divider; each half sets its own label width. */
export function Halves({ left, right, lw = 156, rw = 156 }: { left: ReactNode; right: ReactNode; lw?: number; rw?: number }) {
  return (
    <div className="-mx-[15px] grid grid-cols-2">
      <Ctx.Provider value={{ w: lw, pr: 15 }}><div className="min-w-0">{left}</div></Ctx.Provider>
      <Ctx.Provider value={{ w: rw, pr: 15 }}><div className={cx('min-w-0 border-l', lineCls)}>{right}</div></Ctx.Provider>
    </div>
  )
}

export function Row({ label, children, help, static: isStatic, className }: {
  label?: ReactNode; children: ReactNode; help?: ReactNode; static?: boolean; className?: string
}) {
  const { w, pr } = useContext(Ctx)
  return (
    <div className={cx('mb-[5px] flex', className)}>
      <label className="shrink-0 pt-[7px] pr-[15px] text-right text-[14px] leading-[20px] font-bold text-body" style={{ width: w }}>{label}</label>
      <div className="min-w-0 flex-1 pl-[15px]" style={{ paddingRight: pr }}>
        {isStatic ? <div className="pt-[7px] pb-[7px] text-[14px] leading-[20px]">{children}</div> : children}
        {help && <div className="mt-[5px] mb-[5px] text-[10px] leading-[14px] text-[#737373]">{help}</div>}
      </div>
    </div>
  )
}

export function Input({ width, placeholder, defaultValue, type = 'text' }: { width?: number; placeholder?: string; defaultValue?: string; type?: string }) {
  return <input type={type} placeholder={placeholder} defaultValue={defaultValue} className={cx(inputCls, 'placeholder:text-[#999]')} style={width ? { width } : undefined} />
}

export function Select({ options, width, defaultValue }: { options: string[]; width?: number; defaultValue?: string }) {
  return (
    <select defaultValue={defaultValue} className={cx(inputCls, 'cursor-pointer appearance-auto px-[12px]')} style={width ? { width } : undefined}>
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  )
}

export function MultiSelect({ options }: { options: string[] }) {
  return (
    <select multiple className="h-[100px] w-[282px] rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] py-[6px] text-[14px] text-[#999] outline-none">
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  )
}

export function TextArea({ rows = 3, defaultValue }: { rows?: number; defaultValue?: string }) {
  return <textarea rows={rows} defaultValue={defaultValue} className="block w-full resize-y rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] py-[6px] text-[14px] text-body outline-none focus:border-primary" />
}

/** Input with a left addon (calendar, clock or "$"). */
export function AddonInput({ addon, width, defaultValue, placeholder }: { addon: 'date' | 'time' | '$' | 'blank-date'; width?: number; defaultValue?: string; placeholder?: string }) {
  const icon: IconDefinition | null = addon === 'date' || addon === 'blank-date' ? faCalendarDays : addon === 'time' ? faClock : null
  return (
    <div className="flex" style={width ? { width } : undefined}>
      <span className="flex h-[34px] w-[36px] shrink-0 items-center justify-center rounded-l-[1px] border border-r-0 border-[#e5e6e7] bg-white text-[14px] text-body">
        {icon ? <FontAwesomeIcon icon={icon} className={addon === 'blank-date' ? 'text-[11px] text-[#999]' : 'text-[13px]'} /> : '$'}
      </span>
      <input defaultValue={defaultValue} placeholder={placeholder} className={cx(inputCls, 'min-w-0 flex-1')} />
    </div>
  )
}

/** "+ Add a ..." extra-small white button. */
export function AddBtn({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <button type="button" className={cx('cursor-pointer rounded-[3px] border border-line bg-white px-[5px] py-[1px] text-[11px] leading-[16.5px] text-primary hover:bg-[#f4f4f4]', className)}>
      + {children}
    </button>
  )
}

export function EditBtn({ children }: { children: ReactNode }) {
  return (
    <button type="button" className="mt-[5px] cursor-pointer rounded-[3px] border border-line bg-white px-[5px] py-[1px] text-[12px] leading-[18px] text-primary hover:bg-[#f4f4f4]">
      <FontAwesomeIcon icon={faPencil} className="mr-[4px] text-[11px]" />{children}
    </button>
  )
}

export function TrashBtn() {
  return (
    <button type="button" aria-label="Remove" className="flex h-[34px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] border border-line bg-white text-[#c9302c] hover:bg-[#f4f4f4]">
      <FontAwesomeIcon icon={faTrashCan} className="text-[13px]" />
    </button>
  )
}

export function Check({ label, defaultChecked }: { label: ReactNode; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-[10px] text-[14px] leading-[20px] font-normal text-body">
      <input type="checkbox" defaultChecked={defaultChecked} className="h-[16px] w-[16px] cursor-pointer accent-primary" />
      {label}
    </label>
  )
}

const RADIO_STATUSES: Status[] = ['prospect', 'tentative', 'definite', 'closed', 'lost', 'waitlist']
/** Status radio grid: radio + colored uppercase chip, two columns. */
export function StatusRadios({ value }: { value?: Status }) {
  const [v, setV] = useState<Status | undefined>(value)
  return (
    <div className="grid w-[230px] grid-cols-2 gap-x-[30px] gap-y-[2px] pt-[7px]">
      {RADIO_STATUSES.map(s => (
        <label key={s} className="flex cursor-pointer items-center gap-[4px]">
          <input type="radio" name="status" checked={v === s} onChange={() => setV(s)} className="h-[16px] w-[16px] cursor-pointer accent-primary" />
          <span className="inline-block w-[70px] rounded-[1px] py-[2px] text-center text-[10px] leading-[12px] font-medium text-white uppercase" style={{ background: s === 'waitlist' ? '#1f1b4d' : STATUS_COLOR[s] }}>{s}</span>
        </label>
      ))}
    </div>
  )
}

/** On/off toggle shown next to "Ticketed Event". */
export function Toggle({ defaultOn = false }: { defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn)
  return (
    <button type="button" onClick={() => setOn(o => !o)} aria-pressed={on}
      className={cx('relative ml-[10px] inline-block h-[20px] w-[38px] cursor-pointer rounded-full transition-colors', on ? 'bg-primary' : 'bg-[#e5e6e7]')}>
      <span className={cx('absolute top-[2px] h-[16px] w-[16px] rounded-full bg-white shadow transition-all', on ? 'left-[20px]' : 'left-[2px]')} />
    </button>
  )
}

/** Right-hand "Events for <date>" box. */
export function SideBox({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="bg-white px-[10px] pt-[15px] pb-[15px]">
      <h2 className="px-[5px] pt-[5px] pb-[10px] text-[20px] leading-[22px]">{title}</h2>
      <div className={cx('-mx-[10px] border-t', lineCls)} />
      <div className="pt-[10px] text-[14px]">{children}</div>
    </div>
  )
}
