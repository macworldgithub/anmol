import { Fragment, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { cx } from '../../components/kit'
import { get } from '../../api/client'
import { errText, isFoodStyle, useList, useRecords, type SRecord } from '../../api/settings'
import { CateringLines, type CateringReport } from '../EventCatering'
import { PACKAGING } from '../../data/catering'
import { Box, ErrLine, InlineEdit, Notice, PBtn, SettingsPage, inCls, selCls, useOpen, type EditField } from './common'

/* Settings > Food Items: the `food_item` records (the caterer's Excel, copied as written, plus averages of past
 * events for items the Excel lacks) and the `food_rule` record the catering calculator reads
 * (backend/src/catering.rs). Everyone can look and try; only admins can change them. */
type Part = {
  name?: string; row?: number; portion?: number | null; unit?: string; per_bread?: number; capacity?: number | null
  container?: string; meat_per_tray?: number; mos_only?: boolean; status?: string; fixes?: string[]
}
type Food = Part & { item?: string; course?: string; style?: string; category?: string; source?: string; pieces_per_guest?: number; components?: Part[] }
type Rules = { small_max?: number; medium_max?: number; round_pieces?: number; insert_per_ft?: number; vacuum_per_ft?: number; oz_per_gallon?: number }

const n = (x?: number | null, d = 3) => (x === null || x === undefined ? '' : String(Math.round(x * 10 ** d) / 10 ** d))
const frac = (x?: number) => (x === undefined ? '' : Math.abs(x - 1 / 3) < 1e-6 ? '1/3' : Math.abs(x - 2 / 3) < 1e-6 ? '2/3' : Math.abs(x - 4 / 3) < 1e-6 ? '4/3' : Math.abs(x - 5 / 3) < 1e-6 ? '5/3' : n(x))
const parse = (s: string) => { const m = s.trim().match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/); return m ? Number(m[1]) / Number(m[2]) : Number(s) }
const COURSES = ['Appetizer', 'Main Course', 'Dessert', 'Cold Beverage', 'Hot Beverage', 'Snacks']
const PAGE = 100
const th = 'border-b border-line px-[8px] py-[8px] text-left font-bold text-heading'
const td = 'px-[8px] py-[6px] align-top'
const lbl = 'block min-w-0 max-w-full text-[13px] font-bold text-heading'

function Head({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-[10px] border-b-2 border-[#f3f3f4] pb-[8px]">
      <div className="flex flex-wrap items-center justify-between gap-[10px]"><h2 className="min-w-0 text-[20px]">{title}</h2>{action}</div>
      {children && <p className="mt-[4px] text-[13px] text-muted">{children}</p>}
    </div>
  )
}

/** "3.2 oz per guest, 7.5 lb per Full Tray" in words. */
function amountText(p: Part) {
  if (p.unit === 'ft') return `${n(p.portion, 4)} Full Trays per guest`
  const per = p.unit === 'oz' ? 'oz' : p.unit === 'pkt' ? 'pkt' : 'pc'
  const holds = p.capacity ? `${n(p.capacity)} ${p.unit === 'oz' ? 'lb' : (p.per_bread ?? 1) > 1 ? 'breads' : 'pcs'} per ${p.container}` : `no size (${p.container || 'no container'})`
  const bread = (p.per_bread ?? 1) > 1 ? `, ${n(p.per_bread)} pieces per bread` : ''
  return `${n(p.portion)} ${per} per guest${bread} · ${holds}${p.meat_per_tray ? ` · ${n(p.meat_per_tray)} lb meat per tray` : ''}`
}

/** Calculates one food item in one style at a guest count. */
function TryIt({ styles, items }: { styles: string[]; items: string[] }) {
  const [res, setRes] = useState<CateringReport | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const q = new URLSearchParams({
      guests: String(f.get('guests') ?? ''), style: String(f.get('style') ?? ''), item: String(f.get('item') ?? ''),
      packaging: String(f.get('packaging') ?? 'tray'), mos: f.get('mos') ? 'true' : 'false',
    })
    setBusy(true); setErr('')
    try { setRes(await get<CateringReport>(`/catering/preview?${q}`)) } catch (x) { setErr(errText(x)); setRes(null) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={e => void run(e)} aria-label="Try the calculator">
      <div className="flex flex-wrap items-end gap-[12px]">
        <label className={lbl}>Guests<input name="guests" type="number" min={0} max={100000} required defaultValue={100} className={cx(inCls, 'mt-[3px] block w-[110px] font-normal')} /></label>
        <label className={lbl}>Food item
          <input name="item" list="food-item-names" required placeholder="e.g. Vegetable Pakora" className={cx(inCls, 'mt-[3px] block w-[260px] max-w-full font-normal')} />
          <datalist id="food-item-names">{items.map(i => <option key={i} value={i} />)}</datalist>
        </label>
        <label className={lbl}>Service style
          <select name="style" className={cx(selCls, 'mt-[3px] block w-full max-w-[380px] font-normal')}><option value="">Any</option>{styles.map(s => <option key={s}>{s}</option>)}</select>
        </label>
        <label className={lbl}>Packed in
          <select name="packaging" className={cx(selCls, 'mt-[3px] block font-normal')}>{PACKAGING.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <label className="flex h-[34px] items-center gap-[6px] text-[13px] font-bold text-heading"><input type="checkbox" name="mos" />Made on site</label>
        <button type="submit" disabled={busy} className="h-[34px] cursor-pointer rounded-[3px] border border-primary bg-primary px-[14px] text-[14px] text-white hover:bg-primary-hover disabled:opacity-60">Calculate</button>
      </div>
      <ErrLine err={err} />
      {res && <div className="mt-[14px]"><CateringLines report={res} /></div>}
    </form>
  )
}

function RulesBox() {
  const recs = useRecords<Rules>('food_rule')
  const ed = useOpen<string>()
  const r = recs.rows?.[0]
  const d = r?.data ?? {}
  const rows: [string, string][] = [
    ['Small Tray', `added when the leftover above whole Full Trays is up to ${frac(d.small_max ?? 1 / 3)} of a Full Tray`],
    ['Medium Tray', `added when it is up to ${frac(d.medium_max ?? 2 / 3)}; above that, another Full Tray`],
    ['Pieces', `rounded up to a multiple of ${d.round_pieces ?? 10}`],
    ['Insert pans', `${frac(d.insert_per_ft ?? 4 / 3)} per Full Tray, rounded up`],
    ['Vacuum seals', `${frac(d.vacuum_per_ft ?? 5 / 3)} per Full Tray, rounded up (food sent cold)`],
    ['Drinks', `in gallons of ${n(d.oz_per_gallon ?? 128)} oz, rounded up`],
  ]
  const fields: EditField[] = [
    { name: 'small_max', label: 'Small Tray up to (of a Full Tray)', value: frac(d.small_max ?? 1 / 3) },
    { name: 'medium_max', label: 'Medium Tray up to (of a Full Tray)', value: frac(d.medium_max ?? 2 / 3) },
    { name: 'round_pieces', label: 'Round pieces up to a multiple of', type: 'number', value: String(d.round_pieces ?? 10) },
    { name: 'insert_per_ft', label: 'Insert pans per Full Tray', value: frac(d.insert_per_ft ?? 4 / 3) },
    { name: 'vacuum_per_ft', label: 'Vacuum seals per Full Tray', value: frac(d.vacuum_per_ft ?? 5 / 3) },
    { name: 'oz_per_gallon', label: 'Ounces per gallon', type: 'number', value: String(d.oz_per_gallon ?? 128) },
  ]
  const save = (v: Record<string, string>) => {
    const data = {
      small_max: parse(v.small_max), medium_max: parse(v.medium_max), round_pieces: Math.trunc(Number(v.round_pieces)),
      insert_per_ft: parse(v.insert_per_ft), vacuum_per_ft: parse(v.vacuum_per_ft), oz_per_gallon: Number(v.oz_per_gallon),
    }
    return r ? recs.update(r, { data }) : recs.create('Catering rules', data)
  }
  return (
    <Box className="pb-[20px]">
      <Head title="Rules for what the Excel does not say" action={<PBtn onClick={() => ed.toggle('rules')}>Edit</PBtn>}>
        Taken from 221 closed events in Tripleseat (May to December 2026).
      </Head>
      {ed.open === 'rules' && <InlineEdit label="Edit catering rules" fields={fields} onClose={ed.close} onSave={save} />}
      <table className="text-[14px]"><tbody>{rows.map(([k, v]) => <tr key={k}><td className="pr-[16px] pb-[4px] font-bold text-heading">{k}</td><td className="pb-[4px]">{v}</td></tr>)}</tbody></table>
    </Box>
  )
}

function FoodTable({ recs }: { recs: ReturnType<typeof useRecords<Food>> }) {
  const [q, setQ] = useState('')
  const [course, setCourse] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<number | null>(null)
  const ed = useOpen<number>()
  const rows = recs.rows
  const all = useMemo(() => rows ?? [], [rows])
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return all.filter(r => (!course || r.data.course === course) && words.every(w => `${r.data.item} ${r.data.style} ${r.data.category}`.toLowerCase().includes(w)))
  }, [all, q, course])
  const editFields = (d: Food): EditField[] => [
    { name: 'portion', label: d.unit === 'ft' ? 'Full Trays per guest' : `Portion per guest (${d.unit})`, value: n(d.portion, 5) },
    { name: 'capacity', label: 'One container holds (column H)', value: n(d.capacity, 5) },
    { name: 'container', label: 'Container (column M)', type: 'select', value: d.container ?? 'FT', options: ['FT', 'MT', 'ST', 'QT', '8 Oz', '16 Oz', '6 Oz', '4 Oz', 'Pcs', 'Pkts', 'Cs', 'Pack', ...(d.container && !['FT', 'MT', 'ST', 'QT', '8 Oz', '16 Oz', '6 Oz', '4 Oz', 'Pcs', 'Pkts', 'Cs', 'Pack'].includes(d.container) ? [d.container] : [])] },
    { name: 'meat_per_tray', label: 'Meat lb per tray (column K)', value: n(d.meat_per_tray) },
  ]
  const saveEdit = (r: SRecord<Food>) => (v: Record<string, string>) => recs.update(r, { data: {
    portion: v.portion.trim() ? Number(v.portion) : null, capacity: v.capacity.trim() ? Number(v.capacity) : null,
    container: v.container, meat_per_tray: Number(v.meat_per_tray) || 0,
  } })
  const list = shown.slice(0, page * PAGE)
  return (
    <>
      <div className="mb-[10px] flex flex-wrap items-center gap-[12px]">
        <input aria-label="Search food items" value={q} onChange={e => { setQ(e.target.value); setPage(1) }} placeholder="Search items" className={cx(inCls, 'w-[260px] max-w-full min-w-0')} />
        <select aria-label="Course" value={course} onChange={e => { setCourse(e.target.value); setPage(1) }} className={selCls}>
          <option value="">All courses</option>{COURSES.map(c => <option key={c}>{c}</option>)}
        </select>
        <span className="text-[13px] text-muted">{recs.rows ? `${shown.length} of ${all.length} items` : 'Loading…'}</span>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[600px] border-collapse text-[14px]">
        <thead><tr>{['Item', 'Course · style', 'Amount', 'Source', ''].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
        <tbody>{list.map((r, i) => {
          const d = r.data
          const comps = d.components ?? []
          const flags = (d.fixes?.length ?? 0) + comps.reduce((k, c) => k + (c.fixes?.length ?? 0), 0)
          return (
            <Fragment key={r.id}>
              <tr className={cx('border-b border-line', i % 2 === 0 && 'bg-[#f9f9f9]')}>
                <td className={td}>
                  <button type="button" className="cursor-pointer text-left text-primary" aria-expanded={open === r.id} onClick={() => setOpen(o => (o === r.id ? null : r.id))}>{d.item}</button>
                  {comps.length > 0 && <span className="ml-[6px] text-[12px] text-muted">+{comps.length}</span>}
                </td>
                <td className={td}>{[d.course, d.style || 'any style'].join(' · ')}</td>
                <td className={td}>{amountText(d)}</td>
                <td className={td}>
                  {d.source === 'site' ? <span className="text-[#8a6d3b]">past events</span> : `Excel row ${d.row}`}
                  {d.status && d.status !== 'Approved' && <span className="ml-[6px] text-[12px] text-[#8a6d3b]">{d.status}</span>}
                  {flags > 0 && <span className="ml-[6px] text-[12px] text-[#8a6d3b]">{flags} fix{flags === 1 ? '' : 'es'}</span>}
                </td>
                <td className={cx(td, 'text-right')}><button type="button" className="cursor-pointer text-[13px] text-primary" aria-label={`Edit ${d.item}`} onClick={() => ed.toggle(r.id)}>Edit</button></td>
              </tr>
              {ed.open === r.id && <tr><td colSpan={5}><InlineEdit label={`Edit ${d.item}`} fields={editFields(d)} onClose={ed.close} onSave={saveEdit(r)} /></td></tr>}
              {open === r.id && (
                <tr><td colSpan={5} className="px-[8px] pb-[10px] text-[13px]">
                  {comps.length > 0 && <ul className="mb-[6px]">{comps.map((c, j) => (
                    <li key={j}><b>{c.name}</b>{c.mos_only && <span className="ml-[4px] text-muted">(made on site only)</span>}: {amountText(c)}{c.row ? ` · row ${c.row}` : ''}</li>
                  ))}</ul>}
                  {[...(d.fixes ?? []), ...comps.flatMap(c => c.fixes ?? [])].map((f, j) => <div key={j} className="text-[#8a6d3b]">{f}</div>)}
                  {comps.length === 0 && !(d.fixes?.length) && <span className="text-muted">No components.</span>}
                </td></tr>
              )}
            </Fragment>
          )
        })}</tbody>
      </table></div>
      {list.length < shown.length && <div className="mt-[10px]"><PBtn onClick={() => setPage(p => p + 1)}>Show more</PBtn></div>}
    </>
  )
}

export function FoodItems() {
  const recs = useRecords<Food>('food_item')
  const [picklists] = useList<{ name: string }>('/settings/records/picklist_category')
  const styles = (picklists ?? []).map(p => p.name).filter(isFoodStyle)
  const names = useMemo(() => [...new Set((recs.rows ?? []).map(r => r.data.item ?? r.name))].sort(), [recs.rows])
  return (
    <SettingsPage title="Food Items">
      <Box className="pb-[15px]">
        <Notice>
          The food table is the Master Menu (Quantity Calculator) Excel, copied exactly as written: portion per guest, what one container holds,
          the container and the meat per tray, for each service style. An event's amount is guests × portion ÷ what one container holds, as in the Excel.
          Where an Excel formula was broken (#REF!, a formula reading another row), the row's own numbers are used and the fix is listed.
          Items the Excel does not have use the average of past events and are marked so.
        </Notice>
      </Box>
      <Box className="pb-[20px]">
        <Head title="Try the calculator">See the long description for one food item at any guest count.</Head>
        <TryIt styles={styles} items={names} />
      </Box>
      <RulesBox />
      <Box className="pb-[20px]">
        <Head title="Food table">Click an item to see its components (sauces, garnish, made-on-site ingredients) and any fixes.</Head>
        <FoodTable recs={recs} />
      </Box>
    </SettingsPage>
  )
}
