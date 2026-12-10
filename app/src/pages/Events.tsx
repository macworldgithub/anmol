import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faFileExcel, faDownload } from '@fortawesome/free-solid-svg-icons'
import { Button, PageHeader } from '../components/ui'
import {
  CheckList, EmptyGrid, EventsTable, FiltersButton, passes, type FilterValues, ListPanel, SearchBox, STYLE_FILTERS, StatusPill, Pager, Toolbar, ViewDropdown, usePaged,
} from '../components/kit'
import { EVENTS, OWNERS, STATUSES, daysFromToday, EVENT_STYLE_LABEL } from '../data/seed'

type View = 'upcoming' | 'all' | 'range'

export const eventFilterSections = [
  { title: 'Status', body: <CheckList items={STATUSES.map(s => ({ key: s, label: <StatusPill status={s} /> }))} /> },
  { title: 'Event Style', body: <CheckList items={STYLE_FILTERS} /> },
  { title: 'Owners', body: <CheckList items={OWNERS} /> },
  { title: 'Locations & Rooms', body: <CheckList items={['Anmol', 'Banquets', 'Clubs', 'Dining Room (Food Tastings)', 'Drop-Off', 'Hotel', 'In House', 'Pick-Up']} /> },
  { title: 'Advanced Filters', body: <a href="#" className="text-[13px]">Show</a> },
  { title: 'Custom Fields', body: <a href="#" className="text-[13px]">Click to modify</a> },
]

export default function Events() {
  const nav = useNavigate()
  const [view, setView] = useState<View>('upcoming')
  const [q, setQ] = useState('')
  const [f, setF] = useState<FilterValues>({})
  const rows = EVENTS
    .filter(e => e.name.toLowerCase().includes(q.toLowerCase()))
    .filter(e => passes(f, 'Status', e.status) && passes(f, 'Event Style', EVENT_STYLE_LABEL[e.style]) && passes(f, 'Owners', e.owner) && passes(f, 'Locations & Rooms', e.room))
    .filter(e => view !== 'upcoming' || daysFromToday(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  const today = rows.filter(e => daysFromToday(e.date) === 0)
  const next7 = rows.filter(e => { const d = daysFromToday(e.date); return d > 0 && d <= 7 })
  const laterAll = rows.filter(e => daysFromToday(e.date) > 7)
  const pg = usePaged(laterAll, 12)
  const later = pg.rows

  return (
    <div className="pb-[30px]">
      <PageHeader tall title="Events" />
      <Toolbar
        left={<>
          <ViewDropdown value={view} onChange={setView} options={[{ value: 'upcoming', label: 'Upcoming Events' }, { value: 'all', label: 'All Events' }, { value: 'range', label: 'Events by Date Range' }]} />
          <SearchBox value={q} onChange={setQ} />
        </>}
        right={<>
          <Button onClick={() => nav('/events/new')}><FontAwesomeIcon icon={faPlus} />New Event</Button>
          <FiltersButton sections={eventFilterSections} page="events" onApply={setF} />
        </>}
      />
      <div className="space-y-[25px] px-[14px] pt-[10px]">
        <ListPanel title="Today's Events">
          {today.length ? <EventsTable rows={today} /> : <EmptyGrid>No Events found matching the current filter criteria</EmptyGrid>}
        </ListPanel>
        <ListPanel className="pb-[24px]" title="Events in the Next 7 Days">
          {next7.length ? <EventsTable rows={next7} className="mt-[5px]" /> : <EmptyGrid>No Events found matching the current filter criteria</EmptyGrid>}
        </ListPanel>
        <ListPanel title="Events more than 7 Days out">
          {later.length ? <><EventsTable rows={later} className="mt-[5px]" /><Pager page={pg.page} pages={pg.pages} onChange={pg.setPage} /></> : <EmptyGrid>No Events found matching the current filter criteria</EmptyGrid>}
        </ListPanel>
      </div>
      <div className="flex justify-end gap-[10px] px-[14px] pt-[23px] pb-[11px]">
        <Button variant="white"><FontAwesomeIcon icon={faDownload} />Download Documents</Button>
        <Button variant="white"><FontAwesomeIcon icon={faFileExcel} />Export</Button>
      </div>
    </div>
  )
}
