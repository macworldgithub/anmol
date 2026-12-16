import { Fragment, useState, type FormEvent, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { cx } from '../../components/kit'
import { get } from '../../api/client'
import { errText, isFoodStyle, useList, useRecords, type SRecord } from '../../api/settings'
import { WareBlocks, type WareReport } from '../EventServiceware'
import { Box, ErrLine, GearMenu, InlineEdit, Notice, PBtn, SettingsPage, confirmRun, inCls, selCls, useAct, useOpen, type EditField } from './common'

/* Settings > Serviceware: the `ware_rule` and `ware_template` records the calculator reads
 * (backend/src/serviceware.rs). Everyone can look and try; only admins can change them. */
type Per = 'guest' | 'unit' | 'main' | 'piece' | 'item' | 'event'
type RuleData = { kind?: string; piece?: string; style?: string; item?: string; per?: Per; of?: string; every?: number; times?: number; extra?: number; each_sauce?: boolean; min?: number }
type TemplateData = { style?: string; ware?: string; item?: string; lines?: string; sauces?: number }
type Values = Record<string, string>

const PER: [Per, string][] = [
  ['guest', 'Guests'], ['unit', 'Servers, stations or tables'], ['main', 'The first piece (plate, platter or griddle)'],
  ['piece', 'Another piece (name it below)'], ['item', 'Food items in the style'], ['event', 'Nothing: a fixed number'],
]
const BASE: Record<Per, [string, string]> = {
  guest: ['guest', 'guests'], unit: ['server, station or table', 'servers, stations or tables'], main: ['plate (first piece)', 'plates (first piece)'],
  piece: ['', ''], item: ['food item in the style', 'food items in the style'], event: ['', ''],
}
const WARES = ['Serviceware', 'Guestware', 'Disposable Guestware', 'Table Setting']
const n2 = (x: number) => String(Math.round(x * 100) / 100)
const num = (s: string | undefined, d: number) => (s && s.trim() !== '' && Number.isFinite(Number(s)) ? Number(s) : d)
const whole = (s: string | undefined) => Math.max(0, Math.trunc(num(s, 0)))
const words = (s?: string) => (s ?? '').split('|').map(w => w.trim()).filter(Boolean).join(' or ')
const withCur = (list: string[], cur?: string) => (cur && !list.includes(cur) ? [...list, cur] : list)
const short = (style: string) => style.split(' - ')[1]?.trim() || style

/** A rule in words: "1 per 25 guests, at least 1". */
function describe(d: RuleData) {
  const every = d.every ?? 1, times = d.times ?? 1, per = d.per ?? 'guest', unit = d.kind === 'unit'
  if (!unit && times === 0) return 'Left out (0)'
  const [one, many] = unit ? ['guest', 'guests'] : per === 'piece' ? [words(d.of) || '(no piece named)', words(d.of) || '(no piece named)'] : BASE[per]
  let s = !unit && per === 'event' ? `${n2(times)} per template` : `${n2(times)} per ${every === 1 ? one : `${n2(every)} ${many}`}`
  if (!unit && d.each_sauce) s += ', for each sauce'
  if (d.extra) s += `, plus ${d.extra} spare${d.extra === 1 ? '' : 's'}`
  if (d.min) s += `, at least ${d.min}`
  return s
}

function Head({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-[10px] border-b-2 border-[#f3f3f4] pb-[8px]">
      <div className="flex flex-wrap items-center justify-between gap-[10px]"><h2 className="min-w-0 text-[20px]">{title}</h2>{action}</div>
      {children && <p className="mt-[4px] text-[13px] text-muted">{children}</p>}
    </div>
  )
}
const th = 'border-b border-line px-[8px] py-[8px] text-left font-bold text-heading'
const td = 'px-[8px] py-[8px] align-top'

/** Rows with a gear (Edit, Hide/Show, Delete) and the editor or an error under the row. */
function Rows<D>({ recs, cols, cells, editor, k }: {
  recs: ReturnType<typeof useRecords<D>>; cols: string[]; cells: (r: SRecord<D>) => ReactNode[]
  editor: (r: SRecord<D>, close: () => void) => ReactNode; k: string
}) {
  const ed = useOpen<number>()
  const act = useAct()
  const rows = recs.rows ?? []
  if (recs.rows && rows.length === 0) return <p className="px-[8px] py-[8px] text-[14px] text-muted">None yet.</p>
  return (
    <div className="overflow-x-auto lg:overflow-visible"><table className="w-full min-w-[600px] border-collapse text-[14px]">
      <thead><tr>{[...cols, ''].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => (
        <Fragment key={r.id}>
          <tr className={cx('border-b border-line', i % 2 === 0 && 'bg-[#f9f9f9]', !r.active && 'text-muted')}>
            {cells(r).map((c, j) => <td key={j} className={td}>{c}{j === 0 && !r.active && <span className="ml-[6px] text-[12px]">(hidden)</span>}</td>)}
            <td className="px-[8px] py-[4px] text-right">
              <GearMenu label={`${r.name} options`} items={['Edit', r.active ? 'Hide' : 'Show', 'Delete']} onSelect={x =>
                x === 'Edit' ? ed.toggle(r.id)
                  : x === 'Delete' ? confirmRun(act, `"${r.name}"`, () => recs.remove(r), `${k}${r.id}`)
                    : void act.run(() => recs.update(r, { active: !r.active }), `${k}${r.id}`)} />
            </td>
          </tr>
          {(ed.open === r.id || act.errFor(`${k}${r.id}`)) && (
            <tr><td colSpan={cols.length + 1}><ErrLine err={act.errFor(`${k}${r.id}`)} />{ed.open === r.id && editor(r, ed.close)}</td></tr>
          )}
        </Fragment>
      ))}</tbody>
    </table></div>
  )
}

/** Counts one food item in one style at a guest count, with the rules as they are now. */
function TryIt({ styles, items }: { styles: string[]; items: string[] }) {
  const [res, setRes] = useState<WareReport | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const q = new URLSearchParams({ guests: String(f.get('guests') ?? ''), style: String(f.get('style') ?? ''), item: String(f.get('item') ?? '') })
    setBusy(true); setErr('')
    try { setRes(await get<WareReport>(`/serviceware/preview?${q}`)) } catch (x) { setErr(errText(x)); setRes(null) } finally { setBusy(false) }
  }
  const lbl = 'block min-w-0 max-w-full text-[13px] font-bold text-heading'
  return (
    <form onSubmit={e => void run(e)} aria-label="Try the rules">
      <div className="flex flex-wrap items-end gap-[12px]">
        <label className={lbl}>Guests<input name="guests" type="number" min={0} max={100000} required defaultValue={100} className={cx(inCls, 'mt-[3px] block w-[110px] font-normal')} /></label>
        <label className={lbl}>Service style
          <select name="style" className={cx(selCls, 'mt-[3px] block w-full max-w-[380px] font-normal')}>{styles.map(s => <option key={s}>{s}</option>)}</select>
        </label>
        <label className={lbl}>Food item
          <select name="item" className={cx(selCls, 'mt-[3px] block w-full max-w-[300px] font-normal')}>
            <option value="">None: only the pieces shared by the style</option>{items.map(i => <option key={i}>{i}</option>)}
          </select>
        </label>
        <button type="submit" disabled={busy} className="h-[34px] cursor-pointer rounded-[3px] border border-primary bg-primary px-[14px] text-[14px] text-white hover:bg-primary-hover disabled:opacity-60">Count</button>
      </div>
      <ErrLine err={err} />
      {res && <div className="mt-[14px]">
        {res.blocks.length === 0 && res.missing.length === 0 && <p className="text-[14px]">No template for this style yet.</p>}
        <WareBlocks report={res} />
      </div>}
    </form>
  )
}

export function Serviceware() {
  const rules = useRecords<RuleData>('ware_rule', { inactive: true })
  const temps = useRecords<TemplateData>('ware_template', { inactive: true })
  const [picks] = useList<{ name: string }>('/settings/records/picklist_category')
  const [menuItems] = useList<{ name: string }>('/settings/records/menu_item')
  const ed = useOpen<string>()
  const [styleFilter, setStyleFilter] = useState('')
  const styles = (picks ?? []).map(p => p.name).filter(isFoodStyle)
  const itemNames = (menuItems ?? []).map(i => i.name)
  const tplItems = [...new Set([...itemNames, ...(temps.rows ?? []).map(t => t.data.item ?? '').filter(Boolean)])].sort((a, b) => a.localeCompare(b))
  const unitRules = { ...rules, rows: rules.rows && rules.rows.filter(r => r.data.kind === 'unit') }
  const pieceRules = { ...rules, rows: rules.rows && rules.rows.filter(r => r.data.kind !== 'unit') }
  const usedStyles = [...new Set((temps.rows ?? []).map(t => t.data.style ?? ''))].filter(Boolean)
  const shownTemps = { ...temps, rows: temps.rows && temps.rows.filter(t => !styleFilter || t.data.style === styleFilter) }

  /* ----- forms ----- */
  const active = (r?: SRecord<unknown>): EditField => ({ name: 'active', label: 'In use', type: 'checkbox', value: r ? r.active : true })
  const unitFields = (r?: SRecord<RuleData>): EditField[] => {
    const d = r?.data ?? {}
    return [
      { name: 'name', label: 'Name (blank: made from the rule)', value: r?.name ?? '' },
      { name: 'style', label: 'Styles whose name has (e.g. Butler; blank: all)', value: d.style ?? '' },
      { name: 'every', label: 'Guests per server, station or table', type: 'number', value: d.every != null ? String(d.every) : '' },
      { name: 'min', label: 'At least', type: 'number', value: r ? String(d.min ?? 0) : '1' },
      { name: 'extra', label: 'Extra to add', type: 'number', value: d.extra ? String(d.extra) : '' },
      active(r),
    ]
  }
  const pieceFields = (r?: SRecord<RuleData>): EditField[] => {
    const d = r?.data ?? {}
    return [
      { name: 'name', label: 'Name (blank: made from the rule)', value: r?.name ?? '' },
      { name: 'piece', label: 'Pieces whose name has (| between spellings)', value: d.piece ?? '' },
      { name: 'per', label: 'Counted per', type: 'select', options: PER, value: d.per ?? 'guest' },
      { name: 'of', label: 'The other piece (for "Another piece")', value: d.of ?? '' },
      { name: 'every', label: 'One per how many (blank: 1)', type: 'number', value: d.every != null && d.every !== 1 ? String(d.every) : '' },
      { name: 'times', label: 'How many each (blank: 1; 0 leaves it out)', type: 'number', value: d.times != null && d.times !== 1 ? String(d.times) : '' },
      { name: 'extra', label: 'Spares to add', type: 'number', value: d.extra ? String(d.extra) : '' },
      { name: 'min', label: 'At least', type: 'number', value: d.min ? String(d.min) : '' },
      { name: 'style', label: 'Only styles whose name has (blank: all)', value: d.style ?? '' },
      { name: 'item', label: 'Only this food item', type: 'select', options: [['', 'Every item'], ...withCur(tplItems, d.item)], value: d.item ?? '' },
      { name: 'each_sauce', label: 'Once for each sauce', type: 'checkbox', value: !!d.each_sauce },
      active(r),
    ]
  }
  const tplFields = (r?: SRecord<TemplateData>): EditField[] => {
    const d = r?.data ?? {}
    const st = d.style ?? styleFilter
    return [
      { name: 'name', label: 'Name (blank: style, item and type)', value: r?.name ?? '' },
      { name: 'style', label: 'Service style', type: 'select', options: withCur(styles, st), value: st },
      { name: 'ware', label: 'Type', type: 'select', options: withCur(WARES, d.ware), value: d.ware ?? 'Serviceware' },
      { name: 'item', label: 'Food item', type: 'select', options: [['', 'None: shared by the whole style'], ...withCur(tplItems, d.item)], value: d.item ?? '' },
      { name: 'sauces', label: 'Sauces served with it', type: 'number', value: d.sauces ? String(d.sauces) : '' },
      active(r),
      { name: 'lines', label: 'Pieces, one per line, as (X) piece', type: 'textarea', rows: 8, value: d.lines ?? '' },
    ]
  }

  /* ----- saving ----- */
  const unitData = (v: Values): RuleData => ({ kind: 'unit', style: v.style.trim(), every: num(v.every, 0), min: whole(v.min), extra: whole(v.extra) })
  const pieceData = (v: Values): RuleData => ({
    kind: 'piece', piece: v.piece.trim(), per: v.per as Per, of: v.of.trim(), every: num(v.every, 1), times: num(v.times, 1),
    extra: whole(v.extra), min: whole(v.min), style: v.style.trim(), item: v.item, each_sauce: v.each_sauce === 'on',
  })
  const ruleName = (v: Values, d: RuleData) => v.name.trim() || (d.kind === 'unit' ? `${d.style || 'Every style'}: ${describe(d)}` : `${d.piece}: ${describe(d)}`)
  const saveRule = (r: SRecord<RuleData> | undefined, d: RuleData, v: Values) => (r
    ? rules.update(r, { name: ruleName(v, d), data: d, active: v.active === 'on' })
    : rules.create(ruleName(v, d), d, v.active === 'on'))
  const tplData = (v: Values): TemplateData => ({ style: v.style, ware: v.ware, item: v.item, sauces: whole(v.sauces), lines: v.lines.replace(/\r\n/g, '\n').trim() })
  const tplName = (v: Values) => v.name.trim() || `${short(v.style)} - ${v.item || 'Whole style'} - ${v.ware}`
  const saveTpl = (r: SRecord<TemplateData> | undefined, v: Values) => (r
    ? temps.update(r, { name: tplName(v), data: tplData(v), active: v.active === 'on' })
    : temps.create(tplName(v), tplData(v), v.active === 'on'))

  return (
    <SettingsPage title="Serviceware">
      <Box className="pb-[15px]">
        <Notice>
          Each template lists the pieces for one service style and food item, one per line, as <b>(X) piece</b>, the way the serviceware picklists in
          Tripleseat do. The rules below fill in each X from the guest count, and an event's Menu Selections tab shows the result ready to copy.
          A piece that no rule covers keeps its (X) and is flagged; nothing is guessed. When two rules fit a piece, the one for the item wins,
          then the one for the style, then the one with the longer piece name.
        </Notice>
      </Box>

      <Box className="pb-[20px]">
        <Head title="Try the rules">See the counts for one food item at any guest count before using them on an event.</Head>
        <TryIt styles={styles} items={tplItems} />
      </Box>

      <Box className="pb-[20px]">
        <Head title="Servers, stations and tables" action={<PBtn onClick={() => ed.toggle('unit-new')}><FontAwesomeIcon icon={faPlus} />New Rule</PBtn>}>
          How many a style needs, from its guest count. The style's name says which: "(X - Servers)" is servers, "(X - Station)" is stations.
        </Head>
        {ed.open === 'unit-new' && <InlineEdit label="New servers, stations or tables rule" fields={unitFields()} onClose={ed.close} onSave={v => saveRule(undefined, unitData(v), v)} />}
        <Rows recs={unitRules} k="u" cols={['Name', 'Styles', 'Rule']}
          cells={r => [r.name, r.data.style ? `Name has "${r.data.style}"` : 'Every style', describe(r.data)]}
          editor={(r, close) => <InlineEdit label={`Edit ${r.name}`} fields={unitFields(r)} onClose={close} onSave={v => saveRule(r, unitData(v), v)} />} />
      </Box>

      <Box className="pb-[20px]">
        <Head title="Piece rules" action={<PBtn onClick={() => ed.toggle('piece-new')}><FontAwesomeIcon icon={faPlus} />New Rule</PBtn>}>
          How many of a piece: per guest, per server or station, per plate, or per another piece. A rule can be limited to some styles or one item.
        </Head>
        {ed.open === 'piece-new' && <InlineEdit label="New piece rule" fields={pieceFields()} onClose={ed.close} onSave={v => saveRule(undefined, pieceData(v), v)} />}
        <Rows recs={pieceRules} k="p" cols={['Name', 'Pieces', 'Rule', 'Only for']}
          cells={r => [r.name, words(r.data.piece), describe(r.data), [r.data.style && `styles with "${r.data.style}"`, r.data.item].filter(Boolean).join(', ') || 'Everything']}
          editor={(r, close) => <InlineEdit label={`Edit ${r.name}`} fields={pieceFields(r)} onClose={close} onSave={v => saveRule(r, pieceData(v), v)} />} />
      </Box>

      <Box className="pb-[20px]">
        <Head title="Templates" action={<PBtn onClick={() => ed.toggle('tpl-new')}><FontAwesomeIcon icon={faPlus} />New Template</PBtn>}>
          One per style, type and food item, plus one per style with no item for the pieces the whole style shares (gloves, trays, napkins).
        </Head>
        <label className="mb-[10px] flex max-w-full items-center gap-[8px] text-[13px] font-bold text-heading">Style
          <select aria-label="Show templates for style" value={styleFilter} onChange={e => setStyleFilter(e.target.value)} className={cx(selCls, 'min-w-0 font-normal')}>
            <option value="">All styles</option>{usedStyles.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        {ed.open === 'tpl-new' && <InlineEdit label="New template" fields={tplFields()} onClose={ed.close} onSave={v => saveTpl(undefined, v)} />}
        <Rows recs={shownTemps} k="t" cols={['Name', 'Style', 'Item', 'Type', 'Pieces']}
          cells={r => {
            const lines = (r.data.lines ?? '').split('\n').filter(l => l.trim())
            return [r.name, short(r.data.style ?? ''), r.data.item || 'Whole style', r.data.ware ?? '',
              <span key="pieces" className="block text-[13px] leading-[19px]">{lines.slice(0, 4).map((l, i) => <span key={i} className="block">{l}</span>)}
                {lines.length > 4 && <span className="text-muted">+{lines.length - 4} more</span>}</span>]
          }}
          editor={(r, close) => <InlineEdit label={`Edit ${r.name}`} fields={tplFields(r)} onClose={close} onSave={v => saveTpl(r, v)} />} />
      </Box>
    </SettingsPage>
  )
}
