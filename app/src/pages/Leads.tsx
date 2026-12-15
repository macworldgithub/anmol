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
import { CheckList, Chip, FiltersButton, passes, type FilterValues, Pager, SearchBox, STYLE_FILTERS, Toolbar, ViewDropdown, usePaged } from '../components/kit'
import { EVENT_STYLE_LABEL, LEADS, OWNERS, type EventStyle, type Lead } from '../data/seed'
import { post } from '../api/client'
import { refresh, toLead, type ApiLead } from '../api/store'
import { useApi } from '../api/related'
import { LeadActionDialog, type LeadDialog } from './leadActions'

export const STYLE_ICON: Record<EventStyle, IconDefinition> = {
  onpremise: faUtensils, largeparty: faUsers, catering: faBellConcierge, pickup: faBagShopping, dropoff: faTruck,
}

type View = 'open' | 'contacts' | 'bookings' | 'turned' | 'deleted'
const STATUS_OF_VIEW: Record<Exclude<View, 'deleted'>, string> = { open: 'open', contacts: 'converted_contact', bookings: 'converted_booking', turned: 'turned_down' }

export default function Leads() {
  const [view, setView] = useState<View>('open')
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const [f, setF] = useState<FilterValues>({})
  const [asc, setAsc] = useState(false)
  const [dialog, setDialog] = useState<{ lead: Lead; what: LeadDialog } | null>(null)
  const [deleted, reloadDeleted] = useApi<{ results: ApiLead[] }>(view === 'deleted' ? '/leads?view=deleted&per_page=500' : null)
  const source = view === 'deleted' ? (deleted?.results ?? []).map(toLead) : LEADS.filter(l => (l.status ?? 'open') === STATUS_OF_VIEW[view])
  const filtered = source.filter(l => `${l.first} ${l.last}`.toLowerCase().includes(q.trim().toLowerCase()))
    .filter(l => passes(f, 'Lead Sources', l.source || 'No Lead Source') && passes(f, 'Owners', l.owner) && passes(f, 'Event Style', EVENT_STYLE_LABEL[l.style]))
  // the API lists newest submissions first
  const all = asc ? [...filtered].reverse() : filtered
  const sources = [...new Set(LEADS.map(l => l.source || 'No Lead Source'))].sort()
  const pg = usePaged(all, 20)
  const rows = pg.rows
  const restore = (l: Lead) => void post(`/leads/${l.id}/restore`).then(() => { reloadDeleted(); return refresh() })
  const empty = view === 'deleted' && !deleted ? 'Loading…' : 'No leads found matching the current filter criteria'

  return (
    <div className="pb-[30px]">
      <PageHeader tall title="Leads" />
      <Toolbar
        left={<>
          <ViewDropdown value={view} onChange={setView} options={[
            { value: 'open', label: 'Not Converted' }, { value: 'contacts', label: 'Converted to Contacts' },
            { value: 'bookings', label: 'Converted to Bookings/Events' }, { value: 'turned', label: 'Turned Down' }, { value: 'deleted', label: 'Deleted' },
          ]} />
          <div className="flex h-[34px] border border-line-input bg-white">
            <span className="flex w-[38px] items-center justify-center border-r border-line-input bg-[#f6f6f6] text-[13px] text-heading"><FontAwesomeIcon icon={faCalendarDays} /></span>
            <input defaultValue="" className="w-[190px] px-3 text-[14px] text-body outline-none" />
          </div>
          <SearchBox value={q} onChange={setQ} />
        </>}
        right={<>
          <Button variant="white" className="border-line" onClick={() => { window.location.href = '/api/v1/exports/leads.csv' }}><FontAwesomeIcon icon={faFileExcel} />Export</Button>
          <FiltersButton page="leads" onApply={setF} sections={[
            { title: 'Date Range Field', body: <select className="h-[30px] w-full border border-line-input text-[13px]"><option>Submitted Date</option><option>Event Date</option></select> },
            { title: 'Order By', body: <select aria-label="Order By" value={asc ? 'asc' : 'desc'} onChange={e => setAsc(e.target.value === 'asc')} className="h-[30px] w-full border border-line-input text-[13px]"><option value="desc">Submitted Date (Desc)</option><option value="asc">Submitted Date (Asc)</option></select> },
            { title: 'Locations', body: <CheckList items={['Anmol']} /> },
            { title: 'Lead Sources', body: <CheckList items={sources} /> },
            { title: 'Owners', body: <CheckList items={OWNERS} /> },
            { title: 'Event Style', body: <CheckList items={STYLE_FILTERS} /> },
          ]} />
        </>}
      />
      <div className="px-[10px] pt-[10px]">
        <section className="border-t border-line bg-white p-[15px]">
          {rows.length === 0 && <p className="text-[14px]">{empty}</p>}
          {rows.map((l, i) => (
            <div key={l.id} className={`grid grid-cols-[minmax(0,367fr)_minmax(0,456fr)_minmax(0,274fr)_minmax(0,377fr)_minmax(110px,200fr)] border-b border-line px-[8px] py-[7.25px] ${i % 2 === 0 ? 'bg-[#f9f9f9]' : 'bg-white'}`}>
              <div className="space-y-[1px]">
                <Link to={view === 'deleted' ? '#' : `/leads/${l.id}`} className="block text-[14px] leading-[20px] font-medium text-heading">{l.first} {l.last}</Link>
                {l.phone && <div className="text-[12px] leading-[17px]">{l.phone}</div>}
                <div className="text-[12px] leading-[17px]">{l.email}</div>
                <div className="flex gap-[3px] pt-[4px]">
                  {l.comments > 0 && <Chip><FontAwesomeIcon icon={faEnvelope} />{l.comments} comment{l.comments > 1 && 's'}</Chip>}
                  {l.notes > 0 && <Chip><FontAwesomeIcon icon={faNoteSticky} />{l.notes} notes</Chip>}
                </div>
              </div>
              <div className="text-[12px] leading-[17px] text-muted">
                {l.date}{l.start && <> {l.start} — {l.end}</>}
                {l.guests && <div className="mt-[6px]"><FontAwesomeIcon icon={faUser} className="mr-1" />{l.guests} Guests</div>}
              </div>
              <div className="text-[12px] leading-[17px]">
                {l.nature && <div className="mb-[10px] max-w-[250px] truncate">{l.nature}</div>}
                <FontAwesomeIcon icon={STYLE_ICON[l.style]} className="mr-[4px]" />{EVENT_STYLE_LABEL[l.style]}
              </div>
              <div className="text-[12px] leading-[17px]">
                <div>Submitted {l.submitted}</div>
                <div><FontAwesomeIcon icon={faRightToBracket} className="mr-[4px]" />{l.source}</div>
                <div className="text-muted">{l.owner}</div>
              </div>
              <div className="pt-[2px]">
                <Dropdown align="right" trigger={() => <Button size="sm" className="px-[8px] py-[6px] font-medium">Action<FontAwesomeIcon icon={faCaretDown} className="-ml-[2px]" /></Button>}>
                  {view === 'open' && <MenuItem onClick={() => setDialog({ lead: l, what: 'convert' })}>Convert</MenuItem>}
                  {view !== 'deleted' && <MenuItem onClick={() => nav(`/leads/${l.id}`)}>Comment</MenuItem>}
                  {view === 'open' && <MenuItem onClick={() => setDialog({ lead: l, what: 'turn_down' })}>Turn Down</MenuItem>}
                  {(view === 'turned' || view === 'deleted') && <MenuItem onClick={() => restore(l)}>Restore</MenuItem>}
                  {view !== 'deleted' && <MenuItem onClick={() => nav(`/leads/${l.id}/edit`)}>Edit</MenuItem>}
                </Dropdown>
              </div>
            </div>
          ))}
          <Pager page={pg.page} pages={pg.pages} onChange={pg.setPage} />
        </section>
      </div>
      {dialog && <LeadActionDialog lead={dialog.lead} what={dialog.what} onClose={() => setDialog(null)} />}
    </div>
  )
}
