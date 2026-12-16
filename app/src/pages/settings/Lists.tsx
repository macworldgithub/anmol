import { Fragment, useState, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faPlus, faUsers, faCircleInfo, faArrowsUpDownLeftRight, faPencil, faEllipsisVertical, faEyeSlash, faEye,
  faDownload, faTrashCan, faCaretDown,
} from '@fortawesome/free-solid-svg-icons'
import { faFolderOpen as faFolderOpenRegular } from '@fortawesome/free-regular-svg-icons'
import { BRAND } from '../../brand'
import { cx } from '../../components/kit'
import { Dropdown, MenuItem } from '../../components/ui'
import { useConfig, useList, useRecords, type SRecord } from '../../api/settings'
import { Box, Checkbox, Crumb, ErrLine, GearMenu, InlineEdit, Notice, PBtn, SettingsGear, SettingsPage, TrashSq, WBtn, confirmRun, inCls, selCls, useAct, useOpen, type Act } from './common'

/** Header strip: left controls, right primary action (white bar under the title). */
function Bar({ left, right, tall }: { left?: ReactNode; right?: ReactNode; tall?: boolean }) {
  return <div className={cx('-mx-[10px] -mt-[10px] mb-[10px] flex flex-wrap items-center justify-between gap-x-[10px] gap-y-[6px] border-b-2 border-[#f3f3f4] px-[15px] py-[6px]', tall ? 'min-h-[50px]' : 'min-h-[46px]')}>{left ?? <span />}{right}</div>
}

/** Name rows with Edit + trash on the right (billing details, item categories, email templates). */

type Recs<D = Record<string, unknown>> = ReturnType<typeof useRecords<D>>

/** Name rows with Edit + trash on the right (billing details, item categories, email templates); Edit opens a rename form under the row. */
function EditRows({ recs, rows, head = true, smEdit, striped = true, act }: { recs: Recs; rows: SRecord[]; head?: boolean; smEdit?: boolean; striped?: boolean; act: Act }) {
  const ed = useOpen<number>()
  return (
    <div className="px-[10px]">
      {head && <div className="border-b border-line px-[10px] py-[8px] text-[14px] font-bold text-body">Name</div>}
      {rows.map((r, i) => (
        <Fragment key={r.id}>
          <div className={cx('flex min-h-[52px] items-start gap-x-[8px] border-b border-line px-[10px] py-[8px] text-[14px]', striped && i % 2 === 0 && 'bg-[#f9f9f9]')}>
            <span className="min-w-0 pt-[2px] [overflow-wrap:anywhere]">{r.name}</span>
            <div className="ml-auto flex gap-[6px] pt-[4px]"><PBtn sm={smEdit} className={smEdit ? 'h-[30px] px-[10px]' : 'h-[30px] px-[10px] text-[12px]'} onClick={() => ed.toggle(r.id)}>Edit</PBtn>
              <TrashSq label={`Delete ${r.name}`} onClick={() => confirmRun(act, `"${r.name}"`, () => recs.remove(r), `r${r.id}`)} /></div>
          </div>
          <ErrLine err={act.errFor(`r${r.id}`)} className="px-[10px]" />
          {ed.open === r.id && <InlineEdit label={`Edit ${r.name}`} fields={[{ name: 'name', label: 'Name', value: r.name }]} onClose={ed.close} onSave={v => recs.update(r, { name: v.name })} />}
        </Fragment>
      ))}
    </div>
  )
}

/** "New …" form for a plain named record, shown under the bar when its button is clicked. */
function NewName({ open, label, recs, onClose, data }: { open: boolean; label: string; recs: Recs; onClose: () => void; data?: Record<string, unknown> }) {
  return open ? <InlineEdit label={label} fields={[{ name: 'name', label: 'Name' }]} onClose={onClose} onSave={v => recs.create(v.name, data)} /> : null
}

/* ---------------- Discussion Groups ---------------- */
/* `discussion_group` records: data { user_ids }. */
export function DiscussionGroups() {
  const recs = useRecords<{ user_ids?: number[] }>('discussion_group')
  const [users] = useList<{ id: number; name: string }>('/settings/users')
  const ed = useOpen<number>()
  const act = useAct()
  const rows = recs.rows ?? []
  const groupForm = (r: SRecord<{ user_ids?: number[] }> | null) => (
    <InlineEdit label={r ? `Edit ${r.name}` : 'New Group'} onClose={ed.close}
      fields={[{ name: 'name', label: 'Group Name', value: r?.name }, ...(users ?? []).map(u => ({ name: `u${u.id}`, label: u.name, type: 'checkbox' as const, value: !!r?.data.user_ids?.includes(u.id) }))]}
      onSave={v => { const user_ids = (users ?? []).filter(u => v[`u${u.id}`]).map(u => u.id); return r ? recs.update(r, { name: v.name, data: { user_ids } }) : recs.create(v.name, { user_ids }) }} />
  )
  const userNames = (ids: number[] = []) => (users ?? []).filter(u => ids.includes(u.id)).map(u => u.name).join(', ')
  return (
    <SettingsPage title="Discussion Groups">
      <Box>
        <Bar tall left={<Checkbox label="Show Deleted Groups" />} right={<PBtn onClick={() => ed.toggle(0)}><FontAwesomeIcon icon={faUsers} />New Group</PBtn>} />
        {ed.open === 0 && groupForm(null)}
        <Notice className="mt-[15px] py-[15px]"><FontAwesomeIcon icon={faCircleInfo} className="mr-[5px]" />Discussion Groups can be used to quickly add multiple users to a discussion thread.</Notice>
        {recs.rows && rows.length === 0 && <p className="mt-[16px] mb-[4px] text-[14px]">You have not created any discussion groups. Would you like to create a <a href="#" onClick={e => { e.preventDefault(); ed.setOpen(0) }}>discussion group now?</a></p>}
        {rows.length > 0 && (
          <div className="mt-[16px]">
            <div className="border-b border-line px-[10px] py-[8px] text-[14px] font-bold text-body">Name</div>
            {rows.map((r, i) => (
              <Fragment key={r.id}>
                <div className={cx('flex min-h-[52px] items-start gap-x-[8px] border-b border-line px-[10px] py-[8px] text-[14px]', i % 2 === 0 && 'bg-[#f9f9f9]')}>
                  <span className="min-w-0 pt-[2px] [overflow-wrap:anywhere]">{r.name}<span className="block text-[12px] text-muted">{userNames(r.data.user_ids)}</span></span>
                  <div className="ml-auto flex gap-[6px] pt-[4px]"><PBtn className="h-[30px] px-[10px] text-[12px]" onClick={() => ed.toggle(r.id)}>Edit</PBtn>
                    <TrashSq label={`Delete ${r.name}`} onClick={() => confirmRun(act, `"${r.name}"`, () => recs.remove(r), `r${r.id}`)} /></div>
                </div>
                <ErrLine err={act.errFor(`r${r.id}`)} />
                {ed.open === r.id && groupForm(r)}
              </Fragment>
            ))}
          </div>
        )}
      </Box>
    </SettingsPage>
  )
}

/** A Box with a bar (checkbox + New button) over an editable list of named records. */
function NamedList({ title, section, showDeleted, newLabel, className }: { title: string; section: string; showDeleted: string; newLabel: string; className: string }) {
  const recs = useRecords(section)
  const [adding, setAdding] = useState(false)
  const act = useAct()
  return (
    <SettingsPage title={title}>
      <Box className={className}>
        <Bar left={<Checkbox label={showDeleted} />} right={<PBtn onClick={() => setAdding(a => !a)}><FontAwesomeIcon icon={faPlus} />{newLabel}</PBtn>} />
        <NewName open={adding} label={newLabel} recs={recs} onClose={() => setAdding(false)} />
        <EditRows recs={recs} rows={recs.rows ?? []} act={act} />
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Billing Details ---------------- */
export function Billings() {
  return <NamedList title="Document Billing Details" section="billing_detail" showDeleted="Show deleted billings" newLabel="New Billing Detail" className="pb-[35px]" />
}

/* ---------------- Automations ---------------- */
/* `automation` records: data { kind, trigger, timing, locations (Event Types column), event_styles }. */
type Auto = { kind?: string; trigger?: string; timing?: string; locations?: string; event_styles?: string }
export function Automations() {
  const recs = useRecords<Auto>('automation')
  const [kind, setKind] = useState('All')
  const ed = useOpen<number>()
  const act = useAct()
  const rows = (recs.rows ?? []).filter(r => kind === 'All' || (r.data.kind ?? '').split(', ').includes(kind))
  const autoForm = (r: SRecord<Auto> | null) => (
    <InlineEdit label={r ? `Edit ${r.name}` : 'New Automation'} onClose={ed.close}
      fields={[{ name: 'kind', label: 'Automation Type', type: 'select', options: ['Task', 'Discussion', 'Task, Discussion'], value: r?.data.kind ?? 'Task' }, { name: 'name', label: 'Name', value: r?.name },
        { name: 'trigger', label: 'Trigger', value: r?.data.trigger }, { name: 'timing', label: 'Due Date', value: r?.data.timing ?? '0 days after Trigger action' },
        { name: 'locations', label: 'Event Types', value: r?.data.locations ?? 'All' }, { name: 'event_styles', label: 'Event Styles', value: r?.data.event_styles ?? 'All' }]}
      onSave={v => { const data = { kind: v.kind, trigger: v.trigger, timing: v.timing, locations: v.locations, event_styles: v.event_styles }; return r ? recs.update(r, { name: v.name, data }) : recs.create(v.name, data) }} />
  )
  return (
    <SettingsPage title="Automations">
      <Box className="pb-[25px]">
        <Bar
          left={<div className="flex flex-wrap items-center gap-[10px] text-[14px]">Filter By:<select value={kind} onChange={e => setKind(e.target.value)} className={cx(selCls, 'h-[32px] w-[125px]')}><option>All</option><option>Task</option><option>Discussion</option></select><Checkbox label="Deleted" className="ml-[14px]" /></div>}
          right={<PBtn onClick={() => ed.toggle(0)}><FontAwesomeIcon icon={faPlus} />New Automation</PBtn>}
        />
        {ed.open === 0 && autoForm(null)}
        <div className="mx-[10px] overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-[14px]">
          <thead><tr>{['Automation Type', 'Name', 'Trigger', 'Due Date', 'Event Types', 'Event Styles', ''].map(h => <th key={h} className="border-b border-line px-[8px] py-[8px] text-left font-bold text-body">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => (
            <Fragment key={r.id}>
              <tr className={cx('border-b border-line', i % 2 === 0 && 'bg-[#f9f9f9]')}>
                <td className="px-[8px] py-[8px] align-top">{r.data.kind}</td>
                <td className="px-[8px] py-[8px] align-top"><a href="#" onClick={e => { e.preventDefault(); ed.toggle(r.id) }}>{r.name}</a></td>
                {[r.data.trigger, r.data.timing, r.data.locations, r.data.event_styles].map((c, j) => <td key={j} className="px-[8px] py-[8px] align-top">{c}</td>)}
                <td className="px-[8px] py-[4px] text-right"><TrashSq label={`Delete ${r.name}`} onClick={() => confirmRun(act, `"${r.name}"`, () => recs.remove(r), `r${r.id}`)} /></td>
              </tr>
              {(ed.open === r.id || act.errFor(`r${r.id}`)) && <tr><td colSpan={7}><ErrLine err={act.errFor(`r${r.id}`)} />{ed.open === r.id && autoForm(r)}</td></tr>}
            </Fragment>
          ))}</tbody>
        </table></div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Picklists ---------------- */
/* `picklist_category` records: data { updated_at, items? } (items copied from Tripleseat by backend/seed/import_picklists.py). */
type PickItem = { name: string; price: number | null; quantity: number | null; long_description: string; category: string }
const CATEGORY: Record<string, string> = { food: 'Food', beverage: 'Beverage', heading: 'Heading', misc: 'Delivery', service_reps: 'Service Reps', equipment: 'Equipment' }
function PicklistItems({ items }: { items: PickItem[] }) {
  if (!items.length) return <p className="px-[8px] py-[8px] text-[14px] text-muted">No items in this picklist.</p>
  return (
    <table aria-label="Picklist items" className="mb-[10px] w-full border-collapse text-[13px]">
      <thead><tr>{['Qty.', 'Description', 'Price', 'Category', 'Alternate (Long) Description'].map(h => <th key={h} className="border-b border-line px-[8px] py-[5px] text-left font-bold text-heading">{h}</th>)}</tr></thead>
      <tbody>{items.map((it, i) => (
        <tr key={i} className="border-b border-line align-top">
          <td className="w-[60px] px-[8px] py-[4px]">{it.quantity ?? ''}</td>
          <td className={cx('px-[8px] py-[4px]', it.category === 'heading' ? 'font-bold underline' : 'font-medium')}>{it.name}</td>
          <td className="w-[90px] px-[8px] py-[4px]">{it.price == null ? '' : `$${(it.price / 100).toFixed(2)}`}</td>
          <td className="w-[110px] px-[8px] py-[4px]">{CATEGORY[it.category] ?? it.category}</td>
          <td className="px-[8px] py-[4px] whitespace-pre-line text-muted">{it.long_description}</td>
        </tr>
      ))}</tbody>
    </table>
  )
}
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
export function Picklists() {
  const [q, setQ] = useState('')
  const [applied, setApplied] = useState('')
  const recs = useRecords<{ updated_at?: string; items?: PickItem[] }>('picklist_category')
  const ed = useOpen<number>()
  const shown = useOpen<number>()
  const act = useAct()
  const rows = (recs.rows ?? []).filter(r => r.name.toLowerCase().includes(applied.toLowerCase()))
  const now = () => new Date().toISOString()
  return (
    <SettingsPage title="Picklists">
      <Box className="pb-[20px]">
        <Bar
          left={<div className="flex flex-wrap items-center gap-[6px]">
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name..." className={cx(inCls, 'h-[34px] w-[225px] max-w-full min-w-0')} />
            <Checkbox label={<b className="font-medium">Show deleted fields</b>} className="mx-[10px]" />
            <PBtn onClick={() => setApplied(q)}>Apply</PBtn><WBtn className="text-heading" onClick={() => { setQ(''); setApplied('') }}>clear filters</WBtn>
          </div>}
          right={<PBtn onClick={() => ed.toggle(0)}><FontAwesomeIcon icon={faPlus} />New Picklist</PBtn>}
        />
        {ed.open === 0 && <InlineEdit label="New Picklist" fields={[{ name: 'name', label: 'Name' }]} onClose={ed.close} onSave={v => recs.create(v.name, { updated_at: now() })} />}
        <div className="mx-[10px] overflow-x-auto lg:overflow-visible"><table className="w-full min-w-[560px] border-collapse text-[14px]">
          <thead><tr>{['', 'Name', 'Location Count', 'Created', ''].map((h, i) => <th key={i} className="border-b border-line px-[8px] py-[8px] text-left font-bold text-heading">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => (
            <Fragment key={r.id}>
              <tr className={cx('border-b border-line', i % 2 === 0 && 'bg-[#f9f9f9]')}>
                <td className="w-[50px] px-[8px] py-[8px] align-top text-heading"><FontAwesomeIcon icon={faArrowsUpDownLeftRight} className="cursor-move text-[13px]" /></td>
                <td className="px-[8px] py-[8px] align-top 2xl:w-[930px]"><a href="#" aria-expanded={shown.open === r.id} onClick={e => { e.preventDefault(); shown.toggle(r.id) }}>{r.name}</a>
                  {r.data.items && <span className="ml-[8px] text-[12px] text-muted">{r.data.items.length} item{r.data.items.length === 1 ? '' : 's'}</span>}</td>
                <td className="px-[8px] py-[8px] align-top 2xl:w-[240px]">1</td>
                <td className="px-[8px] py-[8px] align-top">{fmtDay(r.data.updated_at ?? r.created_at)}</td>
                <td className="px-[8px] py-[4px] text-right"><GearMenu label={`${r.name} options`} items={['Edit', 'Delete']} onSelect={i => i === 'Edit' ? ed.toggle(r.id) : confirmRun(act, `"${r.name}"`, () => recs.remove(r), `r${r.id}`)} /></td>
              </tr>
              {shown.open === r.id && <tr><td colSpan={5} className="px-[8px]"><PicklistItems items={r.data.items ?? []} /></td></tr>}
              {(ed.open === r.id || act.errFor(`r${r.id}`)) && <tr><td colSpan={5}><ErrLine err={act.errFor(`r${r.id}`)} />
                {ed.open === r.id && <InlineEdit label={`Edit ${r.name}`} fields={[{ name: 'name', label: 'Name', value: r.name }]} onClose={ed.close} onSave={v => recs.update(r, { name: v.name, data: { ...r.data, updated_at: now() } })} />}</td></tr>}
            </Fragment>
          ))}</tbody>
        </table></div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Discussion Email Notifications ---------------- */
/* Stored in the `notifications` config: { always_included: { [location id]: [user ids] } }. */
export function DiscussionNotifications() {
  const [locs] = useList<{ id: number; name: string }>('/settings/locations')
  const [users] = useList<{ id: number; name: string }>('/settings/users')
  const cfg = useConfig<{ always_included?: Record<string, number[]> }>('notifications')
  const ed = useOpen<number>()
  const included = (id: number) => cfg.data?.always_included?.[String(id)] ?? []
  return (
    <SettingsPage title="Discussion Email Notifications">
      <Box className="pt-[16px] pb-[35px]">
        <Notice className="py-[15px]">This area allows you to customize users who will always be included in Email Discussions on a per location basis.</Notice>
        <div className="mt-[20px] border-b border-line px-[8px] py-[8px] text-[14px] font-bold text-heading">Name</div>
        {(locs ?? [{ id: 1, name: BRAND.location }]).map(l => (
          <Fragment key={l.id}>
            <div className="flex min-h-[52px] items-center bg-[#f9f9f9] px-[8px] py-[6px] text-[14px]">{l.name}
              {included(l.id).length > 0 && <span className="ml-[10px] min-w-0 text-[12px] text-muted">Always included: {(users ?? []).filter(u => included(l.id).includes(u.id)).map(u => u.name).join(', ')}</span>}
              <PBtn sm className="ml-auto h-[30px] shrink-0 px-[10px]" onClick={() => ed.toggle(l.id)}>Edit</PBtn></div>
            {ed.open === l.id && <InlineEdit label={`Users always included for ${l.name}`} onClose={ed.close}
              fields={(users ?? []).map(u => ({ name: `u${u.id}`, label: u.name, type: 'checkbox' as const, value: included(l.id).includes(u.id) }))}
              onSave={v => cfg.save({ ...cfg.data, always_included: { ...cfg.data?.always_included, [String(l.id)]: (users ?? []).filter(u => v[`u${u.id}`]).map(u => u.id) } })} />}
          </Fragment>
        ))}
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Menus (Documents and Menus) ---------------- */
/* The reference has no packages; items are an alphabetical list of dishes (research/screenshots/67-menus-*.png). */
function Guide({ n, title, text, btn, art, lower }: { n: number; title: string; text: string; btn: string; art: ReactNode; lower?: boolean }) {
  return (
    <div className={cx('flex h-[200px] max-w-[413px] flex-[1_1_300px] gap-[20px] overflow-hidden rounded-[8px] border border-[#cfd8d6] bg-[#f1f7f6] px-[20px] pt-[22px] shadow-[0_2px_4px_rgba(0,0,0,0.08)]', lower && 'pt-[31px]')}>
      <div className="w-[160px] shrink-0">
        <div className="flex items-center gap-[8px] text-[17px] font-bold tracking-[0.2px] text-heading"><span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-white text-[13px] font-medium">{n}</span>{title}</div>
        <p className="mt-[8px] text-[13.5px] leading-[20px]">{text}</p>
        <button className="mt-[16px] h-[38px] cursor-pointer rounded-[3px] bg-teal px-[24px] text-[13px] text-white">{btn}</button>
      </div>
      <div className="relative mt-[8px] flex-1">{art}</div>
    </div>
  )
}

/* Illustrations are drawn here (HTML/SVG) rather than copied from the reference. */
const chip = 'absolute flex h-[20px] items-center gap-[3px] rounded-[3px] border border-[#e1e5e4] bg-white px-[6px] text-[7px] whitespace-nowrap text-heading shadow-[0_1px_3px_rgba(0,0,0,0.12)]'
const miniBox = 'absolute top-0 left-0 w-[160px] rounded-[5px] bg-white p-[8px] shadow-[0_1px_4px_rgba(0,0,0,0.14)]'
const Handle = () => <FontAwesomeIcon icon={faArrowsUpDownLeftRight} className="text-[7px]" />
const Line = ({ w, teal }: { w: number; teal?: boolean }) => <span className={cx('block h-[3px] rounded-full', teal ? 'bg-teal' : 'bg-[#dcdfdf]')} style={{ width: w }} />

function ItemsArt() {
  return (
    <>
      <div className={cx(miniBox, 'h-[112px] p-0')}>
        <svg viewBox="0 0 160 76" className="block h-[76px] w-[160px] rounded-t-[5px]">
          <rect width="160" height="76" fill="#efe6d8" />
          <circle cx="80" cy="40" r="34" fill="#fff" /><circle cx="80" cy="40" r="26" fill="#e4b968" />
          <circle cx="66" cy="34" r="7" fill="#c98a3b" /><circle cx="90" cy="46" r="8" fill="#d9a04c" /><circle cx="84" cy="30" r="5" fill="#7a9a4a" />
          <circle cx="100" cy="36" r="6" fill="#f4d98a" /><circle cx="68" cy="50" r="5" fill="#7a9a4a" />
        </svg>
        <div className="flex items-center justify-between px-[8px] pt-[10px] text-[7px] font-semibold"><span>Chicken Piccata</span><Line w={14} /></div>
        <div className="px-[8px] pt-[4px]"><Line w={22} teal /></div>
      </div>
      <span className={cx(chip, 'top-[118px] left-[84px]')}>+ Linguine</span>
      <span className={cx(chip, 'top-[142px] left-[102px]')}>+ Fettuccine</span>
    </>
  )
}

function PackagesArt() {
  return (
    <>
      <div className={cx(miniBox, 'h-[102px]')}>
        <div className="text-[7px] font-semibold">Premium Fall Plated Dinner</div>
        <div className="mt-[8px] flex h-[19px] items-center gap-[5px] rounded-[3px] bg-[#cde9f2] px-[6px] text-[7px]"><Handle />Main</div>
        <div className="mt-[8px] flex items-center gap-[5px] px-[6px]"><Handle /><Line w={46} /><span className="ml-auto"><Line w={18} teal /></span></div>
        <div className="mt-[9px] flex items-center gap-[5px] px-[6px]"><Handle /><Line w={46} /></div>
      </div>
      <span className={cx(chip, 'top-[106px] left-[40px]')}><Handle />Chicken &amp; Broccoli Alfredo</span>
      <svg viewBox="0 0 12 16" className="absolute top-[118px] left-[112px] h-[14px] w-[10px]"><path d="M1 1v12l3-3 2.5 5 2-1-2.5-5H11z" fill="#0f6a62" stroke="#fff" strokeWidth="1" /></svg>
    </>
  )
}

function MenusArt() {
  const Box = ({ on }: { on?: boolean }) => <span className={cx('flex h-[7px] w-[7px] shrink-0 items-center justify-center rounded-[1px] border text-[5px] leading-none text-white', on ? 'border-teal bg-teal' : 'border-[#cfd4d3]')}>{on && '✓'}</span>
  return (
    <>
      <div className={cx(miniBox, 'h-[98px]')}>
        <div className="text-[7px] font-semibold">Fall Offerings</div>
        <div className="mt-[8px] flex items-center gap-[6px] text-[6px]"><Box on />Barbecue Buffet Options</div>
        <div className="mt-[6px] flex items-center gap-[6px] text-[6px]"><Box on />Classic Plated Package</div>
        <div className="mt-[7px] flex items-center gap-[6px]"><Box /><Line w={54} /></div>
        <div className="mt-[7px] flex items-center gap-[6px]"><Box /><Line w={40} /></div>
      </div>
      <span className={cx(chip, 'top-[102px] left-[94px]')}>+ Add Packages</span>
      <span className={cx(chip, 'top-[126px] left-[100px]')}>+ Add Items</span>
    </>
  )
}

/** Toolbar icons the reference draws with its own icon font. */
const DotsIcon = () => <svg viewBox="0 0 12 8" className="h-[8px] w-[12px]" fill="currentColor">{[1.5, 6, 10.5].flatMap(x => [1.5, 6.5].map(y => <circle key={`${x}${y}`} cx={x} cy={y} r="1.4" />))}</svg>
const BarsIcon = () => <svg viewBox="0 0 14 12" className="h-[12px] w-[14px]" fill="currentColor"><rect y="1" width="14" height="2" /><rect y="5" width="14" height="2" /><rect y="9" width="14" height="2" /></svg>
const TableIcon = () => <svg viewBox="0 0 14 12" className="h-[12px] w-[14px]" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="1" y="1" width="12" height="10" rx="1" /><path d="M1 5h12M7 5v6" /></svg>
const NoneIcon = () => <svg viewBox="0 0 48 48" className="mx-auto block h-[44px] w-[44px]" fill="none" stroke="#222" strokeWidth="5" strokeLinecap="round"><circle cx="24" cy="24" r="16" /><path d="M8 40L40 8" /></svg>
const tgl = 'flex h-[34px] w-[38px] cursor-pointer items-center justify-center border border-[#d4d4d4] bg-white text-black'

const MENU_SECTION: Record<string, string> = { Menus: 'menu', Packages: 'menu_package', Items: 'menu_item' }
export function Menus({ initial = 'Menus' }: { initial?: 'Menus' | 'Packages' | 'Items' }) {
  const [tab, setTab] = useState<string>(initial)
  const [showHidden, setShowHidden] = useState(false)
  const [q, setQ] = useState('')
  const recs = useRecords(MENU_SECTION[tab], { inactive: showHidden })
  const ed = useOpen<number>()
  const act = useAct()
  const rows = (recs.rows ?? []).filter(r => r.name.toLowerCase().includes(q.toLowerCase()))
  const one = tab.slice(0, -1)
  const onGear = (r: SRecord) => (i: string) => {
    if (i === 'Edit') ed.toggle(r.id)
    else if (i === 'Duplicate') void act.run(() => recs.create(`Copy of ${r.name}`, r.data), `r${r.id}`)
    else if (i === 'Hide' || i === 'Unhide') void act.run(() => recs.update(r, { active: !r.active }), `r${r.id}`)
    else if (i === 'Delete') confirmRun(act, `"${r.name}"`, () => recs.remove(r), `r${r.id}`)
  }
  return (
    <div className="px-[15px] pb-[40px]">
      <SettingsGear />
      <Crumb>Documents and Menus</Crumb>
      <div className="flex flex-wrap justify-center gap-x-[48px] gap-y-[20px] rounded-[4px] border border-[#c9cfce] bg-white px-[10px] py-[20px] 2xl:px-0">
        <Guide n={1} title="Items" text="Add the individual items you sell and use options to set customizable selections." btn="Adding items" art={<ItemsArt />} />
        <Guide lower n={2} title="Packages" text="Choose items to offer as a collection to your guests at a unique price." btn="Using packages" art={<PackagesArt />} />
        <Guide n={3} title="Menus" text="Organize items, packages, or both in a menu for your guests to make selections." btn="Building menus" art={<MenusArt />} />
      </div>
      <div className="mt-[20px] flex">
        {['Menus', 'Packages', 'Items'].map(t => (
          <button key={t} onClick={() => { setTab(t); ed.close() }} className={cx('-mb-px cursor-pointer border px-[8px] py-[6px] text-[14px]', t === tab ? 'rounded-t-[3px] border-line border-b-white bg-white text-heading' : 'border-transparent text-heading')}>{t}</button>
        ))}
      </div>
      <div className="border border-line bg-white px-[12px] pt-[25px] pb-[30px] md:px-[25px]">
        <div className="flex flex-wrap items-center gap-[10px]">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by Name..." className={cx(inCls, 'max-w-[535px] min-w-0 flex-[1_1_200px] border-line')} />
          <select className={cx(selCls, 'max-w-[535px] min-w-0 flex-[1_1_200px] border-line')}><option>All Locations</option><option>{BRAND.location}</option></select>
          <div className="ml-auto flex flex-wrap gap-[5px]">
            <div className="flex"><button aria-label="Hide hidden" onClick={() => setShowHidden(false)} className={cx(tgl, 'w-[43px] rounded-l-[3px]', !showHidden && 'border-black')}><FontAwesomeIcon icon={faEyeSlash} /></button><button aria-label="Show hidden" onClick={() => setShowHidden(true)} className={cx(tgl, '-ml-px w-[41px] rounded-r-[3px]', showHidden && 'border-black')}><FontAwesomeIcon icon={faEye} /></button></div>
            <div className="flex">
              <button className={cx(tgl, 'rounded-l-[3px]')}><DotsIcon /></button>
              <button className={cx(tgl, '-ml-px')}><BarsIcon /></button>
              <button className={cx(tgl, '-ml-px rounded-r-[3px] border-black')}><TableIcon /></button>
            </div>
            <PBtn onClick={() => ed.toggle(0)}><FontAwesomeIcon icon={faPlus} />New {one}</PBtn>
          </div>
        </div>
        {ed.open === 0 && <InlineEdit label={`New ${one}`} fields={[{ name: 'name', label: 'Name' }]} onClose={ed.close} onSave={v => recs.create(v.name)} />}
        {recs.rows && (rows.length === 0 ? (
          <div className="pt-[18px] pb-[4px] text-center text-[14px] text-heading"><NoneIcon />No {tab}</div>
        ) : <div className="mt-[20px] border-b border-line px-[8px] py-[8px] text-[14px] font-bold text-heading">Name</div>)}
        {rows.map((r, i) => (
          <Fragment key={r.id}>
            <div className={cx('flex min-h-[52px] items-start border-b border-line px-[8px] py-[8px] text-[14px] text-heading [overflow-wrap:anywhere]', i % 2 === 0 && 'bg-[#f9f9f9]')}>
              {tab === 'Menus' && <FontAwesomeIcon icon={faArrowsUpDownLeftRight} className="mt-[3px] mr-[1px] cursor-move text-[13px] text-black" />}{r.name}{!r.active && <i className="ml-[6px] text-muted">(hidden)</i>}
              <div className="ml-auto pt-[4px]"><GearMenu label={`${r.name} options`} items={['Edit', 'Duplicate', r.active ? 'Hide' : 'Unhide', 'Delete']} onSelect={onGear(r)} /></div>
            </div>
            <ErrLine err={act.errFor(`r${r.id}`)} />
            {ed.open === r.id && <InlineEdit label={`Edit ${r.name}`} fields={[{ name: 'name', label: 'Name', value: r.name }]} onClose={ed.close} onSave={v => recs.update(r, { name: v.name })} />}
          </Fragment>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Menu Item Categories ---------------- */
export function LineItemCategories() {
  return <NamedList title="Menu Item Categories" section="line_item_category" showDeleted="Show deleted" newLabel="New Menu Item Category" className="pb-[30px]" />
}

/* ---------------- Lead Forms ---------------- */
/** Pink "help" bulb with a question mark and rays (drawn locally). */
const HelpBulb = () => (
  <svg viewBox="0 0 40 40" className="ml-[6px] inline-block h-[30px] w-[30px] align-middle text-avatar">
    <path d="M17 6a11 11 0 0 0-6 20v4a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-4a11 11 0 0 0-6-20z" fill="currentColor" />
    <path d="M13 34h8M14 37h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M14.5 14a2.8 2.8 0 1 1 3.6 2.7c-.8.3-1.1.8-1.1 1.6M17 21.6v.4" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
    <path d="M30 6l3-3M33 12h4M31 18l3 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
export function LeadForms() {
  return (
    <SettingsPage title={<>Lead Forms <HelpBulb /></>}>
      <Box className="pb-[16px]">
        <Bar right={<div className="flex flex-wrap gap-[4px]"><PBtn><FontAwesomeIcon icon={faPlus} />New Event Form</PBtn><WBtn className="text-heading">View All Setup Codes</WBtn></div>} />
        <div className="overflow-x-auto"><table className="w-full border-collapse text-[14px]">
          <thead><tr>{['Date Created', 'Location(s)', 'Captured Leads', ''].map(h => <th key={h} className="border-b border-line px-[8px] py-[8px] text-left font-bold text-heading">{h}</th>)}</tr></thead>
          <tbody><tr className="bg-[#f9f9f9]">
            <td className="w-[205px] px-[8px] py-[10px] text-[12px]">Tue, Oct 1, 2019</td>
            <td className="w-[930px] px-[8px] py-[8px]">{BRAND.location} Lead Form<div className="text-[10px] text-link">{BRAND.location}</div></td>
            <td className="w-[205px] px-[8px] py-[8px]">1140</td>
            <td className="px-[8px] py-[8px]"><div className="flex gap-[4px]"><WBtn sm className="text-heading">View Live Page</WBtn><WBtn sm className="text-heading"><FontAwesomeIcon icon={faPencil} /></WBtn><WBtn sm className="text-heading"><FontAwesomeIcon icon={faEllipsisVertical} /></WBtn></div></td>
          </tr></tbody>
        </table></div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- File Library ---------------- */
/* Drawn locally: classic dog-eared page icons and neutral food-plate thumbnails (no real files or photos). */
function DocIcon({ kind }: { kind: 'pdf' | 'doc' }) {
  const pdf = kind === 'pdf'
  const badge = pdf ? '#e5322d' : '#2f7bd0'
  return (
    <svg viewBox="0 0 50 60" className="block h-[60px] w-[50px] drop-shadow-[1px_2px_1px_rgba(0,0,0,0.25)]">
      <defs><linearGradient id={`pg-${kind}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#e3e6e8" /></linearGradient></defs>
      <path d="M2 2h34l12 12v44H2z" fill={`url(#pg-${kind})`} stroke="#b9bfc2" strokeWidth="1" />
      <path d="M36 2v12h12z" fill="#d4d8da" stroke="#b9bfc2" strokeWidth="1" />
      {pdf
        ? <path d="M25 9c-4 5-3 12 2 17 4 4 9 6 13 5-5 0-11-4-13-9-2-5-1-10-2-13zM14 28c4-1 9-4 13-9" fill="none" stroke="#e5322d" strokeWidth="2.4" strokeLinecap="round" />
        : <g><rect x="12" y="10" width="26" height="22" rx="2" fill="#fff" stroke="#2f7bd0" strokeWidth="2" /><path d="M16 15l3 12 4-9 4 9 3-12" fill="none" stroke="#2f7bd0" strokeWidth="2.2" strokeLinejoin="round" /></g>}
      <rect x="2" y="36" width="46" height="16" fill={badge} />
      <text x="25" y="48.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="13" fill="#fff">{pdf ? 'PDF' : 'DOC'}</text>
    </svg>
  )
}
const PLATES: [string, string, string][] = [['#efe6d8', '#e4b968', '#7a9a4a'], ['#e8ddd0', '#c9723a', '#f4d98a'], ['#e9e3d6', '#b8553b', '#7f9f5c'], ['#f0e8da', '#d98aa0', '#f6e7b4']]
function FoodThumb({ i }: { i: number }) {
  const [bg, a, b] = PLATES[i % PLATES.length]
  return (
    <svg viewBox="0 0 130 90" className="block h-[90px] w-[130px]">
      <rect width="130" height="90" fill={bg} />
      <circle cx="65" cy="45" r="36" fill="#fff" /><circle cx="65" cy="45" r="28" fill={a} opacity=".85" />
      {[[52, 38, 8], [74, 52, 9], [68, 34, 6], [55, 56, 6], [80, 40, 5]].map(([x, y, r], k) => <circle key={k} cx={x} cy={y} r={r} fill={k % 2 ? b : '#f0c987'} />)}
    </svg>
  )
}
const folderBtn = 'mb-[4px] flex h-[40px] w-full cursor-pointer items-center gap-[3px] rounded-[3px] border px-[14px] text-left text-[14px]'
/* Folders are `file_folder` records (data { pages }); files are `library_file` records (data { folder }). */
export function FileLibrary() {
  const [tab, setTab] = useState<'folders' | 'upload'>('folders')
  const [folder, setFolder] = useState('General')
  const folders = useRecords<{ pages?: number }>('file_folder')
  const files = useRecords<{ folder?: string; size?: number }>('library_file', { query: `folder=${encodeURIComponent(folder)}` })
  const ed = useOpen<string>()
  const act = useAct()
  const list = files.rows ?? []
  const cur = folders.rows?.find(f => f.name === folder)
  const upload = (fl: FileList | null) => {
    if (!fl?.length) return
    const target = folder === 'My Files' || !cur ? 'General' : folder
    void act.run(async () => { for (const f of Array.from(fl)) await files.create(f.name, { folder: target, size: f.size }); setFolder(target); setTab('folders') }, 'upload')
  }
  const onFolder = (i: string) => {
    if (!cur) return
    if (i === 'Rename Folder') ed.toggle('folder')
    else if (i === 'New Folder') ed.toggle('newFolder')
    else if (i === 'Delete Folder') confirmRun(act, `the folder "${cur.name}"`, () => folders.remove(cur).then(() => setFolder('General')), 'folder')
  }
  return (
    <SettingsPage title="File Library" titleGap={20}>
      <div className="flex gap-[2px] bg-[#ebebeb]">
        {([['folders', 'File Library Folders'], ['upload', 'Upload to Library']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cx('cursor-pointer px-[10px] py-[7px] text-[14px] font-semibold', tab === k ? 'bg-primary text-white' : 'bg-white text-heading')}>{l}</button>
        ))}
      </div>
      <div className="@container h-[560px] overflow-auto bg-white px-[12px] pt-[29px] pb-[30px] md:px-[25px]">
        {tab === 'upload' ? (
          <>
            <label className="flex h-[200px] items-center justify-center rounded-[4px] border-2 border-dashed border-line text-[14px] text-muted"
              onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files) }}>
              Drag files here or <span className="ml-[4px] cursor-pointer text-link">browse</span>
              <input type="file" multiple aria-label="Upload to Library" className="hidden" onChange={e => upload(e.target.files)} />
            </label>
            <ErrLine err={act.errFor('upload')} />
          </>
        ) : (
          <div className="flex flex-col gap-[25px] @min-[600px]:flex-row">
            <div className="w-full shrink-0 @min-[600px]:w-[242px]">
              <div className="mb-[8px] text-[14px] text-heading">Folders</div>
              {(folders.rows ?? []).map(f => (
                <button key={f.id} onClick={() => { setFolder(f.name); ed.close() }} className={cx(folderBtn, f.name === folder ? 'border-primary bg-primary text-white' : 'border-[#d5dad9] bg-white text-[#3a6b63] hover:bg-[#f4f8f7]')}>
                  <FontAwesomeIcon icon={faFolderOpenRegular} className="text-[14px]" />{f.name}
                </button>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              {folder !== 'General' && folder !== 'My Files' && (
                <div className="absolute top-0 right-0">
                  <Dropdown align="right" trigger={() => <PBtn sm className="px-[10px] text-[13px] leading-[26px]">Folder Options <FontAwesomeIcon icon={faCaretDown} className="ml-[2px] text-[10px]" /></PBtn>}>
                    {['Rename Folder', 'New Folder', 'Delete Folder'].map(i => <MenuItem key={i} onClick={() => onFolder(i)}>{i}</MenuItem>)}
                  </Dropdown>
                </div>
              )}
              <ErrLine err={act.errFor('folder')} />
              {ed.open === 'folder' && cur && <InlineEdit className="mt-[40px] @min-[600px]:mt-[10px] @min-[600px]:mr-[140px]" label={`Rename ${cur.name}`} fields={[{ name: 'name', label: 'Folder Name', value: cur.name }]} onClose={ed.close}
                onSave={async v => { await folders.update(cur, { name: v.name }); for (const f of list) await files.update(f, { data: { folder: v.name } }); setFolder(v.name.trim()) }} />}
              {ed.open === 'newFolder' && <InlineEdit className="mt-[40px] @min-[600px]:mt-[10px] @min-[600px]:mr-[140px]" label="New Folder" fields={[{ name: 'name', label: 'Folder Name' }]} onClose={ed.close} onSave={v => folders.create(v.name, { pages: 1 })} />}
              {files.rows && (list.length === 0 ? <p className="pt-[30px] text-[14px] text-muted">This folder is empty.</p> : (
                <>
                  <div className="flex flex-wrap items-end gap-x-[24px] gap-y-[20px] pt-[10px]">
                    {list.map((f, i) => {
                      const pdf = f.name.endsWith('.pdf')
                      const img = /\.(png|jpe?g)$/.test(f.name)
                      return (
                        <div key={f.id} className="w-[118px]">
                          <div className="flex justify-center">{img ? <FoodThumb i={i} /> : <DocIcon kind={pdf ? 'pdf' : 'doc'} />}</div>
                          <div className="mt-[10px] flex items-center justify-between text-[14px]">
                            <span className="flex gap-[10px]"><FontAwesomeIcon icon={faDownload} className="text-[#8a9a98]" /><FontAwesomeIcon icon={faPencil} role="button" aria-label={`Rename ${f.name}`} className="cursor-pointer text-primary" onClick={() => ed.toggle(`f${f.id}`)} /></span>
                            <FontAwesomeIcon icon={faTrashCan} role="button" aria-label={`Delete ${f.name}`} className="cursor-pointer text-[#c0392b]" onClick={() => confirmRun(act, `"${f.name}"`, () => files.remove(f), 'files')} />
                          </div>
                          <div className="mt-[4px] w-[110px] text-left text-[11px] leading-[12px] break-all text-heading">{f.name}</div>
                        </div>
                      )
                    })}
                  </div>
                  <ErrLine err={act.errFor('files')} />
                  {list.map(f => ed.open === `f${f.id}` && <InlineEdit key={f.id} label={`Rename ${f.name}`} fields={[{ name: 'name', label: 'File Name', value: f.name }]} onClose={ed.close} onSave={v => files.update(f, { name: v.name })} />)}
                  <div className="mt-[40px] flex items-center gap-[4px] text-[14px] text-heading">
                    <span className="px-[6px] text-muted">‹</span>
                    {Array.from({ length: cur?.data.pages ?? 1 }, (_, k) => k + 1).map(p => <span key={p} className={cx('rounded-[3px] px-[8px] py-[2px]', p === 1 && 'bg-[#dfe3e2]')}>{p}</span>)}
                    <span className="px-[6px]">›</span>
                  </div>
                </>
              ))}
            </div>
          </div>
        )}
      </div>
    </SettingsPage>
  )
}

/* ---------------- Email Templates ---------------- */
/* `email_template` records: data { group }. */
const TEMPLATE_GROUPS = ['Contact Templates', 'General Event Templates']
export function EmailTemplates() {
  const recs = useRecords<{ group?: string }>('email_template')
  const ed = useOpen<string>()
  const act = useAct()
  const rows = recs.rows ?? []
  const groups = [...TEMPLATE_GROUPS, ...new Set(rows.map(r => r.data.group ?? '').filter(g => g && !TEMPLATE_GROUPS.includes(g)))]
  return (
    <SettingsPage title="Email Templates">
      <div className="mb-[25px] bg-white px-[15px] py-[12px]"><Checkbox label="Show deleted templates" /></div>
      {recs.rows && groups.map(title => (
        <div key={title} className="mb-[20px] bg-white px-[10px] pt-[12px] pb-[30px]">
          <div className="flex flex-wrap items-center gap-[8px] border-b border-line px-[10px] pb-[8px]">
            <h2 className="text-[20px] leading-[22px] text-primary">{title}</h2><PBtn sm className="h-[30px] px-[10px]" onClick={() => ed.toggle(title)}>Add Template</PBtn>
          </div>
          <NewName open={ed.open === title} label={`New ${title.replace(/s$/, '')}`} recs={recs} onClose={ed.close} data={{ group: title }} />
          <EditRows recs={recs} rows={rows.filter(r => (r.data.group ?? TEMPLATE_GROUPS[1]) === title)} head={false} smEdit striped={false} act={act} />
        </div>
      ))}
    </SettingsPage>
  )
}
