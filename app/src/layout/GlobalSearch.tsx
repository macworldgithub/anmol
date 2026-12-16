// Top-bar search: types ahead across events, bookings, leads, contacts and accounts (GET /search), grouped by kind.
// Enter opens the highlighted (first) result; Escape closes the list.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BRAND } from '../brand'
import { get } from '../api/client'
import { fmtSlash } from '../api/related'

interface Hit { kind: string; id: number; name: string; detail: string; to: string }
const KIND: Record<string, string> = { event: 'Events', booking: 'Bookings', lead: 'Leads', contact: 'Contacts', account: 'Accounts' }
const detailText = (h: Hit) => (/^\d{4}-\d{2}-\d{2}$/.test(h.detail) ? fmtSlash(h.detail) : h.detail)

export function GlobalSearch() {
  const nav = useNavigate()
  const box = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  useEffect(() => {
    const t = q.trim()
    if (t.length < 2) { setHits(null); return }
    let live = true
    const timer = window.setTimeout(() => {
      get<Hit[]>(`/search?q=${encodeURIComponent(t)}`).then(h => { if (live) { setHits(h); setActive(0) } }).catch(() => { if (live) setHits([]) })
    }, 250)
    return () => { live = false; window.clearTimeout(timer) }
  }, [q])
  useEffect(() => {
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', down)
    return () => document.removeEventListener('mousedown', down)
  }, [])
  const go = (h?: Hit) => { if (!h) return; setOpen(false); setQ(''); nav(h.to) }
  const list = hits ?? []
  return (
    <div ref={box} className="relative w-[301px] min-w-[90px] shrink">
      <label className="sr-only" htmlFor="search_input">Search</label>
      <input
        id="search_input"
        role="combobox"
        aria-expanded={open && q.trim().length >= 2}
        aria-controls="search_results"
        autoComplete="off"
        value={q}
        onChange={e => { setQ(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); go(list[active]) }
          else if (e.key === 'Escape') setOpen(false)
          else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, list.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)) }
        }}
        placeholder={`Search ${BRAND.name}`}
        className="h-[30px] w-full rounded-[4px] border border-[#dddfe2] bg-white px-2 text-[14px] text-[#262624] outline-none placeholder:text-[#8a8a8a] focus:border-primary"
      />
      {open && q.trim().length >= 2 && (
        <div id="search_results" role="listbox" className="fixed inset-x-[12px] top-[50px] z-[1100] max-h-[70vh] overflow-y-auto sm:absolute sm:inset-x-auto sm:top-[34px] sm:left-0 sm:w-[420px] rounded-[4px] border border-[#e3e3e3] bg-white py-[4px] shadow-[0_4px_14px_rgba(0,0,0,0.12)]">
          {hits === null ? <p className="px-[12px] py-[8px] text-[13px] text-muted">Searching…</p>
            : list.length === 0 ? <p className="px-[12px] py-[8px] text-[13px] text-muted">No results for “{q.trim()}”</p>
            : Object.keys(KIND).filter(k => list.some(h => h.kind === k)).map(k => (
              <div key={k}>
                <div className="px-[12px] pt-[6px] pb-[2px] text-[11px] font-bold tracking-[0.5px] text-[#777] uppercase">{KIND[k]}</div>
                {list.filter(h => h.kind === k).map(h => {
                  const i = list.indexOf(h)
                  return (
                    <button key={`${h.kind}${h.id}`} role="option" aria-selected={i === active} type="button" onMouseEnter={() => setActive(i)} onClick={() => go(h)}
                      className={`block w-full cursor-pointer px-[12px] py-[5px] text-left text-[14px] ${i === active ? 'bg-[#f5f5f5]' : ''}`}>
                      <span className="text-heading">{h.name || '(no name)'}</span>{detailText(h) && <span className="ml-[8px] text-[12px] text-muted">{detailText(h)}</span>}
                    </button>
                  )
                })}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
