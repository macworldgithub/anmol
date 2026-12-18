import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '../components/kit'
import { CopyButton } from './EventServiceware'
import { Notice } from './settings/common'

/* Shapes of GET /events/{id}/catering and /catering/preview (backend/src/catering.rs). */
export type CateringLine = {
  pick_id: number; item: string; style: string; guests: number; found: boolean; source: '' | 'excel' | 'site'
  matched: string; lines: string[]; text: string; working: string[]; notes: string[]
}
export type CateringReport = { guests: number; lines: CateringLine[] }
export type { Packaging } from '../data/catering'

function LineView({ l, eventGuests }: { l: CateringLine; eventGuests: number }) {
  const [how, setHow] = useState(false)
  const extra = [
    l.guests !== eventGuests ? `for ${l.guests} guests` : '',
    l.found ? (l.source === 'site' ? 'average of past events' : l.matched) : 'not in the food table',
  ].filter(Boolean).join(' · ')
  return (
    <div className="mb-[10px] rounded-[3px] border border-line bg-white" aria-label={`${l.item} amounts`} role="group">
      <div className="flex items-center justify-between gap-[10px] border-b border-line bg-[#f9f9f9] px-[10px] py-[6px]">
        <div className="min-w-0 text-[14px]">
          <span className="font-bold text-heading">{l.item}</span>
          <span className={cx('ml-[8px] text-[12px]', l.found && l.source === 'excel' ? 'text-muted' : 'text-[#8a6d3b]')}>{extra}</span>
        </div>
        <div className="flex shrink-0 items-center gap-[8px]">
          {l.working.length > 0 && (
            <button type="button" className="cursor-pointer text-[12px] text-primary" aria-expanded={how} onClick={() => setHow(h => !h)}>
              {how ? 'Hide working' : 'Show working'}
            </button>
          )}
          {l.text && <CopyButton text={l.text} label="Copy" what={`${l.item} description`} />}
        </div>
      </div>
      {l.lines.length > 0 && <ul className="px-[10px] py-[6px] text-[14px] leading-[22px]">{l.lines.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      {how && <ul className="border-t border-line px-[10px] py-[6px] text-[12px] leading-[18px] text-muted">{l.working.map((w, i) => <li key={i}>{w}</li>)}</ul>}
      {l.notes.length > 0 && (
        <ul className="border-t border-line bg-[#fcf8e3] px-[10px] py-[5px] text-[12px] leading-[18px] text-[#8a6d3b]">{l.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      )}
    </div>
  )
}

/** One block per menu line: its long description, how it was worked out and anything to check. */
export function CateringLines({ report }: { report: CateringReport }) {
  return <>{report.lines.map(l => <LineView key={`${l.pick_id}-${l.item}`} l={l} eventGuests={report.guests} />)}</>
}

/** The event's food amounts from the Excel, each ready to paste into the item's Alternate (Long) Description. */
export function CateringPanel({ report }: { report: CateringReport | null }) {
  if (!report) return null
  const { lines, guests } = report
  // Without the event's guest count, only items with their own guest count can be worked out.
  const shown = guests > 0 ? lines : lines.filter(l => l.guests > 0)
  const ready = shown.filter(l => l.text)
  const all = ready.map(l => `${l.item}\n${l.text}`).join('\n\n')
  return (
    <section aria-label="Catering amounts" className="mt-[25px] border-t border-line pt-[15px]">
      <div className="mb-[6px] flex items-center justify-between gap-[10px]">
        <h3 className="text-[18px]">Catering amounts</h3>
        {ready.length > 0 && <CopyButton text={all} label="Copy all" what="catering amounts" />}
      </div>
      <p className="mb-[10px] text-[13px] text-muted">
        Worked out from the guest count with the Excel's portions and tray sizes, exactly as written there, and
        the <Link to="/settings/food-items">catering rules</Link> for what the Excel does not say. Paste each block into the item's
        Alternate (Long) Description in Tripleseat.
      </p>
      {guests === 0 && lines.length > 0 && (
        <Notice tone="warning" className="mb-[10px]">
          This event has no guest count yet, so {shown.length ? 'only the items with their own guest count are worked out' : 'nothing can be calculated'}.
          Tripleseat shows “No guest count yet” on the other items until it is entered.
        </Notice>
      )}
      {lines.length === 0 ? <p className="text-[14px]">Add a menu item to see how much to send.</p> : shown.length > 0 && <CateringLines report={{ ...report, lines: shown }} />}
    </section>
  )
}
