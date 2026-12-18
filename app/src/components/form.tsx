import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../api/client'
import { useDraft } from '../api/drafts'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTrashCan, faPencil, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import { useNavigate } from 'react-router-dom'
import { cx } from './kit'
import { DateInput, TimeInput } from './pickers'
import { STATUS_COLOR, type Status } from './ui'

/* Measured from the reference create/edit forms (research/raw/21..25-*.mhtml):
   inputs 34px tall, 1px #e5e6e7 border, radius 1px, padding 6px 12px, 14px text #5c5f70;
   labels 14px/700 right-aligned; rows 39px apart; section titles 20px/500 #31625b. */

export const inputCls = 'h-[34px] w-full max-w-full min-w-0 rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none focus:border-primary'
const lineCls = 'border-[#e7eaec]'

/** Page title + bottom-docked Create/Cancel bar. */
/** Field names the API reports errors on, shown as the form's labels. */
const FIELD_LABEL: Record<string, string> = {
  first_name: 'First Name', last_name: 'Last Name', email_address: 'Email', name: 'Name', event_date: 'Date', start_time: 'Start Time',
  end_time: 'End Time', guest_count: 'Guest count', guaranteed_guest_count: 'Guaranteed Guests', start_date: 'Start Date', end_date: 'End Date',
  lost_reason_id: 'Lost Reason', room_ids: 'Area(s)', setup_time: 'Setup Start Time', teardown_time: 'Teardown End Time',
  contact_ids: 'Contact', account: 'Account', booking_id: 'Booking',
}
const fieldLabel = (f: string) => FIELD_LABEL[f] ?? f.replace(/\.\d+\./g, ' ').replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())

/** Fields named in the last refused save (API field names, or a custom field's label); their rows turn red. */
const BadCtx = createContext<ReadonlySet<string>>(new Set())
/** True when the last save was refused because of this field. */
export const useBad = (field?: string) => { const bad = useContext(BadCtx); return !!field && bad.has(field) }
/** The red star after a required field's label. A no-break space ties it to the label's last word, so a
 * wrapped label never leaves the star alone on its own line. */
export const Req = () => <span className="text-[#c9302c]" style={{ fontSize: 'calc(1em + 1px)' }} aria-hidden="true">{' '}*</span>

/** Page title + bottom-docked Create/Cancel bar. With `onSave`, submitting sends the form to the API and goes to the page it returns. */
export function FormPage({ title, children, submit = 'Create', side, onSubmitTo, onSave, footerNote }: {
  title: ReactNode; children: ReactNode; submit?: string; side?: ReactNode; onSubmitTo: string; footerNote?: ReactNode
  onSave?: (form: FormData) => Promise<string>
}) {
  const nav = useNavigate()
  const [errors, setErrors] = useState<string[]>([])
  const [bad, setBad] = useState<ReadonlySet<string>>(new Set())
  const [isField, setIsField] = useState(false)
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const draft = useDraft(formRef, !!onSave)
  useEffect(() => () => draft.flush(), [draft])
  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!onSave) { nav(onSubmitTo); return }
    setBusy(true); setErrors([]); setBad(new Set())
    try {
      const to = await onSave(new FormData(e.currentTarget))
      await draft.discard()
      nav(to)
    } catch (err) {
      const f = err instanceof ApiError ? Object.entries(err.fields) : []
      setErrors(f.length ? f.map(([k, m]) => `${fieldLabel(k)} ${m}`) : [err instanceof Error ? err.message : String(err)])
      setIsField(f.length > 0)
      setBad(new Set(f.map(([k]) => k)))
      window.scrollTo({ top: 0 })
    } finally { setBusy(false) }
  }
  return (
    <form ref={formRef} className="px-[15px] pb-[90px]" onSubmit={onSubmit} onInput={draft.touch} onChange={draft.touch} noValidate>
      <h1 className="pt-[13px] pb-[29px] text-[30px] leading-[33px]">{title}</h1>
      {draft.restored && (
        <div role="status" className="-mt-[14px] mb-[20px] flex items-center justify-between rounded-[3px] border border-[#bce8f1] bg-[#d9edf7] px-[15px] py-[10px] text-[14px] text-[#31708f]">
          <span>We restored the changes you hadn't saved yet{draft.restored !== true ? ` (${draft.restored})` : ''}.</span>
          <button type="button" className="cursor-pointer underline" onClick={() => { void draft.discard().then(() => window.location.reload()) }}>Discard changes</button>
        </div>
      )}
      {errors.length > 0 && (isField ? (
        /* Same box as the live app: "Please check the following issue(s):" with one line per field. */
        <div role="alert" className="-mt-[14px] mb-[20px] rounded-[3px] border border-[#ebccd1] bg-[#f2dede] px-[15px] pt-[12px] pb-[12px] text-[#a94442]">
          <h3 className="flex items-center gap-[8px] text-[22px] leading-[28px] font-medium"><FontAwesomeIcon icon={faTriangleExclamation} className="text-[20px]" />Please check the following issue(s):</h3>
          <p className="mt-[8px] text-[14px] leading-[20px]">There were problems with the following fields:</p>
          <ul className="mt-[8px] list-disc pl-[20px] text-[14px] leading-[22px] text-[#333]">{errors.map(m => <li key={m}>{m}</li>)}</ul>
        </div>
      ) : (
        <div role="alert" className="-mt-[14px] mb-[20px] rounded-[3px] border border-[#ebccd1] bg-[#f2dede] px-[15px] py-[10px] text-[14px] text-[#a94442]">
          <strong>There was a problem saving:</strong>
          <ul className="mt-[4px] list-disc pl-[20px]">{errors.map(m => <li key={m}>{m}</li>)}</ul>
        </div>
      ))}
      <BadCtx.Provider value={bad}>
        {side ? (
          // The side box ("Events for <date>") sits beside the form when there is room for both, else under it.
          <div className="@container">
            <div className="grid grid-cols-1 items-start gap-[30px] @min-[900px]:grid-cols-[minmax(0,1fr)_clamp(260px,32%,398px)]">
              <div className="min-w-0">{children}</div>
              <div className="min-w-0">{side}</div>
            </div>
          </div>
        ) : children}
      </BadCtx.Provider>
      <div className="fixed right-0 bottom-0 z-[900] flex h-[55px] items-center gap-[5px] border-t border-line bg-white px-[12px] sm:px-[20px]" style={{ left: 'var(--shell-left, 210px)' }}>
        <button type="submit" disabled={busy} className="h-[34px] disabled:opacity-60 cursor-pointer rounded-[3px] border border-primary bg-primary px-[12px] text-[14px] text-white hover:bg-primary-hover">{submit}</button>
        <button type="button" onClick={() => { void draft.discard().then(() => nav(-1)) }} className="h-[34px] cursor-pointer rounded-[3px] border border-line bg-white px-[12px] text-[14px] text-primary hover:bg-[#f4f4f4]">Cancel</button>
        {footerNote && <div className="ml-auto hidden min-w-0 truncate text-[13px] text-body md:block xl:mr-[420px]">{footerNote}</div>}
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
      <div className="flex flex-wrap items-center justify-between gap-x-[16px] gap-y-[6px] px-[5px] pt-[5px] pb-[10px]">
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

/** Two halves with a thin divider; each half sets its own label width. The halves stack when the box is under 720px. */
export function Halves({ left, right, lw = 156, rw = 156 }: { left: ReactNode; right: ReactNode; lw?: number; rw?: number }) {
  return (
    <div className="@container -mx-[15px]">
      <div className="grid grid-cols-1 @min-[720px]:grid-cols-2">
        <Ctx.Provider value={{ w: lw, pr: 15 }}><div className="min-w-0">{left}</div></Ctx.Provider>
        <Ctx.Provider value={{ w: rw, pr: 15 }}><div className={cx('min-w-0 @min-[720px]:border-l', lineCls)}>{right}</div></Ctx.Provider>
      </div>
    </div>
  )
}

/** A labelled form row. `required` adds the red star; `field` (the API field name, or a custom field's label) turns the
 *  row red when the last save was refused because of it. */
export function Row({ label, children, help, static: isStatic, className, required, field }: {
  label?: ReactNode; children: ReactNode; help?: ReactNode; static?: boolean; className?: string; required?: boolean; field?: string
}) {
  const { w, pr } = useContext(Ctx)
  const bad = useBad(field)
  return (
    <div className={cx('mb-[5px] flex', className)}>
      <label className={cx('shrink-0 pt-[7px] pr-[8px] text-right text-[14px] leading-[20px] font-bold [overflow-wrap:anywhere] sm:pr-[15px]', bad ? 'text-[#a94442]' : 'text-body')} style={{ width: w, maxWidth: '45%' }}>{label}{required && <Req />}</label>
      <div className={cx('min-w-0 flex-1 pl-[8px] sm:pl-[15px]', bad && '[&_input]:!border-[#a94442] [&_select]:!border-[#a94442] [&_span]:!border-[#a94442] [&_label]:!text-[#a94442]')} style={{ paddingRight: pr }}>
        {isStatic ? <div className="pt-[7px] pb-[7px] text-[14px] leading-[20px]">{children}</div> : children}
        {help && <div className="mt-[4px] mb-[1px] text-[10px] leading-[14px] text-[#737373]">{help}</div>}
      </div>
    </div>
  )
}

export function Input({ width, placeholder, defaultValue, type = 'text', autoFocus, name }: { width?: number; placeholder?: string; defaultValue?: string; type?: string; autoFocus?: boolean; name?: string }) {
  return <input name={name} autoFocus={autoFocus} type={type} placeholder={placeholder} defaultValue={defaultValue} className={cx(inputCls, 'placeholder:text-[#999]')} style={width ? { width } : undefined} />
}

export function Select({ options, width, defaultValue, name, onChange, label }: { options: string[]; width?: number; defaultValue?: string; name?: string; onChange?: (v: string) => void; label?: string }) {
  return (
    <select name={name} aria-label={label} defaultValue={defaultValue} onChange={onChange && (e => onChange(e.target.value))} className={cx(inputCls, 'cursor-pointer appearance-auto px-[12px]')} style={width ? { width } : undefined}>
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  )
}

export function MultiSelect({ options, name, defaultValue, label, selectRef }: { options: string[]; name?: string; defaultValue?: string[]; label?: string; selectRef?: React.Ref<HTMLSelectElement> }) {
  return (
    <select ref={selectRef} name={name} aria-label={label} multiple defaultValue={defaultValue} className="h-[100px] w-[282px] max-w-full rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] py-[6px] text-[14px] text-body outline-none focus:border-primary [&_option:checked]:bg-[#d6e9e5] [&_option:checked]:text-heading">
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  )
}

/** One-line box of picked values with a drop-down list, like Tripleseat's Meal Periods (a select2 box). The picks
 *  live in a hidden multiple <select name=…>, so the form, drafts and saving see them as before. */
export function TagSelect({ options, name, defaultValue, label, width = 281 }: { options: string[]; name?: string; defaultValue?: string[]; label?: string; width?: number }) {
  const [picked, setPicked] = useState<string[]>(defaultValue ?? [])
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const sel = useRef<HTMLSelectElement>(null)
  const changed = useRef(false)
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', out)
    return () => document.removeEventListener('mousedown', out)
  }, [open])
  // tell the form (draft saving) about a change made in the box
  useEffect(() => { if (changed.current) { changed.current = false; sel.current?.dispatchEvent(new Event('input', { bubbles: true })) } }, [picked])
  const set = (next: string[]) => { changed.current = true; setPicked(next) }
  const shown = options.filter(o => o.toLowerCase().includes(q.trim().toLowerCase()))
  const toggle = (o: string) => { set(picked.includes(o) ? picked.filter(x => x !== o) : [...picked, o]); setQ('') }
  return (
    <div ref={box} className="relative max-w-full" style={{ width }}>
      <select ref={sel} name={name} multiple value={picked} aria-hidden="true" tabIndex={-1} className="hidden"
        onChange={e => setPicked(Array.from(e.target.selectedOptions).map(o => o.value))}>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <div onClick={() => { setOpen(true); box.current?.querySelector('input')?.focus() }}
        className={cx('flex min-h-[34px] cursor-text flex-wrap items-center gap-[4px] rounded-[1px] border bg-white px-[5px] py-[3px]', open ? 'border-primary' : 'border-[#e5e6e7]')}>
        {picked.map(o => (
          <span key={o} className="flex items-center gap-[3px] rounded-[4px] border border-[#aaa] bg-[#e4e4e4] px-[5px] text-[13px] leading-[20px] text-body">
            <button type="button" aria-label={`Remove ${o}`} onClick={e => { e.stopPropagation(); toggle(o) }} className="cursor-pointer font-bold text-[#999] hover:text-[#333]">×</button>{o}
          </span>
        ))}
        <input aria-label={label} value={q} autoComplete="off" onFocus={() => setOpen(true)}
          onChange={e => { setQ(e.target.value); setOpen(true); setHi(0) }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi(h => Math.min(shown.length - 1, h + 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)) }
            else if (e.key === 'Enter') { e.preventDefault(); if (open && shown[hi]) toggle(shown[hi]) }
            else if (e.key === 'Escape' || e.key === 'Tab') setOpen(false)
            else if (e.key === 'Backspace' && !q && picked.length) set(picked.slice(0, -1))
          }}
          className="min-w-[12px] flex-1 border-0 bg-transparent p-0 text-[14px] leading-[24px] outline-none" />
      </div>
      {open && (
        <ul role="listbox" aria-label={label} className="absolute top-full left-0 z-[1000] max-h-[200px] w-full overflow-y-auto border border-[#aaa] border-t-0 bg-white py-[2px] shadow-[0_5px_10px_rgba(0,0,0,0.2)]">
          {shown.length === 0 ? <li className="px-[6px] py-[6px] text-[14px] text-muted">No results found</li> : shown.map((o, i) => (
            <li key={o} role="option" aria-selected={picked.includes(o)} onMouseEnter={() => setHi(i)} onMouseDown={e => { e.preventDefault(); toggle(o) }}
              className={cx('cursor-pointer px-[6px] py-[6px] text-[14px] leading-[20px]', i === hi ? 'bg-primary text-white' : picked.includes(o) ? 'bg-[#ddd] text-body' : 'text-body')}>{o}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function TextArea({ rows = 3, defaultValue, name }: { rows?: number; defaultValue?: string; name?: string }) {
  return <textarea name={name} rows={rows} defaultValue={defaultValue} className="block w-full resize-y rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] py-[6px] text-[14px] text-body outline-none focus:border-primary" />
}

/** Input with a left addon: a calendar (opens the date picker), a clock (opens the time list) or "$".
 *  Dates: `min` greys out earlier days, `onDate` hears every change. Times: `after`/`moves` link a start and end time. */
export function AddonInput({ addon, width, defaultValue, placeholder, name, min, onDate, after, moves, caps }: {
  addon: 'date' | 'time' | '$' | 'blank-date'; width?: number; defaultValue?: string; placeholder?: string; name?: string
  min?: string; onDate?: (iso: string) => void; after?: string; moves?: string; caps?: boolean
}) {
  if (addon === 'time') return <TimeInput name={name} defaultValue={defaultValue} width={width} after={after} moves={moves} caps={caps} />
  if (addon !== '$') return <DateInput name={name} defaultValue={defaultValue} width={width} blank={addon === 'blank-date'} min={min} onDate={onDate} />
  return (
    <div className="flex max-w-full" style={width ? { width } : undefined}>
      <span className="flex h-[34px] w-[36px] shrink-0 items-center justify-center rounded-l-[1px] border border-r-0 border-[#e5e6e7] bg-white text-[14px] text-body">$</span>
      <input name={name} defaultValue={defaultValue} placeholder={placeholder} className={cx(inputCls, 'min-w-0 flex-1')} />
    </div>
  )
}

/** "+ Add a ..." extra-small white button. */
export function AddBtn({ children, className, onClick, disabled, title }: { children: ReactNode; className?: string; onClick?: () => void; disabled?: boolean; title?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title}
      className={cx('rounded-[3px] border bg-white px-[5px] py-[1px] text-[11px] leading-[16.5px]', disabled ? 'cursor-default border-[#eee] text-[#ccc]' : 'cursor-pointer border-line text-primary hover:bg-[#f4f4f4]', className)}>
      + {children}
    </button>
  )
}

export function EditBtn({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cx('mt-[5px] cursor-pointer rounded-[3px] border border-line bg-white px-[5px] py-[1px] text-[12px] leading-[18px] text-primary hover:bg-[#f4f4f4]', className)}>
      <FontAwesomeIcon icon={faPencil} className="mr-[4px] text-[11px]" />{children}
    </button>
  )
}

export function TrashBtn({ onClick }: { onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void } = {}) {
  return (
    <button type="button" aria-label="Remove" onClick={onClick} className="flex h-[34px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] border border-line bg-white text-[#c9302c] hover:bg-[#f4f4f4]">
      <FontAwesomeIcon icon={faTrashCan} className="text-[13px]" />
    </button>
  )
}

export function Check({ label, defaultChecked, name, value }: { label: ReactNode; defaultChecked?: boolean; name?: string; value?: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-[10px] text-[14px] leading-[20px] font-normal text-body">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="h-[16px] w-[16px] cursor-pointer accent-primary" />
      {label}
    </label>
  )
}

const RADIO_STATUSES: Status[] = ['prospect', 'tentative', 'definite', 'closed', 'lost', 'waitlist']
/** Status radio grid: radio + colored uppercase chip, two columns. */
export function StatusRadios({ value, onChange }: { value?: Status; onChange?: (s: Status) => void }) {
  const [v, setV] = useState<Status | undefined>(value)
  return (
    <div className="grid w-[220px] max-w-full grid-cols-2 gap-x-[20px] gap-y-[6px] pt-[5px]">
      {RADIO_STATUSES.map(s => (
        <label key={s} className="flex min-w-0 cursor-pointer items-center gap-[4px]">
          <input type="radio" name="status" value={s} checked={v === s} onChange={() => { setV(s); onChange?.(s) }} className="h-[16px] w-[16px] cursor-pointer accent-primary" />
          <span className="inline-block w-[70px] min-w-[60px] shrink rounded-[1px] py-[2px] text-center text-[10px] leading-[12px] font-medium text-white uppercase" style={{ background: s === 'waitlist' ? '#1f1b4d' : STATUS_COLOR[s] }}>{s}</span>
        </label>
      ))}
    </div>
  )
}

/** On/off toggle shown next to "Ticketed Event". */
export function Toggle({ defaultOn = false, name }: { defaultOn?: boolean; name?: string }) {
  const [on, setOn] = useState(defaultOn)
  return (
    <>
    <button type="button" onClick={e => { setOn(o => !o); e.currentTarget.form?.dispatchEvent(new Event('input', { bubbles: true })) }} aria-pressed={on}
      className={cx('relative ml-[10px] inline-block h-[20px] w-[38px] cursor-pointer rounded-full transition-colors', on ? 'bg-primary' : 'bg-[#e5e6e7]')}>
      <span className={cx('absolute top-[2px] h-[16px] w-[16px] rounded-full bg-white shadow transition-all', on ? 'left-[20px]' : 'left-[2px]')} />
    </button>
    {name && <input type="hidden" name={name} value={on ? 'true' : ''} />}
    </>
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

/** Extra selects added with a "+ Add a …" button (managers, lead sources, contacts). Each select posts under `name`. */
export function AddMore({ label, name, options, initial = [], width = 282, btnClass }: {
  label: string; name: string; options: (string | { value: string; label: string })[]; initial?: string[]; width?: number; btnClass?: string
}) {
  const [rows, setRows] = useState(() => initial.map((v, i) => ({ k: i, v })))
  const [next, setNext] = useState(initial.length)
  const opts = options.map(o => typeof o === 'string' ? { value: o, label: o } : o)
  return (
    <>
      {rows.map(r => (
        <div key={r.k} className="mb-[5px] flex justify-between gap-[5px]">
          <select name={name} defaultValue={r.v} aria-label={label.replace(/^Add (a|another) /, '')} className={cx(inputCls, 'min-w-0 appearance-auto')} style={{ width }}>
            <option value="">Please Select</option>
            {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <TrashBtn onClick={() => setRows(rs => rs.filter(x => x.k !== r.k))} />
        </div>
      ))}
      <AddBtn className={btnClass} onClick={() => { setRows(rs => [...rs, { k: next, v: '' }]); setNext(n => n + 1) }}>{label}</AddBtn>
    </>
  )
}
