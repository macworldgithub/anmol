import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faFileExcel, faDownload, faXmark } from '@fortawesome/free-solid-svg-icons'
import { Button, PageHeader } from '../components/ui'
import { EmptyGrid, EventsTable, FiltersButton, type FilterValues, ListPanel, SearchBox, Pager, Toolbar, ViewDropdown, usePaged } from '../components/kit'
import { EVENTS, daysFromToday } from '../data/seed'
import { downloadEventDocuments, exportEventsCsv } from './eventExports'
import { ORDER, eventFilterSections, matches, picked } from './eventFilters'

type View = 'upcoming' | 'all' | 'range'

/** '6:30 pm' -> minutes after midnight (blank sorts first). */
const minutes = (t: string) => { const m = /(\d+):(\d+)\s*([ap]m)/i.exec(t); return m ? (+m[1] % 12) * 60 + +m[2] + (m[3].toLowerCase() === 'pm' ? 720 : 0) : -1 }

const dateBox = 'h-[34px] rounded-[1px] border border-line-input bg-white px-[8px] text-[14px] text-body outline-none focus:border-primary'

export default function Events() {
  const nav = useNavigate()
  const [view, setView] = useState<View>('upcoming')
  const [q, setQ] = useState('')
  const [f, setF] = useState<FilterValues>({})
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [docs, setDocs] = useState<null | { done: number; busy: boolean }>(null)
  const least = picked(f, 'Order by')[0] === ORDER[1]
  const rows = EVENTS
    .filter(e => e.name.toLowerCase().includes(q.trim().toLowerCase()))
    .filter(e => matches(e, f))
    .filter(e => view !== 'upcoming' || daysFromToday(e.date) >= 0)
    .filter(e => view !== 'range' || ((!from || e.date >= from) && (!to || e.date <= to)))
    .sort((a, b) => (least ? -1 : 1) * (a.date.localeCompare(b.date) || minutes(a.start) - minutes(b.start)))
  const today = rows.filter(e => daysFromToday(e.date) === 0)
  const next7 = rows.filter(e => { const d = daysFromToday(e.date); return d > 0 && d <= 7 })
  const laterAll = rows.filter(e => daysFromToday(e.date) > 7)
  // Past events: the most recent first (or the oldest first with "Least Recent Events First").
  const pastAll = rows.filter(e => daysFromToday(e.date) < 0).reverse()
  const pg = usePaged(laterAll, 12)
  const pastPg = usePaged(pastAll, 12)
  const later = pg.rows
  const empty = <EmptyGrid>No Events found matching the current filter criteria</EmptyGrid>
  const DOC_LIMIT = 60

  return (
    <div className="pb-[30px]">
      <PageHeader tall title="Events" />
      <Toolbar
        left={<>
          <ViewDropdown value={view} onChange={setView} options={[{ value: 'upcoming', label: 'Upcoming Events' }, { value: 'all', label: 'All Events' }, { value: 'range', label: 'Events by Date Range' }]} />
          {view === 'range' && <>
            <input type="date" aria-label="From date" value={from} onChange={e => setFrom(e.target.value)} className={dateBox} />
            <span className="text-[14px]">to</span>
            <input type="date" aria-label="To date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} className={dateBox} />
          </>}
          <SearchBox value={q} onChange={setQ} />
        </>}
        right={<>
          <Button onClick={() => nav('/events/new')}><FontAwesomeIcon icon={faPlus} />New Event</Button>
          <FiltersButton sections={eventFilterSections()} page="events" onApply={setF} />
        </>}
      />
      <div className="space-y-[25px] px-[14px] pt-[10px]">
        <ListPanel title="Today's Events">
          {today.length ? <EventsTable rows={today} /> : empty}
        </ListPanel>
        <ListPanel className="pb-[24px]" title="Events in the Next 7 Days">
          {next7.length ? <EventsTable rows={next7} className="mt-[5px]" /> : empty}
        </ListPanel>
        <ListPanel title="Events more than 7 Days out">
          {later.length ? <><EventsTable rows={later} className="mt-[5px]" /><Pager page={pg.page} pages={pg.pages} onChange={pg.setPage} /></> : empty}
        </ListPanel>
        {view !== 'upcoming' && (
          <ListPanel title="Past Events">
            {pastAll.length ? <><EventsTable rows={pastPg.rows} className="mt-[5px]" /><Pager page={pastPg.page} pages={pastPg.pages} onChange={pastPg.setPage} /></> : empty}
          </ListPanel>
        )}
      </div>
      <div className="flex justify-end gap-[10px] px-[14px] pt-[23px] pb-[11px]">
        <Button variant="white" onClick={() => setDocs({ done: 0, busy: false })} disabled={!rows.length}><FontAwesomeIcon icon={faDownload} />Download Documents</Button>
        <Button variant="white" onClick={() => exportEventsCsv(rows)} disabled={!rows.length}><FontAwesomeIcon icon={faFileExcel} />Export</Button>
      </div>
      {docs && (
        <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-black/30 px-[12px] pt-[min(120px,12vh)] pb-[20px]" onClick={() => !docs.busy && setDocs(null)}>
          <div role="dialog" aria-label="Download Documents" onClick={e => e.stopPropagation()} className="w-[480px] max-w-full rounded-[3px] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.25)]">
            <header className="flex items-center justify-between border-b border-line px-[15px] py-[12px]">
              <h2 className="text-[18px] leading-[22px]">Download Documents</h2>
              <button aria-label="Close" disabled={docs.busy} onClick={() => setDocs(null)} className="cursor-pointer text-[16px] text-icon"><FontAwesomeIcon icon={faXmark} /></button>
            </header>
            <div className="space-y-[8px] px-[15px] py-[14px] text-[14px]">
              <p>An <b>Event Order</b> for each of the <b>{Math.min(rows.length, DOC_LIMIT)}</b> events in this list: details, Style of Service, timing and the menu with the calculated amounts.</p>
              {rows.length > DOC_LIMIT && <p className="text-[#8a6d3b]">Only the first {DOC_LIMIT} of {rows.length} events are included. Use the filters or a date range to pick the rest.</p>}
              <p className="text-muted">It opens in a new tab with the Print dialog; choose "Save as PDF" to keep a file.</p>
              {docs.busy && <p role="status">Preparing {docs.done} of {Math.min(rows.length, DOC_LIMIT)}…</p>}
            </div>
            <footer className="flex justify-end gap-[8px] border-t border-line p-[12px]">
              <Button variant="white" disabled={docs.busy} onClick={() => setDocs(null)}>Cancel</Button>
              <Button disabled={docs.busy} onClick={() => {
                setDocs({ done: 0, busy: true })
                void downloadEventDocuments(rows.slice(0, DOC_LIMIT), done => setDocs({ done, busy: true })).finally(() => setDocs(null))
              }}><FontAwesomeIcon icon={faDownload} />Download</Button>
            </footer>
          </div>
        </div>
      )}
    </div>
  )
}
