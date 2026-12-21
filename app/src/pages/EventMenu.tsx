// The event's Menu Selections tab, laid out like Tripleseat's: one document panel with five sections, each with
// Qty. / Description / Price / Total lines, "Add from Menu" (picklist items with their prices) and "Add Freehand".
// Below it, the catering amounts and serviceware worked out from the Food lines, and the equipment counts.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Fuse from 'fuse.js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronDown, faChevronUp, faEllipsis, faExpand, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons'
import { cx } from '../components/kit'
import { del, get, post, put, writesSettled } from '../api/client'
import { useApi } from '../api/related'
import { errText, isFoodStyle } from '../api/settings'
import { parseMoney } from '../api/store'
import { money } from '../data/seed'
import { PACKAGING, type Packaging } from '../data/catering'
import { styleMismatches } from '../data/styleOfService'
import { ServicewarePanel, type WareReport } from './EventServiceware'
import { CateringPanel, type CateringLine, type CateringReport } from './EventCatering'
import { CountedLines, EquipmentPanel, EquipmentUnits, type EquipmentLine, type EquipmentReport } from './EventEquipment'

export type SectionKey = 'food' | 'beverage' | 'misc' | 'service_reps' | 'equipment'
/** Tripleseat's line item components on the client's "Catering Contract & Event Order", in its order. */
export const MENU_SECTIONS: [SectionKey, string][] = [
  ['food', 'Food'], ['beverage', 'Beverage'], ['misc', 'Misc Items/ Delivery Fees'], ['service_reps', 'Service Reps'], ['equipment', 'Equipment'],
]
type DiscountType = 'from_total' | 'per_item'
export type MenuLine = {
  id: number; item_id: number; name: string; section: SectionKey; heading: boolean; category: string; format: string | null
  quantity: number | null; unit_price: number; price_blank: boolean; total_price: number | null
  discount_value: string; discount_type: DiscountType; billing_ids: number[]
  notes: string; long_description: string; picklist: string; style: string; guest_count: number | null; mos: boolean
  packaging: Packaging; updated_at: string
}
type PickItem = {
  name: string; price: number | null; quantity: number | null; long_description: string; category: string
  format?: string; billing_ids?: number[]
}
type Picklist = { id: number; name: string; data: { items?: PickItem[] } }
type Rec = { id: number; name: string; active?: boolean }
/** Tripleseat's line item categories of this venue (Settings › Line Item Categories), per section and picklist category. */
const SECTION_CATEGORY: Record<SectionKey, string> = { food: 'Food', beverage: 'Beverage', misc: 'Delivery', service_reps: 'Labor', equipment: 'Equiptment' }
const ITEM_CATEGORY: Record<string, string> = { ...SECTION_CATEGORY, heading: 'Heading' }
/** Taxes and fees Tripleseat ticks for its "Heading" category; a style heading EventDesk adds gets the same ticks. */
const HEADING_TICKS = ['credit card processing fee', 'sales tax']
/** Tripleseat's line item categories and the taxes and fees each one ticks (Settings > Line Item Categories there):
 *  choosing a category on a line ticks these, and a typed (freehand) line starts with its category's. */
const CATEGORY_TICKS: Record<string, string[]> = {
  food: ['credit card processing fee', 'gratuity', 'sales tax'], beverage: ['credit card processing fee', 'gratuity', 'sales tax'],
  delivery: ['credit card processing fee', 'sales tax'], equiptment: ['credit card processing fee', 'sales tax'],
  heading: HEADING_TICKS, labor: ['credit card processing fee'],
}
/** The billing ids a category ticks, by name (EventDesk keeps Tripleseat's names); unknown categories tick nothing. */
const ticksOf = (category: string, billing: Rec[]) => {
  const names = CATEGORY_TICKS[category.trim().toLowerCase()] ?? []
  return billing.filter(b => b.active !== false && names.includes(b.name.trim().toLowerCase())).map(b => b.id)
}
/** What the Tripleseat sync writes in a Food item's Alternate (Long) Description when it can't work out the amounts
 *  (sync/menu.py NO_GUESTS and NOT_CALCULATED); shown here as written there. */
const NO_GUESTS = '(No guest count yet - the amounts are filled in once the guest count is entered in EventDesk)'
const NOT_CALCULATED = '(EventDesk has no amount for this item yet - please fill in)'

/** A picklist row that is a title, not a dish: a list's own title ("Main Course - Family Style - (X) Tables") or a
 *  sub-heading ("Rice/Noodles"). In Tripleseat they have no price and are underlined or centred; some are filed under
 *  "Heading", others under "Food". Picked into the Food section they become heading lines (nothing to work out). */
const isTitleItem = (it: Pick<PickItem, 'category' | 'price' | 'format'>) => {
  const f = it.format ?? 'b'
  return it.category === 'heading' || (it.category === 'food' && it.price == null && (f.includes('u') || f.includes('c')))
}
/** The course and style of a heading or food style list without its counts, so "Appetizer - Buffet Style - 1 Station",
 *  "Appetizer - Buffet Style - () Stations" and "Appetizer - Buffet Style - (X - Station)" all give "appetizer|buffet"
 *  (the same comparison the Tripleseat sync used for headings). */
const styleKey = (s: string) =>
  (s || '').replace(/\u00a0/g, ' ').replace(/\([^)]*\)/g, ' ').toLowerCase()
    .split(/\s*-\s+|\s+-\s*/)
    .map(p => p.split(/\s+/).filter(Boolean).join(' '))
    .filter(p => p && !/^(\d+|x)?\s*(stations?|servers?|tables?|guests?)?$/.test(p))
    .map(p => p.split(' ').filter(w => w !== 'style').map(w => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)).join(' ').replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .join('|')

const TEXT = 'text-[#3d3d3d]'
const BOX = 'h-[27px] rounded-[2.5px] border border-black/[0.08] bg-white px-[5px] text-[14px] text-[#3d3d3d] outline-none focus:border-primary disabled:bg-[#f5f5f5] disabled:text-[#999]'
const BTN = 'inline-flex h-[27px] cursor-pointer items-center gap-[5px] rounded-[2.5px] border border-black/[0.08] px-[8px] text-[12px] leading-[17px] disabled:cursor-default disabled:opacity-60'
const ICON_BTN = 'inline-flex h-[27px] w-[27px] cursor-pointer items-center justify-center rounded-[2.5px] text-[12px] hover:bg-black/[0.04]'
/** Columns of a line: [spacer] Qty. Description Price Total [actions]. */
const GRID = 'grid grid-cols-[40px_100px_minmax(0,1fr)_110px_120px_70px] items-start'
const price2 = (cents: number) => (cents / 100).toFixed(2)
/** A price as typed: "12", "12.50", "$1,200.00", "-5" (Tripleseat takes a negative price, such as a credit); letters
 *  are not a price. */
const isMoney = (s: string) => /^(-\s*\$?|\$\s*-?)?\s*(\d{1,3}(,\d{3})+|\d+)?(\.\d{1,2})?$/.test(s.trim()) && /\d/.test(s)
const PRICE_ERR = 'Price must be an amount such as 12, 12.50 or -5'

/** Tripleseat's line discount in cents: '' 0; "10%" of the total; "5" = $5.00 once, or per unit ("Per Item"). */
const discountOf = (value: string, total: number, qty: number | null, kind: DiscountType): number | undefined => {
  const v = value.trim()
  if (!v) return 0
  const pct = v.endsWith('%')
  const num = (pct ? v.slice(0, -1) : v.replace(/^\$/, '')).trim()
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(num) || num.length > 12) return undefined
  const n = Number(num)
  if (pct) return n <= 100 ? Math.round((total * n) / 100) : undefined
  const cents = Math.round(n * 100)
  return kind === 'per_item' ? cents * (qty ?? 0) : cents
}
type Totals = Pick<MenuLine, 'quantity' | 'unit_price' | 'price_blank' | 'total_price' | 'discount_value' | 'discount_type'>
/** Quantity × price (or the typed Total of a line without a price), less the discount: what Tripleseat shows. */
const lineTotal = (l: Totals) => {
  const base = l.price_blank ? (l.total_price ?? 0) : (l.quantity ?? 0) * l.unit_price
  return base - (discountOf(l.discount_value ?? '', base, l.quantity, l.discount_type ?? 'from_total') ?? 0)
}
/** What Tripleseat's Total column shows for a priced line: Qty. × Price, before any discount; nothing when either
 *  is empty or 0. */
const baseTotal = (qty: number | null | undefined, unitPrice: number) => (qty && unitPrice ? Math.round(qty * unitPrice) : null)
/** Tripleseat's red "$x (after discount)" under the Total of a discounted line. */
const AfterDiscount = ({ l }: { l: Totals }) => {
  const base = l.price_blank ? (l.total_price ?? 0) : (l.quantity ?? 0) * l.unit_price
  const d = discountOf(l.discount_value ?? '', base, l.quantity, l.discount_type ?? 'from_total') ?? 0
  return d > 0 ? <span className="block pr-[10px] text-right text-[12px] leading-[16px] text-[#ca1400]">{money(lineTotal(l) / 100)}<br />(after discount)</span> : null
}
/** The description's look, from Tripleseat's rich text (b u i c); lines saved before formats existed are bold. */
const fmtClass = (f: string | null | undefined) => {
  const x = f ?? 'b'
  return cx(x.includes('b') ? 'font-bold' : 'font-normal', x.includes('u') && 'underline', x.includes('i') && 'italic', x.includes('c') && 'text-center')
}
/** Tripleseat's "Move item" handle (arrows going up and down from a line). */
const MoveIcon = () => (
  <svg viewBox="0 0 16 20" width="13" height="16" aria-hidden="true" fill="currentColor">
    <rect x="1" y="9.1" width="14" height="1.8" rx="0.9" />
    <path d="M8 0.6 12.4 5.2H9.1V7.6H6.9V5.2H3.6Z" /><path d="M8 19.4 3.6 14.8H6.9V12.4H9.1V14.8H12.4Z" />
  </svg>
)
/** '' -> null (blank, as Tripleseat allows); a number from 0 to 100000, decimals too (0.5), as Tripleseat takes;
 *  anything else -> undefined (refused). */
const parseQty = (s: string): number | null | undefined => {
  const t = s.trim().replace(/,/g, '')
  if (!t) return null
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(t)) return undefined
  const n = Number(t)
  return n <= 100000 ? n : undefined
}
const QTY_ERR = 'Qty. must be a number from 0 to 100000 (such as 2 or 0.5), or blank'

/** Everything PUT /menu_selections/{id} takes, from a line with some fields changed. */
const body = (l: MenuLine, p: Partial<MenuLine> = {}) => {
  const x = { ...l, ...p }
  return {
    name: x.name, section: x.section, heading: x.heading, category: x.category ?? '', ...(x.format != null ? { format: x.format } : {}),
    quantity: x.quantity, unit_price: x.unit_price, price_blank: !!x.price_blank, total_price: x.price_blank ? x.total_price : null,
    discount_value: x.discount_value ?? '', discount_type: x.discount_type ?? 'from_total', billing_ids: x.billing_ids ?? [], notes: x.notes,
    long_description: x.long_description, picklist: x.picklist, style: x.style, guest_count: x.guest_count, mos: x.mos, packaging: x.packaging,
  }
}

export function MenuSelections({ eventId, cf, onMoney }: { eventId: number; cf?: Record<string, unknown>; onMoney?: () => void }) {
  const [rows, reload] = useApi<MenuLine[]>(`/events/${eventId}/menu_selections`)
  const [ware, reloadWare] = useApi<WareReport>(`/events/${eventId}/serviceware`)
  const [food, reloadFood] = useApi<CateringReport>(`/events/${eventId}/catering`)
  const [equip, reloadEquip] = useApi<EquipmentReport>(`/events/${eventId}/equipment`)
  const [picklists] = useApi<Picklist[]>('/settings/records/picklist_category')
  const [billing] = useApi<Rec[]>('/settings/records/billing_detail')
  const [categories] = useApi<Rec[]>('/settings/records/line_item_category')
  const opts: LineOpts = { billing: (billing ?? []).filter(b => b.active !== false), categories: (categories ?? []).map(c => c.name) }
  const [open, setOpen] = useState(true)
  const [adding, setAdding] = useState<SectionKey | null>(null)
  const list = rows ?? []
  // a menu change also changes the event's money (Actual Amount, Grand Total, Deposit, Amount Due)
  const changed = () => { reload(); reloadWare(); reloadFood(); reloadEquip(); onMoney?.() }
  const styles = (picklists ?? []).map(p => p.name).filter(isFoodStyle)
  const foodLines = list.filter(l => l.section === 'food' && !l.heading)
  const clashes = styleMismatches(foodLines, cf)
  const calc = new Map((food?.lines ?? []).map(l => [l.pick_id, l]))
  const eqLines = new Map((equip?.lines ?? []).map(l => [l.line_id, l]))
  return (
    <div data-menu-root className={cx('p-[10px]', TEXT)}>
      <div className="mt-[10px] border border-black/[0.08] bg-white">
        <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
          className="flex w-full cursor-pointer items-center justify-between px-[10px] py-[7.5px] text-left">
          <span className="text-[14px] leading-[20px] font-medium text-primary">Catering Contract &amp; Event Order</span>
          <FontAwesomeIcon icon={open ? faChevronUp : faChevronDown} className="text-[12px]" />
        </button>
        {open && (
          <div className="p-[15px]">
            {!rows ? <p className="text-[14px] text-muted">Loading…</p> : MENU_SECTIONS.map(([k, label]) => (
              <SectionBox key={k} sk={k} label={label} eventId={eventId} lines={list.filter(l => l.section === k)} styles={styles}
                calc={calc} eq={eqLines} opts={opts} onChanged={changed} onAddFromMenu={() => setAdding(k)}
                top={k === 'equipment' && equip && list.some(l => l.section === 'equipment') ? <EquipmentUnits eventId={eventId} report={equip} onChanged={changed} /> : null} />
            ))}
            {rows && <SaveBar eventId={eventId} onSaved={changed} />}
          </div>
        )}
      </div>
      {clashes.length > 0 && (
        <div role="status" className="mt-[10px] rounded-[3px] border border-[#faebcc] bg-[#fcf8e3] px-[12px] py-[8px] text-[13px] text-[#8a6d3b]">
          <b>Style of Service check:</b> {clashes.length === 1 ? 'one menu item uses' : `${clashes.length} menu items use`} a style the event's Style of Service doesn't list.
          <ul className="mt-[4px] list-disc pl-[18px]">{clashes.map(c => <li key={c.item + c.course}>{c.item}: menu says <b>{c.menu}</b>, event's {c.course} says <b>{c.event.join(', ')}</b></li>)}</ul>
          <div className="mt-[4px]">The amounts follow each menu item's style. Change the item's style (under its ··· button) or the event's Style of Service so they agree.</div>
        </div>
      )}
      <div className="px-[5px]">
        <CateringPanel report={food} />
        <ServicewarePanel report={ware} />
        <EquipmentPanel report={equip} />
      </div>
      {adding && (
        <AddFromMenu eventId={eventId} section={adding} picklists={picklists} billing={billing} onClose={() => setAdding(null)} onAdded={changed} />
      )}
    </div>
  )
}

/** The box being typed in, if it is inside `root`: leaving it saves it (each box saves itself on blur). */
function blurInside(root: HTMLElement | null) {
  const a = document.activeElement
  if (a instanceof HTMLElement && root?.contains(a)) a.blur()
}

/** The menu's Save button. Every change already saves itself as it is made, and the Tripleseat sync sends the menu
 *  once it has been still for a short while (about 20 seconds). Save finishes the box being typed in, waits for the
 *  changes on their way, then asks the sync to send the menu now. Leaving the page saves the box being typed in too. */
function SaveBar({ eventId, onSaved }: { eventId: number; onSaved: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [err, setErr] = useState('')
  useLayoutEffect(() => {
    const root = () => ref.current?.closest('[data-menu-root]') as HTMLElement | null
    const node = root()
    const leave = () => blurInside(node)
    window.addEventListener('pagehide', leave)
    return () => { window.removeEventListener('pagehide', leave); blurInside(node) }  // another tab or page: save too
  }, [])
  const save = async () => {
    setErr(''); setState('saving')
    blurInside(ref.current?.closest('[data-menu-root]') as HTMLElement | null)
    try {
      await new Promise(r => setTimeout(r, 0))  // let the box that was left send its change
      await writesSettled()
      await post(`/events/${eventId}/menu_selections/save`)
      setState('saved'); onSaved()
      setTimeout(() => setState(x => (x === 'saved' ? 'idle' : x)), 10_000)
    } catch (x) { setErr(errText(x)); setState('idle') }
  }
  return (
    <div ref={ref} className="mt-[15px] flex flex-wrap items-center justify-end gap-[10px]">
      {state === 'saved' && !err && <span role="status" className="text-[13px] text-[#3c763d]">Saved. Tripleseat is updated within about half a minute.</span>}
      {err && <span role="alert" className="text-[13px] text-[#a94442]">{err}</span>}
      <button type="button" className={cx(BTN, 'min-w-[80px] justify-center bg-primary text-white disabled:opacity-60')} disabled={state === 'saving'}
        onMouseDown={e => e.preventDefault()} onClick={() => void save()}>{state === 'saving' ? 'Saving…' : 'Save'}</button>
    </div>
  )
}

/** What a line's ··· details offer: Tripleseat's "Applicable Taxes, Fees, Gratuity, etc." and Category lists. */
type LineOpts = { billing: Rec[]; categories: string[] }

function SectionBox({ sk, label, eventId, lines, styles, calc, eq, opts, onChanged, onAddFromMenu, top }: {
  sk: SectionKey; label: string; eventId: number; lines: MenuLine[]; styles: string[]; calc: Map<number, CateringLine>; eq: Map<number, EquipmentLine>
  opts: LineOpts; onChanged: () => void; onAddFromMenu: () => void; top?: ReactNode
}) {
  const [exp, setExp] = useState<Set<number>>(new Set())
  const [drafts, setDrafts] = useState<number[]>([])
  const [err, setErr] = useState('')
  const seq = useRef(0)
  // While a line is dragged, the order on screen; cleared once the saved order comes back.
  const [order, setOrderState] = useState<number[] | null>(null)
  const orderRef = useRef<number[] | null>(null)
  const dragged = useRef<number | null>(null)
  const setOrder = (o: number[] | null) => { orderRef.current = o; setOrderState(o) }
  const saved = lines.map(l => l.id).join(',')
  useEffect(() => { orderRef.current = null; setOrderState(null) }, [saved])
  const shown = order ? order.map(id => lines.find(l => l.id === id)).filter((l): l is MenuLine => !!l) : lines
  const commit = async (next: number[]) => {
    if (next.join(',') === saved) { setOrder(null); return }
    setOrder(next); setErr('')
    try { await post(`/events/${eventId}/menu_selections/order`, { ids: next }); onChanged() } catch (x) { setErr(errText(x)); setOrder(null) }
  }
  const dragOver = (overId: number) => {
    const id = dragged.current
    const cur = orderRef.current ?? lines.map(l => l.id)
    if (id == null || id === overId) return
    const from = cur.indexOf(id), to = cur.indexOf(overId)
    if (from < 0 || to < 0) return
    const n = [...cur]; n.splice(from, 1); n.splice(to, 0, id)
    setOrder(n)
  }
  const dragEnd = () => { const o = orderRef.current; dragged.current = null; if (o) void commit(o) }
  const step = (id: number, d: number) => {
    const n = shown.map(l => l.id), i = n.indexOf(id), j = i + d
    if (i < 0 || j < 0 || j >= n.length) return
    ;[n[i], n[j]] = [n[j], n[i]]
    void commit(n)
  }
  const total = lines.reduce((t, l) => t + lineTotal(l), 0)
  const allOpen = lines.every(l => exp.has(l.id))
  const toggle = (id: number) => setExp(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <section aria-label={label} className="mt-[5px] mb-[35px] last:mb-0">
      <div className="relative z-[1] -mb-px inline-block rounded-tr-[14px] border border-b-0 border-[#e7e7e7] bg-white px-[10px] pt-[10px] pb-[5px] text-[14px]">{label}</div>
      <div className="border border-[#e7e7e7] px-[8px] pt-[12px] pb-[20px] sm:px-[15px]">
        {top}
        {/* The lines keep their columns; on a phone they scroll sideways inside the box */}
        <div className="max-sm:overflow-x-auto"><div className="min-w-[560px]">
        <div className={cx(GRID, 'items-center border-b border-[#ddd] px-[3.5px] pb-[8px] text-[14px]')}>
          <span /><strong>Qty.</strong><strong className="pl-[21px]">Description</strong><strong>Price</strong><strong className="pr-[10px] text-right">Total</strong>
          <span className="text-right">
            <button type="button" className={cx(BTN, 'bg-[#f5f5f5]')} title={allOpen ? 'Collapse all' : 'Expand all'}
              onClick={() => setExp(allOpen ? new Set() : new Set(lines.map(l => l.id)))}>
              <FontAwesomeIcon icon={allOpen ? faExpand : faEllipsis} />all
            </button>
          </span>
        </div>
        {err && <p role="alert" className="mt-[6px] text-[13px] text-[#a94442]">{err}</p>}
        {shown.map((l, i) => (
          <LineRow key={l.id} line={l} alt={i % 2 === 0} expanded={exp.has(l.id)} onToggle={() => toggle(l.id)} styles={styles}
            calc={calc.get(l.id)} eq={eq.get(l.id)} opts={opts} onChanged={onChanged}
            move={{ start: () => { dragged.current = l.id }, over: () => dragOver(l.id), end: dragEnd, step: d => step(l.id, d) }} />
        ))}
        {drafts.map(d => (
          <DraftRow key={d} sk={sk} eventId={eventId} billing={opts.billing} onDone={saved => { setDrafts(x => x.filter(y => y !== d)); if (saved) onChanged() }} />
        ))}
        </div></div>
        {!lines.length && !drafts.length && <p className="my-[10px] text-center text-[14px]">No items selected.</p>}
        <p className="mt-[8px] mb-[10px] text-right text-[14px]"><strong>Total:</strong>&nbsp;{money(total / 100)}</p>
        <div className="flex flex-wrap gap-[7px]">
          <button type="button" className={cx(BTN, 'bg-primary text-white')} onClick={onAddFromMenu}>Add from Menu</button>
          <button type="button" className={cx(BTN, 'bg-[#f5f5f5]')} onClick={() => setDrafts(x => [...x, ++seq.current])}>Add Freehand</button>
        </div>
      </div>
    </section>
  )
}

type Move = { start: () => void; over: () => void; end: () => void; step: (d: number) => void }

/** "$ [box]" as Tripleseat shows Price (and Total when a line has no price). */
function MoneyBox({ label, title, value, onChange, onBlur, onKeyDown, disabled, inputRef }: {
  label: string; title?: string; value: string; onChange: (v: string) => void; onBlur?: () => void
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void; disabled?: boolean; inputRef?: React.Ref<HTMLInputElement>
}) {
  return (
    <span className={cx('flex h-[27px] w-[100px] items-center rounded-[2.5px] border border-black/[0.08] focus-within:border-primary', 'bg-white')}>
      <span className="px-[5px] text-[14px] text-[#666]">$</span>
      <input ref={inputRef} aria-label={label} title={title} value={value} inputMode="decimal" disabled={disabled} onChange={e => onChange(e.target.value)} onBlur={onBlur} onKeyDown={onKeyDown}
        className="h-full w-full min-w-0 bg-transparent px-[5px] text-[14px] text-[#3d3d3d] outline-none" />
    </span>
  )
}

function LineRow({ line, alt, expanded, onToggle, styles, calc, eq, opts, onChanged, move }: {
  line: MenuLine; alt: boolean; expanded: boolean; onToggle: () => void; styles: string[]; calc?: CateringLine; eq?: EquipmentLine; opts: LineOpts
  onChanged: () => void; move: Move
}) {
  const priceText = (l: MenuLine) => (l.price_blank ? '' : price2(l.unit_price))
  const totalText = (l: MenuLine) => (l.total_price == null ? '' : price2(l.total_price))
  const [qty, setQty] = useState(line.quantity == null ? '' : String(line.quantity))
  const [name, setName] = useState(line.name)
  const [price, setPrice] = useState(priceText(line))
  const [total, setTotal] = useState(totalText(line))
  const [err, setErr] = useState('')
  const qRef = useRef<HTMLInputElement>(null), nRef = useRef<HTMLInputElement>(null), pRef = useRef<HTMLInputElement>(null), tRef = useRef<HTMLInputElement>(null)
  // A saved change comes back from the server; refresh the boxes the user is not typing in.
  useEffect(() => {
    const a = document.activeElement
    if (a !== qRef.current) setQty(line.quantity == null ? '' : String(line.quantity))
    if (a !== nRef.current) setName(line.name)
    if (a !== pRef.current) setPrice(priceText(line))
    if (a !== tRef.current) setTotal(totalText(line))
  }, [line.updated_at, line.quantity, line.name, line.unit_price, line.price_blank, line.total_price]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (p: Partial<MenuLine>) => {
    setErr('')
    try { await put(`/menu_selections/${line.id}`, body(line, p)); onChanged() } catch (x) { setErr(errText(x)) }
  }
  const q = parseQty(qty)
  const blank = !price.trim()
  const shownTotal = blank ? null : baseTotal(q, parseMoney(price))
  const commitQty = () => {
    if (q === undefined) { setErr(QTY_ERR); return }
    if (q !== line.quantity) void save({ quantity: q })
  }
  const commitName = () => {
    const n = name.trim()
    if (!n) { setErr("Description can't be blank"); setName(line.name); return }
    if (n !== line.name) void save({ name: n })
  }
  // An empty Price box is Tripleseat's "no price": the Total box opens for a typed total instead.
  const commitPrice = () => {
    if (blank) { if (!line.price_blank) void save({ price_blank: true, unit_price: 0, total_price: null }); return }
    if (!isMoney(price)) { setErr(PRICE_ERR); return }
    const c = parseMoney(price)
    setPrice(price2(c))
    if (line.price_blank || c !== line.unit_price) void save({ price_blank: false, unit_price: c, total_price: null })
  }
  const commitTotal = () => {
    if (total.trim() && !isMoney(total)) { setErr(PRICE_ERR); return }
    const c = total.trim() ? parseMoney(total) : null
    if (c != null) setTotal(price2(c))
    if (c !== line.total_price) void save({ total_price: c })
  }
  const enter = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur() }
  const remove = () => { setErr(''); void del(`/menu_selections/${line.id}`).then(onChanged).catch(x => setErr(errText(x))) }
  return (
    <div role="group" aria-label={line.name} className={cx('border-b border-black/[0.04] px-[3.5px] py-[7px]', alt && 'bg-[rgba(61,61,61,0.05)]')}
      onDragOver={e => { e.preventDefault(); move.over() }} onDrop={e => e.preventDefault()}>
      <div className={GRID}>
        <button type="button" draggable aria-label={`Move ${line.name}`} title="Move item (drag it, or use the up and down arrow keys)"
          onDragStart={e => { e.dataTransfer.setData('text/plain', String(line.id)); e.dataTransfer.effectAllowed = 'move'; move.start() }} onDragEnd={move.end}
          onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); move.step(e.key === 'ArrowUp' ? -1 : 1) } }}
          className="mt-[5px] flex h-[20px] w-[24px] cursor-move items-center justify-center text-[#3d3d3d]">
          <MoveIcon />
        </button>
        <input ref={qRef} aria-label={`Qty. of ${line.name}`} value={qty} inputMode="decimal" onChange={e => setQty(e.target.value)} onBlur={commitQty} onKeyDown={enter} className={cx(BOX, 'w-[100px]')} />
        <div className="pr-[8px] pl-[21px]">
          <input ref={nRef} aria-label={`Description of ${line.name}`} value={name} onChange={e => setName(e.target.value)} onBlur={commitName} onKeyDown={enter}
            className={cx(BOX, 'w-full', fmtClass(line.format))} />
        </div>
        <MoneyBox inputRef={pRef} label={`Price of ${line.name}`} title="Item Price" value={price} onChange={setPrice} onBlur={commitPrice} onKeyDown={enter} />
        <span>
          {line.price_blank
            ? <span className="flex justify-end pr-[10px]"><MoneyBox inputRef={tRef} label={`Total of ${line.name}`} title="Total" value={total} onChange={setTotal} onBlur={commitTotal} onKeyDown={enter} /></span>
            : <span aria-label={`Total of ${line.name}`} className="block min-h-[24px] pt-[4px] pr-[10px] text-right text-[14px]">{shownTotal == null ? '' : money(shownTotal / 100)}</span>}
          <AfterDiscount l={line} />
        </span>
        <span className="flex justify-end">
          <button type="button" aria-label={`Details of ${line.name}`} aria-expanded={expanded} title={expanded ? 'Collapse' : 'Expand'} onClick={onToggle} className={ICON_BTN}><FontAwesomeIcon icon={expanded ? faExpand : faEllipsis} /></button>
          <button type="button" aria-label={`Remove ${line.name}`} title="Remove" onClick={remove} className={cx(ICON_BTN, 'text-[#ca1400]')}><FontAwesomeIcon icon={faTrashCan} /></button>
        </span>
      </div>
      {err && <p role="alert" className="mt-[4px] pl-[40px] text-[13px] text-[#a94442]">{err}</p>}
      {expanded && <LineDetails line={line} styles={styles} calc={calc} eq={eq} opts={opts} save={save} />}
    </div>
  )
}

/** A Food item's calculated amounts, or the note Tripleseat gets in their place (as the sync writes it). */
function FoodAmounts({ line, calc }: { line: MenuLine; calc?: CateringLine }) {
  const box = 'mt-[3px] rounded-[2.5px] border px-[5px] py-[3px] text-[14px] leading-[20px]'
  const note = 'border-[#faebcc] bg-[#fcf8e3] text-[#8a6d3b]'
  const hint = (t: string) => <p className="mt-[3px] text-[12px] text-muted">{t}</p>
  if (!calc) return hint('Worked out from the Qty (blank: the guest count) in Catering amounts below.')
  if (calc.found && calc.guests === 0) return (
    <>
      <p aria-label={`Amounts for ${line.name}`} className={cx(box, note)}>{NO_GUESTS}</p>
      {hint("Enter the Qty (the guests this item is for) or the event's guest count; the amounts then take this note's place, here and in Tripleseat.")}
    </>
  )
  if (calc.found && calc.lines.length) return (
    <ul aria-label={`Amounts for ${line.name}`} className={cx(box, 'border-black/[0.08] bg-white')}>{calc.lines.map((x, i) => <li key={i}>{x}</li>)}</ul>
  )
  // Not in the food table: Tripleseat gets the typed lines, or (for a Food line with none) a note asking for them.
  if (line.long_description.trim() || (line.category || 'Food').toLowerCase() !== 'food') {
    return hint('Not in the food table, so nothing is calculated; the lines typed below are written to Tripleseat.')
  }
  return (
    <>
      <p aria-label={`Amounts for ${line.name}`} className={cx(box, note)}>{NOT_CALCULATED}</p>
      {hint('Not in the food table, so nothing is calculated. Type the amounts below; Tripleseat shows this note until then.')}
    </>
  )
}

/** What Tripleseat keeps behind a line's ··· button (Add Discount, Alternate (Long) Description, Category, Applicable
 *  Taxes, Fees, Gratuity), then EventDesk's calculator settings for Food items. Equipment lines show their pieces with
 *  every (X) counted. */
function LineDetails({ line, styles, calc, eq, opts, save }: {
  line: MenuLine; styles: string[]; calc?: CateringLine; eq?: EquipmentLine; opts: LineOpts; save: (p: Partial<MenuLine>) => Promise<void>
}) {
  const [long, setLong] = useState(line.long_description)
  const [notes, setNotes] = useState(line.notes)
  const [g, setG] = useState(line.guest_count ? String(line.guest_count) : '')
  const [disc, setDisc] = useState(line.discount_value ?? '')
  const [showDisc, setShowDisc] = useState(!!line.discount_value)
  const [discErr, setDiscErr] = useState('')
  const isFood = line.section === 'food' && !line.heading
  const lbl = 'block text-[14px] font-bold text-heading'
  const field = cx(BOX, 'mt-[3px] block w-full font-normal')
  const row = (label: string, el: ReactNode) => <label className={lbl}>{label}{el}</label>
  // Ticks and lists change at once; the saved line comes back a moment later with the same values.
  const [category, setCategory] = useState(line.category || (line.heading ? 'Heading' : SECTION_CATEGORY[line.section]))
  const [ids, setIds] = useState<number[]>(line.billing_ids ?? [])
  const [dtype, setDtype] = useState<DiscountType>(line.discount_type ?? 'from_total')
  const cats = opts.categories.includes(category) ? opts.categories : [...opts.categories, category]
  const commitDisc = () => {
    const v = disc.trim()
    if (discountOf(v, 0, 1, 'from_total') === undefined) { setDiscErr('Enter an amount such as 5 or 2.50, or a percentage up to 100%'); return }
    setDiscErr('')
    if (v !== (line.discount_value ?? '')) void save({ discount_value: v })
  }
  return (
    <div className="mt-[8px] grid grid-cols-[40px_minmax(0,1fr)] gap-y-[12px] pb-[6px]">
      <div className="col-start-2 flex max-w-[490px] flex-col gap-[12px] pl-[121px] max-lg:pl-0">
        {showDisc ? (
          <div className="flex gap-[12px]">
            <label className={cx(lbl, 'w-[140px]')}>Discount
              <input aria-label={`Discount of ${line.name}`} title="Discount Value" value={disc} onChange={e => setDisc(e.target.value)} onBlur={commitDisc}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} className={field} />
            </label>
            <label className={cx(lbl, 'w-[160px]')}>Discount Type
              <select aria-label={`Discount Type of ${line.name}`} value={dtype}
                onChange={e => { const v = e.target.value as DiscountType; setDtype(v); void save({ discount_type: v }) }} className={field}>
                <option value="from_total">From Total</option><option value="per_item">Per Item</option>
              </select>
            </label>
          </div>
        ) : (
          <button type="button" onClick={() => setShowDisc(true)} className={cx(BTN, 'w-fit bg-[#f5f5f5]')}>Add Discount</button>
        )}
        {discErr && <p role="alert" className="-mt-[6px] text-[13px] text-[#a94442]">{discErr}</p>}
        {isFood ? (
          <div className="text-[14px]">
            <b className="text-heading">Alternate (Long) Description</b>
            <FoodAmounts line={line} calc={calc} />
            <textarea aria-label={`More lines for ${line.name}`} placeholder="More lines (optional), added after the amounts" value={long} rows={2}
              onChange={e => setLong(e.target.value)} onBlur={() => { if (long.trim() !== line.long_description.trim()) void save({ long_description: long }) }}
              className={cx(field, 'mt-[5px] h-auto min-h-[27px] py-[3px] leading-[20px]')} />
            <p className="mt-[3px] text-[12px] text-muted">The amounts follow the guest count. They and any lines typed here are written to Tripleseat for you.</p>
          </div>
        ) : eq ? (
          <div className="text-[14px]">
            <b className="text-heading">Alternate (Long) Description</b>
            <div className="mt-[3px]"><CountedLines line={eq} label={`Equipment for ${line.name}`} /></div>
            <textarea aria-label={`Pieces of ${line.name}`} value={long} rows={Math.min(8, Math.max(2, long.split('\n').length))}
              onChange={e => setLong(e.target.value)} onBlur={() => { if (long.trim() !== line.long_description.trim()) void save({ long_description: long }) }}
              className={cx(field, 'mt-[5px] h-auto min-h-[27px] py-[3px] leading-[20px]')} />
            <p className="mt-[3px] text-[12px] text-muted">
              The pieces as on the menu. Each (X) is counted for you ({eq.counted} of {eq.counted + eq.not_counted}); type a number in place
              of an (X) to fix it. The counts are written to Tripleseat for you.
            </p>
          </div>
        ) : row('Alternate (Long) Description',
          <textarea aria-label={`Alternate (Long) Description of ${line.name}`} value={long} rows={1} onChange={e => setLong(e.target.value)}
            onBlur={() => { if (long.trim() !== line.long_description) void save({ long_description: long }) }}
            className={cx(field, 'h-auto min-h-[27px] py-[3px] leading-[20px]')} />)}
        {row('Category', (
          <select aria-label={`Category of ${line.name}`} value={category} className={field} onChange={e => {
            // as Tripleseat: another category ticks that category's taxes and fees
            const c = e.target.value, next = ticksOf(c, opts.billing)
            setCategory(c); setIds(next); void save({ category: c, billing_ids: next })
          }}>
            {cats.map(c => <option key={c}>{c}</option>)}
          </select>
        ))}
        <fieldset>
          <legend className={lbl}>Applicable Taxes, Fees, Gratuity, etc.</legend>
          {opts.billing.map(b => (
            <label key={b.id} className="mt-[3px] flex w-fit cursor-pointer items-center gap-[8px] text-[14px]">
              <input type="checkbox" className="h-[15px] w-[15px] accent-primary" checked={ids.includes(b.id)}
                onChange={e => { const next = e.target.checked ? [...ids, b.id] : ids.filter(x => x !== b.id); setIds(next); void save({ billing_ids: next }) }} />{b.name}
            </label>
          ))}
        </fieldset>
      </div>
      <div className="col-start-2 grid grid-cols-2 gap-x-[20px] gap-y-[10px] border-t border-black/[0.08] pt-[10px] pr-[70px] pl-[121px] max-lg:pl-0">
        {!isFood && eq && row('Guests for this line (blank: all)', (
          <input value={g} inputMode="numeric" onChange={e => setG(e.target.value)}
            onBlur={() => { const n = g.trim() ? Number(g) : null; if (n !== line.guest_count) void save({ guest_count: n }) }} className={field} />
        ))}
        {isFood && <>
          {row('Service style', (
            <select value={line.style} onChange={e => void save({ style: e.target.value })} className={field}>
              <option value="">None</option>
              {[...styles, ...(line.style && !styles.includes(line.style) ? [line.style] : [])].map(s => <option key={s}>{s}</option>)}
            </select>
          ))}
          {row('Guests for this item (used when Qty is blank)', (
            <input value={g} inputMode="numeric" onChange={e => setG(e.target.value)}
              onBlur={() => { const n = g.trim() ? Number(g) : null; if (n !== line.guest_count) void save({ guest_count: n }) }} className={field} />
          ))}
          {row('Packed in', (
            <select value={line.packaging} onChange={e => void save({ packaging: e.target.value as Packaging })} className={field}>
              {PACKAGING.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ))}
          <label className="flex items-center gap-[6px] self-end pb-[4px] text-[13px] font-bold text-heading">
            <input type="checkbox" checked={line.mos} onChange={e => void save({ mos: e.target.checked })} />Made on site (send the raw ingredients)
          </label>
        </>}
        {row('Notes (EventDesk only)', (
          <input value={notes} onChange={e => setNotes(e.target.value)} onBlur={() => { if (notes.trim() !== line.notes) void save({ notes }) }} className={field} />
        ))}
        {line.picklist && <p className="self-end pb-[4px] text-[12px] text-muted">Added from the picklist “{line.picklist}”.</p>}
      </div>
    </div>
  )
}

/** "Add Freehand": an empty line (as Tripleseat adds one) that is saved once it has a description and the cursor leaves it. */
function DraftRow({ sk, eventId, billing, onDone }: { sk: SectionKey; eventId: number; billing: Rec[]; onDone: (saved: boolean) => void }) {
  const [qty, setQty] = useState('')
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [total, setTotal] = useState('')
  const [err, setErr] = useState('')
  const busy = useRef(false)
  const nRef = useRef<HTMLInputElement>(null)
  useEffect(() => { nRef.current?.focus() }, [])
  const blank = !price.trim()
  const save = async () => {
    if (busy.current || !name.trim()) return
    const q = parseQty(qty)
    if (q === undefined) { setErr(QTY_ERR); return }
    if ((!blank && !isMoney(price)) || (blank && total.trim() && !isMoney(total))) { setErr(PRICE_ERR); return }
    busy.current = true; setErr('')
    try {
      await post(`/events/${eventId}/menu_selections`, {
        name: name.trim(), section: sk, category: SECTION_CATEGORY[sk], format: '', quantity: q,
        price_blank: blank, unit_price: blank ? 0 : parseMoney(price), total_price: blank && total.trim() ? parseMoney(total) : null,
        // a typed line on Tripleseat gets its category's taxes and fees
        billing_ids: ticksOf(SECTION_CATEGORY[sk], billing),
      })
      onDone(true)
    } catch (x) { setErr(errText(x)); busy.current = false }
  }
  const enter = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') void save() }
  const shown = blank ? null : baseTotal(parseQty(qty), parseMoney(price))
  return (
    <div role="group" aria-label="New freehand line" className="border-b border-black/[0.04] px-[3.5px] py-[7px]"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) void save() }}>
      <div className={GRID}>
        <span className="mt-[5px] flex h-[20px] w-[24px] items-center justify-center text-[#3d3d3d]"><MoveIcon /></span>
        <input aria-label="Qty. of new line" value={qty} inputMode="decimal" onChange={e => setQty(e.target.value)} onKeyDown={enter} className={cx(BOX, 'w-[100px]')} />
        <div className="pr-[8px] pl-[21px]">
          <input ref={nRef} aria-label="Description of new line" value={name} onChange={e => setName(e.target.value)} onKeyDown={enter} className={cx(BOX, 'w-full')} />
        </div>
        <MoneyBox label="Price of new line" title="Item Price" value={price} onChange={setPrice} onKeyDown={enter} />
        {blank
          ? <span className="flex justify-end pr-[10px]"><MoneyBox label="Total of new line" title="Total" value={total} onChange={setTotal} onKeyDown={enter} /></span>
          : <span className="pt-[4px] pr-[10px] text-right text-[14px]">{shown == null ? '' : money(shown / 100)}</span>}
        <span className="flex justify-end">
          <button type="button" aria-label="Remove new line" title="Remove" onMouseDown={e => e.preventDefault()} onClick={() => onDone(false)} className={cx(ICON_BTN, 'text-[#ca1400]')}><FontAwesomeIcon icon={faTrashCan} /></button>
        </span>
      </div>
      {err && <p role="alert" className="mt-[4px] pl-[40px] text-[13px] text-[#a94442]">{err}</p>}
    </div>
  )
}

type ItemList = { key: string; name: string; items: PickItem[] }
type PickRow = { it: PickItem; k: string; name: string }

/** Tripleseat's own "Search available items", copied from its page code: Fuse.js 6.6.2 with these options, on the
 *  item name with HTML removed ("&amp;" reads as "&"). A word a letter or so off still matches ("qeema" finds
 *  "Keema"); best matches come first in each list. */
const stripTags = (s: string) => {
  try { return new DOMParser().parseFromString(s, 'text/html').body.textContent || '' } catch { return s }
}
const PICK_SEARCH: Fuse.IFuseOptions<PickRow> = {
  minMatchCharLength: 2, threshold: 0.25, useExtendedSearch: true, ignoreLocation: true, shouldSort: true,
  keys: [{ name: 'name', weight: 1 }],
  getFn: (o, path) => { const v = Fuse.config.getFn(o, path); return typeof v === 'string' ? stripTags(v) : v.map(stripTags) },
}
const PICK_GRID = 'grid grid-cols-[28px_140px_minmax(0,1fr)_140px_90px] items-center gap-x-[8px]'

/** The food style lists among the items being added whose heading is not on the menu yet; each gets its heading line
 *  just above its items. A list already has one when a Food heading line was added for it, reads as its course and
 *  style ("Main Course - Family Style - 10 Tables"), or is the list's own title; or when its title is being added. */
function headingsToAdd(menu: Pick<MenuLine, 'section' | 'heading' | 'name' | 'style'>[], chosen: { l: ItemList; it: PickItem }[]) {
  const have = new Set<string>()
  for (const h of menu) if (h.section === 'food' && h.heading) { if (h.style) have.add(`s:${h.style}`); have.add(`k:${styleKey(h.name)}`) }
  have.delete('k:')
  const out = new Set<string>()
  for (const l of new Set(chosen.map(c => c.l))) {
    if (!isFoodStyle(l.name)) continue
    const own = styleKey(l.name)
    const title = l.items[0] && isTitleItem(l.items[0]) ? l.items[0] : null
    const keys = [`s:${l.name}`, `k:${own}`, ...(title ? [`k:${styleKey(title.name)}`] : [])].filter(k => k !== 'k:')
    const picksTitle = chosen.some(c => c.l === l && isTitleItem(c.it) && (c.it === title || (own !== '' && styleKey(c.it.name) === own)))
    if (!picksTitle && !keys.some(k => have.has(k))) out.add(l.key)
    for (const k of keys) have.add(k)
  }
  return out
}

/** Tripleseat's "Select Items to Add": search, one folding list per picklist (in Tripleseat's order), tick items,
 *  set Qty. and Price, Add Selected. Quantities start empty, as there; prices come from the picklist. Food items from
 *  a style list whose heading is not on the menu yet get that heading line just above them (what Tripleseat shows). */
function AddFromMenu({ eventId, section, picklists, billing, onClose, onAdded }: {
  eventId: number; section: SectionKey; picklists: Picklist[] | null; billing: Rec[] | null; onClose: () => void; onAdded: () => void
}) {
  const [q, setQ] = useState('')
  const [opened, setOpened] = useState<Set<string>>(new Set())
  const [sel, setSel] = useState<Record<string, { qty: string; price: string }>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const lists = useMemo<ItemList[]>(() => (picklists ?? []).filter(p => p.data?.items?.length).map(p => ({ key: `p${p.id}`, name: p.name, items: p.data.items! })), [picklists])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [busy, onClose])
  const indexed = useMemo(() => lists.map(l => {
    const rows: PickRow[] = l.items.map((it, i) => ({ it, k: `${l.key}:${i}`, name: it.name }))
    return { l, rows, fuse: new Fuse(rows, PICK_SEARCH) }
  }), [lists])
  const searching = q !== ''
  const found = useMemo(() => indexed.map(({ l, rows, fuse }) => ({ l, shown: searching ? fuse.search(q).map(r => r.item) : rows })), [indexed, q, searching])
  const pick = (k: string, it: PickItem, on: boolean) => setSel(s => {
    const n = { ...s }
    if (!on) delete n[k]
    else if (!n[k]) n[k] = { qty: it.quantity != null ? String(it.quantity) : '', price: it.price != null ? price2(it.price) : '' }
    return n
  })
  const setVal = (k: string, f: 'qty' | 'price', v: string) => setSel(s => ({ ...s, [k]: { ...s[k], [f]: v } }))
  const count = Object.keys(sel).length
  const add = async () => {
    if (!count) { onClose(); return }
    const chosen = lists.flatMap(l => l.items.map((it, i) => ({ l, it, k: `${l.key}:${i}` }))).filter(x => sel[x.k])
    for (const { it, k } of chosen) if (parseQty(sel[k].qty) === undefined) { setErr(`${it.name}: ${QTY_ERR}`); return }
    setBusy(true); setErr('')
    let done = 0
    try {
      // Checked against the menu as saved right now (another window may have added a heading meanwhile).
      let heads = new Set<string>()
      let ticks: number[] = []
      if (section === 'food' && chosen.some(c => isFoodStyle(c.l.name))) {
        const [menu, bills] = await Promise.all([
          get<MenuLine[]>(`/events/${eventId}/menu_selections`),
          billing ? Promise.resolve(billing) : get<Rec[]>('/settings/records/billing_detail'),
        ])
        heads = headingsToAdd(menu, chosen)
        ticks = bills.filter(b => b.active !== false && HEADING_TICKS.includes(b.name.trim().toLowerCase())).map(b => b.id)
      }
      for (const { l, it, k } of chosen) {
        if (heads.delete(l.key)) {
          // The style's heading, as Tripleseat shows it: the list's name, centred bold underlined, no qty or price.
          await post(`/events/${eventId}/menu_selections`, {
            name: l.name, section, category: 'Heading', heading: true, format: 'buc', quantity: null, price_blank: true,
            unit_price: 0, billing_ids: ticks, long_description: '', picklist: l.name, style: l.name,
          })
          done++
        }
        const title = section === 'food' && isTitleItem(it)
        const blank = !sel[k].price.trim()
        await post(`/events/${eventId}/menu_selections`, {
          name: it.name, section, category: ITEM_CATEGORY[it.category] ?? SECTION_CATEGORY[section], format: it.format ?? 'b',
          ...(title ? { heading: true } : {}),
          quantity: parseQty(sel[k].qty), price_blank: blank, unit_price: blank ? 0 : parseMoney(sel[k].price), billing_ids: it.billing_ids ?? [],
          // Food amounts are calculated for the guest count, so a food item's sample amounts are left out; other
          // lines (titles, serviceware, equipment, headings) keep their picklist text.
          long_description: section === 'food' && it.category === 'food' && !title ? '' : it.long_description,
          picklist: l.name,
          style: section === 'food' && isFoodStyle(l.name) ? l.name : '',
        })
        done++
      }
      onAdded(); onClose()
    } catch (x) {
      setErr(`${done ? `${done} added, then: ` : ''}${errText(x)}`); setBusy(false)
      if (done) onAdded()
    }
  }
  const loading = !picklists
  return (
    <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-black/30 px-[12px] pt-[min(42px,5vh)] pb-[20px]" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-label="Select Items to Add" onClick={e => e.stopPropagation()}
        className={cx('flex max-h-[calc(100vh-40px)] w-[920px] max-w-full flex-col rounded-[3px] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.25)]', TEXT)}>
        <header className="flex items-center justify-between border-b border-black/[0.08] px-[12px] py-[8px]">
          <h2 className="text-[16px] leading-[22px]">Select Items to Add</h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="cursor-pointer px-[4px] text-[15px]"><FontAwesomeIcon icon={faXmark} /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-[10px] pt-[10px] pb-[10px]">
          <div className="relative mb-[10px]">
            <input aria-label="Search available items" placeholder="Search available items" value={q} onChange={e => setQ(e.target.value)} autoFocus
              className="h-[26px] w-full rounded-full border border-black/[0.12] px-[7px] pr-[28px] text-[14px] outline-none focus:border-primary" />
            {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="absolute top-[5px] right-[10px] cursor-pointer text-[13px] text-muted"><FontAwesomeIcon icon={faXmark} /></button>}
          </div>
          {loading ? <p className="text-[14px] text-muted">Loading…</p> : (
            <div className="border-t border-black/[0.08]">
              {found.filter(v => v.shown.length).map(({ l, shown }) => {
                const total = l.items.filter((_, i) => sel[`${l.key}:${i}`]).length
                const visible = shown.filter(x => sel[x.k]).length
                const extra = total ? (total > visible ? `(${total} selected total, ${total - visible} hidden by search)` : `(${total} selected)`) : ''
                const isOpen = opened.has(l.key) || searching
                const all = shown.every(x => sel[x.k])
                return (
                  <div key={l.key} className="border-x border-b border-black/[0.08]">
                    <button type="button" aria-expanded={isOpen} disabled={searching}
                      onClick={() => setOpened(s => { const n = new Set(s); if (n.has(l.key)) n.delete(l.key); else n.add(l.key); return n })}
                      className={cx('flex w-full cursor-pointer items-center gap-[8px] px-[10px] py-[7px] text-left text-[14px] text-primary disabled:cursor-default', isOpen && 'bg-[#f5f5f5] outline outline-1 outline-black/[0.15]')}>
                      <span className="flex-1">{l.name}{extra && <span className="ml-[6px] text-[13px] text-muted">{extra}</span>}</span>
                      <FontAwesomeIcon icon={isOpen ? faChevronUp : faChevronDown} className="text-[11px] text-[#3d3d3d]" />
                    </button>
                    {isOpen && (
                      <div className="px-[6px] pt-[6px] pb-[6px]">
                        <label className="mb-[8px] flex w-fit cursor-pointer items-center gap-[10px] pl-[6px] text-[14px]">
                          <input type="checkbox" checked={all} ref={el => { if (el) el.indeterminate = !all && shown.some(x => sel[x.k]) }}
                            onChange={() => shown.forEach(x => pick(x.k, x.it, !all))} />{all ? 'Select None' : 'Select All'}
                        </label>
                        <div className={cx(PICK_GRID, 'pb-[6px] text-[14px] uppercase')}>
                          <span /><span className="pl-[4px]">Qty.</span><span>Description</span><span>Price</span><span className="text-right">Total</span>
                        </div>
                        {shown.map(({ it, k }) => {
                          const s = sel[k], on = !!s
                          const blank = on && !s.price.trim()
                          const t = on && !blank ? baseTotal(parseQty(s.qty), parseMoney(s.price)) : null
                          const id = `pick-${k}`
                          return (
                            <div key={k} className={cx(PICK_GRID, 'py-[6px] text-[14px]')}>
                              <input id={id} type="checkbox" checked={on} onChange={e => pick(k, it, e.target.checked)} aria-label={`Select ${it.name}`} className="ml-[6px]" />
                              <input aria-label={`Qty. for ${it.name}`} disabled={!on} value={s?.qty ?? ''} onChange={e => setVal(k, 'qty', e.target.value)} className={cx(BOX, 'w-[135px] disabled:bg-white')} />
                              <label htmlFor={id} className={cx('cursor-pointer', fmtClass((it.format ?? 'b').replace('c', '')))}>{it.name}</label>
                              <MoneyBox label={`Price for ${it.name}`} title="Item Price" disabled={!on} value={on ? s.price : it.price != null ? price2(it.price) : ''} onChange={v => setVal(k, 'price', v)} />
                              <span className="text-right">{t == null ? '' : money(t / 100)}</span>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
          {!loading && !found.some(v => v.shown.length) && <p className="my-[10px] text-center text-[14px]">{lists.some(l => l.items.length)
            ? 'No items match your search.' : <>There are no picklist items yet. Add them in <Link to="/settings/picklist_categories">Settings › Picklists</Link>.</>}</p>}
        </div>
        {err && <p role="alert" className="border-t border-black/[0.08] px-[16px] py-[8px] text-[13px] text-[#a94442]">{err}</p>}
        <footer className="flex gap-[6px] border-t border-black/[0.08] px-[6px] py-[5px]">
          <button type="button" className="h-[28px] flex-1 cursor-pointer rounded-[2.5px] border border-black/[0.08] bg-[#f5f5f5] text-[14px] disabled:opacity-60" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="h-[28px] flex-1 cursor-pointer rounded-[2.5px] border border-primary bg-primary text-[14px] font-medium text-white disabled:opacity-60" disabled={busy} onClick={() => void add()}>{busy ? 'Adding…' : 'Add Selected'}</button>
        </footer>
      </div>
    </div>
  )
}
