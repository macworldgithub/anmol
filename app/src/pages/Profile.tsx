import { useState, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleQuestion, faTrash } from '@fortawesome/free-solid-svg-icons'
import { Avatar, Button, PageHeader } from '../components/ui'
import { NavTabs } from '../components/kit'
import { BRAND } from '../brand'

const input = 'h-[34px] w-full max-w-[445px] border border-[#e5e6e7] px-3 text-[14px] text-body outline-none focus:border-primary'

function Row({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: string }) {
  return (
    <div className="mb-[5px] flex gap-[30px]">
      <label className="w-[184px] shrink-0 pt-[7px] text-right text-[14px] font-bold text-heading">{label}</label>
      <div className="flex-1">{children}{hint && <small className="mt-[2px] block text-[10px] text-body">{hint}</small>}</div>
    </div>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-[20px]">
      <h2 className="mx-[20px] border-b border-line pt-[25px] pb-[12px] pl-[15px] text-[20px] leading-[22px] text-primary">{title}</h2>
      <div className="px-[20px] pt-[15px]">{children}</div>
    </div>
  )
}

const Check = ({ label, on = true }: { label: string; on?: boolean }) => (
  <label className="flex items-center gap-[8px] py-[2px] text-[14px]"><input type="checkbox" defaultChecked={on} className="accent-primary" />{label}</label>
)

function MyAccount() {
  return (
    <>
      <Block title="Personal Information">
        <div className="grid grid-cols-2">
          <div className="border-r border-line pr-[15px]">
            <Row label="First name"><input className={input} defaultValue={BRAND.user.first} /></Row>
            <Row label="Last name"><input className={input} defaultValue={BRAND.user.last} /></Row>
            <Row label="Title" hint="e.g., General Manager"><input className={input} defaultValue="Event Coordinator" /></Row>
            <Row label="Primary Email Address"><input className={input} defaultValue="talha.khan@example.com" /></Row>
            <Row label={<>Alternative Emails <FontAwesomeIcon icon={faCircleQuestion} /></>}><Button variant="white" size="xs" className="mt-[6px] border-line text-[11px]">+ Add another Email</Button></Row>
            <Row label="Phone Numbers">
              <input className={`${input} max-w-[580px]`} />
              <div className="mt-[5px] flex max-w-[580px] gap-[5px]">
                <input className={`${input} w-[100px]`} placeholder="Ext" />
                <select className={`${input} w-[104px]`}>{['Main', 'Mobile', 'Fax', 'Work', 'Home', 'Pager', 'Skype'].map(o => <option key={o}>{o}</option>)}</select>
                <Button variant="white" size="sm" className="ml-auto border-line text-[#c00]"><FontAwesomeIcon icon={faTrash} /></Button>
              </div>
              <Button variant="white" size="xs" className="mt-[6px] border-line text-[11px]">+ Add another Phone Number</Button>
            </Row>
          </div>
          <div className="flex gap-[30px] pl-[15px]">
            <label className="w-[184px] pt-[7px] text-right text-[14px] font-bold text-heading">Avatar Image</label>
            <div>
              <Avatar initials={BRAND.user.initials} size={108} fontSize={30} />
              <small className="mt-[4px] block text-[10px]">Drag and Drop a new image file here or select a new file below.</small>
              <input type="file" className="mt-[4px] text-[14px]" />
            </div>
          </div>
        </div>
      </Block>
      <Block title="Password">
        <div className="grid grid-cols-2">
          <div className="border-r border-line pr-[15px]"><Row label="Current Password"><input type="password" className={input} /></Row></div>
          <div className="pl-[15px]">
            <Row label="New Password"><input type="password" className={input} /></Row>
            <Row label="Confirm New Password"><input type="password" className={input} /></Row>
          </div>
        </div>
      </Block>
      <Block title="Two-Factor Authentication">
        <div className="flex items-center gap-[10px] pl-[214px] text-[14px]">
          <span>Authenticator app</span><Button variant="white" size="sm" className="border-line">Reset</Button>
          <span className="ml-[30px]">Email code</span><Button variant="white" size="sm" className="border-line">Switch to this</Button>
        </div>
      </Block>
      <Block title="Access / Preferences">
        <div className="max-w-[900px]">
          <Row label="Role"><p className="pt-[7px] text-[14px]">Administrator</p></Row>
          <Row label="Dark Mode">
            <div className="flex gap-[20px] pt-[7px] text-[14px]">
              {['Off', 'On', 'Auto Detect Operating System Setting'].map((o, i) => <label key={o} className="flex items-center gap-[6px]"><input type="radio" name="dark" defaultChecked={i === 0} className="accent-primary" />{o}</label>)}
            </div>
          </Row>
          <h3 className="mt-[20px] mb-[10px] pl-[214px] text-[16px]">Calendar Display Options</h3>
          <Row label="Calendar Month View Event Title"><select className={input}>{['Event Name', 'Booking Name', 'Room Name', 'Location Name', 'Event Name and Booking'].map(o => <option key={o}>{o}</option>)}</select></Row>
          <Row label="Calendar Timeline Views Event Title"><select className={input}>{['Event Name', 'Booking Name', 'Event Name and Booking Name', 'Event Name and Room'].map(o => <option key={o}>{o}</option>)}</select></Row>
          <h3 className="mt-[20px] mb-[10px] pl-[214px] text-[16px]">Discussion Options</h3>
          <div className="pl-[214px]"><Check label="CC me when I create a discussion comment" on={false} /><Check label="Automatically include my email in guest responses" on={false} /></div>
        </div>
      </Block>
      <Block title="Event, Booking, & Lead Tab Layouts">
        <div className="grid grid-cols-3 gap-[20px] pl-[60px]">
          <div><h4 className="mb-[6px] text-[14px] font-bold">Event Tabs</h4>{['Documents', 'Discussion', 'Payments', 'Tasks', 'Notes', 'Recent Activity', 'Menu Selections', 'Ticketing'].map(l => <Check key={l} label={l} on={l !== 'Ticketing'} />)}</div>
          <div><h4 className="mb-[6px] text-[14px] font-bold">Booking Tabs</h4>{['Events', 'Cvent'].map(l => <Check key={l} label={l} on={l === 'Events'} />)}</div>
          <div><h4 className="mb-[6px] text-[14px] font-bold">Lead Tabs</h4>{['Booking Events', 'Contact Events'].map(l => <Check key={l} label={l} />)}<Check label="Always show event/booking details" on={false} /></div>
        </div>
      </Block>
      <div className="flex gap-[5px] px-[20px] pb-[20px] pl-[249px]"><Button>Update</Button><Button variant="white" className="border-line">Cancel</Button></div>
    </>
  )
}

function Simple({ title, children }: { title: string; children: ReactNode }) {
  return <Block title={title}><div className="pb-[20px] text-[14px]">{children}</div></Block>
}

export default function Profile() {
  const [tab, setTab] = useState('account')
  return (
    <div className="pb-[30px]">
      <PageHeader title="My Profile" />
      <div className="px-[15px] pt-[20px]">
        <NavTabs value={tab} onChange={setTab} tabs={[
          { key: 'account', label: 'My Account' }, { key: 'digest', label: 'Digest Emails' }, { key: 'templates', label: 'Email Templates' },
          { key: 'signature', label: 'Email Signature' }, { key: 'ooo', label: 'Out of Office' }, { key: 'notifications', label: 'Notifications' },
        ]} />
        <div className="border border-t-0 border-line bg-white">
          {tab === 'account' && <MyAccount />}
          {tab === 'digest' && <Simple title="Digest Emails"><Check label="Send me a daily digest of upcoming events" /><Check label="Send me a weekly digest of new leads" on={false} /></Simple>}
          {tab === 'templates' && <Simple title="Email Templates">You have no personal email templates. <a href="#">Create a template</a></Simple>}
          {tab === 'signature' && <Simple title="Email Signature"><textarea className="h-[160px] w-full max-w-[700px] border border-[#e5e6e7] p-3" defaultValue={`${BRAND.user.first} ${BRAND.user.last}\n${BRAND.company}`} /></Simple>}
          {tab === 'ooo' && <Simple title="Out of Office"><Check label="I am out of the office" on={false} /></Simple>}
          {tab === 'notifications' && <Simple title="Notifications">{['New lead assigned to me', 'Guest replies to a discussion', 'Payment received', 'Document signed', 'Task due'].map(l => <Check key={l} label={l} />)}</Simple>}
        </div>
      </div>
    </div>
  )
}
