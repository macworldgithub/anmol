import { Link } from 'react-router-dom'
import { post } from '../../api/client'
import { fmtStamp, useApi } from '../../api/related'
import { Fragment, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faPlus, faCircleQuestion, faArrowsUpDownLeftRight, faGear, faUsers, faChevronLeft, faChevronRight, faSliders, faArrowTrendDown,
  faBackwardStep, faForwardStep, faCaretLeft, faCaretRight,
} from '@fortawesome/free-solid-svg-icons'
import { faFileLines } from '@fortawesome/free-regular-svg-icons'
import { BRAND } from '../../brand'
import { money } from '../../data/seed'
import { cx } from '../../components/kit'
import { useConfig, useList, useRecords, type SRecord } from '../../api/settings'
import { Box, Checkbox, Crumb, ErrLine, InlineEdit, Notice, PBtn, SettingsGear, SettingsPage, TrashSq, WBtn, confirmRun, useAct, useOpen } from './common'
import { MONTHS } from '../../data/settingsData'

/* ---------------- Documents (template_documents) ---------------- */
/* Layouts are `template_document` records: data { internal, template }. A record with data.kind = 'template' is an extra template.
   Layouts without a template belong to the first one. */
const BASE_TEMPLATES = ['Catering Contract & Event Order', 'Proposal']
type TDoc = { internal?: boolean; template?: string; kind?: string }
export function TemplateDocuments() {
  const recs = useRecords<TDoc>('template_document')
  const ed = useOpen<string>()
  const act = useAct()
  const rows = recs.rows ?? []
  const templates = [...BASE_TEMPLATES, ...rows.filter(r => r.data.kind === 'template').map(r => r.name)]
  const layouts = rows.filter(r => r.data.kind !== 'template')
  const caps = 'h-[34px] cursor-pointer rounded-[3px] border border-line bg-white px-[12px] text-[13px] tracking-[0.1px] text-[#222] uppercase hover:bg-[#f4f4f4]'
  const layoutForm = (r: SRecord<TDoc> | null, template: string) => (
    <InlineEdit label={r ? `Edit ${r.name}` : `Add Layout to ${template}`} onClose={ed.close}
      fields={[{ name: 'name', label: 'Layout Name', value: r?.name }, { name: 'internal', label: 'Internal', type: 'checkbox', value: !!r?.data.internal }]}
      extra={r && <button type="button" className="ml-auto h-[30px] cursor-pointer rounded-[3px] border border-line bg-white px-[10px] text-[13px] text-[#b34949]" onClick={() => confirmRun(act, `"${r.name}"`, () => recs.remove(r).then(ed.close), template)}>Delete Layout</button>}
      onSave={v => r ? recs.update(r, { name: v.name, data: { internal: !!v.internal } }) : recs.create(v.name, { internal: !!v.internal, template })} />
  )
  const template = (name: string, first: boolean) => (
    <>
      <div className="flex min-h-[52px] flex-wrap items-center gap-y-[6px] border-t border-line px-[15px] py-[6px]">
        <b className="min-w-0 text-[17px] font-semibold text-[#555] [overflow-wrap:anywhere]">{name}</b>
        <Checkbox label="Enable QR Code" className="ml-[20px] text-[15px]" /><FontAwesomeIcon icon={faCircleQuestion} className="ml-[6px] text-[16px] text-heading" />
        <button className={cx(caps, 'ml-auto')}>Edit Template Content</button>
      </div>
      {layouts.filter(l => (l.data.template ?? (first ? name : '')) === name).map(l => (
        <Fragment key={l.id}>
          <div className="flex min-h-[51px] flex-wrap items-center gap-y-[6px] border-t border-line py-[6px] pr-[15px] pl-[24px] text-[18px] text-[#555] [overflow-wrap:anywhere]">
            <FontAwesomeIcon icon={faFileLines} className="mr-[12px] text-[16px]" />{l.name}
            {l.data.internal && <span className="ml-[14px] rounded-full bg-rv-chip px-[10px] py-[1px] text-[10px] font-semibold text-rv-chip-text">Internal</span>}
            <button className={cx(caps, 'ml-auto')} onClick={() => ed.toggle(`l${l.id}`)}>Edit Layout</button>
          </div>
          {ed.open === `l${l.id}` && layoutForm(l, name)}
        </Fragment>
      ))}
      <div role="button" onClick={() => ed.toggle(`add:${name}`)} className="flex h-[49px] cursor-pointer items-center border-t border-line pl-[38px] text-[18px] text-heading"><FontAwesomeIcon icon={faPlus} className="mr-[12px] text-[16px]" />Add Layout</div>
      <ErrLine err={act.errFor(name)} />
      {ed.open === `add:${name}` && layoutForm(null, name)}
    </>
  )
  return (
    <SettingsPage title="Documents">
      <div className="mb-[25px] bg-white px-[15px] py-[12px]"><Checkbox label="Show deleted fields" /></div>
      <Box className="px-[10px] pt-[10px] pb-[20px]">
        <div className="flex flex-wrap items-center gap-y-[6px] border-b border-line px-[5px] pb-[10px]"><h2 className="text-[20px] font-bold">Events</h2><PBtn className="ml-auto" onClick={() => ed.toggle('newTemplate')}><FontAwesomeIcon icon={faPlus} />New Template</PBtn></div>
        {ed.open === 'newTemplate' && <InlineEdit label="New Template" fields={[{ name: 'name', label: 'Template Name' }]} onClose={ed.close} onSave={v => recs.create(v.name, { kind: 'template' })} />}
        <div className="mt-[14px]">
          {recs.rows && templates.map((t, i) => <Fragment key={t}>{template(t, i === 0)}</Fragment>)}
        </div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Content Template Folders ---------------- */
export function TemplateCategories() {
  const recs = useRecords('template_category')
  const ed = useOpen<number>()
  const act = useAct()
  return (
    <SettingsPage title="Content Template Folders">
      <Box className="@container pb-[30px]">
        <div className="-mx-[10px] -mt-[10px] mb-[10px] flex min-h-[46px] flex-wrap items-center justify-between gap-x-[10px] gap-y-[6px] border-b-2 border-[#f3f3f4] px-[15px] py-[6px]">
          <Checkbox label="Show deleted template folders" /><PBtn onClick={() => ed.toggle(0)}><FontAwesomeIcon icon={faPlus} />New Template Folder</PBtn>
        </div>
        {ed.open === 0 && <InlineEdit label="New Template Folder" fields={[{ name: 'name', label: 'Name' }]} onClose={ed.close} onSave={v => recs.create(v.name)} />}
        <div className="mx-[10px] grid grid-cols-[40px_1fr] border-b @min-[600px]:grid-cols-[185px_1fr] border-line px-[10px] py-[8px] text-[14px] font-bold text-heading"><span /><span>Template Folder</span></div>
        {(recs.rows ?? []).map((r, i) => (
          <Fragment key={r.id}>
            <div className={cx('mx-[10px] grid grid-cols-[40px_minmax(0,1fr)_auto] items-start gap-x-[8px] @min-[600px]:grid-cols-[185px_minmax(0,1fr)_auto] @min-[600px]:gap-x-0 border-b border-line px-[10px] py-[8px] text-[14px]', i % 2 === 0 && 'bg-[#f9f9f9]')}>
              <FontAwesomeIcon icon={faArrowsUpDownLeftRight} className="mt-[3px] cursor-move text-heading" /><span className="[overflow-wrap:anywhere]">{r.name}</span>
              <div className="flex gap-[6px]"><PBtn className="h-[30px] px-[10px] text-[12px]" onClick={() => ed.toggle(r.id)}>Edit</PBtn><TrashSq label={`Delete ${r.name}`} onClick={() => confirmRun(act, `"${r.name}"`, () => recs.remove(r), `r${r.id}`)} /></div>
            </div>
            <ErrLine err={act.errFor(`r${r.id}`)} className="mx-[10px]" />
            {ed.open === r.id && <InlineEdit className="mx-[10px]" label={`Edit ${r.name}`} fields={[{ name: 'name', label: 'Name', value: r.name }]} onClose={ed.close} onSave={v => recs.update(r, { name: v.name })} />}
          </Fragment>
        ))}
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Sales Goals and Performance ---------------- */
function GoalBar({ actual, goal }: { actual: number; goal: number }) {
  const pct = goal === 0 ? (actual > 0 ? 1 : 0) : Math.min(actual / goal, 1)
  const color = goal === 0 ? (actual > 0 ? '#2f5f58' : 'var(--color-teal)') : pct >= 1 ? '#2f5f58' : pct < 0.15 ? '#c0392b' : '#f5a54a'
  return (
    <div className="mt-[3px] h-[5px] w-full bg-teal">
      <div className="h-full" style={{ width: `${goal === 0 && actual === 0 ? 0 : Math.max(pct, 0.08) * 100}%`, background: color }} />
    </div>
  )
}
/* The `sales_goals` config: { company: [...], users: [{ user_id, months: [{ month, actual, goal }] }] } (amounts in cents). */
type GoalMonth = { month: string; actual: number; goal: number }
type Goals = { company?: unknown; users?: { user_id: number; months: GoalMonth[] }[] }
const sumAt = (us: { months: GoalMonth[] }[], i: number, k: 'actual' | 'goal') => us.reduce((s, u) => s + (u.months[i]?.[k] ?? 0), 0) / 100
export function SalesGoals() {
  const [tab, setTab] = useState('Goals')
  const cfg = useConfig<Goals>('sales_goals')
  const [names] = useList<{ id: number; name: string }>('/settings/users?include_inactive=true')
  const [draft, setDraft] = useState<Goals['users'] | null>(null)
  const [editing, setEditing] = useState('')
  const act = useAct()
  const users = draft ?? cfg.data?.users ?? []
  const nameOf = (id: number) => names?.find(u => u.id === id)?.name ?? ''
  const last = MONTHS.length - 1
  const pctAt = (i: number) => { const g = sumAt(users, i, 'goal'); return g ? sumAt(users, i, 'actual') / g : 0 }
  const overall = Math.round(pctAt(last) * 100)
  const vsLast = pctAt(last - 1) ? Math.round((pctAt(last) / pctAt(last - 1) - 1) * 100) : 0
  const withGoal = users.filter(u => (u.months[last]?.goal ?? 0) > 0)
  const hit = withGoal.length ? Math.round(withGoal.filter(u => u.months[last].actual >= u.months[last].goal).length / withGoal.length * 100) : 0
  const top = [...withGoal].sort((a, b) => b.months[last].actual / b.months[last].goal - a.months[last].actual / a.months[last].goal)[0]
  const setGoal = (ui: number, mi: number, dollars: string) => {
    const n = Math.round(Number(dollars.replace(/[$,\s]/g, '')) * 100)
    if (!Number.isFinite(n)) return
    setDraft(users.map((u, j) => j !== ui ? u : { ...u, months: u.months.map((m, k) => k !== mi ? m : { ...m, goal: n }) }))
  }
  return (
    <div className="px-[15px] pb-[40px]">
      <SettingsGear />
      <Crumb>Sales Goals and Performance</Crumb>
      <div className="flex flex-wrap items-center gap-y-[8px] pb-[18px]">
        <h1 className="min-w-0 text-[30px] leading-[33px]">Sales Goals and Performance</h1>
        <div className="-mr-[7px] ml-auto flex gap-[4px]"><WBtn className="text-heading"><FontAwesomeIcon icon={faGear} />Configure</WBtn><WBtn className="text-heading"><FontAwesomeIcon icon={faUsers} />Users</WBtn></div>
      </div>
      <div className="flex">
        {['Goals', 'Progress Report'].map(t => <button key={t} onClick={() => setTab(t)} className={cx('-mb-px cursor-pointer border px-[8px] py-[6px] text-[14px] text-heading', t === tab ? 'rounded-t-[3px] border-line border-b-white bg-white' : 'border-transparent')}>{t}</button>)}
      </div>
      <div className="@container border border-line bg-white px-[10px] pt-[10px] pb-[25px]">
        <div className="flex flex-wrap items-center gap-y-[8px]">
          <h2 className="text-[20px] leading-[22px]">{tab === 'Goals' ? 'Overall User Goals' : 'Progress Report'}</h2>
          <div className="ml-auto flex flex-wrap items-center gap-[8px] text-[14px] text-heading">
            <WBtn sm className="w-[26px] justify-center px-0 text-heading"><FontAwesomeIcon icon={faChevronLeft} /></WBtn><b className="font-semibold">Jul - Dec</b><WBtn sm className="w-[26px] justify-center px-0 text-heading"><FontAwesomeIcon icon={faChevronRight} /></WBtn>
            <select className="h-[26px] w-[95px] rounded-[2px] border border-line px-[4px] text-[14px]"><option>2026</option><option>2025</option></select>
            <WBtn sm className="text-[14px] text-heading"><FontAwesomeIcon icon={faSliders} />Filters</WBtn>
          </div>
        </div>
        <div className="mt-[10px] grid grid-cols-1 gap-[20px] @min-[700px]:grid-cols-3">
          <div className="h-[110px] border border-line p-[10px]">
            <div className="text-[16px] text-heading">Overall</div>
            <div className="mt-[14px] flex items-end gap-[48px]"><span className="text-[24px] leading-[30px] text-heading">{overall}%</span>
              <div className="pb-[4px]"><div className="flex gap-[6px] text-[9px]"><span className="text-heading">{money(sumAt(users, last, 'actual'))}</span><span className="text-muted">{money(sumAt(users, last, 'goal'))}</span></div><div className="mt-[1px] flex h-[6px] w-[125px] rounded-full bg-teal"><div className="rounded-l-full bg-[#f5a54a]" style={{ width: `${Math.min(overall, 100)}%` }} /></div></div>
            </div>
            <div className="mt-[6px] text-[9px] text-heading"><FontAwesomeIcon icon={faArrowTrendDown} className="mr-[4px] text-[#c0392b]" />{vsLast}% vs last month</div>
          </div>
          <div className="h-[110px] border border-line p-[10px]">
            <div className="text-[16px] text-heading">Users Hit Target</div>
            <div className="mt-[14px] text-[26px] leading-[30px] text-heading">{hit}%</div>
            <div className="mt-[6px] text-[9px] text-heading"><FontAwesomeIcon icon={faArrowTrendDown} className="mr-[4px] text-[#c0392b]" />-∞% vs last month</div>
          </div>
          <div className="h-[110px] border border-line p-[10px]">
            <div className="text-[16px] text-heading">Top User</div>
            <div className="mt-[14px] text-[26px] leading-[30px] text-heading">{top ? nameOf(top.user_id) : ''}</div>
            <div className="mt-[6px] text-[9px] text-heading"><FontAwesomeIcon icon={faArrowTrendDown} className="mr-[4px] text-[#c0392b]" />{top ? Math.round(top.months[last].actual / top.months[last].goal * 100) : 0}% of target</div>
          </div>
        </div>
        <div className="mt-[10px] overflow-x-auto"><table className="w-full min-w-[900px] border-collapse text-[14px]">
          <thead><tr className="border-b border-line">
            <th className="w-[235px] border-r border-line px-[8px] py-[8px] text-left font-bold text-heading">User</th>
            <th className="w-[160px] border-r-2 border-line px-[8px] text-left font-bold text-heading">Locations</th>
            {MONTHS.map(([m, r]) => <th key={m} className="border-r border-line px-[8px] py-[8px] text-left text-heading"><div className="text-[13px] font-semibold">{m}</div><div className="text-[10px] font-semibold">{r}</div></th>)}
          </tr></thead>
          <tbody>{users.map((u, i) => (
            <tr key={u.user_id} className={cx('border-b border-line', i % 2 === 1 && 'bg-[#f9f9f9]', i === users.length - 1 && 'border-b-2 border-heading')}>
              <td className="border-r border-line px-[8px] py-[10px] text-heading">{nameOf(u.user_id)}</td>
              <td className="border-r-2 border-line px-[8px] text-heading">1</td>
              {u.months.map((m, j) => (
                <td key={j} className="border-r border-line px-[6px] py-[4px] text-right">
                  <div className="text-heading">{money(m.actual / 100)}</div>
                  {editing === `${i}-${j}`
                    ? <input autoFocus aria-label={`${nameOf(u.user_id)} ${m.month} goal`} defaultValue={(m.goal / 100).toFixed(2)} onBlur={e => { setGoal(i, j, e.target.value); setEditing('') }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} className="h-[20px] w-full border border-line px-[4px] text-right text-[11px]" />
                    : <div role="button" title="Click to change the goal" onClick={() => setEditing(`${i}-${j}`)} className="cursor-pointer text-[10px] leading-[12px] text-[#c8c8c8]">Goal: {money(m.goal / 100)}</div>}
                  <GoalBar actual={m.actual} goal={m.goal} />
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table></div>
        <div className="flex items-center gap-[10px] bg-[#fafafa] px-[10px] py-[8px] text-[14px] text-[#999]">
          <FontAwesomeIcon icon={faBackwardStep} className="text-[11px]" /><FontAwesomeIcon icon={faCaretLeft} />
          <span className="rounded-[3px] bg-[#dfe3e2] px-[8px] py-[3px] text-heading">1</span>
          <FontAwesomeIcon icon={faCaretRight} /><FontAwesomeIcon icon={faForwardStep} className="text-[11px]" />
          <span className="ml-auto text-heading">{users.length ? 1 : 0} - {users.length} of {users.length} items</span>
        </div>
        <ErrLine err={act.errFor()} className="text-right" />
        <div className="mt-[10px] flex justify-end"><button disabled={!draft} onClick={() => void act.run(() => cfg.save({ ...cfg.data, users: draft! }).then(() => setDraft(null)))} className={cx('h-[34px] rounded-[3px] px-[12px] text-[14px] text-white', draft ? 'cursor-pointer bg-primary hover:bg-primary-hover' : 'bg-[#7ea39d]')}>Save Changes</button></div>
      </div>
    </div>
  )
}

/* ---------------- Venue Marketplace ---------------- */
/* The `public_listing` config: { listings: { [location id]: { enabled, headline, description } } }. */
type Listing = { enabled?: boolean; headline?: string; description?: string }
export function PublicListings() {
  const [locs] = useList<{ id: number; name: string }>('/settings/locations')
  const cfg = useConfig<{ listings?: Record<string, Listing> }>('public_listing')
  const ed = useOpen<number>()
  const act = useAct()
  const get = (id: number) => cfg.data?.listings?.[String(id)] ?? {}
  const save = (id: number, l: Listing) => cfg.save({ ...cfg.data, listings: { ...cfg.data?.listings, [String(id)]: { ...get(id), ...l } } })
  return (
    <SettingsPage title="Venue Marketplace">
      <Box className="pt-[16px] pb-[35px]">
        <Notice className="py-[15px]">Manage all of your location's public listings below. If this is your first time updating your listing(s), be sure to have some photos ready to upload.</Notice>
        {(locs ?? [{ id: 1, name: BRAND.location }]).map(l => {
          const li = get(l.id)
          const on = !!li.enabled
          return (
            <Fragment key={l.id}>
              <div className="mt-[20px] flex flex-wrap border border-line px-[15px] py-[24px]">
                <svg viewBox="0 0 90 58" className="block h-[58px] w-[90px] shrink-0">
                  <rect width="90" height="58" fill="#6b4a32" /><rect y="30" width="90" height="28" fill="#8a6446" />
                  <circle cx="30" cy="30" r="22" fill="#f2ede4" /><circle cx="30" cy="30" r="16" fill="#d8742f" />
                  <circle cx="24" cy="26" r="4" fill="#f0c36a" /><circle cx="36" cy="33" r="5" fill="#7d9b45" /><circle cx="29" cy="37" r="3" fill="#f0c36a" />
                  <circle cx="68" cy="22" r="14" fill="#efe8dc" /><circle cx="68" cy="22" r="9" fill="#c9893f" /><circle cx="66" cy="20" r="3" fill="#7d9b45" />
                </svg>
                <div className="ml-[20px] min-w-0 flex-[1_1_200px] [overflow-wrap:anywhere]">
                  <div className="text-[16px] text-heading">{l.name}</div>
                  {li.headline
                    ? <div className="mt-[6px] text-[14px] text-heading">{li.headline}{li.description && <span className="block text-[13px] text-muted">{li.description}</span>}</div>
                    : <div className="mt-[6px] inline-block rounded-[2px] bg-[#f2dede] px-[10px] py-[5px] text-[14px] text-[#a94442]">This listing not yet created or viewable.</div>}
                  <div className="mt-[14px] flex flex-wrap gap-[4px]"><PBtn>View Venue Marketplace</PBtn><PBtn onClick={() => ed.toggle(l.id)}>Edit</PBtn></div>
                </div>
                <button aria-label={`Listing for ${l.name} ${on ? 'on' : 'off'}`} onClick={() => void act.run(() => save(l.id, { enabled: !on }), `l${l.id}`)} className="mt-[26px] mr-[30px] ml-auto flex h-[20px] w-[54px] cursor-pointer items-center border border-heading bg-white text-[9px] text-heading">
                  <span className={cx('h-full w-[18px] border-heading', on ? 'order-2 border-l bg-primary' : 'border-r')} /><span className="flex-1 text-center">{on ? 'ON' : 'OFF'}</span>
                </button>
              </div>
              <ErrLine err={act.errFor(`l${l.id}`)} />
              {ed.open === l.id && <InlineEdit label={`Edit listing for ${l.name}`} onClose={ed.close}
                fields={[{ name: 'headline', label: 'Headline', value: li.headline }, { name: 'description', label: 'Description', type: 'textarea', value: li.description }]}
                onSave={v => save(l.id, { headline: v.headline, description: v.description })} />}
            </Fragment>
          )
        })}
        <Notice className="mt-[20px] w-full max-w-[810px] py-[15px]">Need to add a location? Please <a href="#">submit a ticket.</a></Notice>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Notification Center ---------------- */
export function NotificationCenter() {
  const [data, reload] = useApi<{ unread: number; notifications: { id: number; text: string; link: string; read: boolean; created_at: string }[] }>('/notifications')
  const list = data?.notifications ?? []
  const markAll = () => void post('/notifications/mark_all_read').then(reload)
  return (
    <div className="pr-[6px] pl-[15px] pb-[40px]">
      <h1 className="pt-[13px] text-[30px] leading-[33px]">Notification Center</h1>
      <div className="mt-[49px] flex flex-wrap justify-end gap-[4px]"><PBtn sm className="h-[30px] px-[12px]" onClick={markAll}>Mark this Page as Read</PBtn><PBtn sm className="h-[30px] px-[12px]" onClick={markAll}>Mark All as Read</PBtn></div>
      <div className="mt-[2px] border-b-2 border-line"><span className="inline-block rounded-t-[3px] bg-primary px-[10px] py-[6px] text-[14px] font-semibold text-white">Notifications</span></div>
      {list.length === 0
        ? <div className="bg-white px-[10px] py-[16px] text-[14px]">There are no notices in this folder.</div>
        : <div className="bg-white text-[14px]">{list.map(n => (
          <Link key={n.id} to={n.link} className={`flex justify-between gap-x-[10px] border-b border-line px-[10px] py-[10px] text-body hover:no-underline ${n.read ? '' : 'font-semibold'}`}>
            <span className="min-w-0 [overflow-wrap:anywhere]">{n.text}</span><small className="text-muted">{fmtStamp(n.created_at)}</small>
          </Link>))}</div>}
    </div>
  )
}
