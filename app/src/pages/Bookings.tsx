import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faRectangleList } from '@fortawesome/free-solid-svg-icons'
import { Button, PageHeader, StatusLetter, STATUS_COLOR } from '../components/ui'
import { EmptyGrid, FiltersButton, ListPanel, SearchBox, Toolbar, ViewDropdown, thCls, cx } from '../components/kit'
import { BOOKINGS, EVENTS, LOCATION, daysFromToday, longDate, money, shortDate, type Booking } from '../data/seed'
import { eventFilterSections } from './Events'

function BookingsTable({ rows }: { rows: Booking[] }) {
  return (
    <table className="mt-[5px] w-full border-collapse">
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
            <tr key={b.id} className="border-b border-line align-top">
              <td className="py-[16px] pr-2 pl-[20px]">
                <div className="flex items-center gap-[12px]">
                  <StatusLetter status={b.status} />
                  <Link to={`/bookings/${b.id}`} className="text-[16px] leading-[17.6px] font-medium text-primary">{b.name}</Link>
                </div>
                {(evs.length ? evs : [null]).map((e, i) => (
                  <div key={i} className="mt-[24px] ml-[40px] flex items-center gap-[10px] text-[12px] leading-[18px]">
                    <FontAwesomeIcon icon={faRectangleList} className="text-primary" />
                    {e ? <>
                      <Link to={`/events/${e.id}`} className="-ml-[3px] text-primary">{e.name}</Link>
                      <span className="text-[10px] font-bold" style={{ color: STATUS_COLOR[e.status] }}>{e.status[0].toUpperCase()}</span>
                      <span className="text-muted">{e.guests !== undefined && `${e.guests} exp. guests | `}{money(e.actual)} Actual</span>
                    </> : <span className="text-muted">No events</span>}
                  </div>
                ))}
              </td>
              <td className="px-[20px] py-[16px]">
                <h4 className="text-[14px] leading-[15.4px]">{longDate(b.date)}</h4>
                {evs.map(e => (
                  <h5 key={e.id} className="mt-[24px] text-[12px] leading-[13.2px] font-medium text-heading">
                    {shortDate(e.date).replace(' 0', ' ')} <span className="text-[9px] font-normal">{e.start.replace(' ', ' ')}{e.end && ` — ${e.end}`}</span>
                  </h5>
                ))}
              </td>
              <td className="px-[6px] py-[16px]">
                <h4 className="text-[14px] leading-[15.4px]">{LOCATION}</h4>
                {evs.map(e => <div key={e.id} className="mt-[24px] text-[12px] leading-[13.2px] text-heading">{e.room}</div>)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default function Bookings() {
  const [view, setView] = useState<'upcoming' | 'all' | 'range'>('upcoming')
  const [q, setQ] = useState('')
  const rows = BOOKINGS
    .filter(b => b.name.toLowerCase().includes(q.toLowerCase()))
    .filter(b => view !== 'upcoming' || daysFromToday(b.date) >= 0)
    .sort((a, b) => b.date.localeCompare(a.date))
  const today = rows.filter(b => daysFromToday(b.date) === 0)
  const next7 = rows.filter(b => { const d = daysFromToday(b.date); return d > 0 && d <= 7 })
  const later = rows.filter(b => daysFromToday(b.date) > 7).reverse()
  const empty = <EmptyGrid>No Bookings found matching the current filter criteria</EmptyGrid>

  return (
    <div className="pb-[30px]">
      <PageHeader title="Bookings" />
      <Toolbar
        left={<>
          <ViewDropdown value={view} onChange={setView} options={[{ value: 'upcoming', label: 'Upcoming Bookings' }, { value: 'all', label: 'All Bookings' }, { value: 'range', label: 'Bookings by Date Range' }]} />
          <SearchBox value={q} onChange={setQ} />
        </>}
        right={<>
          <Button><FontAwesomeIcon icon={faPlus} />New Booking</Button>
          <FiltersButton sections={eventFilterSections} />
        </>}
      />
      <div className="space-y-[25px] px-[14px] pt-[10px]">
        <ListPanel title="Today's Bookings">{today.length ? <BookingsTable rows={today} /> : empty}</ListPanel>
        <ListPanel title="Bookings in the Next 7 Days">{next7.length ? <BookingsTable rows={next7} /> : empty}</ListPanel>
        <ListPanel title="Bookings more than 7 Days out">{later.length ? <BookingsTable rows={later} /> : empty}</ListPanel>
      </div>
      <div className="flex justify-end px-[14px] pt-[20px]">
        <Button variant="white" className="border-line">Download Master Documents</Button>
      </div>
    </div>
  )
}
