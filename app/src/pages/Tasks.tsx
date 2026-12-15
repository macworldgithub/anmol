import { useCallback, useEffect, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCalendarDays, faCheck, faEllipsis } from '@fortawesome/free-solid-svg-icons'
import { Button, Dropdown, MenuItem, PageHeader } from '../components/ui'
import {
  CheckList, FilterSelect, FiltersButton, Pager, SearchBox, STYLE_FILTERS, Toolbar, ViewDropdown, cx, passes, usePaged, type FilterValues,
} from '../components/kit'
import { ApiError, del, get, post, put } from '../api/client'
import { fmtSlash } from '../api/related'
import { fmt12, lookups, me, refresh, userId } from '../api/store'
import { EVENTS, EVENT_STYLE_LABEL } from '../data/seed'

/* ---------------- API shapes (GET /tasks) ---------------- */
type Priority = 'High' | 'Medium' | 'Low'
type SubjectType = 'event' | 'lead' | 'booking' | 'contact' | 'account'
interface ApiTask {
  id: number; body: string; due_date: string | null; due_time: string | null; priority: Priority; assigned_to: number | null; task_type: string
  subject_type: SubjectType | null; subject_id: number | null; completed_at: string | null; deleted_at: string | null; created_at: string
  assignee: { id: number; name: string } | null; subject: { id: number; name: string } | null; overdue: boolean
}
interface TaskPage { results: ApiTask[]; total: number; page: number; per_page: number; total_pages: number }

type View = 'both' | 'out' | 'over' | 'done' | 'del'
const VIEWS: { value: View; label: string }[] = [
  { value: 'both', label: 'Outstanding & Overdue' }, { value: 'out', label: 'Outstanding Tasks' }, { value: 'over', label: 'Overdue Tasks' },
  { value: 'done', label: 'Complete Tasks' }, { value: 'del', label: 'Deleted Tasks' },
]
const API_VIEW: Record<Exclude<View, 'both'>, string> = { out: 'outstanding', over: 'overdue', done: 'complete', del: 'deleted' }
const PRIORITIES: Priority[] = ['High', 'Medium', 'Low']
const SUBJECT_PATH: Record<SubjectType, string> = { event: 'events', lead: 'leads', booking: 'bookings', contact: 'contacts', account: 'accounts' }
/** Shown when the venue has no Event Type picklist yet. */
const EVENT_TYPES = ['Wedding Reception', 'Fundraising Event', 'Religious Gathering', 'Birthday/Aqeeqa', 'Valima Reception', 'Mehndi/Dholki', 'Private Event', 'Bridal/Baby Shower', 'Social Event', 'Iftar Party']
const PAGE_SIZE = 25
const FIELD_LABEL: Record<string, string> = { body: 'Task', due_date: 'Due Date', due_time: 'Due Time', priority: 'Priority', assigned_to: 'Assigned To' }
const areaCls = 'w-full rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] py-[6px] text-[14px] text-body outline-none focus:border-primary'
const errText = (e: unknown) => e instanceof Error ? e.message : String(e)

/** The drawer's Event Type / Event Style sections apply to tasks about an event (other tasks always pass). */
function drawerPasses(t: ApiTask, f: FilterValues) {
  const ev = t.subject_type === 'event' ? EVENTS.find(e => e.id === t.subject_id) : undefined
  return passes(f, 'Event Type', ev?.eventType || t.task_type) && (!ev || passes(f, 'Event Style', EVENT_STYLE_LABEL[ev.style]))
}

/** Loads one task list; `tick` reloads it. Keeps the last list while a new one loads (no "No Tasks" flash). */
function useTaskList(path: string, tick: number) {
  const [res, setRes] = useState<{ data: TaskPage | null; err: string }>({ data: null, err: '' })
  useEffect(() => {
    let live = true
    get<TaskPage>(path).then(
      d => { if (live) setRes({ data: d, err: '' }) },
      (e: unknown) => { if (live) setRes(r => ({ data: r.data, err: errText(e) })) },
    )
    return () => { live = false }
  }, [path, tick])
  return res
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="mb-[8px] block text-[13px] font-bold text-heading">{label}
      {children}
      {error && <span role="alert" className="mt-[2px] block text-[12px] font-normal text-[#a94442]">{label} {error}</span>}
    </label>
  )
}

/** Inline add / edit form (opens at the top of the panel, or in place of the row being edited). */
function TaskForm({ task, onSaved, onClose }: { task?: ApiTask; onSaved: () => void; onClose: () => void }) {
  const self = me
  const [v, setV] = useState(() => ({
    body: task?.body ?? '', due_date: task?.due_date ?? '', due_time: task?.due_time ?? '', priority: task?.priority ?? 'Medium',
    assigned_to: task ? String(task.assigned_to ?? '') : String(self?.id ?? ''),
  }))
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof v) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV(d => ({ ...d, [k]: e.target.value }))
  const users = lookups.users.map(u => ({ id: u.id, name: u.name }))
  if (task?.assigned_to && !users.some(u => u.id === task.assigned_to)) users.push({ id: task.assigned_to, name: task.assignee?.name ?? `User #${task.assigned_to}` })
  if (!task && self && !users.some(u => u.id === self.id)) users.unshift({ id: self.id, name: self.name })
  const submit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    // Editing keeps what the form doesn't show (the record the task is about, its type).
    const body = {
      body: v.body, due_date: v.due_date || null, due_time: v.due_time ? v.due_time.slice(0, 5) : null, priority: v.priority, assigned_to: v.assigned_to ? Number(v.assigned_to) : null,
      task_type: task?.task_type ?? '', subject_type: task?.subject_type ?? null, subject_id: task?.subject_id ?? null,
    }
    setBusy(true); setErr(''); setFieldErrs({})
    try {
      if (task) await put(`/tasks/${task.id}`, body)
      else await post('/tasks', body)
      onSaved(); onClose()
    } catch (x) {
      if (x instanceof ApiError && Object.keys(x.fields).length) {
        setFieldErrs(x.fields)
        const other = Object.entries(x.fields).filter(([k]) => !(k in FIELD_LABEL))
        if (other.length) setErr(other.map(([k, m]) => `${k.replace(/_/g, ' ')} ${m}`).join('; '))
      } else setErr(errText(x))
    } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="mb-[15px] border border-line bg-[#f9f9f9] p-[10px]" aria-label={task ? 'Edit task' : 'New task'}>
      {err && <p role="alert" className="mb-[8px] text-[13px] text-[#a94442]">{err}</p>}
      <Field label="Task" error={fieldErrs.body}>
        <textarea name="body" rows={3} required value={v.body} onChange={set('body')} className={cx(areaCls, 'mt-[3px] block font-normal')} autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-x-[10px]">
        <Field label="Due Date" error={fieldErrs.due_date}>
          <input name="due_date" type="date" value={v.due_date} onChange={set('due_date')} className={cx(areaCls, 'mt-[3px] block h-[34px] font-normal')} />
        </Field>
        <Field label="Due Time" error={fieldErrs.due_time}>
          <input name="due_time" type="time" value={v.due_time} onChange={set('due_time')} className={cx(areaCls, 'mt-[3px] block h-[34px] font-normal')} />
        </Field>
        <Field label="Priority" error={fieldErrs.priority}>
          <select name="priority" value={v.priority} onChange={set('priority')} className={cx(areaCls, 'mt-[3px] block h-[34px] font-normal')}>
            {['Medium', 'High', 'Low'].map(p => <option key={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Assigned To" error={fieldErrs.assigned_to}>
          <select name="assigned_to" value={v.assigned_to} onChange={set('assigned_to')} className={cx(areaCls, 'mt-[3px] block h-[34px] font-normal')}>
            {!v.assigned_to && <option value="">Unassigned</option>}
            {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
      </div>
      <div className="flex gap-[5px]">
        <Button size="sm" type="submit" disabled={busy}>Save</Button>
        <Button size="sm" variant="white" className="border-line" type="button" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  )
}

function TaskRow({ t, busy, onToggle, onEdit, onDelete }: { t: ApiTask; busy: boolean; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const done = !!t.completed_at
  const deleted = !!t.deleted_at
  const due = [fmtSlash(t.due_date), fmt12(t.due_time)].filter(Boolean).join(' ')
  return (
    <div className="flex items-start gap-[10px] border-b border-line px-[15px] py-[8px] text-[14px]">
      <input type="checkbox" aria-label={done ? 'Reopen task' : 'Complete task'} className="mt-[4px] accent-primary" checked={done} disabled={deleted || busy} onChange={onToggle} />
      <div className="min-w-0 flex-1">
        <span className={cx('break-words whitespace-pre-line', done && 'text-muted line-through')}>{t.body}</span>
        {t.subject && t.subject_type && t.subject_id !== null && (
          <Link to={`/${SUBJECT_PATH[t.subject_type]}/${t.subject_id}`} className="block text-[12px]">{t.subject.name}</Link>
        )}
      </div>
      <div className="w-[110px] shrink-0 text-right text-[12px] leading-[18px]">
        {due && <span className={cx('block', t.overdue ? 'text-[#ed5565]' : 'text-muted')}>{due}</span>}
        <span className="block text-muted">{t.priority} priority</span>
      </div>
      <span className="w-[110px] shrink-0 truncate text-[12px] leading-[18px]" title={t.assignee?.name}>{t.assignee?.name}</span>
      <span className="w-[24px] shrink-0">
        {!deleted && (
          <Dropdown align="right" menuClassName="min-w-[110px]" trigger={() => (
            <button type="button" aria-label="Task actions" className="cursor-pointer rounded-[3px] px-[5px] text-[13px] text-muted hover:bg-[#f4f4f4]"><FontAwesomeIcon icon={faEllipsis} /></button>
          )}>
            <MenuItem onClick={onEdit}>Edit</MenuItem>
            <MenuItem onClick={onDelete} className="text-[#a94442]">Delete</MenuItem>
          </Dropdown>
        )}
      </span>
    </div>
  )
}

function TaskPanel({ title, path, tick, canAdd, grouped, filters, onChanged }: {
  title: string; path: string; tick: number; canAdd?: boolean; grouped: boolean; filters: FilterValues; onChanged: () => void
}) {
  const { data, err: loadErr } = useTaskList(path, tick)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const rows = (data?.results ?? []).filter(t => drawerPasses(t, filters))
  // Grouping keeps the due-date order inside each priority (the sort is stable).
  const ordered = grouped ? [...rows].sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority)) : rows
  const paged = usePaged(ordered, PAGE_SIZE)
  const { setPage } = paged
  useEffect(() => { setPage(1) }, [path, setPage])
  const groups = grouped
    ? PRIORITIES.map(p => ({ key: p, items: paged.rows.filter(t => t.priority === p) })).filter(g => g.items.length)
    : [{ key: '', items: paged.rows }]
  const act = async (id: number, fn: () => Promise<unknown>) => {
    setBusy(id); setErr('')
    try { await fn(); onChanged() } catch (e) { setErr(errText(e)) } finally { setBusy(null) }
  }
  const row = (t: ApiTask) => editing === t.id
    ? <div key={t.id} className="border-b border-line px-[15px] pt-[10px]"><TaskForm task={t} onSaved={onChanged} onClose={() => setEditing(null)} /></div>
    : <TaskRow key={t.id} t={t} busy={busy === t.id}
        onToggle={() => void act(t.id, () => post(`/tasks/${t.id}/${t.completed_at ? 'reopen' : 'complete'}`))}
        onEdit={() => { setAdding(false); setEditing(t.id) }}
        onDelete={() => { if (confirm('Delete this task?')) void act(t.id, () => del(`/tasks/${t.id}`)) }} />
  return (
    <section className="border-t border-line bg-white">
      <header className="flex h-[45px] items-center justify-between border-b border-line px-[15px]">
        <h3 className="text-[16px] leading-[17.6px]">{title}</h3>
        {canAdd && <Button size="sm" className="px-[10px] py-[4px]" onClick={() => { setEditing(null); setAdding(true) }}><FontAwesomeIcon icon={faCheck} />Add Task</Button>}
      </header>
      {adding && <div className="px-[15px] pt-[15px]"><TaskForm onSaved={onChanged} onClose={() => setAdding(false)} /></div>}
      {(err || loadErr) && <p role="alert" className="px-[15px] pt-[10px] text-[13px] text-[#a94442]">{err || loadErr}</p>}
      {!data ? (!loadErr && <p className="px-[10px] py-[15px] text-[14px] text-muted">Loading…</p>)
        : !rows.length ? <p className="px-[10px] py-[15px] text-[14px]">No Tasks</p>
        : <>
            {groups.map(g => (
              <div key={g.key || 'all'}>
                {g.key && <h4 className="border-b border-line bg-[#f5f5f5] px-[15px] py-[6px] text-[13px] font-bold text-heading">{g.key}</h4>}
                {g.items.map(row)}
              </div>
            ))}
            <Pager page={paged.page} pages={paged.pages} onChange={paged.setPage} />
            {data.total > data.results.length && (
              <p className="px-[15px] py-[10px] text-[12px] text-muted">Showing the first {data.results.length} of {data.total} tasks. Search or pick a date to narrow the list.</p>
            )}
          </>}
    </section>
  )
}

export default function Tasks() {
  const [view, setView] = useState<View>('both')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [date, setDate] = useState('')
  const [filters, setFilters] = useState<FilterValues>({})
  const [tick, setTick] = useState(0)
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 300); return () => clearTimeout(t) }, [q])
  const changed = useCallback(() => { setTick(n => n + 1); void refresh().catch(() => undefined) }, [])

  // "Assigned to": Me (the API's default), Everyone (0) or one user.
  const assigned = filters['Assigned to']?.[0]
  const params = new URLSearchParams({ per_page: '500' })
  if (assigned === 'Everyone') params.set('assigned_to', '0')
  else if (assigned && assigned !== 'Me') { const id = userId(assigned); if (id !== null) params.set('assigned_to', String(id)) }
  if (search) params.set('q', search)
  if (date) { params.set('date_from', date); params.set('date_to', date) }
  const grouped = filters['Group by']?.[0] === 'Priority'
  const panel = (title: string, apiView: string, canAdd: boolean) => {
    const path = `/tasks?view=${apiView}&${params}`
    // Keyed by view only: a new search keeps an open form and shows the old list until the new one arrives.
    return <TaskPanel key={apiView} title={title} path={path} tick={tick} canAdd={canAdd} grouped={grouped} filters={filters} onChanged={changed} />
  }
  const userNames = [...new Set(lookups.users.map(u => u.name))].filter(n => n !== 'Me' && n !== 'Everyone')
  const typeNames = [...new Set(lookups.picklists.filter(p => p.kind === 'event_type').map(p => p.name))]

  return (
    <div className="pb-[30px]">
      <PageHeader tall title="Tasks" />
      <Toolbar
        left={<>
          <ViewDropdown value={view} onChange={setView} options={VIEWS} />
          <div className="flex h-[34px] border border-line-input bg-white">
            <span className="flex w-[38px] items-center justify-center border-r border-line-input bg-[#f6f6f6] text-[13px] text-heading"><FontAwesomeIcon icon={faCalendarDays} /></span>
            <input type="date" aria-label="Due date" value={date} onChange={e => setDate(e.target.value)} className="w-[190px] px-3 text-[14px] text-body outline-none" />
          </div>
          <SearchBox value={q} onChange={setQ} />
        </>}
        right={<FiltersButton onApply={setFilters} sections={[
          { title: 'Assigned to', body: <FilterSelect options={['Me', 'Everyone', ...userNames]} /> },
          { title: 'Group by', body: <FilterSelect options={['No Grouping', 'Priority']} /> },
          { title: 'Event Type', body: <CheckList items={typeNames.length ? typeNames : EVENT_TYPES} /> },
          { title: 'Event Style', body: <CheckList items={STYLE_FILTERS} /> },
        ]} />}
      />
      {view === 'both' ? (
        <div className="grid grid-cols-2 gap-[30px] px-[15px] pt-[10px]">
          {panel('Outstanding Tasks', 'outstanding', true)}
          {panel('Overdue Tasks', 'overdue', false)}
        </div>
      ) : (
        <div className="px-[15px] pt-[10px]">
          {panel(VIEWS.find(o => o.value === view)?.label ?? '', API_VIEW[view], view !== 'del')}
        </div>
      )}
    </div>
  )
}
