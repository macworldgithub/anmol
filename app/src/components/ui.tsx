import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

export type Status = 'pending' | 'prospect' | 'tentative' | 'definite' | 'closed' | 'lost' | 'waitlist'

export const STATUS_COLOR: Record<Status, string> = {
  pending: 'var(--color-st-pending)',
  prospect: 'var(--color-st-prospect)',
  tentative: 'var(--color-st-tentative)',
  definite: 'var(--color-st-definite)',
  closed: 'var(--color-st-closed)',
  lost: 'var(--color-st-lost)',
  waitlist: 'var(--color-st-waitlist)',
}

const cx = (...c: (string | false | undefined)[]) => twMerge(c.filter(Boolean).join(' '))

/** Square letter chip used in lists: "C", "D", "P", "T" (10px/700, padding 2px 8px, radius 2.5px). */
export function StatusLetter({ status }: { status: Status }) {
  return (
    <span
      className="inline-block rounded-[2.5px] px-2 py-[2px] text-[10px] font-bold leading-[14.3px] text-white"
      style={{ background: STATUS_COLOR[status] }}
    >
      {status[0].toUpperCase()}
    </span>
  )
}

/** Small uppercase badge next to titles: "CLOSED". */
export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <span
      className={cx('inline-block rounded-[2px] px-[6px] py-[3px] text-[9px] font-bold uppercase leading-none tracking-[0.3px] text-white', className)}
      style={{ background: STATUS_COLOR[status] }}
    >
      {status}
    </span>
  )
}

export function Avatar({ initials, size = 30, color = 'var(--color-avatar-generic)', fontSize = 10 }: {
  initials: string; size?: number; color?: string; fontSize?: number
}) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full text-white"
      style={{ width: size, height: size, background: color, fontSize, letterSpacing: 1 }}
    >
      {initials}
    </span>
  )
}

type BtnVariant = 'primary' | 'white'
type BtnSize = 'md' | 'sm' | 'xs'
export function Button({ variant = 'primary', size = 'md', className, children, ...rest }: {
  variant?: BtnVariant; size?: BtnSize; className?: string; children: ReactNode
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const v = variant === 'primary'
    ? 'bg-primary text-white border-primary hover:bg-primary-hover'
    : 'bg-white text-body border-line-input hover:bg-[#f4f4f4]'
  const s = size === 'md' ? 'h-[34px] px-3 text-[14px]' : size === 'sm' ? 'px-[10px] py-[5px] text-[12px] leading-[18px]' : 'px-[5px] py-[1px] text-[12px] leading-[18px]'
  return (
    <button className={cx('inline-flex cursor-pointer items-center gap-[6px] rounded-[3px] border whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-65', v, s, className)} {...rest}>
      {children}
    </button>
  )
}

/** Bootstrap-style btn-group of btn-white btn-xs; active segment gets an inset shadow. */
export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex">
      {options.map((o, i) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'cursor-pointer border border-line-input bg-white px-[5px] py-[1px] text-[12px] leading-[18px] text-body',
            i > 0 && '-ml-px',
            i === 0 && 'rounded-l-[3px]',
            i === options.length - 1 && 'rounded-r-[3px]',
            o.value === value && 'shadow-[inset_0_2px_5px_rgba(0,0,0,0.15)]',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** White box with 1px #DDDFE2 border (the reference's ibox / panel). */
export function Panel({ title, right, children, className, bodyClassName }: {
  title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string
}) {
  return (
    <section className={cx('border-t border-line bg-white', className)}>
      {title !== undefined && (
        <header className="flex items-center justify-between border-b border-line px-[15px] py-[13px]">
          <h2 className="text-[20px] leading-[22px]">{title}</h2>
          {right}
        </header>
      )}
      <div className={cx('p-[10px]', bodyClassName)}>{children}</div>
    </section>
  )
}

export function PageHeader({ title, children, tall }: { title: ReactNode; children?: ReactNode; tall?: boolean }) {
  return (
    <div className={tall ? 'px-[15px] pt-[12px] pb-[20px]' : 'px-[15px] pt-[12px] pb-[10px]'}>
      <h1 className="text-[30px] leading-[33px]">{title}</h1>
      {children}
    </div>
  )
}

/** Click-to-open dropdown; closes on outside click, Escape or scrolling. The menu is placed against the window
 *  (under its button, kept on screen), so a scrolling box around the button (e.g. a wide table) never cuts it off. */
export function Dropdown({ trigger, children, align = 'left', className, menuClassName }: {
  trigger: (open: boolean) => ReactNode; children: ReactNode; align?: 'left' | 'right'; className?: string; menuClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState<CSSProperties>({})
  const ref = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const onMove = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onMove, true); window.removeEventListener('resize', onMove)
    }
  }, [open])
  // Under the button, lined up with its left or right edge; moved back inside the window when it would stick out,
  // and opened upwards when there is no room below.
  useLayoutEffect(() => {
    if (!open || !ref.current || !menu.current) return
    const b = ref.current.getBoundingClientRect(), m = menu.current.getBoundingClientRect()
    const W = document.documentElement.clientWidth, H = window.innerHeight, gap = 4
    const left = Math.max(gap, Math.min(align === 'right' ? b.right - m.width : b.left, W - m.width - gap))
    const up = b.bottom + m.height > H - gap && b.top - m.height > gap
    setPlace(up ? { left, bottom: H - b.top, marginTop: 0 } : { left, top: b.bottom })
  }, [open, align])
  return (
    <div ref={ref} className={cx('relative', className)}>
      <div onClick={() => { setPlace({ visibility: 'hidden' }); setOpen(o => !o) }}>{trigger(open)}</div>
      {open && (
        <div
          ref={menu}
          onClick={() => setOpen(false)}
          style={place}
          className={cx('fixed z-[1200] mt-[2px] max-h-[calc(100vh-16px)] min-w-[160px] overflow-y-auto rounded-[4px] border border-[rgba(0,0,0,0.15)] bg-white py-[5px] shadow-[0_6px_12px_rgba(0,0,0,0.175)]', menuClassName)}
        >
          {children}
        </div>
      )}
    </div>
  )
}

export function MenuItem({ children, onClick, className, disabled, title }: { children: ReactNode; onClick?: () => void; className?: string; disabled?: boolean; title?: string }) {
  return (
    <button role="menuitem" onClick={onClick} disabled={disabled} title={title}
      className={cx('block w-full px-[20px] py-[6px] text-left text-[14px] leading-[20px] text-[#262626]', disabled ? 'cursor-not-allowed text-[#999]' : 'cursor-pointer hover:bg-[#f5f5f5]', className)}>
      {children}
    </button>
  )
}
