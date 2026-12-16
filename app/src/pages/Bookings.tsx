import { useState } from 'react'
import { Link } from 'react-router-dom'
import { faFileLines } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faDownload } from '@fortawesome/free-solid-svg-icons'
import { Button, PageHeader, StatusLetter, STATUS_COLOR } from '../components/ui'
import { EmptyGrid, FiltersButton, passes, type FilterValues, ListPanel, Pager, SearchBox, Toolbar, ViewDropdown, thCls, cx, usePaged } from '../components/kit'
import { BOOKINGS, EVENTS, LOCATION, daysFromToday, longDate, money, shortDate, type Booking } from '../data/seed'
import { baseEventFilterSections } from './eventFilters'

function BookingsTable({ rows }: { rows: Booking[] }) {
  return (
    <div className="overflow-x-auto"><table className="mt-[5px] w-full min-w-[560px] border-collapse">
      <thead>
        <tr>
          <th className={cx(thCls, 'w-[40%] pl-[24px]')}>Name</th>
          <th className={cx(thCls, 'w-[30%]')}>When</th>
          <th className={thCls}>Where</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(b => {
          const evs = EVENTS.filter(e => e.bookingId === b.id)
          return (
            <tr key={b.id} className="h-[91px] border-b border-line align-top last:border-b-0">
              <td className="pt-[16px] pb-[14px] pr-2 pl-[20px]">
                <div className="flex items-center gap-[18px]">
                  <StatusLetter status={b.status} />
                  <Link to={`/bookings/${b.id}`} className="text-[16px] leading-[17.6px] font-medium text-primary">{b.name}</Link>
                </div>
                {(evs.length ? evs : [null]).map((e, i) => (
                  <div key={i} className="mt-[22px] ml-[40px] flex items-center gap-[10px] text-[12px] leading-[18px]">
                    <FontAwesomeIcon icon={faFileLines} className="text-primary" />
                    {e ? <>
                      <Link to={`/events/${e.id}`} className="-ml-[3px] text-primary">{e.name}</Link>
                      <span className="text-[10px] font-bold" style={{ color: STATUS_COLOR[e.status] }}>{e.status[0].toUpperCase()}</span>
                      <span className="text-muted">{e.guests !== undefined && `${e.guests} exp. guests | `}{money(e.actual)} Actual</span>
                    </> : <span className="text-muted">No events</span>}
                  </div>
                ))}
              </td>
              <td className="px-[20px] pt-[16px] pb-[14px]">
                <h4 className="text-[14px] leading-[15.4px]">{longDate(b.date)}</h4>
                {evs.map(e => (
                  <h5 key={e.id} className="mt-[22px] text-[12px] leading-[13.2px] font-medium text-heading">
                    {shortDate(e.date).replace(' 0', ' ')} <span className="text-[9px] font-normal">{e.start.replace(' ', ' ')}{e.end && ` — ${e.end}`}</span>
                  </h5>
                ))}
              </td>
              <td className="px-[6px] pt-[16px] pb-[14px]">
                <h4 className="text-[14px] leading-[15.4px]">{LOCATION}</h4>
                {evs.map(e => <div key={e.id} className="mt-[22px] text-[12px] leading-[13.2px] text-heading">{e.room}</div>)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table></div>
  )
}

export default function Bookings() {
  const [view, setView] = useState<'upcoming' | 'all' | 'range'>('upcoming')
  const [q, setQ] = useState('')
  const [f, setF] = useState<FilterValues>({})
  const rows = BOOKINGS
    .filter(b => b.name.toLowerCase().includes(q.toLowerCase()))
    .filter(b => passes(f, 'Status', b.status) && passes(f, 'Owners', b.owner))
    .filter(b => view !== 'upcoming' || daysFromToday(b.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id) // soonest first, like the Events list
  const today = rows.filter(b => daysFromToday(b.date) === 0)
  const next7 = rows.filter(b => { const d = daysFromToday(b.date); return d > 0 && d <= 7 })
  const laterAll = rows.filter(b => daysFromToday(b.date) > 7)
  const pg = usePaged(laterAll, 12)
  const later = pg.rows
  const empty = <EmptyGrid>No Bookings found matching the current filter criteria</EmptyGrid>

  return (
    <div className="pb-[30px]">
      <PageHeader tall title="Bookings" />
      <Toolbar
        left={<>
          <ViewDropdown value={view} onChange={setView} options={[{ value: 'upcoming', label: 'Upcoming Bookings' }, { value: 'all', label: 'All Bookings' }, { value: 'range', label: 'Bookings by Date Range' }]} />
          <SearchBox value={q} onChange={setQ} />
        </>}
        right={<>
          <Button><FontAwesomeIcon icon={faPlus} />New Booking</Button>
          <FiltersButton sections={baseEventFilterSections()} page="bookings" onApply={setF} />
        </>}
      />
      <div className="space-y-[25px] px-[14px] pt-[10px]">
        <ListPanel title="Today's Bookings">{today.length ? <BookingsTable rows={today} /> : empty}</ListPanel>
        <ListPanel className="pb-[25px]" title="Bookings in the Next 7 Days">{next7.length ? <BookingsTable rows={next7} /> : empty}</ListPanel>
        <ListPanel title="Bookings more than 7 Days out">{later.length ? <><BookingsTable rows={later} /><Pager page={pg.page} pages={pg.pages} onChange={pg.setPage} /></> : empty}</ListPanel>
      </div>
      <div className="flex justify-end px-[14px] pt-[23px] pb-[11px]">
        <Button variant="white" className="border-line"><FontAwesomeIcon icon={faDownload} />Download Master Documents</Button>
      </div>
    </div>
  )
}
