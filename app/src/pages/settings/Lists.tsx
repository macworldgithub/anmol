import { useState, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faPlus, faUsers, faCircleInfo, faArrowsUpDownLeftRight, faPencil, faEllipsisVertical, faEyeSlash, faEye, faTableCells,
  faList, faTableColumns, faFolderOpen, faDownload, faTrashCan, faLightbulb, faCaretDown,
} from '@fortawesome/free-solid-svg-icons'
import { faFilePdf, faFileWord } from '@fortawesome/free-regular-svg-icons'
import { BRAND } from '../../brand'
import { cx } from '../../components/kit'
import { Box, Checkbox, Crumb, GearMenu, Notice, PBtn, SettingsGear, SettingsPage, TrashSq, WBtn, inCls, selCls } from './common'

/** Header strip: left controls, right primary action (white bar under the title). */
function Bar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return <div className="-mx-[10px] -mt-[10px] mb-[10px] flex min-h-[46px] items-center justify-between border-b-2 border-[#f3f3f4] px-[15px] py-[6px]">{left ?? <span />}{right}</div>
}

/** Name rows with Edit + trash on the right (billing details, item categories, email templates). */
function EditRows({ names, head = true, smEdit }: { names: string[]; head?: boolean; smEdit?: boolean }) {
  return (
    <div className="px-[10px]">
      {head && <div className="border-b border-line px-[10px] py-[8px] text-[14px] font-bold text-heading">Name</div>}
      {names.map((n, i) => (
        <div key={n} className={cx('flex min-h-[52px] items-start border-b border-line px-[10px] py-[8px] text-[14px]', i % 2 === 0 && 'bg-[#f9f9f9]')}>
          <span className="pt-[2px]">{n}</span>
          <div className="ml-auto flex gap-[6px] pt-[4px]"><PBtn sm={smEdit} className={smEdit ? 'h-[30px] px-[10px]' : 'h-[30px] px-[10px] text-[12px]'}>Edit</PBtn><TrashSq /></div>
        </div>
      ))}
    </div>
  )
}

/* ---------------- Discussion Groups ---------------- */
export function DiscussionGroups() {
  return (
    <SettingsPage title="Discussion Groups">
      <Box>
        <Bar left={<Checkbox label="Show Deleted Groups" />} right={<PBtn><FontAwesomeIcon icon={faUsers} />New Group</PBtn>} />
        <Notice className="py-[12px]"><FontAwesomeIcon icon={faCircleInfo} className="mr-[5px]" />Discussion Groups can be used to quickly add multiple users to a discussion thread.</Notice>
        <p className="mt-[16px] mb-[4px] text-[14px]">You have not created any discussion groups. Would you like to create a <a href="#">discussion group now?</a></p>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Billing Details ---------------- */
export function Billings() {
  return (
    <SettingsPage title="Document Billing Details">
      <Box className="pb-[35px]">
        <Bar left={<Checkbox label="Show deleted billings" />} right={<PBtn><FontAwesomeIcon icon={faPlus} />New Billing Detail</PBtn>} />
        <EditRows names={['Credit Card Processing Fee', 'Delivery', 'Family Style', 'Gratuity', 'Sales Tax']} />
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Automations ---------------- */
const AUTOMATIONS = [
  ['Task', 'BEO Review', 'Event status changed to definite', '1 days after Trigger action', 'All', 'On-Premise Event and Full-Service Catering'],
  ['Discussion', 'Customer Feedback Email sent 1 day after event date', 'Event status changed to closed', '1 days after Event date', 'All', 'All'],
  ['Task', 'Event Created', 'Event created', '0 days after Trigger action', 'All', 'On-Premise Event, Large Party Reservation, and Full-Service Catering'],
  ['Task, Discussion', 'Lead Follow Up', 'Lead created', '0 days after Trigger action', '', ''],
]
export function Automations() {
  return (
    <SettingsPage title="Automations">
      <Box className="pb-[25px]">
        <Bar
          left={<div className="flex items-center gap-[10px] text-[14px]">Filter By:<select className={cx(selCls, 'h-[32px] w-[125px]')}><option>All</option><option>Task</option><option>Discussion</option></select><Checkbox label="Deleted" className="ml-[14px]" /></div>}
          right={<PBtn><FontAwesomeIcon icon={faPlus} />New Automation</PBtn>}
        />
        <table className="mx-[10px] w-[calc(100%-20px)] border-collapse text-[14px]">
          <thead><tr>{['Automation Type', 'Name', 'Trigger', 'Due Date', 'Event Types', 'Event Styles', ''].map(h => <th key={h} className="border-b border-line px-[8px] py-[8px] text-left font-bold text-heading">{h}</th>)}</tr></thead>
          <tbody>{AUTOMATIONS.map((r, i) => (
            <tr key={r[1]} className={cx('border-b border-line', i % 2 === 0 && 'bg-[#f9f9f9]')}>
              <td className="px-[8px] py-[8px] align-top">{r[0]}</td>
              <td className="px-[8px] py-[8px] align-top"><a href="#">{r[1]}</a></td>
              {r.slice(2).map((c, j) => <td key={j} className="px-[8px] py-[8px] align-top">{c}</td>)}
              <td className="px-[8px] py-[4px] text-right"><TrashSq /></td>
            </tr>
          ))}</tbody>
        </table>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Picklists ---------------- */
const PICKLISTS: [string, string][] = [
  ['Appetizer - Buffet Style - (X - Station)', 'Sat, Jun 21, 2025'], ['Appetizer - Action Station - (X - Station)', 'Sat, Jun 21, 2025'],
  ['Appetizer - Butler Style - (X - Servers)', 'Sat, Jun 21, 2025'], ['Appetizer - Display Station - (X - Station)', 'Sat, Jun 21, 2025'],
  ['Main Course - Buffet Style - (X - Station)', 'Thu, Jul 3, 2025'], ['Main Course - Family Style - (X - Tables)', 'Tue, Oct 28, 2025'],
  ['Main Course - Pre Set - (X Tables)', 'Mon, Dec 8, 2025'], ['Main Course - Action Station - (X - Station)', 'Wed, Oct 22, 2025'],
  ['Main Course - Course Meals - (X) Guest', 'Thu, Oct 23, 2025'], ['Main Course - Display Station - (X - Station)', 'Thu, Oct 16, 2025'],
  ['Dessert - Buffet Style - (X - Stations)', 'Sun, Jun 22, 2025'], ['Dessert - Action Station - (X - Stations)', 'Sun, Jun 22, 2025'],
  ['Dessert - Display Station - (X - Stations)', 'Sun, Jun 22, 2025'], ['Fusion', 'Wed, Nov 6, 2019'], ['Beverages', 'Wed, Nov 6, 2019'],
  ['Linens', 'Wed, Nov 6, 2019'], ['Disposables', 'Wed, Nov 6, 2019'], ['Equipment', 'Wed, Nov 6, 2019'],
]
export function Picklists() {
  const [q, setQ] = useState('')
  const [applied, setApplied] = useState('')
  const rows = PICKLISTS.filter(([n]) => n.toLowerCase().includes(applied.toLowerCase()))
  return (
    <SettingsPage title="Picklists">
      <Box className="pb-[20px]">
        <Bar
          left={<div className="flex items-center gap-[6px]">
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name..." className={cx(inCls, 'h-[34px] w-[225px]')} />
            <Checkbox label={<b className="font-medium">Show deleted fields</b>} className="mx-[10px]" />
            <PBtn onClick={() => setApplied(q)}>Apply</PBtn><WBtn className="text-heading" onClick={() => { setQ(''); setApplied('') }}>clear filters</WBtn>
          </div>}
          right={<PBtn><FontAwesomeIcon icon={faPlus} />New Picklist</PBtn>}
        />
        <table className="mx-[10px] w-[calc(100%-20px)] border-collapse text-[14px]">
          <thead><tr>{['', 'Name', 'Location Count', 'Created', ''].map((h, i) => <th key={i} className="border-b border-line px-[8px] py-[8px] text-left font-bold text-heading">{h}</th>)}</tr></thead>
          <tbody>{rows.map(([n, d], i) => (
            <tr key={n} className={cx('border-b border-line', i % 2 === 0 && 'bg-[#f9f9f9]')}>
              <td className="w-[50px] px-[8px] py-[8px] align-top text-heading"><FontAwesomeIcon icon={faArrowsUpDownLeftRight} className="cursor-move text-[13px]" /></td>
              <td className="w-[930px] px-[8px] py-[8px] align-top">{n}</td>
              <td className="w-[240px] px-[8px] py-[8px] align-top">1</td>
              <td className="px-[8px] py-[8px] align-top">{d}</td>
              <td className="px-[8px] py-[4px] text-right"><GearMenu items={['Edit', 'Delete']} /></td>
            </tr>
          ))}</tbody>
        </table>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Discussion Email Notifications ---------------- */
export function DiscussionNotifications() {
  return (
    <SettingsPage title="Discussion Email Notifications">
      <Box className="pt-[16px] pb-[35px]">
        <Notice className="py-[12px]">This area allows you to customize users who will always be included in Email Discussions on a per location basis.</Notice>
        <div className="mt-[16px] border-b border-line px-[8px] py-[8px] text-[14px] font-bold text-heading">Name</div>
        <div className="flex items-center bg-[#f9f9f9] px-[8px] py-[6px] text-[14px]">{BRAND.location}<PBtn sm className="ml-auto h-[30px] px-[10px]">Edit</PBtn></div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Menus (Documents and Menus) ---------------- */
const MENUS = ['Appetizers', 'Rice', 'Barbecue', 'Vegetables', 'Curries', 'Bread', 'Condiment', 'Desserts', 'Beverages', 'Party Trays']
/* The reference has no packages; items are an alphabetical list of dishes (research/screenshots/67-menus-*.png). */
const PACKAGES: string[] = []
const ITEMS = ['Aaloo Boti Kabab', 'Aloo Bun Kabab', 'Aloo Pakora', 'Basmati Rice', 'Beef Seekh Kabab', 'Bhindi Masala', 'Bihari Kabab', 'Breaded Cheese Roll', 'Chicken Biryani', 'Chicken Karrahi', 'Chicken Korma', 'Chicken Makhani', 'Chicken Pakora', 'Chicken Sixty Five', 'Chicken Tikka', 'Cholay Bun Kabab', 'Cilantro Chatnee', 'Copy of Haleem', 'Daal Channa Fry', 'Daal Gosht', 'Doodh Dulari', 'Dubai Chocolate Dates', 'Fish Pakora', 'Gajar Halwa', 'Garden Salad']
function Guide({ n, title, text, btn, art }: { n: number; title: string; text: string; btn: string; art: ReactNode }) {
  return (
    <div className="flex h-[200px] w-[413px] gap-[20px] rounded-[8px] border border-[#cfd8d6] bg-[#f1f7f6] px-[20px] pt-[22px] shadow-[0_2px_4px_rgba(0,0,0,0.08)]">
      <div className="w-[160px] shrink-0">
        <div className="flex items-center gap-[8px] text-[18px] font-bold text-heading"><span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-white text-[13px] font-medium">{n}</span>{title}</div>
        <p className="mt-[8px] text-[14px] leading-[20px]">{text}</p>
        <button className="mt-[16px] h-[38px] cursor-pointer rounded-[3px] bg-teal px-[24px] text-[14px] text-white">{btn}</button>
      </div>
      <div className="relative mt-[8px] flex-1">{art}</div>
    </div>
  )
}
const MiniCard = ({ title, rows }: { title: string; rows: string[] }) => (
  <div className="absolute top-0 right-0 left-0 rounded-[4px] border border-line bg-white p-[8px] text-[9px] font-semibold text-heading shadow">
    {title}
    {rows.map((r, i) => <div key={i} className={cx('mt-[6px] flex items-center gap-[6px] rounded-[2px] px-[6px] py-[3px] font-normal', i === 0 && 'bg-[#cde9f2]')}>{r}</div>)}
  </div>
)
export function Menus({ initial = 'Menus' }: { initial?: 'Menus' | 'Packages' | 'Items' }) {
  const [tab, setTab] = useState<string>(initial)
  const rows = tab === 'Menus' ? MENUS : tab === 'Packages' ? PACKAGES : ITEMS
  return (
    <div className="px-[15px] pb-[40px]">
      <SettingsGear />
      <Crumb>Documents and Menus</Crumb>
      <div className="flex justify-center gap-[48px] rounded-[4px] border border-[#c9cfce] bg-white py-[20px]">
        <Guide n={1} title="Items" text="Add the individual items you sell and use options to set customizable selections." btn="Adding items" art={<MiniCard title="Chicken Piccata" rows={['+ Linguine', '+ Fettuccine']} />} />
        <Guide n={2} title="Packages" text="Choose items to offer as a collection to your guests at a unique price." btn="Using packages" art={<MiniCard title="Premium Fall Plated Dinner" rows={['Main', '', '']} />} />
        <Guide n={3} title="Menus" text="Organize items, packages, or both in a menu for your guests to make selections." btn="Building menus" art={<MiniCard title="Fall Offerings" rows={['☑ Barbecue Buffet Options', '☑ Classic Plated Package', '', '']} />} />
      </div>
      <div className="mt-[20px] flex">
        {['Menus', 'Packages', 'Items'].map(t => (
          <button key={t} onClick={() => setTab(t)} className={cx('-mb-px cursor-pointer border px-[8px] py-[6px] text-[14px]', t === tab ? 'rounded-t-[3px] border-line border-b-white bg-white text-heading' : 'border-transparent text-heading')}>{t}</button>
        ))}
      </div>
      <div className="border border-line bg-white px-[25px] pt-[25px] pb-[30px]">
        <div className="flex items-center gap-[10px]">
          <input placeholder="Search by Name..." className={cx(inCls, 'w-[535px] border-line')} />
          <select className={cx(selCls, 'w-[535px] border-line')}><option>All Locations</option><option>{BRAND.location}</option></select>
          <div className="ml-auto flex gap-[6px]">
            <WBtn className="w-[42px] justify-center border-heading text-heading"><FontAwesomeIcon icon={faEyeSlash} /></WBtn>
            <WBtn className="w-[38px] justify-center text-heading"><FontAwesomeIcon icon={faEye} /></WBtn>
            <div className="ml-[10px] flex">
              <WBtn className="w-[38px] justify-center rounded-r-none text-heading"><FontAwesomeIcon icon={faTableCells} /></WBtn>
              <WBtn className="w-[38px] justify-center rounded-none text-heading"><FontAwesomeIcon icon={faList} /></WBtn>
              <WBtn className="w-[38px] justify-center rounded-l-none border-heading text-heading"><FontAwesomeIcon icon={faTableColumns} /></WBtn>
            </div>
            <PBtn><FontAwesomeIcon icon={faPlus} />New {tab.slice(0, -1)}</PBtn>
          </div>
        </div>
        {rows.length === 0 ? (
          <div className="pt-[18px] pb-[4px] text-center text-[14px] text-heading"><span className="block text-[44px] leading-[44px] font-bold text-heading">∅</span>No {tab}</div>
        ) : <div className="mt-[20px] border-b border-line px-[8px] py-[8px] text-[14px] font-bold text-heading">Name</div>}
        {rows.map((r, i) => (
          <div key={r} className={cx('flex min-h-[52px] items-start border-b border-line px-[8px] py-[8px] text-[14px] text-heading', i % 2 === 0 && 'bg-[#f9f9f9]')}>
            {tab === 'Menus' && <FontAwesomeIcon icon={faArrowsUpDownLeftRight} className="mt-[3px] mr-[4px] cursor-move text-[12px]" />}{r}
            <div className="ml-auto pt-[4px]"><GearMenu items={['Edit', 'Duplicate', 'Hide', 'Delete']} /></div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Menu Item Categories ---------------- */
export function LineItemCategories() {
  return (
    <SettingsPage title="Menu Item Categories">
      <Box className="pb-[30px]">
        <Bar left={<Checkbox label="Show deleted" />} right={<PBtn><FontAwesomeIcon icon={faPlus} />New Menu Item Category</PBtn>} />
        <EditRows names={['Beverage', 'Delivery', 'Equiptment', 'Food', 'Heading', 'Labor']} />
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Lead Forms ---------------- */
export function LeadForms() {
  return (
    <SettingsPage title={<>Lead Forms <FontAwesomeIcon icon={faLightbulb} className="ml-[6px] text-[26px] text-avatar" /></>}>
      <Box className="pb-[25px]">
        <Bar right={<div className="flex gap-[4px]"><PBtn><FontAwesomeIcon icon={faPlus} />New Event Form</PBtn><WBtn className="text-heading">View All Setup Codes</WBtn></div>} />
        <table className="mx-[10px] w-[calc(100%-20px)] border-collapse text-[14px]">
          <thead><tr>{['Date Created', 'Location(s)', 'Captured Leads', ''].map(h => <th key={h} className="border-b border-line px-[8px] py-[8px] text-left font-bold text-heading">{h}</th>)}</tr></thead>
          <tbody><tr className="bg-[#f9f9f9]">
            <td className="w-[205px] px-[8px] py-[10px] text-[12px]">Tue, Oct 1, 2019</td>
            <td className="w-[930px] px-[8px] py-[8px]">{BRAND.location} Lead Form<div className="text-[10px] text-link">{BRAND.location}</div></td>
            <td className="w-[205px] px-[8px] py-[8px]">1140</td>
            <td className="px-[8px] py-[8px]"><div className="flex gap-[4px]"><WBtn sm className="text-heading">View Live Page</WBtn><WBtn sm className="text-heading"><FontAwesomeIcon icon={faPencil} /></WBtn><WBtn sm className="text-heading"><FontAwesomeIcon icon={faEllipsisVertical} /></WBtn></div></td>
          </tr></tbody>
        </table>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- File Library ---------------- */
const FOLDERS = ['My Files', 'General', 'Appetizer - Buffet Style', 'Appetizer - Buttler Style', 'Appetizer - Dispalyed', 'Barbeque - Live', 'Beverages', 'Buffet Diagrams', 'Dessert - Displayed', 'Dessert Table', 'Disposable Products', 'Floor Plans', 'Food Images', 'Halls Rental', 'Menus', 'Policies']
const FILES: Record<string, string[]> = {
  General: ['Business_Profile.pdf', 'COI_-_Sop.docx', 'W9_Form_2023.pdf', 'Request_form.pdf', 'Kitchen_W9_Form.pdf', 'ACH-And-CC-Authorization-Form.pdf', 'reaheating.docx', 'reaheating.docx'],
  'Food Images': ['Shrimp_in_Tropical_Shooter.png', 'Lamb_Shashlik.jpg', 'Family_Style_Sample.jpg', 'Fruit_Table_Display_2.jpg', 'Shrimp_Tempura_Butler.jpg', 'Custard_Cups_Dessert_Table_Display.jpg', 'Macaroons_Dessert_Display_Table.jpg', 'Paneer_Tikka_Buffet.jpg'],
}
const PAGES: Record<string, number> = { General: 3, 'Food Images': 4 }
/* Stand-in thumbnails for image files (no real photos are copied). */
const THUMBS = ['#7a4a2a', '#b98a6a', '#d0733f', '#c9a37a', '#a0703a', '#e9dfb0', '#d96f8f', '#5f6b6a']
export function FileLibrary() {
  const [tab, setTab] = useState<'folders' | 'upload'>('folders')
  const [folder, setFolder] = useState('General')
  const files = FILES[folder] ?? []
  return (
    <SettingsPage title="File Library">
      <div className="flex gap-[2px] bg-[#ebebeb]">
        {([['folders', 'File Library Folders'], ['upload', 'Upload to Library']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cx('cursor-pointer px-[10px] py-[7px] text-[14px] font-semibold', tab === k ? 'bg-primary text-white' : 'bg-white text-heading')}>{l}</button>
        ))}
      </div>
      <div className="bg-white px-[25px] pt-[25px] pb-[30px]">
        {tab === 'upload' ? (
          <div className="flex h-[200px] items-center justify-center rounded-[4px] border-2 border-dashed border-line text-[14px] text-muted">Drag files here or <a href="#" className="ml-[4px]">browse</a></div>
        ) : (
          <div className="flex gap-[25px]">
            <div className="w-[242px] shrink-0">
              <div className="mb-[8px] text-[14px] text-heading">Folders</div>
              {FOLDERS.map(f => (
                <button key={f} onClick={() => setFolder(f)} className={cx('mb-[4px] flex h-[40px] w-full cursor-pointer items-center gap-[6px] border px-[14px] text-left text-[14px]', f === folder ? 'border-primary bg-primary text-white' : 'border-line bg-white text-heading hover:bg-[#f4f4f4]')}>
                  <FontAwesomeIcon icon={faFolderOpen} className="text-[13px]" />{f}
                </button>
              ))}
            </div>
            <div className="relative flex-1">
              {folder !== 'General' && folder !== 'My Files' && <PBtn sm className="absolute top-0 right-0 px-[10px] text-[13px] leading-[26px]">Folder Options <FontAwesomeIcon icon={faCaretDown} className="ml-[2px] text-[10px]" /></PBtn>}
              {files.length === 0 ? <p className="pt-[30px] text-[14px] text-muted">This folder is empty.</p> : (
                <>
                  <div className="flex flex-wrap gap-x-[12px] gap-y-[20px] pt-[10px]">
                    {files.map((f, i) => {
                      const pdf = f.endsWith('.pdf')
                      const img = /\.(png|jpe?g)$/.test(f)
                      return (
                        <div key={i} className={cx('text-center', img ? 'w-[130px]' : 'w-[112px]')}>
                          {img ? <div className="h-[90px] w-[130px]" style={{ background: `linear-gradient(135deg, ${THUMBS[i % THUMBS.length]}, #f3efe6)` }} />
                            : <FontAwesomeIcon icon={pdf ? faFilePdf : faFileWord} className={cx('text-[52px]', pdf ? 'text-[#e3343a]' : 'text-[#2a6fc9]')} />}
                          <div className="mt-[8px] flex items-center justify-between px-[2px] text-[12px]">
                            <span className="flex gap-[8px]"><FontAwesomeIcon icon={faDownload} className="text-[#8a9a98]" /><FontAwesomeIcon icon={faPencil} className="text-primary" /></span>
                            <FontAwesomeIcon icon={faTrashCan} className="text-[#d9534f]" />
                          </div>
                          <div className="mt-[2px] text-[11px] leading-[12px] break-all text-heading">{f}</div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-[40px] flex items-center gap-[4px] text-[14px] text-heading">
                    <span className="px-[6px] text-muted">‹</span>
                    {Array.from({ length: PAGES[folder] ?? 1 }, (_, k) => k + 1).map(p => <span key={p} className={cx('rounded-[3px] px-[8px] py-[2px]', p === 1 && 'bg-[#dfe3e2]')}>{p}</span>)}
                    <span className="px-[6px]">›</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </SettingsPage>
  )
}

/* ---------------- Email Templates ---------------- */
const EVENT_TEMPLATES = ['Payment Request for Full Payment (Within 2 Weeks)', 'BEO For Venue', 'Cancellation / Refund Policy', 'Contract - Follow Up 1', 'Contract - Follow Up 2', 'Contract Received - Final Meeting Review', 'Contract Received - Next Step', 'Cyber Monday & New Years Promotional Offer!', 'Day of Event', 'Event Qualifier for Tasting Offer', 'Invoice Reminder', 'Post Event Thank You', 'Proposal Sent', 'Tasting Confirmation']
export function EmailTemplates() {
  const Group = ({ title, names }: { title: string; names: string[] }) => (
    <div className="mb-[20px] bg-white px-[10px] pt-[12px] pb-[30px]">
      <div className="flex items-center gap-[8px] border-b border-line px-[10px] pb-[8px]">
        <h2 className="text-[20px] leading-[22px] text-primary">{title}</h2><PBtn sm className="h-[30px] px-[10px]">Add Template</PBtn>
      </div>
      <EditRows names={names} head={false} smEdit />
    </div>
  )
  return (
    <SettingsPage title="Email Templates">
      <div className="mb-[25px] bg-white px-[15px] py-[12px]"><Checkbox label="Show deleted templates" /></div>
      <Group title="Contact Templates" names={['Default Contact Email']} />
      <Group title="General Event Templates" names={EVENT_TEMPLATES} />
    </SettingsPage>
  )
}
