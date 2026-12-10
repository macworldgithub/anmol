import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCalendarDays, faCheck } from '@fortawesome/free-solid-svg-icons'
import { Button, PageHeader } from '../components/ui'
import { CheckList, FiltersButton, SearchBox, STYLE_FILTERS, Toolbar, ViewDropdown } from '../components/kit'
import { OWNERS, TASKS } from '../data/seed'

function TaskPanel({ title, action }: { title: string; action?: boolean }) {
  return (
    <section className="border-t border-line bg-white">
      <header className="flex h-[45px] items-center justify-between border-b border-line px-[15px]">
        <h3 className="text-[16px] leading-[17.6px]">{title}</h3>
        {action && <Button size="sm" className="px-[10px] py-[4px]"><FontAwesomeIcon icon={faCheck} />Add Task</Button>}
      </header>
      <p className="px-[10px] py-[15px] text-[14px]">{TASKS.length ? '' : 'No Tasks'}</p>
    </section>
  )
}

export default function Tasks() {
  const [view, setView] = useState('both')
  const [q, setQ] = useState('')
  return (
    <div className="pb-[30px]">
      <PageHeader tall title="Tasks" />
      <Toolbar
        left={<>
          <ViewDropdown value={view} onChange={setView} options={[
            { value: 'both', label: 'Outstanding & Overdue' }, { value: 'out', label: 'Outstanding Tasks' }, { value: 'over', label: 'Overdue Tasks' },
            { value: 'done', label: 'Complete Tasks' }, { value: 'del', label: 'Deleted Tasks' },
          ]} />
          <div className="flex h-[34px] border border-line-input bg-white">
            <span className="flex w-[38px] items-center justify-center border-r border-line-input bg-[#f6f6f6] text-[13px] text-heading"><FontAwesomeIcon icon={faCalendarDays} /></span>
            <input className="w-[190px] px-3 text-[14px] text-body outline-none" />
          </div>
          <SearchBox value={q} onChange={setQ} />
        </>}
        right={<FiltersButton sections={[
          { title: 'Assigned to', body: <select className="h-[30px] w-full border border-line-input text-[13px]"><option>Me</option>{OWNERS.map(o => <option key={o}>{o}</option>)}</select> },
          { title: 'Group by', body: <select className="h-[30px] w-full border border-line-input text-[13px]"><option>No Grouping</option><option>Priority</option></select> },
          { title: 'Event Type', body: <CheckList items={['Wedding Reception', 'Fundraising Event', 'Religious Gathering', 'Birthday/Aqeeqa', 'Valima Reception', 'Mehndi/Dholki', 'Private Event', 'Bridal/Baby Shower', 'Social Event', 'Iftar Party']} /> },
          { title: 'Event Style', body: <CheckList items={STYLE_FILTERS} /> },
        ]} />}
      />
      <div className="grid grid-cols-2 gap-[30px] px-[15px] pt-[10px]">
        <TaskPanel title="Outstanding Tasks" action />
        <TaskPanel title="Overdue Tasks" />
      </div>
    </div>
  )
}
