import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ApiError, get, put } from '../api/client'
import { me, refresh } from '../api/store'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleHalfStroke, faCircleQuestion, faTrash, faUpDownLeftRight } from '@fortawesome/free-solid-svg-icons'
import { Avatar, Button, PageHeader } from '../components/ui'
import { InfoAlert, NavTabs, cx } from '../components/kit'
import { BRAND } from '../brand'

const input = 'h-[34px] w-full max-w-[445px] border border-[#e5e6e7] px-3 text-[14px] text-body outline-none focus:border-primary'

function Row({ label, children, hint, labelW = 184, className }: { label: ReactNode; children: ReactNode; hint?: ReactNode; labelW?: number; className?: string }) {
  return (
    <div className={cx('mb-[5px] flex gap-[12px] sm:gap-[30px]', className)}>
      <label className="shrink-0 pt-[7px] text-right text-[14px] font-bold [overflow-wrap:anywhere] text-[#555]" style={{ width: labelW, maxWidth: '40%' }}>{label}</label>
      <div className="min-w-0 flex-1">{children}{hint && <small className="mt-[2px] block text-[10px] text-[#5b7a9a]">{hint}</small>}</div>
    </div>
  )
}

function Block({ title, children, lineInset = 20, className, headPt = 30 }: { title: string; children: ReactNode; lineInset?: number; className?: string; headPt?: number }) {
  return (
    <div className={className}>
      <h2 className="border-b border-line pb-[12px] pl-[15px] text-[20px] leading-[22px] text-primary" style={{ marginLeft: lineInset, marginRight: lineInset, paddingTop: headPt }}>{title}</h2>
      <div className="@container px-[10px] pt-[16px] sm:px-[20px]">{children}</div>
    </div>
  )
}

/* ---------- stored profile (GET/PUT /profile) ---------- */
type Phone = { number: string; extension: string; phone_number_type: string }
interface Prefs {
  dark_mode_setting: string; calendar_month_view_event_title: string; calendar_timeline_views_event_title: string
  cc_self_for_discussions: boolean; include_email_body_in_response: boolean; event_parts: string[]; booking_parts: string[]; lead_parts: string[]
  email_signature: string; out_of_office: boolean; out_of_office_message: string; digest_emails: string[]; notify: string[]
}
interface ProfileData { first_name: string; last_name: string; title: string; email: string; alternate_emails: { address: string }[]; phone_numbers: Phone[]; preferences: Prefs }
type Ctx = { p: ProfileData; save: (next: ProfileData) => void }
const ProfileCtx = createContext<Ctx | null>(null)
const useProfile = () => useContext(ProfileCtx)!
const DARK = ['light', 'dark', 'auto']

/** A preference checkbox saved as soon as it changes. `list` toggles a value in one of the string-list preferences. */
function PrefCheck({ label, field, value, help }: { label: string; field: keyof Prefs; value?: string; help?: boolean }) {
  const { p, save } = useProfile()
  const cur = p.preferences[field]
  const on = value ? (cur as string[]).includes(value) : !!cur
  const toggle = (c: boolean) => save({ ...p, preferences: { ...p.preferences, [field]: value ? (c ? [...(cur as string[]), value] : (cur as string[]).filter(x => x !== value)) : c } })
  return <label className="flex items-center gap-[8px] py-[2px] text-[14px]"><input type="checkbox" checked={on} onChange={e => toggle(e.target.checked)} className="accent-primary" />{label}{help && <FontAwesomeIcon icon={faCircleQuestion} className="text-[13px] text-[#555]" />}</label>
}

const TabList = ({ title, items, name, on }: { title: string; items: string[]; name: string; on: string[] }) => (
  <div>
    <h4 className="mb-[4px] text-[14px] font-semibold text-[#222]">{title}</h4>
    {items.map(l => (
      <label key={l} className="flex h-[30px] items-center gap-[4px] text-[14px]">
        <FontAwesomeIcon icon={faUpDownLeftRight} className="mr-[1px] cursor-move text-[13px] text-[#4a5a78]" />
        <input type="checkbox" name={name} value={l} defaultChecked={on.length === 0 || on.includes(l)} className="h-[18px] w-[18px] accent-primary" /><span>{l}</span>
      </label>
    ))}
  </div>
)

const EVENT_TABS = ['Documents', 'Discussion', 'Payments', 'Tasks', 'Notes', 'Recent Activity', 'Menu Selections', 'Ticketing']
const BOOKING_TABS = ['Events', 'Documents', 'Discussion', 'Payments', 'Tasks', 'Notes', 'Recent Activity', 'Cvent']
const LEAD_TABS = ['Booking Events', 'Discussion', 'Tasks', 'Notes', 'Recent Activity', 'Contact Events', 'Cvent']
const FIELD_LABEL: Record<string, string> = { first_name: 'First name', last_name: 'Last name', email: 'Primary Email Address', current_password: 'Current Password', password: 'New Password', password_confirmation: 'Confirm New Password' }

function MyAccount() {
  const { p, save } = useProfile()
  const ph = p.phone_numbers[0]
  const pr = p.preferences
  const [msg, setMsg] = useState<{ ok: boolean; lines: string[] } | null>(null)
  const [key, setKey] = useState(0)
  const onSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget), s = (k: string) => String(fd.get(k) ?? '').trim()
    const next: ProfileData = {
      ...p, first_name: s('first_name'), last_name: s('last_name'), title: s('title'), email: s('email'),
      phone_numbers: s('phone') ? [{ number: s('phone'), extension: s('phone_ext'), phone_number_type: s('phone_type') || 'Main' }] : [],
      preferences: {
        ...pr, dark_mode_setting: DARK[Number(s('dark') || 0)] ?? 'light',
        calendar_month_view_event_title: s('calendar_month'), calendar_timeline_views_event_title: s('calendar_timeline'),
        cc_self_for_discussions: fd.has('cc_self'), include_email_body_in_response: fd.has('include_email'),
        event_parts: fd.getAll('event_parts').map(String), booking_parts: fd.getAll('booking_parts').map(String), lead_parts: fd.getAll('lead_parts').map(String),
      },
    }
    // a phone number is digits with the usual separators; letters mean a typo
    if (s('phone') && !/^\+?[\d\s().-]{7,}$/.test(s('phone'))) { setMsg({ ok: false, lines: ['Phone number must be a phone number, such as (312) 555-0118'] }); return }
    if (s('phone_ext') && !/^\d+$/.test(s('phone_ext'))) { setMsg({ ok: false, lines: ['Phone extension must be digits only'] }); return }
    setMsg(null)
    try {
      const saved = await put<ProfileData>('/profile', next)
      if (s('password') || s('current_password')) {
        await put('/profile/password', { current_password: s('current_password'), password: s('password'), password_confirmation: s('password_confirmation') })
      }
      save(saved); void refresh(); setKey(k => k + 1)
      setMsg({ ok: true, lines: ['Your profile has been updated.'] })
    } catch (err) {
      const f = err instanceof ApiError ? Object.entries(err.fields) : []
      setMsg({ ok: false, lines: f.length ? f.map(([k, m]) => `${FIELD_LABEL[k] ?? k} ${m}`) : [err instanceof Error ? err.message : String(err)] })
    }
    window.scrollTo({ top: 0 })
  }
  return (
    <form key={key} onSubmit={onSubmit} noValidate>
      {msg && <div role={msg.ok ? 'status' : 'alert'} className={cx('mx-[20px] mt-[15px] rounded-[3px] border px-[15px] py-[10px] text-[14px]', msg.ok ? 'border-[#d6e9c6] bg-[#dff0d8] text-[#3c763d]' : 'border-[#ebccd1] bg-[#f2dede] text-[#a94442]')}>{msg.lines.map(l => <div key={l}>{l}</div>)}</div>}
      <Block title="Personal Information">
        <div className="grid grid-cols-1 @min-[900px]:grid-cols-2">
          <div className="@min-[900px]:border-r @min-[900px]:border-line @min-[900px]:pr-[15px]">
            <Row label="First name"><input name="first_name" className={input} defaultValue={p.first_name} /></Row>
            <Row label="Last name"><input name="last_name" className={input} defaultValue={p.last_name} /></Row>
            <Row label="Title" hint="e.g., General Manager"><input name="title" className={input} defaultValue={p.title} /></Row>
            <Row label="Primary Email Address"><input name="email" className={input} defaultValue={p.email} /></Row>
            <Row label={<>Alternative Emails <FontAwesomeIcon icon={faCircleQuestion} className="text-[#555]" /></>}><Button variant="white" size="xs" className="mt-[6px] border-line text-[11px]">+ Add another Email</Button></Row>
            <Row label="Phone Numbers" className="mb-0">
              <input name="phone" className={cx(input, 'max-w-[581px]')} defaultValue={ph?.number} />
              <div className="mt-[5px] flex max-w-[581px] gap-[4px]">
                <input name="phone_ext" className={cx(input, 'w-[100px] min-w-0 shrink')} placeholder="Ext" defaultValue={ph?.extension} />
                <select name="phone_type" className={cx(input, 'w-[100px] min-w-0 shrink')} defaultValue={ph?.phone_number_type ?? 'Main'}>{['Main', 'Mobile', 'Fax', 'Work', 'Home', 'Pager', 'Skype'].map(o => <option key={o}>{o}</option>)}</select>
                <button type="button" aria-label="Delete phone number" className="ml-auto flex h-[34px] w-[39px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] border border-line bg-white text-[14px] text-[#b34949]"><FontAwesomeIcon icon={faTrash} /></button>
              </div>
              <Button variant="white" size="xs" className="mt-[8px] border-line text-[11px]">+ Add another Phone Number</Button>
            </Row>
          </div>
          <div className="flex gap-[12px] pl-[4px] sm:gap-[30px]">
            <label className="w-[184px] max-w-[40%] shrink-0 pt-[7px] text-right text-[14px] font-bold text-[#555]">Avatar Image</label>
            <div className="min-w-0">
              <Avatar initials={`${p.first_name[0] ?? ''}${p.last_name[0] ?? ''}`.toUpperCase() || BRAND.user.initials} size={108} fontSize={30} />
              <small className="mt-[4px] block text-[10px] text-[#666]">Drag and Drop a new image file here or select a new file below.</small>
              <input type="file" className="mt-[4px] max-w-full text-[14px]" />
            </div>
          </div>
        </div>
      </Block>
      <Block title="Password" className="-mb-[9px]">
        <div className="grid grid-cols-1 @min-[900px]:grid-cols-2">
          <div className="@min-[900px]:border-r @min-[900px]:border-line @min-[900px]:pr-[15px]"><Row label="Current Password"><input name="current_password" type="password" autoComplete="current-password" className={input} /></Row></div>
          <div className="pl-[4px]">
            <Row label="New Password" hint={<span className="mt-[8px] mb-[14px] block max-w-[445px] text-[12px] leading-[20px] text-[#666]">Use 12-32 characters and include at least two types of characters (upper case letters, lower case letters, numbers, or symbols).</span>}><input name="password" type="password" autoComplete="new-password" className={input} /></Row>
            <Row label="Confirm New Password"><input name="password_confirmation" type="password" autoComplete="new-password" className={input} /></Row>
          </div>
        </div>
      </Block>
      <Block title="Two-Factor Authentication">
        <div className="flex flex-wrap gap-[20px] pt-[54px] pb-[35px] pl-[11px]">
          <div className="h-[81px] w-[270px] max-w-full rounded-[3px] border border-[#2b4a45] bg-white p-[10px] shadow-[0_2px_6px_rgba(0,0,0,0.3)]">
            <div className="text-[14px] leading-[20px]">Mobile App Authenticator</div>
            <Button variant="white" size="xs" className="mt-[8px] border-line text-[12px]">Reset</Button>
          </div>
          <div className="h-[81px] w-[270px] max-w-full rounded-[3px] border border-[#e5e5e5] bg-white p-[10px]">
            <div className="text-[14px] leading-[20px]">Text Message (SMS)</div>
            <Button variant="white" size="xs" className="mt-[8px] border-line text-[12px]">Switch to this</Button>
          </div>
        </div>
      </Block>
      <Block title="Access / Preferences" lineInset={7} className="[&>h2]:pl-[14px]">
        <div className="grid grid-cols-1 @min-[900px]:grid-cols-2">
          <div className="@min-[900px]:border-r @min-[900px]:border-line @min-[900px]:pr-[15px]">
            <div>
              <Row label="Role" labelW={172} className="mb-[12px]"><p className="pt-[7px] text-[14px]">{me?.role === 'Admin' ? 'Administrator' : me?.role}</p></Row>
              <Row label={<><FontAwesomeIcon icon={faCircleHalfStroke} className="mr-[6px] text-[13px]" />Dark Mode</>} labelW={172}>
                <div className="space-y-[7px] pt-[7px] text-[14px]">
                  {['Off', 'On', 'Auto Detect Operating System Setting'].map((o, i) => <label key={o} className="flex items-center gap-[8px]"><input type="radio" name="dark" value={i} defaultChecked={DARK.indexOf(pr.dark_mode_setting) === i || (i === 0 && !DARK.includes(pr.dark_mode_setting))} className="h-[17px] w-[17px] accent-primary" />{o}</label>)}
                </div>
              </Row>
            </div>
            <h3 className="mt-[20px] mb-[8px] text-[16px] font-normal text-primary">Calendar Display Options</h3>
            <Row label="Calendar Month View Event Title" labelW={310}><select name="calendar_month" className={cx(input, 'max-w-[454px]')} defaultValue={pr.calendar_month_view_event_title}>{['Event Name', 'Booking Name', 'Room Name', 'Location Name', 'Event Name and Room Name'].map(o => <option key={o}>{o}</option>)}</select></Row>
            <Row label="Calendar Timeline Views Event Title" labelW={310}><select name="calendar_timeline" className={cx(input, 'max-w-[454px]')} defaultValue={pr.calendar_timeline_views_event_title}>{['Event Name', 'Booking Name', 'Event Name and Booking Name', 'Event Name, Location Name, and Room Name'].map(o => <option key={o}>{o}</option>)}</select></Row>
          </div>
          <div className="pt-[15px] pl-[15px]">
            <h3 className="mb-[10px] text-[16px] font-normal text-primary">Discussion Options</h3>
            <label className="flex h-[41px] items-center gap-[8px] text-[14px]"><input type="checkbox" name="cc_self" defaultChecked={pr.cc_self_for_discussions} className="h-[18px] w-[18px]" />CC me when I create a discussion comment</label>
            <label className="flex h-[41px] items-center gap-[8px] text-[14px]"><input type="checkbox" name="include_email" defaultChecked={pr.include_email_body_in_response} className="h-[18px] w-[18px]" />Automatically include my email in guest responses<FontAwesomeIcon icon={faCircleQuestion} className="text-[13px] text-[#555]" /></label>
          </div>
        </div>
      </Block>
      <Block title="Event, Booking, & Lead Tab Layouts" lineInset={16} headPt={14}>
        <InfoAlert className="mb-[23px] px-[11px] py-[10px]" noIcon>Drag/Drop to re-order the tabs - use the checkbox to turn off any that you will not use.</InfoAlert>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),547px))] gap-y-[20px] pl-[5px]">
          <div>
            <TabList title="Event Tabs" items={EVENT_TABS} name="event_parts" on={pr.event_parts} />
            <div className="mt-[20px]"><PrefCheck label="Always show event/booking details" field="notify" value="always_show_details" help /></div>
          </div>
          <TabList title="Booking Tabs" items={BOOKING_TABS} name="booking_parts" on={pr.booking_parts} />
          <TabList title="Lead Tabs" items={LEAD_TABS} name="lead_parts" on={pr.lead_parts} />
        </div>
        <div className="h-[80px]" />
      </Block>
      <div className="fixed right-0 bottom-0 z-20 flex gap-[4px] border-t border-line bg-white px-[20px] py-[10px]" style={{ left: 'var(--shell-left, 210px)' }}><Button type="submit">Update</Button><Button type="button" variant="white" className="border-line" onClick={() => { setMsg(null); setKey(k => k + 1) }}>Cancel</Button></div>
    </form>
  )
}

/** Signature / out-of-office text, saved shortly after typing stops. */
function PrefText({ field, className }: { field: 'email_signature' | 'out_of_office_message'; className: string }) {
  const { p, save } = useProfile()
  const t = useRef<number | undefined>(undefined)
  return <textarea aria-label={field.replace(/_/g, ' ')} className={className} defaultValue={p.preferences[field]} onChange={e => {
    const v = e.target.value
    window.clearTimeout(t.current)
    t.current = window.setTimeout(() => save({ ...p, preferences: { ...p.preferences, [field]: v } }), 600)
  }} />
}

const NOTIFY = [['new_lead', 'New lead assigned to me'], ['guest_reply', 'Guest replies to a discussion'], ['payment', 'Payment received'], ['document_signed', 'Document signed'], ['task_due', 'Task due']]

function Simple({ title, children }: { title: string; children: ReactNode }) {
  return <Block title={title}><div className="pb-[20px] text-[14px]">{children}</div></Block>
}

export default function Profile() {
  const [tab, setTab] = useState('account')
  const [p, setP] = useState<ProfileData | null>(null)
  useEffect(() => { void get<ProfileData>('/profile').then(setP) }, [])
  /** Saves preference changes made outside the My Account form straight away. */
  const save = (next: ProfileData) => { setP(next); void put<ProfileData>('/profile', next).catch(() => {}) }
  if (!p) return <div className="pb-[70px]"><PageHeader title="My Profile" /></div>
  return (
    <ProfileCtx.Provider value={{ p, save: n => { if (n !== p) save(n) } }}>
    <div className="pb-[70px]">
      <PageHeader title="My Profile" />
      <div className="px-[15px] pt-[20px]">
        <NavTabs value={tab} onChange={setTab} tabCls="mr-[1px] px-[24px] max-sm:px-[12px]" tabs={[
          { key: 'account', label: 'My Account' }, { key: 'digest', label: 'Digest Emails' }, { key: 'templates', label: 'Email Templates' },
          { key: 'signature', label: 'Email Signature' }, { key: 'ooo', label: 'Out of Office' }, { key: 'notifications', label: 'Notifications' },
        ]} />
        <div className="border border-t-0 border-line bg-white">
          {tab === 'account' && <MyAccount />}
          {tab === 'digest' && <Simple title="Digest Emails"><PrefCheck label="Send me a daily digest of upcoming events" field="digest_emails" value="daily_events" /><PrefCheck label="Send me a weekly digest of new leads" field="digest_emails" value="weekly_leads" /></Simple>}
          {tab === 'templates' && <Simple title="Email Templates">You have no personal email templates. <a href="#">Create a template</a></Simple>}
          {tab === 'signature' && <Simple title="Email Signature"><PrefText field="email_signature" className="h-[160px] w-full max-w-[700px] border border-[#e5e6e7] p-3" /></Simple>}
          {tab === 'ooo' && <Simple title="Out of Office"><PrefCheck label="I am out of the office" field="out_of_office" />{p.preferences.out_of_office && <PrefText field="out_of_office_message" className="mt-[8px] h-[100px] w-full max-w-[700px] border border-[#e5e6e7] p-3" />}</Simple>}
          {tab === 'notifications' && <Simple title="Notifications">{NOTIFY.map(([v, l]) => <PrefCheck key={v} label={l} field="notify" value={v} />)}</Simple>}
        </div>
      </div>
    </div>
    </ProfileCtx.Provider>
  )
}
