// The event's Menu Selections tab, laid out like Tripleseat's: one document panel with five sections, each with
// Qty. / Description / Price / Total lines, "Add from Menu" (picklist items with their prices) and "Add Freehand".
// Below it, the catering amounts and serviceware worked out from the Food lines.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowsUpDown, faChevronDown, faChevronRight, faChevronUp, faEllipsis, faExpand, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons'
import { cx } from '../components/kit'
import { del, post, put } from '../api/client'
import { useApi } from '../api/related'
import { errText, isFoodStyle } from '../api/settings'
import { parseMoney } from '../api/store'
import { money } from '../data/seed'
import { PACKAGING, type Packaging } from '../data/catering'
import { styleMismatches } from '../data/styleOfService'
import { ServicewarePanel, type WareReport } from './EventServiceware'
import { CateringPanel, type CateringReport } from './EventCatering'

export type SectionKey = 'food' | 'beverage' | 'misc' | 'service_reps' | 'equipment'
/** Tripleseat's line item components on the client's "Catering Contract & Event Order", in its order. */
export const MENU_SECTIONS: [SectionKey, string][] = [
  ['food', 'Food'], ['beverage', 'Beverage'], ['misc', 'Misc Items/ Delivery Fees'], ['service_reps', 'Service Reps'], ['equipment', 'Equipment'],
]
export type MenuLine = {
  id: number; item_id: number; name: string; section: SectionKey; heading: boolean; quantity: number | null; unit_price: number
  notes: string; long_description: string; picklist: string; style: string; guest_count: number | null; mos: boolean
  packaging: Packaging; updated_at: string
}
type PickItem = { name: string; price: number | null; quantity: number | null; long_description: string; category: string; item_id?: number }
type Picklist = { id: number; name: string; data: { items?: PickItem[] } }

const TEXT = 'text-[#3d3d3d]'
const BOX = 'h-[27px] rounded-[2.5px] border border-black/[0.08] bg-white px-[5px] text-[14px] text-[#3d3d3d] outline-none focus:border-primary disabled:bg-[#f5f5f5] disabled:text-[#999]'
const BTN = 'inline-flex h-[27px] cursor-pointer items-center gap-[5px] rounded-[2.5px] border border-black/[0.08] px-[8px] text-[12px] leading-[17px] disabled:cursor-default disabled:opacity-60'
const ICON_BTN = 'inline-flex h-[27px] w-[27px] cursor-pointer items-center justify-center rounded-[2.5px] text-[12px] hover:bg-black/[0.04]'
/** Columns of a line: [spacer] Qty. Description Price Total [actions]. */
const GRID = 'grid grid-cols-[40px_100px_minmax(0,1fr)_110px_120px_70px] items-start'
const price2 = (cents: number) => (cents / 100).toFixed(2)
const lineTotal = (l: Pick<MenuLine, 'heading' | 'quantity' | 'unit_price'>) => (l.heading ? 0 : (l.quantity ?? 0) * l.unit_price)
/** '' -> null (blank, as Tripleseat allows); a whole number -> it; anything else -> undefined (refused). */
const parseQty = (s: string): number | null | undefined => {
  const t = s.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isInteger(n) && n >= 1 && n <= 100000 ? n : undefined
}
const QTY_ERR = 'Qty. must be a whole number from 1 to 100000, or blank'

/** Everything PUT /menu_selections/{id} takes, from a line with some fields changed. */
const body = (l: MenuLine, p: Partial<MenuLine> = {}) => {
  const x = { ...l, ...p }
  return {
    name: x.name, section: x.section, heading: x.heading, quantity: x.quantity, unit_price: x.unit_price, notes: x.notes,
    long_description: x.long_description, picklist: x.picklist, style: x.style, guest_count: x.guest_count, mos: x.mos, packaging: x.packaging,
  }
}

export function MenuSelections({ eventId, guests, cf }: { eventId: number; guests: number; cf?: Record<string, unknown> }) {
  const [rows, reload] = useApi<MenuLine[]>(`/events/${eventId}/menu_selections`)
  const [ware, reloadWare] = useApi<WareReport>(`/events/${eventId}/serviceware`)
  const [food, reloadFood] = useApi<CateringReport>(`/events/${eventId}/catering`)
  const [picklists] = useApi<Picklist[]>('/settings/records/picklist_category')
  const [catalog] = useApi<{ id: number; name: string }[]>('/settings/records/menu_item')
  const [open, setOpen] = useState(true)
  const [adding, setAdding] = useState<SectionKey | null>(null)
  const list = rows ?? []
  const changed = () => { reload(); reloadWare(); reloadFood() }
  const styles = (picklists ?? []).map(p => p.name).filter(isFoodStyle)
  const foodLines = list.filter(l => l.section === 'food' && !l.heading)
  const clashes = styleMismatches(foodLines, cf)
  const calc = new Map((food?.lines ?? []).map(l => [l.pick_id, l.lines]))
  return (
    <div className={cx('p-[10px]', TEXT)}>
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
                calc={calc} onChanged={changed} onAddFromMenu={() => setAdding(k)} />
            ))}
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
      </div>
      {adding && (
        <AddFromMenu eventId={eventId} section={adding} guests={guests} picklists={picklists} catalog={catalog}
          onClose={() => setAdding(null)} onAdded={changed} />
      )}
    </div>
  )
}

function SectionBox({ sk, label, eventId, lines, styles, calc, onChanged, onAddFromMenu }: {
  sk: SectionKey; label: string; eventId: number; lines: MenuLine[]; styles: string[]; calc: Map<number, string[]>
  onChanged: () => void; onAddFromMenu: () => void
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
      <div className="border border-[#e7e7e7] px-[15px] pt-[12px] pb-[20px]">
        <div className={cx(GRID, 'items-center border-b border-[#ddd] px-[3.5px] pb-[8px] text-[14px]')}>
          <span /><strong>Qty.</strong><strong className="pl-[21px]">Description</strong><strong>Price</strong><strong className="pr-[10px] text-right">Total</strong>
          <span className="text-right">
            <button type="button" className={cx(BTN, 'bg-[#f5f5f5]')} title={allOpen ? 'Collapse all' : 'Expand all'} disabled={!lines.length}
              onClick={() => setExp(allOpen ? new Set() : new Set(lines.map(l => l.id)))}>
              <FontAwesomeIcon icon={allOpen ? faExpand : faEllipsis} />all
            </button>
          </span>
        </div>
        {err && <p role="alert" className="mt-[6px] text-[13px] text-[#a94442]">{err}</p>}
        {shown.map((l, i) => (
          <LineRow key={l.id} line={l} alt={i % 2 === 0} expanded={exp.has(l.id)} onToggle={() => toggle(l.id)} styles={styles}
            calc={calc.get(l.id)} onChanged={onChanged}
            move={{ start: () => { dragged.current = l.id }, over: () => dragOver(l.id), end: dragEnd, step: d => step(l.id, d) }} />
        ))}
        {drafts.map(d => (
          <DraftRow key={d} sk={sk} eventId={eventId} onDone={saved => { setDrafts(x => x.filter(y => y !== d)); if (saved) onChanged() }} />
        ))}
        {!lines.length && !drafts.length && <p className="my-[10px] text-center text-[14px]">No items selected.</p>}
        <p className="mt-[8px] mb-[10px] text-right text-[14px]"><strong>Total:</strong>&nbsp;{money(total / 100)}</p>
        <div className="flex gap-[7px]">
          <button type="button" className={cx(BTN, 'bg-primary text-white')} onClick={onAddFromMenu}>Add from Menu</button>
          <button type="button" className={cx(BTN, 'bg-[#f5f5f5]')} onClick={() => setDrafts(x => [...x, ++seq.current])}>Add Freehand</button>
        </div>
      </div>
    </section>
  )
}

type Move = { start: () => void; over: () => void; end: () => void; step: (d: number) => void }

function LineRow({ line, alt, expanded, onToggle, styles, calc, onChanged, move }: {
  line: MenuLine; alt: boolean; expanded: boolean; onToggle: () => void; styles: string[]; calc?: string[]; onChanged: () => void; move: Move
}) {
  const [qty, setQty] = useState(line.quantity == null ? '' : String(line.quantity))
  const [name, setName] = useState(line.name)
  const [price, setPrice] = useState(price2(line.unit_price))
  const [err, setErr] = useState('')
  const qRef = useRef<HTMLInputElement>(null), nRef = useRef<HTMLInputElement>(null), pRef = useRef<HTMLInputElement>(null)
  // A saved change comes back from the server; refresh the boxes the user is not typing in.
  useEffect(() => {
    const a = document.activeElement
    if (a !== qRef.current) setQty(line.quantity == null ? '' : String(line.quantity))
    if (a !== nRef.current) setName(line.name)
    if (a !== pRef.current) setPrice(price2(line.unit_price))
  }, [line.updated_at, line.quantity, line.name, line.unit_price])
  const save = async (p: Partial<MenuLine>) => {
    setErr('')
    try { await put(`/menu_selections/${line.id}`, body(line, p)); onChanged() } catch (x) { setErr(errText(x)) }
  }
  const q = parseQty(qty)
  const shownTotal = lineTotal({ heading: line.heading, quantity: q ?? null, unit_price: parseMoney(price) })
  const commitQty = () => {
    if (q === undefined) { setErr(QTY_ERR); return }
    if (q !== line.quantity) void save({ quantity: q })
  }
  const commitName = () => {
    const n = name.trim()
    if (!n) { setErr("Description can't be blank"); setName(line.name); return }
    if (n !== line.name) void save({ name: n })
  }
  const commitPrice = () => {
    const c = parseMoney(price)
    setPrice(price2(c))
    if (c !== line.unit_price) void save({ unit_price: c })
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
          className="mt-[4px] h-[20px] w-[24px] cursor-move text-[13px] text-[#3d3d3d]">
          <FontAwesomeIcon icon={faArrowsUpDown} />
        </button>
        {line.heading ? <span /> : (
          <input ref={qRef} aria-label={`Qty. of ${line.name}`} value={qty} inputMode="numeric" onChange={e => setQty(e.target.value)} onBlur={commitQty} onKeyDown={enter} className={cx(BOX, 'w-[100px]')} />
        )}
        <div className="pr-[8px] pl-[21px]">
          <input ref={nRef} aria-label={`Description of ${line.name}`} value={name} onChange={e => setName(e.target.value)} onBlur={commitName} onKeyDown={enter}
            className={cx(BOX, 'w-full font-bold', line.heading && 'text-center underline')} />
        </div>
        {line.heading ? <><span /><span /></> : <>
          <span className="flex h-[27px] w-[100px] items-center rounded-[2.5px] border border-black/[0.08] bg-white focus-within:border-primary">
            <span className="px-[5px] text-[14px] text-[#666]">$</span>
            <input ref={pRef} aria-label={`Price of ${line.name}`} title="Item Price" value={price} inputMode="decimal" onChange={e => setPrice(e.target.value)} onBlur={commitPrice} onKeyDown={enter}
              className="h-full w-full min-w-0 bg-transparent px-[5px] text-[14px] text-[#3d3d3d] outline-none" />
          </span>
          <span className="pt-[4px] pr-[10px] text-right text-[14px]">{money(shownTotal / 100)}</span>
        </>}
        <span className="flex justify-end">
          <button type="button" aria-label={`Details of ${line.name}`} aria-expanded={expanded} title={expanded ? 'Collapse' : 'Expand'} onClick={onToggle} className={ICON_BTN}><FontAwesomeIcon icon={faEllipsis} /></button>
          <button type="button" aria-label={`Remove ${line.name}`} title="Remove" onClick={remove} className={cx(ICON_BTN, 'text-[#ca1400]')}><FontAwesomeIcon icon={faTrashCan} /></button>
        </span>
      </div>
      {err && <p role="alert" className="mt-[4px] pl-[40px] text-[13px] text-[#a94442]">{err}</p>}
      {expanded && <LineDetails line={line} styles={styles} calc={calc} save={save} />}
    </div>
  )
}

/** What Tripleseat keeps behind a line's ··· button: the long description; here also the calculator's inputs. */
function LineDetails({ line, styles, calc, save }: { line: MenuLine; styles: string[]; calc?: string[]; save: (p: Partial<MenuLine>) => Promise<void> }) {
  const [long, setLong] = useState(line.long_description)
  const [notes, setNotes] = useState(line.notes)
  const [g, setG] = useState(line.guest_count ? String(line.guest_count) : '')
  const isFood = line.section === 'food' && !line.heading
  const lbl = 'block text-[13px] font-bold text-heading'
  const field = cx(BOX, 'mt-[3px] block w-full font-normal')
  const row = (label: string, el: ReactNode) => <label className={lbl}>{label}{el}</label>
  return (
    <div className="mt-[8px] ml-[40px] grid grid-cols-2 gap-x-[20px] gap-y-[10px] border-t border-black/[0.08] pt-[10px] pr-[70px]">
      <div className="col-span-2">
        {isFood ? (
          <div className="text-[13px]">
            <b className="text-heading">Alternate (Long) Description</b>
            {calc?.length
              ? <ul aria-label={`Amounts for ${line.name}`} className="mt-[3px] rounded-[2.5px] border border-black/[0.08] bg-[#f9f9f9] px-[8px] py-[4px] text-[14px] leading-[20px]">{calc.map((x, i) => <li key={i}>{x}</li>)}</ul>
              : <p className="mt-[3px] text-muted">Worked out from the guest count in Catering amounts below.</p>}
            <p className="mt-[3px] text-[12px] text-muted">Food amounts follow the guest count and are written to Tripleseat for you.</p>
          </div>
        ) : !line.heading && row('Alternate (Long) Description',
          <textarea value={long} rows={3} onChange={e => setLong(e.target.value)} onBlur={() => { if (long.trim() !== line.long_description) void save({ long_description: long }) }}
            className={cx(field, 'h-auto py-[4px] leading-[20px]')} />)}
      </div>
      {isFood && <>
        {row('Service style', (
          <select value={line.style} onChange={e => void save({ style: e.target.value })} className={field}>
            <option value="">None</option>
            {[...styles, ...(line.style && !styles.includes(line.style) ? [line.style] : [])].map(s => <option key={s}>{s}</option>)}
          </select>
        ))}
        {row('Guests for this item (blank: all)', (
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
      {!line.heading && row('Notes', (
        <input value={notes} onChange={e => setNotes(e.target.value)} onBlur={() => { if (notes.trim() !== line.notes) void save({ notes }) }} className={field} />
      ))}
      {line.picklist && <p className="self-end pb-[4px] text-[12px] text-muted">Added from the picklist “{line.picklist}”.</p>}
    </div>
  )
}

/** "Add Freehand": an empty line that is saved once it has a description and the cursor leaves it. */
function DraftRow({ sk, eventId, onDone }: { sk: SectionKey; eventId: number; onDone: (saved: boolean) => void }) {
  const [qty, setQty] = useState('')
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [err, setErr] = useState('')
  const busy = useRef(false)
  const nRef = useRef<HTMLInputElement>(null)
  useEffect(() => { nRef.current?.focus() }, [])
  const save = async () => {
    if (busy.current || !name.trim()) return
    const q = parseQty(qty)
    if (q === undefined) { setErr(QTY_ERR); return }
    busy.current = true; setErr('')
    try {
      await post(`/events/${eventId}/menu_selections`, { name: name.trim(), section: sk, quantity: q, unit_price: parseMoney(price) })
      onDone(true)
    } catch (x) { setErr(errText(x)); busy.current = false }
  }
  const enter = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') void save() }
  return (
    <div role="group" aria-label="New freehand line" className="border-b border-black/[0.04] px-[3.5px] py-[7px]"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) void save() }}>
      <div className={GRID}>
        <span />
        <input aria-label="Qty. of new line" value={qty} inputMode="numeric" onChange={e => setQty(e.target.value)} onKeyDown={enter} className={cx(BOX, 'w-[100px]')} />
        <div className="pr-[8px] pl-[21px]">
          <input ref={nRef} aria-label="Description of new line" placeholder="Description" value={name} onChange={e => setName(e.target.value)} onKeyDown={enter} className={cx(BOX, 'w-full font-bold')} />
        </div>
        <span className="flex h-[27px] w-[100px] items-center rounded-[2.5px] border border-black/[0.08] bg-white focus-within:border-primary">
          <span className="px-[5px] text-[14px] text-[#666]">$</span>
          <input aria-label="Price of new line" value={price} inputMode="decimal" onChange={e => setPrice(e.target.value)} onKeyDown={enter} className="h-full w-full min-w-0 bg-transparent px-[5px] text-[14px] outline-none" />
        </span>
        <span className="pt-[4px] pr-[10px] text-right text-[14px]">{money(((parseQty(qty) ?? 0) * parseMoney(price)) / 100)}</span>
        <span className="flex justify-end">
          <button type="button" aria-label="Remove new line" title="Remove" onMouseDown={e => e.preventDefault()} onClick={() => onDone(false)} className={cx(ICON_BTN, 'text-[#ca1400]')}><FontAwesomeIcon icon={faTrashCan} /></button>
        </span>
      </div>
      {err && <p role="alert" className="mt-[4px] pl-[40px] text-[13px] text-[#a94442]">{err}</p>}
    </div>
  )
}

type ItemList = { key: string; name: string; group: 'menu' | 'picklist'; items: PickItem[] }

/** Tripleseat's "Select Items to Add": search, one folding list per picklist, tick items, set Qty. and Price, Add Selected. */
function AddFromMenu({ eventId, section, guests, picklists, catalog, onClose, onAdded }: {
  eventId: number; section: SectionKey; guests: number; picklists: Picklist[] | null; catalog: { id: number; name: string }[] | null
  onClose: () => void; onAdded: () => void
}) {
  const [q, setQ] = useState('')
  const [opened, setOpened] = useState<Set<string>>(new Set())
  const [sel, setSel] = useState<Record<string, { qty: string; price: string }>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const lists = useMemo<ItemList[]>(() => [
    ...(catalog?.length ? [{ key: 'm', name: 'All Menu Items', group: 'menu' as const, items: catalog.map(c => ({ name: c.name, price: null, quantity: null, long_description: '', category: 'food', item_id: c.id })) }] : []),
    ...(picklists ?? []).filter(p => p.data?.items?.length).map(p => ({ key: `p${p.id}`, name: p.name, group: 'picklist' as const, items: p.data.items! })),
  ], [picklists, catalog])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [busy, onClose])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const hit = (it: PickItem) => words.every(w => it.name.toLowerCase().includes(w))
  const defQty = (it: PickItem) => it.category === 'heading' ? ''
    : it.quantity != null ? String(it.quantity)
    : (section === 'food' || section === 'beverage') && guests > 0 ? String(guests) : '1'
  const pick = (k: string, it: PickItem, on: boolean) => setSel(s => {
    const n = { ...s }
    if (!on) delete n[k]
    else if (!n[k]) n[k] = { qty: defQty(it), price: it.price != null ? price2(it.price) : '' }
    return n
  })
  const setVal = (k: string, f: 'qty' | 'price', v: string) => setSel(s => ({ ...s, [k]: { ...s[k], [f]: v } }))
  const count = Object.keys(sel).length
  const add = async () => {
    const chosen = lists.flatMap(l => l.items.map((it, i) => ({ l, it, k: `${l.key}:${i}` }))).filter(x => sel[x.k])
    for (const { it, k } of chosen) if (it.category !== 'heading' && parseQty(sel[k].qty) === undefined) { setErr(`${it.name}: ${QTY_ERR}`); return }
    setBusy(true); setErr('')
    let done = 0
    try {
      for (const { l, it, k } of chosen) {
        const heading = it.category === 'heading'
        await post(`/events/${eventId}/menu_selections`, {
          ...(it.item_id ? { item_id: it.item_id } : {}), name: it.name, section, heading,
          quantity: heading ? null : parseQty(sel[k].qty), unit_price: heading ? 0 : parseMoney(sel[k].price),
          // Food amounts are calculated for the guest count; the picklist's sample amounts would be wrong.
          long_description: section === 'food' ? '' : it.long_description,
          picklist: l.group === 'picklist' ? l.name : '',
          style: section === 'food' && l.group === 'picklist' && isFoodStyle(l.name) ? l.name : '',
        })
        done++
      }
      onAdded(); onClose()
    } catch (x) {
      setErr(`${done ? `${done} added, then: ` : ''}${errText(x)}`); setBusy(false)
      if (done) onAdded()
    }
  }
  const showHeads = lists.some(l => l.group === 'menu') && lists.some(l => l.group === 'picklist')
  const loading = !picklists || !catalog
  return (
    <div className="fixed inset-0 z-[1100] flex items-start justify-center bg-black/30 pt-[50px]" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-label="Select Items to Add" onClick={e => e.stopPropagation()}
        className={cx('flex max-h-[calc(100vh-100px)] w-[900px] flex-col rounded-[3px] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.25)]', TEXT)}>
        <header className="flex items-center justify-between border-b border-black/[0.08] px-[16px] py-[12px]">
          <h2 className="text-[16px] leading-[22px]">Select Items to Add</h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="cursor-pointer text-[16px]"><FontAwesomeIcon icon={faXmark} /></button>
        </header>
        <div className="relative px-[16px] pt-[12px] pb-[8px]">
          <input aria-label="Search available items" placeholder="Search available items" value={q} onChange={e => setQ(e.target.value)} autoFocus
            className="h-[30px] w-full rounded-full border border-black/[0.08] px-[14px] pr-[32px] text-[14px] outline-none focus:border-primary" />
          {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="absolute top-[18px] right-[28px] cursor-pointer text-[13px] text-muted"><FontAwesomeIcon icon={faXmark} /></button>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-[16px] pb-[12px]">
          {loading ? <p className="text-[14px] text-muted">Loading…</p> : lists.map(l => ({ l, shown: l.items.map((it, i) => ({ it, k: `${l.key}:${i}` })).filter(x => hit(x.it)) }))
            .filter(v => v.shown.length).map(({ l, shown }, li, vis) => {
            const total = l.items.filter((_, i) => sel[`${l.key}:${i}`]).length
            const visible = shown.filter(x => sel[x.k]).length
            const extra = total ? (total > visible ? `(${total} selected total, ${total - visible} hidden by search)` : `(${total} selected)`) : ''
            const isOpen = opened.has(l.key) || words.length > 0
            const all = shown.every(x => sel[x.k])
            const head = showHeads && (li === 0 || vis[li - 1].l.group !== l.group) ? <div className="mt-[8px] mb-[4px] text-[13px] font-bold tracking-wide text-muted uppercase">{l.group === 'menu' ? 'Menu Items' : 'Picklist Items'}</div> : null
            return (
              <div key={l.key}>
                {head}
                <div className="mb-[6px] rounded-[2.5px] border border-black/[0.08]">
                  <button type="button" aria-expanded={isOpen} disabled={words.length > 0}
                    onClick={() => setOpened(s => { const n = new Set(s); if (n.has(l.key)) n.delete(l.key); else n.add(l.key); return n })}
                    className="flex w-full cursor-pointer items-center gap-[8px] bg-[#fafafa] px-[10px] py-[7px] text-left text-[14px] disabled:cursor-default">
                    <FontAwesomeIcon icon={isOpen ? faChevronDown : faChevronRight} className="w-[10px] text-[11px]" />
                    <span className="font-medium">{l.name}</span>{extra && <span className="text-[13px] text-muted">{extra}</span>}
                  </button>
                  {isOpen && (
                    <div className="px-[10px] pt-[8px] pb-[6px]">
                      <label className="mb-[8px] flex w-fit cursor-pointer items-center gap-[6px] text-[14px]">
                        <input type="checkbox" checked={all} ref={el => { if (el) el.indeterminate = !all && shown.some(x => sel[x.k]) }}
                          onChange={() => shown.forEach(x => pick(x.k, x.it, !all))} />{all ? 'Select None' : 'Select All'}
                      </label>
                      <div className="grid grid-cols-[28px_90px_minmax(0,1fr)_110px_90px] gap-x-[8px] border-b border-[#ddd] pb-[4px] text-[13px] font-bold">
                        <span /><span>Qty.</span><span>Description</span><span>Price</span><span className="text-right">Total</span>
                      </div>
                      {shown.map(({ it, k }) => {
                        const s = sel[k], on = !!s, heading = it.category === 'heading'
                        const t = on && !heading ? (parseQty(s.qty) ?? 0) * parseMoney(s.price) : 0
                        const id = `pick-${k}`
                        return (
                          <div key={k} className="grid grid-cols-[28px_90px_minmax(0,1fr)_110px_90px] items-center gap-x-[8px] border-b border-black/[0.04] py-[4px] text-[14px]">
                            <input id={id} type="checkbox" checked={on} onChange={e => pick(k, it, e.target.checked)} aria-label={`Select ${it.name}`} />
                            {heading ? <span /> : <input aria-label={`Qty. for ${it.name}`} disabled={!on} value={s?.qty ?? ''} onChange={e => setVal(k, 'qty', e.target.value)} className={cx(BOX, 'w-[90px]')} />}
                            <label htmlFor={id} className={cx('cursor-pointer', heading && 'font-bold underline')}>{it.name}</label>
                            {heading ? <span /> : (
                              <span className={cx('flex h-[27px] items-center rounded-[2.5px] border border-black/[0.08]', !on && 'bg-[#f5f5f5] text-[#999]')}>
                                <span className="px-[5px] text-[#666]">$</span>
                                <input aria-label={`Price for ${it.name}`} disabled={!on} value={on ? s.price : it.price != null ? price2(it.price) : ''} onChange={e => setVal(k, 'price', e.target.value)}
                                  className="h-full w-full min-w-0 bg-transparent px-[4px] outline-none" />
                              </span>
                            )}
                            <span className="text-right">{heading ? '' : money(t / 100)}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
          {!loading && !lists.some(l => l.items.some(hit)) && <p className="my-[10px] text-center text-[14px]">No items match your search.</p>}
        </div>
        {err && <p role="alert" className="border-t border-black/[0.08] px-[16px] py-[8px] text-[13px] text-[#a94442]">{err}</p>}
        <footer className="flex items-center justify-end gap-[8px] border-t border-black/[0.08] px-[16px] py-[10px]">
          <span className="mr-auto text-[13px] text-muted">{count ? `${count} selected` : ''}</span>
          <button type="button" className={cx(BTN, 'bg-[#f5f5f5]')} disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className={cx(BTN, 'bg-primary text-white')} disabled={busy || !count} onClick={() => void add()}>{busy ? 'Adding…' : 'Add Selected'}</button>
        </footer>
      </div>
    </div>
  )
}
