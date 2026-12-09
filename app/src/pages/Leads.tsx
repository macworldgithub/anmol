import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
  faCalendarDays, faFileExcel, faCaretDown, faUser, faRightToBracket, faBagShopping, faBellConcierge, faUtensils,
  faUsers, faTruck,
} from '@fortawesome/free-solid-svg-icons'
import { faEnvelope, faNoteSticky } from '@fortawesome/free-regular-svg-icons'
import { Button, Dropdown, MenuItem, PageHeader } from '../components/ui'
import { CheckList, Chip, FiltersButton, SearchBox, STYLE_FILTERS, Toolbar, ViewDropdown } from '../components/kit'
import { EVENT_STYLE_LABEL, LEADS, OWNERS, type EventStyle } from '../data/seed'

export const STYLE_ICON: Record<EventStyle, IconDefinition> = {
  onpremise: faUtensils, largeparty: faUsers, catering: faBellConcierge, pickup: faBagShopping, dropoff: faTruck,
}

type View = 'open' | 'contacts' | 'bookings' | 'turned' | 'deleted'

export default function Leads() {
  const [view, setView] = useState<View>('open')
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const rows = view === 'open' ? LEADS.filter(l => `${l.first} ${l.last}`.toLowerCase().includes(q.toLowerCase())) : []

  return (
    <div className="pb-[30px]">
      <PageHeader title="Leads" />
      <Toolbar
        left={<>
          <ViewDropdown value={view} onChange={setView} options={[
            { value: 'open', label: 'Not Converted' }, { value: 'contacts', label: 'Converted to Contacts' },
            { value: 'bookings', label: 'Converted to Bookings/Events' }, { value: 'turned', label: 'Turned Down' }, { value: 'deleted', label: 'Deleted' },
          ]} />
          <div className="flex h-[34px] border border-line-input bg-white">
            <span className="flex w-[38px] items-center justify-center border-r border-line-input bg-[#f6f6f6] text-[13px] text-heading"><FontAwesomeIcon icon={faCalendarDays} /></span>
            <input defaultValue="12/1/2026 - 12/8/2026" className="w-[190px] px-3 text-[14px] text-body outline-none" />
          </div>
          <SearchBox value={q} onChange={setQ} />
        </>}
        right={<>
          <Button variant="white" className="border-line"><FontAwesomeIcon icon={faFileExcel} />Export</Button>
          <FiltersButton sections={[
            { title: 'Date Range Field', body: <select className="h-[30px] w-full border border-line-input text-[13px]"><option>Submitted Date</option><option>Event Date</option></select> },
            { title: 'Order By', body: <select className="h-[30px] w-full border border-line-input text-[13px]"><option>Submitted Date (Desc)</option><option>Submitted Date (Asc)</option></select> },
            { title: 'Locations', body: <CheckList items={['Anmol']} /> },
            { title: 'Lead Sources', body: <CheckList items={['Refferal', 'Repeat', 'Walk-in', 'Web Lead', 'Instagram', 'No Lead Source']} /> },
            { title: 'Owners', body: <CheckList items={OWNERS} /> },
            { title: 'Event Style', body: <CheckList items={STYLE_FILTERS} /> },
          ]} />
        </>}
      />
      <div className="px-[14px] pt-[10px]">
        <section className="border-t border-line bg-white p-[15px]">
          {rows.length === 0 && <p className="text-[14px]">No leads found matching the current filter criteria</p>}
          {rows.map((l, i) => (
            <div key={l.id} className={`grid grid-cols-[22%_27%_17%_22%_1fr] border-b border-line px-[18px] py-[8px] ${i % 2 === 0 ? 'bg-[#f9f9f9]' : 'bg-white'}`}>
              <div className="space-y-[1px]">
                <Link to={`/leads/${l.id}`} className="block text-[14px] leading-[20px] font-medium text-heading">{l.first} {l.last}</Link>
                {l.phone && <div className="text-[12px] leading-[17px]">{l.phone}</div>}
                <div className="text-[12px] leading-[17px]">{l.email}</div>
                <div className="flex gap-[3px] pt-[4px]">
                  {l.comments > 0 && <Chip><FontAwesomeIcon icon={faEnvelope} />{l.comments} comment{l.comments > 1 && 's'}</Chip>}
                  {l.notes > 0 && <Chip><FontAwesomeIcon icon={faNoteSticky} />{l.notes} note{l.notes > 1 && 's'}</Chip>}
                </div>
              </div>
              <div className="text-[12px] leading-[17px] text-muted">
                {l.date}{l.start && <> {l.start} — {l.end}</>}
                {l.guests && <div className="mt-[6px]"><FontAwesomeIcon icon={faUser} className="mr-1" />{l.guests} Guests</div>}
              </div>
              <div className="text-[12px] leading-[17px]">
                {l.nature && <div className="mb-[10px]">{l.nature}</div>}
                <FontAwesomeIcon icon={STYLE_ICON[l.style]} className="mr-[4px]" />{EVENT_STYLE_LABEL[l.style]}
              </div>
              <div className="text-[12px] leading-[17px]">
                <div>Submitted {l.submitted}</div>
                <div><FontAwesomeIcon icon={faRightToBracket} className="mr-[4px]" />{l.source}</div>
                <div className="text-muted">{l.owner}</div>
              </div>
              <div className="pt-[2px]">
                <Dropdown align="right" trigger={() => <Button size="sm" className="px-[11px] py-[6px] font-medium">Action<FontAwesomeIcon icon={faCaretDown} className="-ml-[2px]" /></Button>}>
                  <MenuItem onClick={() => nav(`/leads/${l.id}`)}>Convert</MenuItem>
                  <MenuItem onClick={() => nav(`/leads/${l.id}`)}>Comment</MenuItem>
                  <MenuItem>Turn Down</MenuItem>
                  <MenuItem onClick={() => nav(`/leads/${l.id}`)}>Edit</MenuItem>
                </Dropdown>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
