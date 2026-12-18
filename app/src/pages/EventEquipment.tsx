// The event's equipment counts: every "(X)" on its Equipment lines counted from the guest count and the number of
// stations, butler servers and tables, with rules learned from the past Tripleseat events (backend/src/equipment.rs).
import { useState } from 'react'
import { cx } from '../components/kit'
import { put } from '../api/client'
import { errText } from '../api/settings'
import { CopyButton } from './EventServiceware'
import { Notice } from './settings/common'

/* Shapes of GET /events/{id}/equipment. */
export type EquipmentPiece = {
  text: string; count: number | null; status: 'calculated' | 'not_counted' | 'needs_guests' | 'unknown'; how: string; learned: string
}
export type EquipmentLine = {
  line_id: number; item: string; row: string; guests: number; pieces: EquipmentPiece[]; lines: string[]; text: string
  counted: number; not_counted: number
}
export type EquipmentUnit = { name: string; suggested: number; value: number; typed: number | null; how: string }
export type EquipmentReport = { guests: number; units: EquipmentUnit[]; lines: EquipmentLine[]; counted: number; not_counted: number }

const BOX = 'h-[27px] w-[64px] rounded-[2.5px] border border-black/[0.08] bg-white px-[5px] text-[14px] text-[#3d3d3d] outline-none focus:border-primary'
const BTN = 'inline-flex h-[27px] cursor-pointer items-center rounded-[2.5px] border border-black/[0.08] px-[8px] text-[12px] disabled:cursor-default disabled:opacity-60'

/** Why a piece has no count, in a few words. */
const reason = (p: EquipmentPiece) =>
  p.status === 'needs_guests' ? 'needs the guest count'
    : p.status === 'unknown' ? 'no menu row has this piece'
      : 'never counted in any Tripleseat event: type the number'

/** The long description as it goes to Tripleseat: counted lines as they are, pieces left for staff marked. */
export function CountedLines({ line, label }: { line: EquipmentLine; label: string }) {
  const open = new Set(line.pieces.filter(p => p.count == null).map(p => p.text))
  return (
    <ul aria-label={label} className="rounded-[2.5px] border border-black/[0.08] bg-white px-[5px] py-[3px] text-[14px] leading-[20px]">
      {line.lines.map((x, i) => {
        const todo = /\(\s*x\s*\)/i.test(x) && [...open].some(t => x.includes(t))
        return <li key={i} className={cx(todo && 'text-[#a94442]')}>{x}{todo && <span className="ml-[6px] text-[12px]">(fill in)</span>}</li>
      })}
    </ul>
  )
}

/** "Counted for 232 guests: Appetizer 2 stations · …", with boxes to type the event's own numbers. */
export function EquipmentUnits({ eventId, report, onChanged }: { eventId: number; report: EquipmentReport; onChanged: () => void }) {
  const [edit, setEdit] = useState(false)
  const [vals, setVals] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const shown = report.units.filter(u => u.name !== 'Guests')
  const save = async () => {
    const units: Record<string, number | null> = {}
    for (const u of shown) {
      const t = (vals[u.name] ?? '').trim()
      if (t && !/^\d{1,4}$/.test(t)) { setErr(`${u.name} must be a whole number, or blank for the suggestion`); return }
      const n = t ? Number(t) : null
      if (n !== u.typed) units[u.name] = n
    }
    if (!Object.keys(units).length) { setEdit(false); return }
    setBusy(true); setErr('')
    try { await put(`/events/${eventId}/equipment_units`, { units }); setEdit(false); onChanged() } catch (x) { setErr(errText(x)) } finally { setBusy(false) }
  }
  return (
    <div role="group" aria-label="Stations, servers and tables" className="mb-[12px] rounded-[3px] border border-[#e7e7e7] bg-[#f9f9f9] px-[10px] py-[7px] text-[13px]">
      {!edit ? (
        <div className="flex flex-wrap items-center gap-x-[6px] gap-y-[4px]">
          <b className="text-heading">Equipment counted for {report.guests} guests:</b>
          {shown.map((u, i) => (
            <span key={u.name} title={u.typed == null ? `Suggested: ${u.how}` : `Typed for this event (suggested ${u.suggested})`}>
              {u.name} <b className={cx(u.typed != null && 'text-primary')}>{u.value}</b>{i < shown.length - 1 ? ' ·' : ''}
            </span>
          ))}
          <button type="button" className={cx(BTN, 'ml-[4px] bg-white')}
            onClick={() => { setVals(Object.fromEntries(report.units.map(u => [u.name, u.typed == null ? '' : String(u.typed)]))); setEdit(true) }}>Change</button>
        </div>
      ) : (
        <div>
          <p className="mb-[6px] text-muted">Type the event's own numbers; leave a box blank to use the suggestion from the guest count.</p>
          <div className="flex flex-wrap gap-x-[14px] gap-y-[6px]">
            {shown.map(u => (
              <label key={u.name} className="flex items-center gap-[6px]">
                <span>{u.name}</span>
                <input aria-label={u.name} value={vals[u.name] ?? ''} placeholder={String(u.suggested)} inputMode="numeric"
                  onChange={e => setVals(v => ({ ...v, [u.name]: e.target.value }))} className={BOX} />
              </label>
            ))}
          </div>
          {err && <p role="alert" className="mt-[6px] text-[#a94442]">{err}</p>}
          <div className="mt-[8px] flex gap-[6px]">
            <button type="button" disabled={busy} className={cx(BTN, 'bg-primary text-white')} onClick={() => void save()}>Save</button>
            <button type="button" disabled={busy} className={cx(BTN, 'bg-white')} onClick={() => { setEdit(false); setErr('') }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function LineView({ l }: { l: EquipmentLine }) {
  const [how, setHow] = useState(false)
  const total = l.counted + l.not_counted
  return (
    <div className="mb-[10px] rounded-[3px] border border-line bg-white" aria-label={`${l.item} equipment`} role="group">
      <div className="flex items-center justify-between gap-[10px] border-b border-line bg-[#f9f9f9] px-[10px] py-[6px]">
        <div className="min-w-0 text-[14px]">
          <span className="font-bold text-heading">{l.item}</span>
          <span className={cx('ml-[8px] text-[12px]', l.not_counted ? 'text-[#8a6d3b]' : 'text-muted')}>
            {l.counted} of {total} counted{l.not_counted ? ` · ${l.not_counted} for staff to fill` : ''}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-[8px]">
          <button type="button" className="cursor-pointer text-[12px] text-primary" aria-expanded={how} onClick={() => setHow(h => !h)}>
            {how ? 'Hide working' : 'Show working'}
          </button>
          <CopyButton text={l.text} label="Copy" what={`${l.item} equipment`} />
        </div>
      </div>
      <div className="px-[10px] py-[6px]"><CountedLines line={l} label={`Equipment for ${l.item}`} /></div>
      {how && (
        <ul className="border-t border-line px-[10px] py-[6px] text-[12px] leading-[18px] text-muted">
          {l.row && <li>Menu row: {l.row}</li>}
          {l.pieces.map((p, i) => (
            <li key={i}>
              <b className={cx(p.count == null && 'text-[#a94442]')}>{p.count ?? '(X)'}</b> {p.text}: {p.count == null ? reason(p) : p.how}
              {p.learned && <span> · learned from {p.learned}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Below the menu: every Equipment line with its counts, like the catering amounts for Food. */
export function EquipmentPanel({ report }: { report: EquipmentReport | null }) {
  if (!report || !report.lines.length) return null
  const total = report.counted + report.not_counted
  return (
    <section aria-label="Equipment counts" className="mt-[25px] border-t border-line pt-[15px]">
      <div className="mb-[6px] flex items-center justify-between gap-[10px]">
        <h3 className="text-[18px]">Equipment counts</h3>
        <CopyButton text={report.lines.map(l => `${l.item}\n${l.text}`).join('\n\n')} label="Copy all" what="equipment counts" />
      </div>
      <p className="mb-[10px] text-[13px] text-muted">
        Every (X) on the Equipment lines, counted from the guest count and the stations, servers and tables above the
        Equipment lines, with the numbers staff used in past Tripleseat events. {report.counted} of {total} pieces are counted;
        they are written to Tripleseat for you. A number typed in place of an (X) is kept as typed.
      </p>
      {report.not_counted > 0 && (
        <Notice tone="warning" className="mb-[10px]">
          {report.not_counted === 1 ? 'One piece was' : `${report.not_counted} pieces were`} never counted in any Tripleseat event, so
          EventDesk leaves the (X): type the number in place of (X) in the line's Alternate (Long) Description.
        </Notice>
      )}
      {report.guests === 0 && <Notice tone="warning" className="mb-[10px]">This event has no guest count yet, so per-guest pieces wait for it.</Notice>}
      {report.lines.map(l => <LineView key={l.line_id} l={l} />)}
    </section>
  )
}
