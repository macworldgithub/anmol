import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faCopy } from '@fortawesome/free-solid-svg-icons'
import { Button } from '../components/ui'
import { cx } from '../components/kit'
import { Notice } from './settings/common'

/* Shapes of GET /events/{id}/serviceware (backend/src/serviceware.rs). */
export type WareLine = { piece: string; kind: 'count' | 'fixed' | 'text'; count: number | null; rule_id: number | null; note: string }
export type WareUnit = { name: string; count: number | null; rule_id: number | null }
export type WareBlock = {
  selection_id: number | null; template_id: number; group: string; style: string; ware: string; title: string
  guests: number; unit: WareUnit; lines: WareLine[]; text: string; complete: boolean
}
export type WareReport = { guests: number; blocks: WareBlock[]; missing: { selection_id: number; item: string; style: string }[] }

const open = (b: WareBlock) => b.lines.filter(l => l.kind === 'count' && l.count === null).length
const blockName = (b: WareBlock) => (b.selection_id === null ? b.title : `${b.title} - ${b.ware}`)
const unitText = (u: WareUnit) => (u.count !== null ? `${u.count} ${u.name}` : u.rule_id !== null ? `${u.name}: needs a guest count` : `${u.name}: no count rule yet`)

/** Copies text to the clipboard and says so for two seconds. */
export function CopyButton({ text, label, what }: { text: string; label: string; what: string }) {
  const [state, setState] = useState<'' | 'ok' | 'fail'>('')
  const run = async () => {
    let ok = true
    try { await navigator.clipboard.writeText(text) } catch { ok = false }
    setState(ok ? 'ok' : 'fail')
    setTimeout(() => setState(''), 2000)
  }
  return (
    <Button size="sm" variant="white" className="border-line" aria-label={`${label} ${what}`} onClick={() => void run()}>
      <FontAwesomeIcon icon={state === 'ok' ? faCheck : faCopy} />{state === 'ok' ? 'Copied' : state === 'fail' ? "Couldn't copy: select the text" : label}
    </Button>
  )
}

function LineView({ l }: { l: WareLine }) {
  if (l.kind === 'text') return <li className="text-muted">{l.piece}</li>
  if (l.count === null) return (
    <li className="text-[#8a6d3b]">
      <span className="rounded-[2px] bg-[#fcf8e3] px-[3px] font-bold">(X)</span> {l.piece}
      {l.note && <span className="ml-[8px] text-[12px] italic">{l.note}</span>}
    </li>
  )
  if (l.count === 0) return <li className="text-muted line-through" title="Counted 0, so it is left out of the description">(0) {l.piece}</li>
  return <li>({l.count}) {l.piece}</li>
}

function BlockView({ b, groupUnit, eventGuests }: { b: WareBlock; groupUnit: WareUnit; eventGuests: number }) {
  const extra = [
    b.ware,
    b.selection_id !== null && b.guests !== eventGuests ? `for ${b.guests} guests` : '',
    b.unit.count !== groupUnit.count ? unitText(b.unit) : '',
  ].filter(Boolean).join(' · ')
  return (
    <div className="mb-[10px] rounded-[3px] border border-line bg-white" aria-label={blockName(b)} role="group">
      <div className="flex items-center justify-between gap-[10px] border-b border-line bg-[#f9f9f9] px-[10px] py-[6px]">
        <div className="min-w-0 text-[14px]">
          <span className="font-bold text-heading">{b.selection_id === null ? 'For the whole style' : b.title}</span>
          <span className="ml-[8px] text-[12px] text-muted">{extra}</span>
        </div>
        <CopyButton text={b.text} label="Copy" what={blockName(b)} />
      </div>
      <ul className="px-[10px] py-[6px] text-[14px] leading-[22px]">{b.lines.map((l, i) => <LineView key={i} l={l} />)}</ul>
    </div>
  )
}

/** A serviceware report's blocks grouped by style, with the lines still to count and the items without a
 *  template called out. Used on the event's Menu tab and by "Try the rules" in Settings > Serviceware. */
export function WareBlocks({ report }: { report: WareReport }) {
  const { blocks, missing, guests } = report
  const todo = blocks.reduce((n, b) => n + open(b), 0)
  const groups: WareBlock[][] = []
  for (const b of blocks) {
    const g = groups.find(x => x[0].group === b.group)
    if (g) g.push(b); else groups.push([b])
  }
  return (
    <>
      {todo > 0 && (
        <Notice tone="warning" className="mb-[10px]">
          {todo === 1 ? '1 line still reads' : `${todo} lines still read`} (X): no count rule covers {todo === 1 ? 'it' : 'them'} yet. Nothing is guessed;
          add the rule in Settings › Serviceware or fill it in by hand.
        </Notice>
      )}
      {missing.length > 0 && (
        <Notice className="mb-[10px]">No serviceware template yet for: {missing.map(m => `${m.item || '(no item)'} (${m.style})`).join(', ')}.</Notice>
      )}
      {groups.map(g => {
        const head = g.find(b => b.selection_id === null) ?? g[0]
        return (
          <div key={g[0].group} className="mb-[15px]">
            <div className="mb-[6px] flex flex-wrap items-baseline gap-x-[10px]">
              <h4 className="text-[15px]">{head.style}</h4>
              <span className={cx('text-[13px]', head.unit.count === null ? 'text-[#8a6d3b]' : 'text-muted')}>{unitText(head.unit)}</span>
            </div>
            {g.map(b => <BlockView key={`${b.template_id}-${b.selection_id}`} b={b} groupUnit={head.unit} eventGuests={guests} />)}
          </div>
        )
      })}
    </>
  )
}

/** The event's serviceware, one block per Tripleseat serviceware line, each ready to paste into its
 *  Alternate (Long) Description. Lines that no count rule covers keep "(X)" and say why. */
export function ServicewarePanel({ report }: { report: WareReport | null }) {
  if (!report) return null
  const { blocks, missing, guests } = report
  const all = blocks.map(b => `${blockName(b)}\n${b.text}`).join('\n\n')
  return (
    <section aria-label="Serviceware" className="mt-[25px] border-t border-line pt-[15px]">
      <div className="mb-[6px] flex items-center justify-between gap-[10px]">
        <h3 className="text-[18px]">Serviceware</h3>
        {blocks.length > 0 && <CopyButton text={all} label="Copy all" what="serviceware" />}
      </div>
      <p className="mb-[10px] text-[13px] text-muted">
        Counted from the guest count and the rules in <Link to="/settings/serviceware">Settings › Serviceware</Link>.
        Paste each block into the Alternate (Long) Description of the matching serviceware item in Tripleseat.
      </p>
      {guests === 0 && <Notice tone="warning" className="mb-[10px]">This event has no guest count yet, so nothing that depends on it can be counted.</Notice>}
      {blocks.length === 0 && missing.length === 0 && <p className="text-[14px]">Pick a service style for a menu item to see its serviceware.</p>}
      <WareBlocks report={report} />
    </section>
  )
}
