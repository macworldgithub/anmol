import { Fragment, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faUser, faKey, faArrowRight, faCircleInfo, faArrowDown, faCaretDown, faBackwardStep, faForwardStep, faCaretLeft, faCaretRight, faCircleQuestion } from '@fortawesome/free-solid-svg-icons'
import { BRAND } from '../../brand'
import { ROLES } from '../../data/options'
import { post, put, del } from '../../api/client'
import { refresh } from '../../api/store'
import { useConfig, useList, useRecords, moved, type SRecord } from '../../api/settings'
import { cx } from '../../components/kit'
import { Box, Checkbox, Crumb, ErrLine, GearMenu, Grip, InlineEdit, LinkTabs, Notice, PBtn, SettingsGear, SettingsPage, Table, TrashSq, WBtn, confirmRun, inCls, selCls, useAct, useOpen, type EditField } from './common'
import { CATS_BY_TAB, NO_CAT } from '../../data/settingsData'



const TZ = 'America/Chicago'
/** ISO -> 'March 02, 2026 11:37' (venue time) */
const fmtCreated = (iso: string) => {
  const d = new Date(iso)
  return `${d.toLocaleDateString('en-US', { timeZone: TZ, month: 'long', day: '2-digit', year: 'numeric' })} ${d.toLocaleTimeString('en-US', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`
}

/* ---------------- Users ---------------- */
interface SUser {
  id: number; name: string; first_name: string; last_name: string; title: string; email: string; role: string; created_at: string; active: boolean
  location_ids: number[]; alternate_emails: unknown[]; phone_numbers: unknown[]
}
const userBody = (u: Partial<SUser>, v: Record<string, string>) => ({
  first_name: v.first_name ?? u.first_name, last_name: v.last_name ?? u.last_name, title: v.title ?? u.title, email: v.email ?? u.email,
  alternate_emails: u.alternate_emails ?? [], phone_numbers: u.phone_numbers ?? [], role: v.role ?? u.role, location_ids: u.location_ids ?? [1],
  password: v.password || undefined,
})
const userFields = (u?: SUser): EditField[] => [
  { name: 'first_name', label: 'First Name', value: u?.first_name }, { name: 'last_name', label: 'Last Name', value: u?.last_name },
  { name: 'email', label: 'Email', type: 'email', value: u?.email }, { name: 'title', label: 'Title', value: u?.title },
  { name: 'role', label: 'Role', type: 'select', options: ROLES, value: u?.role ?? 'Sales Team' },
  { name: 'password', label: u ? 'New Password (optional)' : 'Password', type: 'password' },
]

export function Users() {
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [suspended, setSuspended] = useState(false)
  const [users, reload] = useList<SUser>(`/settings/users${suspended ? '?include_inactive=true' : ''}`)
  const ed = useOpen<string>()
  const act = useAct()
  const done = () => { reload(); void refresh() }
  const rows = (users ?? []).filter(u => u.name.toLowerCase().includes(q.toLowerCase()) && (!role || u.role === role))
  return (
    <SettingsPage title="Users">
      <Box className="@container px-[10px] pt-[20px] pb-[20px]">
        <div className="grid grid-cols-1 gap-x-[30px] gap-y-[10px] @min-[560px]:grid-cols-2 @min-[900px]:grid-cols-[1fr_1fr_1fr_1fr] @min-[900px]:gap-y-0">
          <label className="block"><span className="mb-[5px] block text-[14px] font-bold text-heading">Search by Name</span><input value={q} onChange={e => setQ(e.target.value)} className={cx(inCls, 'w-full')} /></label>
          <label className="block"><span className="mb-[5px] block text-[14px] font-bold text-heading">Filter by Location</span><select className={cx(selCls, 'w-full')}><option>All Locations</option><option>{BRAND.location}</option></select></label>
          <label className="block"><span className="mb-[5px] block text-[14px] font-bold text-heading">Filter by Role</span><select value={role} onChange={e => setRole(e.target.value)} className={cx(selCls, 'w-full')}><option value="">All Roles</option>{ROLES.map(r => <option key={r}>{r}</option>)}</select></label>
          <div className="hidden @min-[900px]:block" />
          <Checkbox label="Show Entire List" className="mt-[16px]" />
          <Checkbox label="Display Suspended Users" className="mt-[16px]" checked={suspended} onChange={setSuspended} />
        </div>
      </Box>
      <Box className="px-[10px] pt-[6px] pb-[10px]">
        <div className="-mx-[10px] flex justify-end border-b border-line px-[10px] pb-[6px]"><PBtn className="h-[32px]" onClick={() => ed.toggle('new')}><FontAwesomeIcon icon={faUser} />New User</PBtn></div>
        {ed.open === 'new' && <InlineEdit label="New User" fields={userFields()} onClose={ed.close} onSave={v => post('/settings/users', userBody({}, v)).then(done)} />}
        <ErrLine err={act.errFor()} />
        <div className="mt-[14px] overflow-x-auto"><table className="w-full min-w-[800px] table-fixed border-collapse">
          <thead><tr className="text-left text-[14px] text-body">{['Name', 'Email', 'Title', 'Role', ''].map((h, i) => <th key={h} className={cx('border-b border-line px-[8px] py-[8px] font-bold', ['w-[22%] 2xl:w-[334px]', 'w-[26%] 2xl:w-[417px]', 'w-[16%] 2xl:w-[295px]', 'w-[18%] 2xl:w-auto', 'w-[18%] 2xl:w-auto'][i])}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((u, i) => (
              <Fragment key={u.id}>
                <tr className={cx('border-b border-[#e7eaec]', i % 2 === 0 && 'bg-[#f9f9f9]')}>
                  <td className="px-[8px] py-[8px]"><a href="#" onClick={e => { e.preventDefault(); ed.toggle(`u${u.id}`) }} className="text-[14px] text-link">{u.name}</a>{!u.active && <i className="ml-[6px] text-[12px] text-muted">(suspended)</i>}<div className="text-[10px] text-body">created {fmtCreated(u.created_at)}</div></td>
                  <td className="px-[8px] py-[8px] align-top text-[14px] [overflow-wrap:anywhere]">{u.email}</td>
                  <td className="px-[8px] py-[8px] align-top text-[10px]"><span className="block pt-[3px]">{u.title}</span></td>
                  <td className="px-[8px] py-[8px] align-top text-[10px]"><span className="block pt-[3px]"><b>{BRAND.location}: {u.role}</b> (1 location)</span></td>
                  <td className="px-[8px] py-[8px] text-right align-top"><WBtn sm className="h-[30px]" onClick={() => ed.toggle(`p${u.id}`)}><FontAwesomeIcon icon={faKey} className="text-[11px]" />Reset Password</WBtn></td>
                </tr>
                {ed.open === `u${u.id}` && <tr><td colSpan={5}><InlineEdit label={`Edit ${u.name}`} fields={userFields(u)} onClose={ed.close} onSave={v => put(`/settings/users/${u.id}`, userBody(u, v)).then(done)}
                  extra={u.active && <button type="button" className="ml-auto h-[30px] cursor-pointer rounded-[3px] border border-line bg-white px-[10px] text-[13px] text-[#b34949]"
                    onClick={() => { if (confirm(`Suspend ${u.name}?`)) void act.run(() => post(`/settings/users/${u.id}/deactivate`).then(() => { ed.close(); done() })) }}>Suspend User</button>} /></td></tr>}
                {ed.open === `p${u.id}` && <tr><td colSpan={5}><InlineEdit label={`Reset password for ${u.name}`} fields={[{ name: 'password', label: 'New Password (10+ characters)', type: 'password' }]} onClose={ed.close}
                  onSave={v => v.password ? put(`/settings/users/${u.id}`, userBody(u, v)).then(done) : Promise.reject(new Error('Enter a new password.'))} /></td></tr>}
              </Fragment>
            ))}
          </tbody>
        </table></div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Locations ---------------- */
interface SAddress { address1: string; address2: string; city: string; state: string; zip_code: string; country: string; address_type: string }
interface SLocation { id: number; name: string; company: string; phone: string; address: SAddress }
interface SRoom { id: number; name: string; capacity: number | null; position: number; pseudo: boolean; location_id: number }
const andList = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')}, and ${a.at(-1)}` : a.join(''))

export function Locations() {
  const [locs, reloadLocs] = useList<SLocation>('/settings/locations')
  const [allRooms, reloadRooms] = useList<SRoom>('/settings/rooms')
  const [q, setQ] = useState('')
  const [applied, setApplied] = useState('')
  const ed = useOpen<string>()
  const act = useAct()
  const rooms = (allRooms ?? []).filter(r => !r.pseudo)
  const roomsDone = () => { reloadRooms(); void refresh() }
  const shown = (locs ?? []).filter(l => l.name.toLowerCase().includes(applied.toLowerCase()))
  const roomBtn = 'h-[26px] cursor-pointer rounded-[3px] border border-line bg-white px-[8px] text-[12px] text-heading hover:bg-[#f4f4f4] disabled:opacity-40'
  return (
    <SettingsPage title="Locations">
      <Box className="px-[15px] pt-[6px] pb-[20px]">
        <Notice tone="success">Need to add a location? Please <a href="#" className="text-[#3c763d]">submit a ticket.</a></Notice>
        <div className="-mx-[15px] mt-[20px] flex flex-wrap items-center gap-y-[8px] border-b border-line px-[15px] pb-[8px]">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name..." className={cx(inCls, 'min-w-0 max-w-[675px] flex-[1_1_220px]')} /><PBtn sm className="h-[30px] px-[10px]" onClick={() => setApplied(q)}>Apply</PBtn>
          <WBtn className="mr-[14px] ml-auto text-heading" onClick={() => ed.toggle('ids')}>View Location and Room IDs</WBtn>
        </div>
        {ed.open === 'ids' && <div className="my-[10px] border border-line bg-[#f9f9f9] p-[10px] text-[13px]">{(locs ?? []).map(l => <div key={l.id}><b>{l.name}</b>: location ID {l.id}</div>)}{rooms.map(r => <div key={r.id}>{r.name}: room ID {r.id}</div>)}</div>}
        {locs && <div className="-mr-[6px] -ml-[5px] mt-[18px] overflow-x-auto"><Table className="min-w-[460px] table-fixed [&_th:first-child]:w-[55%] 2xl:[&_th:first-child]:w-[661px]" cellCls="py-[6px] leading-[20px] align-top" head={['Name', 'Rooms']} rows={shown.map(l => [
          <><span className="mr-[6px] inline-block h-[10px] w-[10px] bg-[#c0392b]" /><span className="text-body">{l.name}</span><div className="mt-[2px] pl-[16px]"><PBtn sm onClick={() => ed.toggle(`loc${l.id}`)}>Edit Details</PBtn></div></>,
          <>{andList(rooms.filter(r => r.location_id === l.id).map(r => r.name))}<div className="mt-[2px] flex flex-wrap gap-[4px]"><PBtn sm onClick={() => ed.toggle('order')}>Organize Rooms</PBtn><PBtn sm onClick={() => ed.toggle('rooms')}>Edit Room Details</PBtn></div></>,
        ])} striped /></div>}
        {shown.map(l => ed.open === `loc${l.id}` && (
          <InlineEdit key={l.id} label={`Edit ${l.name}`} onClose={ed.close}
            fields={[{ name: 'name', label: 'Name', value: l.name }, { name: 'company', label: 'Company', value: l.company }, { name: 'phone', label: 'Phone', value: l.phone },
              { name: 'address1', label: 'Address', value: l.address.address1 }, { name: 'city', label: 'City', value: l.address.city }, { name: 'state', label: 'State', value: l.address.state }, { name: 'zip_code', label: 'Zip', value: l.address.zip_code }]}
            onSave={v => put(`/settings/locations/${l.id}`, { name: v.name, company: v.company, phone: v.phone, address: { ...l.address, address1: v.address1, city: v.city, state: v.state, zip_code: v.zip_code } }).then(reloadLocs)} />
        ))}
        {ed.open === 'order' && (
          <div aria-label="Organize Rooms" className="my-[10px] border border-line bg-[#f9f9f9] p-[10px] text-[14px]">
            <div className="mb-[8px] font-bold text-heading">Organize Rooms</div>
            <ErrLine err={act.errFor('order')} />
            {rooms.map((r, i) => (
              <div key={r.id} className="flex items-center gap-[6px] border-b border-line py-[4px]">
                <span className="flex-1">{r.name}</span>
                <button className={roomBtn} aria-label={`Move ${r.name} up`} disabled={i === 0} onClick={() => void act.run(() => post('/settings/rooms/order', { ids: moved(rooms, i, -1) }).then(roomsDone), 'order')}>▲</button>
                <button className={roomBtn} aria-label={`Move ${r.name} down`} disabled={i === rooms.length - 1} onClick={() => void act.run(() => post('/settings/rooms/order', { ids: moved(rooms, i, 1) }).then(roomsDone), 'order')}>▼</button>
              </div>
            ))}
            <button className={cx(roomBtn, 'mt-[8px]')} onClick={ed.close}>Done</button>
          </div>
        )}
        {ed.open === 'rooms' && (
          <div aria-label="Edit Room Details" className="my-[10px] border border-line bg-[#f9f9f9] p-[10px] text-[14px]">
            <div className="mb-[8px] font-bold text-heading">Edit Room Details</div>
            <ErrLine err={act.errFor('rooms')} />
            {rooms.map(r => (
              <form key={r.id} className="flex flex-wrap items-center gap-[6px] border-b border-line py-[4px]" onSubmit={e => {
                e.preventDefault(); const f = new FormData(e.currentTarget); const cap = String(f.get('capacity') ?? '').trim()
                void act.run(() => put(`/settings/rooms/${r.id}`, { name: String(f.get('name')), location_id: r.location_id, capacity: cap ? Number(cap) : null }).then(roomsDone), 'rooms')
              }}>
                <input name="name" aria-label="Room name" defaultValue={r.name} className={cx(inCls, 'h-[28px] w-[300px] max-w-full min-w-0')} />
                <input name="capacity" aria-label="Capacity" placeholder="Capacity" defaultValue={r.capacity ?? ''} className={cx(inCls, 'h-[28px] w-[110px] min-w-0')} />
                <button type="submit" className={roomBtn}>Save</button>
                <button type="button" aria-label={`Delete ${r.name}`} className={cx(roomBtn, 'text-[#b34949]')} onClick={() => confirmRun(act, `room "${r.name}"`, () => del(`/settings/rooms/${r.id}`).then(roomsDone), 'rooms')}>Delete</button>
              </form>
            ))}
            <form className="mt-[8px] flex flex-wrap items-center gap-[6px]" onSubmit={e => {
              e.preventDefault(); const form = e.currentTarget; const name = String(new FormData(form).get('name') ?? '')
              void act.run(() => post('/settings/rooms', { name, location_id: locs?.[0]?.id ?? 1 }).then(() => { form.reset(); roomsDone() }), 'rooms')
            }}>
              <input name="name" aria-label="New room name" placeholder="New room name" className={cx(inCls, 'h-[28px] w-[300px] max-w-full min-w-0')} />
              <button type="submit" className={roomBtn}>Add Room</button><button type="button" className={roomBtn} onClick={ed.close}>Done</button>
            </form>
          </div>
        )}
        <div className="-mr-[6px] mt-[20px] flex justify-end"><PBtn>Manage All Logos<FontAwesomeIcon icon={faArrowRight} className="ml-[6px]" /></PBtn></div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Custom Fields ---------------- */
const FIELD_TABS = ['Lead', 'Event', 'Booking', 'Account', 'Contact', 'Location']
interface SField { id: number; record_type: string; category_id: number | null; name: string; field_type: string; options: string[]; position: number }
interface SCat { id: number; record_type: string; name: string; position: number }
const TYPE_LABEL: Record<string, string> = {
  text: 'Text (short)', textarea: 'Text (long)', rich_text: 'Rich Text', date: 'Date', time: 'Time', number: 'Number', currency: 'Currency',
  select: 'Single Selection', multi_select: 'Multiple Selection', checkbox: 'Checkbox',
}
/* The API has no "required" flag for custom fields yet; these names show the (required) tag as on the reference. */
const REQUIRED = new Set(Object.values(CATS_BY_TAB).flatMap(cs => cs.flatMap(c => c.fields.filter(([, t]) => t.endsWith('*')).map(([n]) => n))))

export function CustomFields() {
  const [params, setParams] = useSearchParams()
  const fromUrl = FIELD_TABS.find(t => t.toLowerCase() === params.get('model_type')?.toLowerCase())
  const tab = fromUrl ?? 'Event'
  const setTab = (t: string) => setParams({ model_type: t.toLowerCase() })
  const rt = tab.toLowerCase()
  const [fields, reloadFields] = useList<SField>(`/settings/custom_fields?record_type=${rt}`)
  const [catRows, reloadCats] = useList<SCat>(`/settings/custom_field_categories?record_type=${rt}`)
  const ed = useOpen<string>()
  const act = useAct()
  const loaded = fields !== null && catRows !== null
  const loose = (fields ?? []).filter(f => f.category_id == null)
  const cats: { cat: SCat | null; name: string; fields: SField[] }[] = []
  if (loose.length || catRows?.length) cats.push({ cat: null, name: NO_CAT, fields: loose })
  for (const c of catRows ?? []) cats.push({ cat: c, name: c.name, fields: (fields ?? []).filter(f => f.category_id === c.id) })
  const fieldForm = (f: SField | null, catId: number | null) => (
    <InlineEdit label={f ? `Edit ${f.name}` : `New ${tab} Field`} onClose={ed.close}
      fields={[
        { name: 'name', label: 'Name', value: f?.name }, { name: 'field_type', label: 'Type', type: 'select', options: Object.entries(TYPE_LABEL), value: f?.field_type ?? 'text' },
        { name: 'category_id', label: 'Category', type: 'select', options: [['', 'No Category'], ...(catRows ?? []).map(c => [String(c.id), c.name] as [string, string])], value: String(f ? f.category_id ?? '' : catId ?? '') },
        { name: 'options', label: 'Options (one per line, for selections)', type: 'textarea', value: f?.options.join('\n') },
      ]}
      onSave={v => {
        const body = { record_type: rt, name: v.name, field_type: v.field_type, category_id: v.category_id ? Number(v.category_id) : null, options: v.options.split('\n').map(o => o.trim()).filter(Boolean) }
        return (f ? put(`/settings/custom_fields/${f.id}`, body) : post('/settings/custom_fields', body)).then(reloadFields)
      }} />
  )
  return (
    <SettingsPage title={`${tab} Fields`}>
      <div><LinkTabs bold tabs={FIELD_TABS.map(t => ({ key: t, label: `${t} Fields` }))} active={tab} onChange={setTab} /></div>
      <Box className="px-[15px] pt-[6px] pb-[35px]">
        <div className="-mx-[15px] flex flex-wrap items-center justify-between gap-x-[10px] gap-y-[8px] border-b border-line px-[15px] pb-[6px]">
          <Checkbox disabled label="Show retired/deleted fields" className="text-[14px] text-muted" />
          <div className="flex flex-wrap gap-[14px] gap-y-[8px]">{tab !== 'Lead' && <PBtn onClick={() => ed.toggle('newField')}>+ New {tab} Field</PBtn>}<PBtn onClick={() => ed.toggle('newCat')}>+ New {tab} Category</PBtn></div>
        </div>
        {ed.open === 'newField' && fieldForm(null, null)}
        {ed.open === 'newCat' && <InlineEdit label={`New ${tab} Category`} fields={[{ name: 'name', label: 'Name' }]} onClose={ed.close} onSave={v => post('/settings/custom_field_categories', { record_type: rt, name: v.name }).then(reloadCats)} />}
        <Notice className="mx-[10px] mt-[16px]">You can set the arrangement of your custom fields per category. To do this, drag the fields into the order you would like. Note that custom fields are displayed in 2 columns on your events; the first half of the fields are in column 1 and the second half in column 2. The dark black line denotes where the columns are split.</Notice>
      </Box>
      {loaded && cats.length === 0 && <p className="pt-[25px] text-[14px] font-bold text-body">Create a field or field category to get started.</p>}
      {cats.map(({ cat, name, fields: fs }) => {
        const split = Math.ceil(fs.length / 2)
        const key = `c${cat?.id ?? 0}`
        return (
          <Box key={key} className={cx('@container pt-[29px]', fs.length ? 'pb-[35px]' : 'pb-[25px]')}>
            <div className="flex flex-wrap items-center gap-y-[8px] pb-[18px] pl-[25px]">
              <h2 className="w-full min-w-0 text-[20px] leading-[22px] text-[#31625b] [overflow-wrap:anywhere] @min-[760px]:w-[min(822px,calc(67cqw-20px))]">{cat && <Grip big />}{name}</h2>
              <span className="text-[14px] font-bold text-heading">Type</span>
              {cat && <div className="ml-auto flex gap-[10px] pr-[8px]"><WBtn onClick={() => ed.toggle(`add${cat.id}`)}>+ Add Field</WBtn><PBtn onClick={() => ed.toggle(`cat${cat.id}`)}>Edit</PBtn>
                <TrashSq label={`Delete ${name}`} onClick={() => confirmRun(act, `category "${name}"`, () => del(`/settings/custom_field_categories/${cat.id}`).then(reloadCats), key)} /></div>}
            </div>
            <ErrLine err={act.errFor(key)} className="pl-[25px]" />
            {cat && ed.open === `add${cat.id}` && fieldForm(null, cat.id)}
            {cat && ed.open === `cat${cat.id}` && <InlineEdit label={`Edit ${name}`} fields={[{ name: 'name', label: 'Name', value: name }]} onClose={ed.close} onSave={v => put(`/settings/custom_field_categories/${cat.id}`, { record_type: rt, name: v.name }).then(reloadCats)} />}
            {fs.length === 0 && <div className="border-t border-line pb-[35px]" />}
            {fs.map((f, i) => (
              <Fragment key={f.id}>
                <div className={cx('flex min-h-[41px] flex-wrap items-center gap-y-[4px] border-t py-[4px] text-[14px] @min-[760px]:py-0', i === split ? 'border-t-2 border-heading' : 'border-line', i % 2 === 0 && 'bg-[#f9f9f9]')}>
                  <span className="w-full min-w-0 pl-[5px] [overflow-wrap:anywhere] @min-[760px]:w-[min(842px,67cqw)]"><Grip />{f.name}</span>
                  <span className="pl-[5px] @min-[760px]:pl-0">{TYPE_LABEL[f.field_type] ?? f.field_type}{REQUIRED.has(f.name) && <small className="ml-[4px] text-[10px] text-[#a94442]">(required)</small>}</span>
                  <div className="ml-auto flex gap-[6px] pr-[3px]"><PBtn className="h-[34px]" onClick={() => ed.toggle(`f${f.id}`)}>Edit</PBtn>
                    <TrashSq label={`Retire ${f.name}`} onClick={() => { if (confirm(`Retire the field "${f.name}"?`)) void act.run(() => post(`/settings/custom_fields/${f.id}/retire`).then(reloadFields), `f${f.id}`) }} /></div>
                </div>
                <ErrLine err={act.errFor(`f${f.id}`)} />
                {ed.open === `f${f.id}` && fieldForm(f, f.category_id)}
              </Fragment>
            ))}
          </Box>
        )
      })}
    </SettingsPage>
  )
}

/* ---------------- Direct Book (tabbed) ---------------- */
const DB_TABS = [
  { key: 'configure', label: 'Configure', to: '/settings/direct_bookings/configure' },
  { key: 'hours', label: 'Hours', to: '/settings/direct_bookings/hours' },
  { key: 'capacity', label: 'Capacity', to: '/settings/direct_bookings/capacity' },
  { key: 'promo', label: 'Promo Codes', to: '/settings/promo_codes' },
  { key: 'forms', label: 'Forms', to: '/settings/direct_booking_forms' },
]
const DB_STYLES = ['On-Premise Event', 'Large Party Reservation', 'Full-Service Catering']
const HRS = Array.from({ length: 25 }, (_, i) => `${i}:00 hrs`)

function DirectBook({ tab, children, t13 }: { tab: string; children: React.ReactNode; t13?: boolean }) {
  return (
    <div className={cx('pr-[7px] pl-[15px] pb-[40px]', t13 && '[&_.text-\\[14px\\]:not(.font-bold):not(.font-semibold)]:text-[13px]')}>
      <SettingsGear />
      <Crumb className="mb-[21px] -mr-[7px]">Direct Book</Crumb>
      <LinkTabs tabs={DB_TABS} active={tab} />
      <div className="@container border border-t-0 border-line bg-white px-[12px] pt-[21px] pb-[30px] md:px-[25px]">{children}</div>
    </div>
  )
}

function Side({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-[15px] px-[10px] pt-[25px] @min-[860px]:grid-cols-[389px_1fr]">
      <div><h3 className="text-[16px] leading-[20px] font-normal">{title}</h3><p className="mt-[8px] text-[14px] text-heading">{text}</p></div>
      <div className="@container min-w-0">{children}</div>
    </div>
  )
}

/* Made-up blackout dates in the same style as the reference chips. */


/** Small read-only month calendar (Blackout Dates). */
/** Small month calendar (Blackout Dates). While editing, clicking a day adds or removes it as a blackout date. */
function MiniMonth({ onPick }: { onPick?: (iso: string) => void }) {
  const days = Array.from({ length: 31 }, (_, i) => i + 1)
  const lead = 2 /* Dec 1, 2026 is a Tuesday */
  return (
    <div className="w-[217px] shrink-0 text-center text-[14px] text-heading">
      <div className="flex items-center justify-between px-[8px] pb-[8px]"><span className="text-[16px]">December 2026</span><span className="flex gap-[20px] text-[10px] text-[#888]"><FontAwesomeIcon icon={faCaretLeft} /><FontAwesomeIcon icon={faCaretRight} /></span></div>
      <div className="grid grid-cols-7">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => <span key={d} className="h-[34px] text-[12px] leading-[34px] text-[#888]">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={'b' + i} />)}
        {days.map(d => <span key={d} onClick={onPick && (() => onPick(`2026-12-${String(d).padStart(2, '0')}`))} className={cx('h-[34px] text-[15px] leading-[34px]', d === 9 && 'font-bold text-[#c9302c]', onPick && 'cursor-pointer hover:bg-[#eee]')}>{d}</span>)}
      </div>
    </div>
  )
}

type Range = { min_duration_hours: number; max_duration_hours: number; hide_end_time: boolean }
interface DBConfig {
  durations?: Record<string, Range>
  lead_times?: Record<string, { min_days: number | null; max_days: number | null }>
  full_payment_on_booking?: Record<string, boolean>
  deposit_percentage?: number
  deposit_percentages?: Record<string, number>
  [k: string]: unknown
}
const DEP_STYLES = ['On-Premise Event', 'Large Party Reservation', 'Full-Service Catering', 'Drop-Off Catering', 'Pick-Up Catering']
const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s))

export function DirectBookConfigure() {
  const [bt, setBt] = useState('On-Premise Events')
  const cfg = useConfig<DBConfig>('direct_book')
  const bo = useConfig<{ dates?: string[] }>('blackout_dates')
  const [draft, setDraft] = useState<DBConfig | null>(null)
  const [dates, setDates] = useState<string[] | null>(null)
  const [editing, setEditing] = useState(false)
  const act = useAct()
  const v: DBConfig = draft ?? cfg.data ?? {}
  const ds = dates ?? bo.data?.dates ?? []
  const set = (f: (d: DBConfig) => DBConfig) => setDraft(f(structuredClone(v)))
  const range = (s: string): Range => v.durations?.[s] ?? { min_duration_hours: 0, max_duration_hours: 0, hide_end_time: false }
  const setRange = (s: string, p: Partial<Range>) => set(d => ({ ...d, durations: { ...d.durations, [s]: { ...range(s), ...p } } }))
  const lt = (s: string) => v.lead_times?.[s] ?? { min_days: null, max_days: null }
  const setLt = (s: string, p: Partial<{ min_days: number | null; max_days: number | null }>) => set(d => ({ ...d, lead_times: { ...d.lead_times, [s]: { ...lt(s), ...p } } }))
  const pct = (s: string) => v.deposit_percentages?.[s] ?? v.deposit_percentage ?? 100
  const toggleDate = (iso: string) => setDates(ds.includes(iso) ? ds.filter(d => d !== iso) : [...ds, iso].sort())
  const save = () => void act.run(async () => {
    if (draft) { await cfg.save(draft); setDraft(null) }
    if (dates) { await bo.save({ ...bo.data, dates }); setDates(null) }
    setEditing(false)
  })
  const off = !editing
  return (
    <DirectBook tab="configure" t13>
      <label className="block text-[14px] font-bold text-heading">Location</label>
      <div className="mt-[6px] flex flex-wrap gap-[6px]">
        <div className={cx(selCls, 'flex h-[28px] w-[660px] max-w-full items-center justify-between bg-[#f5f5f5] px-[8px]')}><span>All locations <span className="ml-[3px] inline-flex h-[20px] w-[50px] items-center justify-center rounded-full bg-rv-chip text-[9px] text-rv-chip-text">defaults</span></span><FontAwesomeIcon icon={faCaretDown} className="text-[11px] text-black" /></div>
        <PBtn sm className="px-[10px] text-[14px] leading-[26px]">Copy to locations</PBtn>
      </div>
      <Notice tone="warning" className="mt-[16px] py-[12px] leading-[25px]">Please note you are viewing the default settings for all locations that do not have override settings applied.<br /><i>Default settings can only be edited by Customer Admins.</i></Notice>
      <h2 className="mt-[20px] border-y border-line px-[15px] py-[14px] text-[20px] leading-[22px]">General</h2>
      <Side title="Event duration limits" text="Configure the minimum and maximum event durations in hours for Direct Book events.">
        <div className="grid grid-cols-2 gap-x-[16px] @min-[420px]:grid-cols-[minmax(0,484px)_minmax(110px,1fr)_minmax(110px,1fr)] border-b border-line px-[10px] pt-[28px] pb-[10px] text-[14px] font-bold text-heading"><span className="hidden @min-[420px]:block" /><span>Minimum</span><span>Maximum</span></div>
        {DB_STYLES.map(s => (
          <div key={s} className="grid grid-cols-2 gap-x-[16px] @min-[420px]:grid-cols-[minmax(0,484px)_minmax(110px,1fr)_minmax(110px,1fr)] gap-y-[6px] border-b border-line px-[10px] pt-[8px] pb-[16px] last:border-b-0">
            <b className="col-span-2 pt-0 text-[14px] text-heading @min-[420px]:col-span-1">{s}</b>
            <div><select aria-label={`${s} minimum hours`} disabled={off} value={range(s).min_duration_hours} onChange={e => setRange(s, { min_duration_hours: +e.target.value })} className={cx(selCls, 'w-full')}>{HRS.map((h, i) => <option key={h} value={i}>{h}</option>)}</select><Checkbox disabled={off} checked={range(s).hide_end_time} onChange={x => setRange(s, { hide_end_time: x })} label={<>DO NOT Display End Time <FontAwesomeIcon icon={faCircleQuestion} className="text-[13px] text-[#999]" /></>} className="mt-[10px] text-muted" /></div>
            <select aria-label={`${s} maximum hours`} disabled={off} value={range(s).max_duration_hours} onChange={e => setRange(s, { max_duration_hours: +e.target.value })} className={cx(selCls, 'w-full')}>{HRS.map((h, i) => <option key={h} value={i}>{h}</option>)}</select>
          </div>
        ))}
      </Side>
      <Side title="Lead time limits" text="Configure the lead time required for Direct Book events in number of days. Leave the fields blank for no minimum or maximum.">
        <div className="grid grid-cols-2 gap-x-[16px] @min-[420px]:grid-cols-[minmax(0,333px)_minmax(80px,1fr)_minmax(80px,1fr)] border-b border-line px-[10px] pt-[28px] pb-[10px] text-[14px] font-bold text-heading"><span className="hidden @min-[420px]:block" /><span>Minimum</span><span>Maximum</span></div>
        {DEP_STYLES.map(s => (
          <div key={s} className="grid grid-cols-2 gap-x-[16px] @min-[420px]:grid-cols-[minmax(0,333px)_minmax(80px,1fr)_minmax(80px,1fr)] gap-y-[6px] border-b border-line px-[10px] pt-[8px] pb-[13px] last:border-b-0">
            <b className="col-span-2 pt-0 text-[14px] text-heading @min-[420px]:col-span-1">{s}</b>
            <input aria-label={`${s} minimum days`} disabled={off} value={lt(s).min_days ?? ''} onChange={e => setLt(s, { min_days: numOrNull(e.target.value) })} className={cx(inCls, 'h-[34px] min-w-0')} />
            <input aria-label={`${s} maximum days`} disabled={off} value={lt(s).max_days ?? ''} onChange={e => setLt(s, { max_days: numOrNull(e.target.value) })} className={cx(inCls, 'h-[34px] min-w-0')} />
          </div>
        ))}
      </Side>
      <Side title="Billing Details" text="Select all that would apply for the event style in question. When an event request gets submitted, only the Billing Details available for that location will populate on the Direct Book event documents.">
        <div className="pt-[30px]">
          <LinkTabs tabs={['On-Premise Events', 'Large Party Reservation', 'Full-Service Catering', 'Drop-Off Catering', 'Pick-Up Catering'].map(k => ({ key: k, label: k }))} active={bt} onChange={setBt} />
          <div className="grid grid-cols-1 gap-[30px] border border-t-0 border-line px-[15px] py-[25px] @min-[600px]:grid-cols-2 @min-[600px]:px-[30px]">
            <div>
              <h3 className="text-[20px] leading-[22px] font-normal">Billing Details</h3>
              <p className="mt-[12px] text-[14px] text-heading">Choose all applicable billing details for the specified event style. Note: only billing details relevant to the event location will populate in your Direct Book documents.</p>
              <div className="mt-[14px] flex flex-col items-start gap-[4px]">{['Credit Card Processing Fee', 'Delivery', 'Family Style', 'Gratuity', 'Sales Tax'].map((b, i) => <Checkbox disabled key={b} label={b} defaultChecked={i !== 2 && i !== 3} className="flex text-muted" />)}</div>
            </div>
            <div>
              <h3 className="text-[20px] leading-[22px] font-normal">Room Rental</h3>
              <div className="mt-[16px] grid grid-cols-2 gap-[20px]"><Checkbox disabled label="Enable Room Rental" className="text-muted" /><Checkbox disabled label="Exclude Room Rental from F&B Minimum" defaultChecked className="text-muted" /></div>
            </div>
            <div className="pt-[30px] @min-[600px]:col-span-2">
              <h3 className="text-[20px] leading-[22px] font-normal">F&B Minimum</h3>
              <p className="mt-[12px] text-[14px] text-heading">By selecting items, you are restricting the categories that will contribute to the F&B minimum amount for the specified event style. If no items are selected, all categories will be counted towards the F&B minimum amount. Note: only selections relevant to the event location will populate in your Direct Book documents.</p>
              <div className="mt-[14px] flex flex-col items-start gap-[4px]">{['Food', 'Beverage', 'Heading', 'Labor', 'Equipment', 'Delivery'].map(b => <Checkbox disabled key={b} label={b} className="flex" />)}</div>
              <fieldset className="mt-[18px] rounded-[2px] border border-line px-[10px] pt-[4px] pb-[14px]">
                <legend className="px-[5px] text-[14px] text-heading">Unmet Minimum Applied Billing Details</legend>
                <p className="text-[14px] text-heading">Choose all applicable billing details for the specified event style that will apply towards the unmet F&B minimum. Note: only selections relevant to the event location will populate in your Direct Book documents.</p>
                <div className="mt-[10px] flex flex-col items-start gap-[4px] pl-[6px]">{['Credit Card Processing Fee', 'Delivery', 'Family Style', 'Gratuity', 'Sales Tax'].map(b => <Checkbox disabled key={b} label={b} className="flex" />)}</div>
              </fieldset>
            </div>
          </div>
        </div>
      </Side>
      <Side title="Deposit" text="Set a deposit amount for each Direct Book event.">
        <div className="w-full max-w-[508px] pt-[30px]">
          <div className="grid grid-cols-[minmax(0,147px)_minmax(0,170px)_1fr] @min-[500px]:grid-cols-[147px_170px_1fr] border-b border-line px-[8px] pb-[6px] text-[14px] leading-[20px] font-bold text-heading"><span /><span>Full Payment Due<br />Upon Booking?</span><span>Percentage</span></div>
          {DEP_STYLES.map(st => {
            const full = !!v.full_payment_on_booking?.[st]
            return (
              <div key={st} className="grid min-h-[76px] grid-cols-[minmax(0,147px)_minmax(0,170px)_1fr] @min-[500px]:grid-cols-[147px_170px_1fr] border-b border-line px-[8px] pt-[8px] text-[14px] text-heading last:border-b-0">
                <span className="pr-[10px] leading-[20px]">{st}</span>
                <span><span role="switch" aria-checked={full} aria-label={`${st} full payment`} onClick={() => { if (!off) set(d => ({ ...d, full_payment_on_booking: { ...d.full_payment_on_booking, [st]: !full } })) }}
                  className={cx('relative inline-block h-[24px] w-[50px] rounded-full', full ? 'bg-primary' : 'bg-[#cfcfcf]', !off && 'cursor-pointer')}><span className={cx('absolute top-[2px] h-[20px] w-[20px] rounded-full bg-white', full ? 'left-[2px]' : 'right-[2px]')} /></span></span>
                <span className="flex h-[34px]"><input aria-label={`${st} deposit percentage`} disabled={off} value={pct(st)} onChange={e => set(d => ({ ...d, deposit_percentages: { ...Object.fromEntries(DEP_STYLES.map(x => [x, pct(x)])), ...d.deposit_percentages, [st]: Number(e.target.value) || 0 } }))} className={cx(inCls, 'w-[90px] min-w-0 @min-[480px]:w-[144px]')} /><span className="flex w-[38px] shrink-0 items-center justify-center border border-l-0 border-[#e5e6e7]">%</span></span>
              </div>
            )
          })}
        </div>
      </Side>
      <Side title="Blackout Dates" text="Dates selected here will be unavailable for online booking.">
        <div className="flex flex-wrap gap-[20px] pt-[10px]">
          <MiniMonth onPick={off ? undefined : toggleDate} />
          <div className="grid max-w-[870px] min-w-0 flex-[1_1_100px] grid-cols-[repeat(auto-fill,100px)] content-start gap-x-[10px] gap-y-[5px]">{ds.map(d => <span key={d} title={off ? undefined : 'Remove'} onClick={off ? undefined : () => toggleDate(d)} className={cx('bg-[#e6e6e6] py-[2px] text-center text-[15px] leading-[18px] text-heading', !off && 'cursor-pointer hover:line-through')}>{d}</span>)}</div>
        </div>
      </Side>
      {editing && <p className="mt-[16px] text-right text-[13px] text-muted">Editing the default settings: change the values above, then click Save.</p>}
      <ErrLine err={act.errFor()} className="text-right" />
      <div className="mt-[20px] flex justify-end"><PBtn className={editing ? '' : 'opacity-60'} onClick={() => (editing ? save() : setEditing(true))}>Save</PBtn></div>
    </DirectBook>
  )
}

/* Weekly hours per location, stored in the `direct_book_hours` config: { locations: { [id]: { Sunday: { open, close, closed } … } } }. */
type DayHours = { open: string; close: string; closed: boolean }
export function DirectBookHours() {
  const [locs] = useList<SLocation>('/settings/locations')
  const cfg = useConfig<{ locations?: Record<string, Record<string, DayHours>> }>('direct_book_hours')
  const [loc, setLoc] = useState('')
  const act = useAct()
  const hours = cfg.data?.locations?.[loc] ?? {}
  return (
    <DirectBook tab="hours">
      <h2 className="border-y border-line px-[15px] py-[12px] text-[20px] leading-[22px]">Location Hours</h2>
      <div className="grid grid-cols-1 gap-[30px] px-[10px] pt-[14px] pb-[40px] @min-[860px]:grid-cols-[410px_1fr]">
        <label className="block"><span className="mb-[6px] block text-[14px] font-bold text-heading">Location</span><select value={loc} onChange={e => setLoc(e.target.value)} className={cx(selCls, 'w-[378px] max-w-full')}><option value="">Select a Location</option>{(locs ?? [{ id: 1, name: BRAND.location }]).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
        {!loc ? <p className="text-[14px] text-heading">Please select a location to set hours.</p> : (
          <form key={loc} aria-label="Location hours" className="@container min-w-0 text-[14px] text-heading" onSubmit={e => {
            e.preventDefault(); const f = new FormData(e.currentTarget)
            const next = Object.fromEntries(WEEKDAYS.map(d => [d, { open: String(f.get(`${d}-open`) ?? ''), close: String(f.get(`${d}-close`) ?? ''), closed: !!f.get(`${d}-closed`) }]))
            void act.run(() => cfg.save({ ...cfg.data, locations: { ...cfg.data?.locations, [loc]: next } }))
          }}>
            <div className="grid grid-cols-[80px_minmax(0,1fr)_minmax(0,1fr)_auto] gap-x-[10px] border-b border-line pb-[6px] font-bold @min-[480px]:grid-cols-[140px_130px_130px_1fr]"><span>Day</span><span>Opens</span><span>Closes</span><span>Closed</span></div>
            {WEEKDAYS.map(d => (
              <div key={d} className="grid grid-cols-[80px_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-x-[10px] border-b border-line py-[5px] @min-[480px]:grid-cols-[140px_130px_130px_1fr]">
                <span>{d}</span>
                <input type="time" name={`${d}-open`} aria-label={`${d} opens`} defaultValue={hours[d]?.open ?? ''} className={cx(inCls, 'h-[30px] w-full min-w-0 px-[6px]')} />
                <input type="time" name={`${d}-close`} aria-label={`${d} closes`} defaultValue={hours[d]?.close ?? ''} className={cx(inCls, 'h-[30px] w-full min-w-0 px-[6px]')} />
                <input type="checkbox" name={`${d}-closed`} aria-label={`${d} closed`} defaultChecked={hours[d]?.closed} className="h-[16px] w-[16px] accent-primary" />
              </div>
            ))}
            <ErrLine err={act.errFor()} />
            <div className="mt-[12px] flex justify-end"><PBtn>Save Hours</PBtn></div>
          </form>
        )}
      </div>
    </DirectBook>
  )
}

const CAP_STYLES = ['On-premise Event', 'Large Party Reservation', 'Pick-up Catering', 'Drop-Off Catering', 'Full-Service Catering']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/* Stored in the `direct_book_capacity` config: { styles: { [style]: { default: { [weekday]: { start, end, max_events } }, seasonal: [...] } } }. */
type Cap = { start: string; end: string; max_events: number }
type CapStyle = { default?: Record<string, Cap>; seasonal?: { name: string; start: string; end: string; max_events: number }[] }

/* research/screenshots/66-directbook-capacity-*.png */
export function DirectBookCapacity() {
  const [st, setSt] = useState(CAP_STYLES[0])
  const cfg = useConfig<{ styles?: Record<string, CapStyle> }>('direct_book_capacity')
  const [draft, setDraft] = useState<Record<string, CapStyle> | null>(null)
  const ed = useOpen<string>()
  const act = useAct()
  const styles = draft ?? cfg.data?.styles ?? {}
  const cur = styles[st] ?? {}
  const setCur = (c: CapStyle) => setDraft({ ...styles, [st]: c })
  const addBtn = 'h-[30px] cursor-pointer rounded-[3px] border border-line bg-white px-[10px] text-[14px] text-heading hover:bg-[#f4f4f4]'
  const capForm = (label: string, init: Partial<Cap & { name: string }>, withName: boolean, onOk: (v: Record<string, string>) => void) => (
    <InlineEdit label={label} onClose={ed.close} onSave={async v => { if (!v.max_events || isNaN(+v.max_events)) throw new Error('Max. events must be a number.'); onOk(v) }}
      fields={[...(withName ? [{ name: 'name', label: 'Name', value: init.name }, { name: 'from', label: 'From', type: 'date' as const }, { name: 'to', label: 'To', type: 'date' as const }] : []),
        { name: 'start', label: 'Available from', value: init.start ?? '9:00' }, { name: 'end', label: 'Available until', value: init.end ?? '23:00' }, { name: 'max_events', label: 'Max. Events', value: init.max_events != null ? String(init.max_events) : '' }]} />
  )
  return (
    <DirectBook tab="capacity">
      <label className="block text-[14px] font-bold text-heading">Location</label>
      <div className="mt-[6px] flex flex-wrap items-center gap-x-[43px] gap-y-[8px]">
        <div className={cx(selCls, 'flex h-[28px] w-[400px] max-w-full items-center justify-between bg-[#f5f5f5] px-[8px]')}><span>All locations <span className="ml-[3px] inline-flex h-[20px] w-[50px] items-center justify-center rounded-full bg-rv-chip text-[9px] text-rv-chip-text">defaults</span></span><FontAwesomeIcon icon={faCaretDown} className="text-[11px] text-black" /></div>
        <PBtn sm className="px-[10px] text-[14px] leading-[26px]">Copy to locations</PBtn>
      </div>
      <div className="mt-[22px] grid grid-cols-1 gap-[17px] @min-[860px]:grid-cols-[388px_1fr]">
        <div>{CAP_STYLES.map(x => (
          <button key={x} onClick={() => { setSt(x); ed.close() }} className={cx('block h-[40px] w-full cursor-pointer border-l-[3px] px-[16px] text-left text-[14px] text-heading', x === st ? 'border-primary bg-[#f2f2f2] font-semibold' : 'border-transparent hover:bg-[#f7f7f7]')}>{x}</button>
        ))}</div>
        <div className="min-w-0">
          <h2 className="text-[18px] leading-[22px] font-semibold text-heading">Default &amp; Seasonal Capacity Planning</h2>
          <p className="mt-[18px] text-[14px] text-body">Configure default capacity rules and seasonal overrides for this event style.</p>
          <h3 className="mt-[22px] text-[16px] font-semibold text-heading">Default</h3>
          <div className="mt-[22px] grid grid-cols-[minmax(0,304px)_minmax(0,360px)_minmax(140px,1fr)] border-b border-line px-[12px] pb-[8px] text-[14px] font-semibold text-heading"><span className="pr-[8px]">Day of Week</span><span className="pr-[8px]">Available Hours</span><span>Max. Events</span></div>
          {WEEKDAYS.map(d => {
            const c = cur.default?.[d]
            return (
              <Fragment key={d}>
                <div className="grid min-h-[49px] grid-cols-[minmax(0,304px)_minmax(0,360px)_minmax(140px,1fr)] items-start border-b border-line px-[12px] pt-[10px] text-[14px]">
                  <span className="pr-[8px] text-heading">{d}</span>{c ? <span className="pr-[8px] text-heading">{c.start} - {c.end}</span> : <i className="pr-[8px] text-muted">No capacity set</i>}
                  <span className="flex flex-wrap items-start justify-end gap-[10px] pb-[6px]">{c && <span className="mr-auto pt-[4px] text-heading">{c.max_events}</span>}
                    {c && <button className={addBtn} aria-label={`Clear ${d}`} onClick={() => { const { [d]: _, ...rest } = cur.default ?? {}; void _; setCur({ ...cur, default: rest }) }}>Clear</button>}
                    <button className={addBtn} aria-label={`${c ? 'Edit' : 'Add'} ${d} capacity`} onClick={() => ed.toggle(d)}>{c ? 'Edit' : '+ Add'}</button></span>
                </div>
                {ed.open === d && capForm(`${d} capacity`, c ?? {}, false, v => setCur({ ...cur, default: { ...cur.default, [d]: { start: v.start, end: v.end, max_events: +v.max_events } } }))}
              </Fragment>
            )
          })}
          <div className="mt-[32px] flex items-center justify-between border-t border-line pt-[18px]"><h3 className="text-[16px] font-semibold text-heading">Seasonal Overrides</h3><button className={addBtn} aria-label="Add seasonal override" onClick={() => ed.toggle('season')}>+ Add</button></div>
          {ed.open === 'season' && capForm('Seasonal override', {}, true, v => setCur({ ...cur, seasonal: [...(cur.seasonal ?? []), { name: v.name, start: v.from, end: v.to, max_events: +v.max_events }] }))}
          {(cur.seasonal ?? []).map((s, i) => (
            <div key={i} className="flex items-center border-b border-line py-[8px] text-[14px] text-heading"><span className="flex-1">{s.name} ({s.start} - {s.end}): {s.max_events} events</span>
              <button className={addBtn} onClick={() => setCur({ ...cur, seasonal: cur.seasonal!.filter((_, j) => j !== i) })}>Remove</button></div>
          ))}
          <div className="mt-[18px] flex items-center justify-between border-t border-line pt-[18px]"><h3 className="text-[18px] font-semibold text-heading">Auto-Approval</h3><button className={addBtn}>+ Add</button></div>
          <p className="mt-[12px] text-[14px] text-body">Automatically accept bookings that meet the criteria you define.</p>
        </div>
      </div>
      <ErrLine err={act.errFor()} className="text-right" />
      <div className="mt-[30px] flex justify-end gap-[10px] border-t border-line pt-[18px]">
        <PBtn className={draft ? '' : 'border-[#9cb8b4] bg-[#9cb8b4] hover:bg-[#9cb8b4]'} onClick={() => { if (draft) void act.run(() => cfg.save({ ...cfg.data, styles: draft }).then(() => setDraft(null))) }}>Save</PBtn>
        <WBtn className={draft ? 'text-heading' : 'cursor-default text-[#9d9d9d]'} onClick={() => { setDraft(null); ed.close() }}>Cancel</WBtn>
      </div>
    </DirectBook>
  )
}

/* Promo codes are `promo_code` records: data { discount, start_date, end_date, conditions, redemptions }. */
type Promo = { discount?: string; start_date?: string; end_date?: string; conditions?: string; redemptions?: number }
export function PromoCodes() {
  const [active, setActive] = useState(true)
  const recs = useRecords<Promo>('promo_code', { inactive: true })
  const ed = useOpen<number>()
  const act = useAct()
  const rows = (recs.rows ?? []).filter(r => r.active === active)
  const pager = 'cursor-pointer px-[6px] text-[12px] text-[#888]'
  const cell = 'border-r border-line px-[8px] py-[6px] break-words'
  const promoForm = (r: SRecord<Promo> | null) => (
    <InlineEdit label={r ? `Edit ${r.name}` : 'New Promo Code'} onClose={ed.close}
      fields={[{ name: 'name', label: 'Promo Code', value: r?.name }, { name: 'discount', label: 'Discount', value: r?.data.discount }, { name: 'start_date', label: 'Start Date', type: 'date', value: r?.data.start_date },
        { name: 'end_date', label: 'End Date', type: 'date', value: r?.data.end_date }, { name: 'conditions', label: 'Conditions', value: r?.data.conditions }]}
      onSave={v => { const data = { discount: v.discount, start_date: v.start_date, end_date: v.end_date, conditions: v.conditions }; return r ? recs.update(r, { name: v.name, data }) : recs.create(v.name, { ...data, redemptions: 0 }) }} />
  )
  return (
    <DirectBook tab="promo" t13>
      <div className="flex flex-wrap items-center justify-between gap-[8px]">
        <div className="inline-flex">
          <button onClick={() => setActive(true)} className={cx('h-[30px] cursor-pointer rounded-l-[3px] border px-[8px] text-[14px]', active ? 'border-primary bg-primary text-white' : 'border-line bg-white text-heading')}>Active</button>
          <button onClick={() => setActive(false)} className={cx('h-[30px] cursor-pointer rounded-r-[3px] border px-[8px] text-[14px]', !active ? 'border-primary bg-primary text-white' : 'border-line bg-white text-heading')}>Inactive</button>
        </div>
        <PBtn sm className="px-[10px] text-[14px] leading-[26px]" onClick={() => ed.toggle(0)}>+ Promo Code</PBtn>
      </div>
      {ed.open === 0 && promoForm(null)}
      <ErrLine err={act.errFor()} />
      <div className="mt-[16px] border border-line">
        <div className="@container overflow-x-auto"><div className="min-w-[900px]">
        <div className="grid grid-cols-[minmax(120px,287fr)_minmax(70px,127fr)_minmax(100px,175fr)_minmax(100px,160fr)_minmax(80px,141fr)_minmax(120px,222fr)_minmax(120px,222fr)_minmax(110px,252fr)_48px] @min-[1600px]:grid-cols-[287px_127px_175px_160px_141px_222px_222px_1fr_48px] border-b border-line bg-[#fafafa] text-[14px] font-bold text-heading">
          {['Promo Code', 'Status', 'Start Date', 'End Date', 'Discount', 'Conditions', 'Location(s)'].map(h => <div key={h} className="border-r border-line px-[8px] py-[4px]">{h}</div>)}
          <div className="border-r border-line px-[8px] py-[4px]">Redemptions <FontAwesomeIcon icon={faCircleInfo} className="text-[12px]" /></div><div />
        </div>
        {rows.map(r => (
            <Fragment key={r.id}>
              <div className="grid grid-cols-[minmax(120px,287fr)_minmax(70px,127fr)_minmax(100px,175fr)_minmax(100px,160fr)_minmax(80px,141fr)_minmax(120px,222fr)_minmax(120px,222fr)_minmax(110px,252fr)_48px] @min-[1600px]:grid-cols-[287px_127px_175px_160px_141px_222px_222px_1fr_48px] border-b border-line text-[14px] text-heading">
                <div className={cell}><a href="#" onClick={e => { e.preventDefault(); ed.toggle(r.id) }}>{r.name}</a></div>
                <div className={cell}><button className="cursor-pointer text-link" title={r.active ? 'Deactivate' : 'Activate'} onClick={() => void act.run(() => recs.update(r, { active: !r.active }))}>{r.active ? 'Active' : 'Inactive'}</button></div>
                <div className={cell}>{r.data.start_date}</div><div className={cell}>{r.data.end_date}</div><div className={cell}>{r.data.discount}</div>
                <div className={cell}>{r.data.conditions}</div><div className={cell}>{BRAND.location}</div><div className={cell}>{r.data.redemptions ?? 0}</div>
                <div className="flex items-center justify-center"><button aria-label={`Delete ${r.name}`} className="cursor-pointer text-[#b34949]" onClick={() => confirmRun(act, `promo code "${r.name}"`, () => recs.remove(r))}>✕</button></div>
              </div>
              {ed.open === r.id && promoForm(r)}
            </Fragment>
          ))}
        </div></div>
        {rows.length === 0 && <div className="relative py-[18px] text-center text-[14px] text-heading">No {active ? 'active' : 'inactive'} promo codes<span className="absolute top-[6px] right-[8px] text-[8px] text-[#888]">▲</span><span className="absolute right-[8px] bottom-[6px] text-[8px] text-[#888]">▼</span></div>}
        <div className="flex flex-wrap items-center gap-[4px] border-t border-line bg-[#fafafa] px-[10px] py-[8px] text-[14px]">
          <FontAwesomeIcon icon={faBackwardStep} className={pager} /><FontAwesomeIcon icon={faCaretLeft} className={pager} /><FontAwesomeIcon icon={faCaretRight} className={pager} /><FontAwesomeIcon icon={faForwardStep} className={pager} />
          <span className="relative ml-[10px] inline-block"><select className="h-[24px] w-[70px] appearance-none border border-line bg-[#eee] px-[8px] text-[14px]"><option>25</option><option>50</option><option>100</option></select><FontAwesomeIcon icon={faCaretDown} className="pointer-events-none absolute top-[7px] right-[7px] text-[10px] text-black" /></span>
          <span className="ml-[6px]">per page</span><span className="ml-auto">{rows.length ? 1 : 0} - {rows.length} of {rows.length} codes</span>
        </div>
      </div>
    </DirectBook>
  )
}

/* Direct Book forms are `direct_book_form` records: data { events_submitted, created (YYYY-MM-DD), location }. */
type DBForm = { events_submitted?: number; created?: string; location?: string }
/** '2023-05-05' -> 'Fri, May 05, 2023' */
const fmtDay2 = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso).toLocaleDateString('en-US', { timeZone: iso.length === 10 ? 'UTC' : TZ, weekday: 'short', month: 'short', day: '2-digit', year: 'numeric' })
export function DirectBookForms() {
  const recs = useRecords<DBForm>('direct_book_form')
  const [q, setQ] = useState('')
  const ed = useOpen<number>()
  const act = useAct()
  const rows = (recs.rows ?? []).filter(r => r.name.toLowerCase().includes(q.toLowerCase()))
  const onGear = (r: SRecord<DBForm>) => (i: string) => {
    if (i === 'Edit') ed.toggle(r.id)
    else if (i === 'Duplicate') void act.run(() => recs.create(`Copy of ${r.name}`, { ...r.data, events_submitted: 0, created: new Date().toISOString().slice(0, 10) }), `f${r.id}`)
    else if (i === 'Archive' && confirm(`Archive "${r.name}"?`)) void act.run(() => recs.update(r, { active: false }), `f${r.id}`)
  }
  return (
    <DirectBook tab="forms" t13>
      <div className="flex flex-wrap items-center gap-[6px]">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name..." className={cx(inCls, 'h-[26px] max-w-[810px] min-w-0 flex-[1_1_220px] border-line')} />
        <div className="ml-auto flex flex-wrap gap-[6px]">
          <WBtn sm className="h-[29px] bg-[#f5f5f5] text-[14px] text-heading">Sort: Created <FontAwesomeIcon icon={faArrowDown} className="text-[11px]" /></WBtn>
          <WBtn sm className="h-[29px] bg-[#f5f5f5] text-[14px] text-heading">Filters</WBtn>
          <PBtn sm className="px-[8px] text-[14px] leading-[22px]" onClick={() => ed.toggle(0)}>+ New Form</PBtn>
        </div>
      </div>
      {ed.open === 0 && <InlineEdit label="New Direct Book Form" fields={[{ name: 'name', label: 'Name' }]} onClose={ed.close}
        onSave={v => recs.create(v.name, { events_submitted: 0, created: new Date().toISOString().slice(0, 10), location: BRAND.location })} />}
      {rows.map(r => <Fragment key={r.id}><ErrLine err={act.errFor(`f${r.id}`)} />{ed.open === r.id && <InlineEdit label={`Edit ${r.name}`} fields={[{ name: 'name', label: 'Name', value: r.name }]} onClose={ed.close} onSave={v => recs.update(r, { name: v.name })} />}</Fragment>)}
      <div className="@container mt-[18px] overflow-x-auto lg:overflow-visible"><Table className="min-w-[640px] table-fixed [&_th:nth-child(1)]:w-[34%] [&_th:nth-child(2)]:w-[17%] [&_th:nth-child(3)]:w-[20%] @min-[1440px]:[&_th:nth-child(1)]:w-[510px] @min-[1440px]:[&_th:nth-child(2)]:w-[354px] @min-[1440px]:[&_th:nth-child(3)]:w-[300px]" headCls="font-normal text-[#3d3d3d]" head={['Name', 'Events Submitted', 'Created', '']} rows={rows.map(r => [
        <><span className="text-heading">{r.name}</span><div className="text-[10px] text-link">{r.data.location ?? BRAND.location}</div></>, String(r.data.events_submitted ?? 0), fmtDay2(r.data.created ?? r.created_at),
        <div className="flex flex-wrap justify-end gap-[6px]"><WBtn sm className="h-[30px] text-[#262624]">View Live Page</WBtn><WBtn sm className="h-[30px] text-[#262624]">Setup Codes</WBtn><GearMenu label={`${r.name} options`} items={['Edit', 'Duplicate', 'Archive']} onSelect={onGear(r)} /></div>,
      ])} striped /></div>
    </DirectBook>
  )
}
