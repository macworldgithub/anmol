import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleQuestion, faUsers, faPenToSquare, faClock, faStar, faTrashCan } from '@fortawesome/free-solid-svg-icons'
import {
  AddBtn, AddonInput, Check, EditBtn, FormCard, FormPage, FormSection, Halves, Input, MultiSelect, Row, Select,
  SideBox, StatusRadios, TextArea, Toggle, TrashBtn,
} from '../components/form'
import { BRAND } from '../brand'
import { BOOKINGS, EVENTS, LEADS, OWNERS, TODAY, accountOfContact, contactName, type EventRow } from '../data/seed'
import { STATUS_COLOR } from '../components/ui'

/* Option lists copied from the reference forms (generic venue settings, no client data). */
const EVENT_STYLES = ['On-Premise Event', 'Full-Service Catering', 'Pick-Up Catering', 'Drop-Off Catering']
const LEAD_SOURCES = ['Please Select', 'Direct Book', 'EventUp', 'Floor Plans Showroom', 'Google Integration', `${BRAND.name} Web Lead`, `Venues By ${BRAND.name}`, 'Cold Call', 'Google', 'Phone', 'Refferal', 'Repeat', 'Social Media', 'Walk-in']
const REFERRED_BY = ['Select an option', 'EventUp', 'Instagram', 'Facebook', `Venues by ${BRAND.name}`, 'Search Engine', 'Email', 'Other']
const EVENT_TYPES = ['Please select', 'Wedding Reception', 'Fundraising Event', 'Religious Gathering', 'Birthday/Aqeeqa', 'Valima Reception', 'Mehndi/Dholki', 'Private Event', 'Bridal/Baby Shower', 'Social Event', 'Iftar Party']
const SETUP_TYPES = ['Please select', 'Standard Buffet', 'Family Style', 'Platted', 'Drop Off', 'Live Event', 'Pick Up', 'Stations']
const DEPOSIT_TYPES = ['Please select', 'Check', 'Cash', 'Credit']
const AREAS = ['Hotel', 'Banquets', 'Clubs', 'In House', 'Outdoors', 'Raw Banquets', 'Dining Room (Food Tastings)']
const PHONE_TYPES = ['Main', 'Mobile', 'Fax', 'Work', 'Home', 'Pager', 'Skype']
const ADDRESS_TYPES = ['Main', 'Work', 'Home', 'Other']
const CONTACT_TYPES = ['Please select', '', 'Owner', 'Decision maker']
const STATES = ['', 'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Puerto Rico', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming']
const COUNTRIES = ['', 'Canada', 'United States', 'Australia', 'India', 'Pakistan', 'United Arab Emirates', 'United Kingdom']
const SERVICE: [string, string[]][] = [
  ['Appetizer', ['Buffet', 'Displayed Buffet', 'Butler/Passed', 'Family Style', 'Platted', 'Action Station', 'Self Serve Station', 'Drop Off', 'Live', 'Passed Buffet', 'N/A', 'Pick Up']],
  ['Cold Beverages', ['Buffet', 'Action Station', 'Self Serve Station', 'Table Service', 'Dry Bar', 'Drop Off', 'Station', 'N/A', 'Butler/Passed']],
  ['Main Course', ['Buffet', 'Buffet- Displayed', 'Passed/Butler', 'Family Style', 'Platted', 'Action Station', 'Self Serve Station', 'Drop Off', 'Carving Station', 'Passed Buffet', 'Buffet Station', 'Pick-Up']],
  ['Hot Beverages', ['Station', 'Table Service', 'Action Station', 'Self Serve Station', 'Drop Off', 'Chai Cart']],
  ['Dessert', ['Buffet', 'Buffet-Displayed', 'Family Style', 'Platted', 'Passed/Butler', 'Action Station', 'Self Serve Station', 'Drop Off', 'Pick-Up']],
  ['Snacks', ['Buffet', 'Buffet- Displayed', 'Passed/Butler', 'Action Station', 'Self Serve Station', 'Drop Off', 'Family Style', 'Platted']],
]
const ME = `${BRAND.user.first} ${BRAND.user.last}`
const OWNER_OPTS = [...OWNERS, ME].sort()
const usDate = (iso: string) => { const [y, m, d] = iso.split('-'); return `${+m}/${+d}/${y}` }
/** 'Sat, Jan 9, 2027' (or '... at 7:05 am') -> '2027-01-09' */
const isoOf = (s: string) => { const d = new Date(s.replace(/ at .*/, '').replace(/ \d+:\d+ [ap]m$/, '')); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const STYLE_LABEL = { onpremise: 'On-Premise Event', largeparty: 'On-Premise Event', catering: 'Full-Service Catering', pickup: 'Pick-Up Catering', dropoff: 'Drop-Off Catering' } as const

/** Right-hand "Events for <date>" box shared by the lead and event forms. */
function DaySideBox({ date, exclude }: { date: string; exclude?: EventRow['id'] }) {
  const list = EVENTS.filter(e => e.date === date && e.id !== exclude)
  return (
    <SideBox title={`Events for ${usDate(date)}`}>
      {list.length === 0 ? 'No events were found for the selected date.' : (
        <div className="space-y-[6px]">{list.map(e => (
          <div key={e.id} className="px-[6px] py-[4px] text-[11px] leading-[15px] text-white" style={{ background: STATUS_COLOR[e.status] }}>
            <div className="flex justify-between gap-[6px] font-bold"><span>{e.name}</span><span className="shrink-0"><FontAwesomeIcon icon={faClock} className="mr-[3px]" />{e.start}</span></div>
            <div>{e.room}</div>{e.guests !== undefined && <div>{e.guests} expected</div>}
          </div>
        ))}</div>
      )}
    </SideBox>
  )
}

function AdditionalInfo({ value }: { value?: string }) {
  return (
    <FormCard>
      <FormSection title="Additional Information" />
      <div className="px-[5px] pt-[10px]"><TextArea rows={4} defaultValue={value} /></div>
    </FormCard>
  )
}

function OwnerManagers({ owner = ME }: { owner?: string }) {
  return (
    <>
      <Row label="Owner"><Select options={OWNER_OPTS} defaultValue={owner} width={282} /></Row>
      <Row label="Managers"><AddBtn className="mt-[7px]">Add a Manager</AddBtn></Row>
    </>
  )
}

/* ---------------- New / Edit Lead ---------------- */
export function LeadForm({ edit = false }: { edit?: boolean }) {
  const { id } = useParams()
  const l = edit ? LEADS.find(x => String(x.id) === id) ?? LEADS[LEADS.length - 1] : undefined
  const date = l ? isoOf(l.date) : undefined
  return (
    <FormPage
      title={l ? 'Edit Lead' : 'New Lead'}
      submit={l ? 'Update' : 'Create'}
      onSubmitTo={l ? `/leads/${l.id}` : '/leads'}
      side={date ? <DaySideBox date={date} /> : <SideBox title="No Events Found">Select a date and location.</SideBox>}
    >
      <FormCard>
        <FormSection title="Personal Details" />
        <div className="pt-[10px]">
          <Halves lw={156} rw={156}
            left={<>
              <Row label="First Name"><Input defaultValue={l?.first} /></Row>
              <Row label="Last Name"><Input defaultValue={l?.last} /></Row>
              <Row label="Company"><Input defaultValue={l?.company} /></Row>
            </>}
            right={<>
              <Row label="Email"><Input defaultValue={l?.email} /></Row>
              <Row label=""><div className="pt-[7px] pb-[3px]"><Check label="Opt in for Mass Emails (e.g., newsletters)?" /></div></Row>
              <Row label="Phone"><div className="flex gap-[30px]"><Input width={282} defaultValue={l?.phone} /><div className="flex-1"><Input placeholder="Ext" /></div></div></Row>
            </>}
          />
        </div>
        <div><FormSection title="Event Details" /></div>
        <div className="pt-[10px]">
          <Halves lw={156} rw={156}
            left={<>
              <Row label="Location" static>{BRAND.location}</Row>
              <Row label="Event style"><Select options={EVENT_STYLES} width={282} defaultValue={l && STYLE_LABEL[l.style]} /></Row>
              <Row label="Date" help={`e.g., ${usDate(TODAY)}`}><AddonInput addon="date" width={282} defaultValue={date && usDate(date)} /></Row>
              <Row label="Start Time" help="e.g., 2pm"><AddonInput addon="time" defaultValue={l?.start} /></Row>
              <Row label="End Time" help="e.g., 6pm"><AddonInput addon="time" defaultValue={l?.end} /></Row>
            </>}
            right={<>
              <Row label="Nature of Event"><Input defaultValue={l?.nature} /></Row>
              <Row label="Guest count"><Input width={178} defaultValue={l?.guests !== undefined ? String(l.guests) : undefined} /></Row>
            </>}
          />
        </div>
        <div><FormSection title="Lead Details" /></div>
        <div className="pt-[10px]">
          <Halves lw={156} rw={156}
            left={<>
              <Row label="Lead Sources">
                <div className="flex justify-between"><Select options={LEAD_SOURCES} width={320} defaultValue={l && (l.source === 'Web Lead' ? LEAD_SOURCES[5] : l.source)} /><TrashBtn /></div>
                <AddBtn className="mt-[5px]">Add a Lead Source</AddBtn>
              </Row>
              <Row label="Referred By"><Select options={REFERRED_BY} width={282} defaultValue={l?.referredBy} /></Row>
            </>}
            right={<OwnerManagers owner={l?.owner} />}
          />
        </div>
        <div><FormSection title="Additional Information" /></div>
        <div className="px-[5px] pt-[10px]"><TextArea rows={4} defaultValue={l?.info} /></div>
      </FormCard>
    </FormPage>
  )
}

/* ---------------- New / Edit Event ---------------- */
export function EventForm({ edit = false }: { edit?: boolean }) {
  const { id } = useParams()
  const ev = edit ? EVENTS.find(e => String(e.id) === id) ?? EVENTS[0] : undefined
  const date = ev?.date ?? TODAY
  const contact = ev ? contactName(ev.contactId) : ''
  const account = ev ? accountOfContact(ev.contactId)?.name : ''
  const offsite = ev?.style === 'dropoff' || ev?.style === 'pickup' || ev?.style === 'catering'
  const styleLabel = ev ? STYLE_LABEL[ev.style] : undefined
  const timeLabel = ev?.style === 'dropoff' ? 'Drop-Off Time' : ev?.style === 'pickup' ? 'Pick-Up Time' : undefined

  return (
    <FormPage
      title={ev ? `Editing ${ev.name}` : 'New Event'}
      submit={ev ? 'Update' : 'Create'}
      onSubmitTo={ev ? `/events/${ev.id}` : '/events'}
      footerNote={ev && <><FontAwesomeIcon icon={faPenToSquare} className="mr-[4px]" />Last updated by {ev.owner} on {ev.updated.replace(/ (\d+:\d+ [ap]m)$/, ' at $1')}</>}
      side={<DaySideBox date={date} exclude={ev?.id} />}
    >
      <div className="mb-[25px] bg-white">
        <div className="px-[10px] pt-[5px] pb-[5px]">
          <div className="flex items-center justify-between px-[5px] pt-[16px] pb-[10px]">
            <h2 className="text-[20px] leading-[22px] text-primary">Event Details</h2>
            <h2 className="flex items-center pr-[40px] text-[20px] leading-[22px] text-primary">Ticketed Event<Toggle /></h2>
          </div>
          <div className="-mx-[10px] border-t border-[#e7eaec]" />
          <div className="pt-[15px]">
            <Halves lw={156} rw={156}
              left={<>
                <Row label="Event Name"><Input defaultValue={ev?.name} /></Row>
                <Row label="Booking">
                  <div className={ev ? 'pt-[7px] text-[14px] leading-[20px] text-link' : 'pt-[7px] text-[14px] leading-[20px] italic text-[#999]'}>{ev ? ev.name : 'Enter event name...'}</div>
                  <EditBtn>Edit or Reassign</EditBtn>
                </Row>
                <Row label="Date" help={`e.g., ${usDate(TODAY)}`}><AddonInput addon="date" width={282} defaultValue={usDate(date)} /></Row>
                {timeLabel ? (
                  <Row label={timeLabel} help="e.g., 6pm"><AddonInput addon="time" defaultValue={ev?.start.toUpperCase()} /></Row>
                ) : <>
                  <Row label="Start Time" help="e.g., 6pm"><AddonInput addon="time" defaultValue={ev?.start} /></Row>
                  <Row label="End Time" help="e.g., 10pm"><AddonInput addon="time" defaultValue={ev?.end} /></Row>
                  <Row label=""><AddBtn className="opacity-50">Add Setup / Teardown Time</AddBtn></Row>
                </>}
                <Row label="Status"><StatusRadios value={ev?.status === 'pending' ? undefined : ev?.status} /></Row>
              </>}
              right={<>
                <Row label="Event style"><Select options={EVENT_STYLES} defaultValue={styleLabel} /></Row>
                {offsite ? <>
                  <Row label="Offsite Venue"><Select options={['Please select', 'Customer Address', 'Other Venue']} /></Row>
                  <Row label="Street Address"><Input defaultValue={ev?.offsite ? '1200 Market St.' : undefined} /></Row>
                  <Row label="Address Line 2"><Input /></Row>
                  <Row label="City"><Input defaultValue={ev?.offsite ? 'Springfield' : undefined} /></Row>
                  <Row label="State/Province"><Input defaultValue={ev?.offsite ? 'Illinois' : undefined} /></Row>
                  <Row label="Postal Code"><Input defaultValue={ev?.offsite ? '62701' : undefined} /></Row>
                  <Row label="Delivery instructions"><TextArea rows={2} /></Row>
                </> : (
                  <Row label="Area(s)">
                    <div className="space-y-[5px] pt-[7px]">{AREAS.map(a => <Check key={a} label={a} defaultChecked={ev?.room === a} />)}</div>
                  </Row>
                )}
              </>}
            />
          </div>
          <div className="flex items-center gap-[10px] px-[5px] pt-[18px] pb-[10px]">
            <h2 className="text-[20px] leading-[22px] text-primary">Contacts</h2>
            <span className="text-[10px] italic text-body">Click on a contact for details or to change the primary</span>
          </div>
          <div className="-mx-[10px] border-t border-[#e7eaec]" />
          <div className="-mx-[5px] pt-[16px] pb-[15px]">
            {ev && (
              <div className="mb-[8px] flex items-center gap-[5px]">
                <span className="inline-flex h-[34px] items-center gap-[6px] rounded-[3px] border border-line px-[10px] text-[14px] text-link">
                  <FontAwesomeIcon icon={faStar} className="text-[12px] text-heading" />{contact} of {account}
                </span>
                <TrashBtn />
              </div>
            )}
            <div><AddBtn>Add a Contact</AddBtn></div>
          </div>
        </div>
      </div>

      <FormCard>
        <Halves lw={250} rw={156}
          left={<>
            <Row label="Expected Guests"><Input width={178} defaultValue={ev?.guests ? String(ev.guests) : undefined} /></Row>
            <Row label="Guaranteed Guests"><Input width={178} /></Row>
            <Row label="Meal Periods"><Input width={282} /></Row>
            <Row label="Type of Event"><Select options={EVENT_TYPES} width={282} /></Row>
            <Row label="Setup Type"><Select options={SETUP_TYPES} width={282} /></Row>
          </>}
          right={<>
            <OwnerManagers owner={ev?.owner} />
            <Row label="Lead Sources">
              <div className="flex justify-between"><Select options={LEAD_SOURCES} width={320} /><TrashBtn /></div>
              <AddBtn className="mt-[5px]">Add a Lead Source</AddBtn>
            </Row>
          </>}
        />

        <div><FormSection title="Event Financials" /></div>
        <div className="pt-[10px]">
          <Halves lw={156} rw={156}
            left={<>
              <Row label="F&B Minimum"><AddonInput addon="$" width={282} /></Row>
              <Row label="Rental Fee"><AddonInput addon="$" width={282} /></Row>
              <Row label={<>Forecast <FontAwesomeIcon icon={faCircleQuestion} className="text-[13px] text-primary" /></>} static>&nbsp;</Row>
              <Row label="Deposit amount"><AddonInput addon="$" width={282} /></Row>
              <Row label="Actual amount"><AddonInput addon="$" width={282} /></Row>
            </>}
            right={<>
              <Row label="Grand total"><AddonInput addon="$" width={282} /></Row>
              <Row label="Amount due"><AddonInput addon="$" width={282} /></Row>
              <Row label="Price per person"><AddonInput addon="$" width={282} /></Row>
              <Row label="Deposit Type"><Select options={DEPOSIT_TYPES} width={282} /></Row>
            </>}
          />
        </div>

        <div><FormSection title="Custom Fields" /></div>
        <div className="pt-[10px]">
          <Halves lw={156} rw={156}
            left={<Row label="Deposit Due Date"><AddonInput addon="blank-date" width={282} /></Row>}
            right={<Row label="Balance Due Date"><AddonInput addon="blank-date" width={282} /></Row>}
          />
        </div>

        <div><FormSection title="Offsite/Delivery Info" /></div>
        <div className="pt-[10px]">
          <Halves lw={180} rw={250}
            left={<>
              <Row label="Offsite Location Name"><Input width={282} /></Row>
              <Row label="Offsite Location Address"><Input width={282} /></Row>
              <Row label="Offsite Location Contact"><Input width={282} /></Row>
            </>}
            right={<>
              <Row label="Offsite Location Phone"><Input width={282} /></Row>
              <Row label="Offsite Location Email"><Input width={282} /></Row>
              <Row label="Offsite Location Directions/Notes"><Input width={282} /></Row>
            </>}
          />
        </div>

        <div><FormSection title="Event Timing" /></div>
        <div className="pt-[10px]">
          <Halves lw={180} rw={250}
            left={<>{['Exit Time', 'Arrival Time', 'Appetizer Time', 'Main Course Time', 'Dessert Time', 'Cold Beverage Time', 'Hot Beverage Time'].map(l => <Row key={l} label={l}><Input width={282} /></Row>)}</>}
            right={<>
              <Row label="Shipping Date"><AddonInput addon="blank-date" width={282} /></Row>
              {['Appetizer End', 'Main Course End', 'Dessert End', 'Post Dinner Time', 'Snack Time'].map(l => <Row key={l} label={l}><Input width={282} /></Row>)}
            </>}
          />
        </div>

        <div><FormSection title="Style of Service" /></div>
        <div className="pt-[10px]">
          <Halves lw={180} rw={250}
            left={<>{SERVICE.filter((_, i) => i % 2 === 0).map(([l, o]) => <Row key={l} label={l}><MultiSelect options={o} />{l !== 'Dessert' && <div><AddBtn className="mt-[3px] mb-[8px]">Add New Value</AddBtn></div>}</Row>)}</>}
            right={<>{SERVICE.filter((_, i) => i % 2 === 1).map(([l, o]) => <Row key={l} label={l}><MultiSelect options={o} />{l !== 'Snacks' && <div><AddBtn className="mt-[3px] mb-[8px]">Add New Value</AddBtn></div>}</Row>)}</>}
          />
        </div>

        <div><FormSection title="Additional Information" /></div>
        <div className="px-[5px] pt-[10px]"><TextArea rows={3} /></div>
      </FormCard>
    </FormPage>
  )
}

/* ---------------- New Contact ---------------- */
function WideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-[25px] bg-white px-[10px] pt-[20px] pb-[20px]">
      <h2 className="px-[15px] pt-[5px] pb-[10px] text-[20px] leading-[22px] text-primary">{title}</h2>
      <div className="border-t border-[#e7eaec]" />
      <div className="pt-[10px]">{children}</div>
    </div>
  )
}
const TrashRight = ({ children }: { children: ReactNode }) => <div className="flex justify-between gap-[10px]">{children}<TrashBtn /></div>

function AddressBlock() {
  return (
    <>
      <Row label="Website">
        <TrashRight><Input width={386} /></TrashRight>
        <AddBtn className="mt-[12px]">Add another Website</AddBtn>
      </Row>
      <Row label="Address 1"><TrashRight><Input width={438} /></TrashRight></Row>
      <Row label="Address 2" className="pt-[5px]"><Input width={438} /></Row>
      <Row label="City"><Input width={386} /></Row>
      <Row label="State"><Select options={STATES} width={386} /></Row>
      <Row label="Zip"><Input width={178} /></Row>
      <Row label="Country"><Select options={COUNTRIES} width={386} /></Row>
      <Row label="Type"><Select options={ADDRESS_TYPES} width={178} /></Row>
      <Row label=""><AddBtn className="mt-[3px] mb-[6px]">Add another Address</AddBtn></Row>
      <Row label="Owner"><Select options={OWNER_OPTS} defaultValue={ME} width={386} /></Row>
      <Row label="Managers"><AddBtn className="mt-[7px]">Add a Manager</AddBtn></Row>
    </>
  )
}

export function ContactForm() {
  return (
    <FormPage title="New Contact" onSubmitTo="/contacts">
      <div className="mb-[25px] bg-white px-[25px] pt-[25px] pb-[25px]">
        <h2 className="text-[20px] leading-[22px] text-primary">Account</h2>
        <p className="mt-[8px] text-[14px]">No account selected</p>
        <button type="button" className="mt-[8px] cursor-pointer rounded-[3px] border border-line bg-white px-[10px] py-[5px] text-[12px] text-primary hover:bg-[#f4f4f4]">
          <FontAwesomeIcon icon={faUsers} className="mr-[5px] text-[11px]" />Change Account
        </button>
      </div>
      <WideCard title="Contact Details">
        <Halves lw={208} rw={205}
          left={<>
            <Row label="First Name"><Input /></Row>
            <Row label="Last Name"><Input /></Row>
            <Row label="Title"><Input /></Row>
            <Row label=""><div className="pt-[7px] pb-[3px]"><Check label="Is Primary Contact for Account?" /></div></Row>
            <Row label="Contact Type"><Select options={CONTACT_TYPES} /></Row>
            <Row label="Phone">
              <Input />
              <div className="mt-[5px] flex gap-[5px]"><Input width={100} placeholder="Ext" /><Select options={PHONE_TYPES} width={100} /><div className="ml-auto"><TrashBtn /></div></div>
              <AddBtn className="mt-[12px]">Add another Phone Number</AddBtn>
            </Row>
            <div className="mx-[20px] mt-[6px] mb-[10px] border-b border-[#e7eaec] pb-[2px] text-[16px] leading-[20px] font-medium text-heading">Social Media</div>
            {[['Twitter', 'http://twitter.com/'], ['Facebook', 'http://facebook.com/'], ['Instagram', 'http://instagram.com/'], ['LinkedIn', 'http://linkedin.com/in/']].map(([l, pre]) => (
              <Row key={l} label={l}><div className="flex items-center gap-[4px]"><span className="text-[14px]">{pre}</span><Input width={200} /></div></Row>
            ))}
          </>}
          right={<>
            <Row label="Email">
              <TrashRight><Input width={490} /></TrashRight>
              <AddBtn className="mt-[12px]">Add another Email</AddBtn>
            </Row>
            <Row label=""><div className="pt-[12px] pb-[0px]"><Check label="Opt in for Mass Emails (e.g., newsletters)?" /></div></Row>
            <AddressBlock />
          </>}
        />
      </WideCard>
      <AdditionalInfo />
    </FormPage>
  )
}

/* ---------------- New Account ---------------- */
export function AccountForm() {
  return (
    <FormPage title="New Account" onSubmitTo="/accounts">
      <WideCard title="Account Details">
        <Halves lw={208} rw={205}
          left={<>
            <Row label="Name"><Input /></Row>
            <Row label="Phone">
              <Input />
              <div className="mt-[5px] flex gap-[5px]"><Input width={100} placeholder="Ext" /><Select options={PHONE_TYPES} width={100} /><div className="ml-auto"><TrashBtn /></div></div>
              <AddBtn className="mt-[12px]">Add another Phone Number</AddBtn>
            </Row>
          </>}
          right={<AddressBlock />}
        />
        <div className="-mx-[10px] mt-[10px] border-t border-[#e7eaec]" />
        <h2 className="px-[5px] pt-[38px] pb-[20px] text-[20px] leading-[22px] text-primary">Additional Information</h2>
        <TextArea rows={4} />
      </WideCard>
    </FormPage>
  )
}

/* ---------------- Edit Booking (research/screenshots/61-booking-edit-a.png) ---------------- */
export function BookingForm() {
  const { id } = useParams()
  const b = BOOKINGS.find(x => String(x.id) === id) ?? BOOKINGS[0]
  const contact = contactName(b.contactId)
  const account = accountOfContact(b.contactId)?.name
  return (
    <FormPage title={`Editing ${b.name}`} submit="Update" onSubmitTo={`/bookings/${b.id}`}>
      <FormCard className="pb-[20px]">
        <FormSection title="Booking Details" />
        <div className="pt-[10px]">
          <Halves lw={208} rw={208}
            left={<>
              <Row label="Name"><Input defaultValue={b.name} /></Row>
              <Row label="Date Range">
                <div className="flex items-center gap-[0px]">
                  <div className="flex-1"><Input defaultValue={usDate(b.date)} /></div>
                  <span className="w-[38px] text-center text-[14px]">to</span>
                  <div className="flex-1"><Input defaultValue={usDate(b.date)} /></div>
                </div>
              </Row>
            </>}
            right={<>
              <Row label="Primary Location"><Select options={[BRAND.location]} /></Row>
              <Row label="Owner"><Select options={OWNER_OPTS} defaultValue={b.owner} width={386} /></Row>
              <Row label="Lead Sources">
                <div className="flex justify-between"><Select options={LEAD_SOURCES} width={438} /><TrashBtn /></div>
                <AddBtn className="mt-[5px]">Add a Lead Source</AddBtn>
              </Row>
              <Row label="Managers"><AddBtn className="mt-[7px]">Add a Manager</AddBtn></Row>
              <Row label="Contact">
                <div className="pt-[2px]">
                  <span className="inline-flex h-[30px] items-center gap-[5px] rounded-[3px] border border-line px-[8px] text-[12px] text-link">
                    <FontAwesomeIcon icon={faStar} className="text-[11px] text-heading" />{contact} of {account}
                    <FontAwesomeIcon icon={faTrashCan} className="text-[11px] text-[#c9302c]" />
                  </span>
                </div>
                <AddBtn className="mt-[10px]">Add a Contact</AddBtn>
              </Row>
            </>}
          />
        </div>
        <div className="pt-[25px]"><FormSection title="Booking Financials" /></div>
        <div className="pt-[10px]">
          <Halves lw={347} rw={348}
            left={<>
              <Row label="Deposit amount"><AddonInput addon="$" width={386} /></Row>
              <Row label="F&B Minimum"><AddonInput addon="$" width={386} /></Row>
            </>}
            right={null}
          />
        </div>
        <div className="pt-[25px]"><FormSection title="Custom Fields" /></div>
        <div className="pt-[10px]">
          <Halves lw={347} rw={348}
            left={<Row label="Deposit Due Date"><AddonInput addon="blank-date" width={386} /></Row>}
            right={<Row label="Balance Due Date"><AddonInput addon="blank-date" width={386} /></Row>}
          />
        </div>
        <h2 className="pt-[22px] pb-[18px] text-[20px] leading-[22px] text-primary">Additional Information</h2>
        <TextArea rows={3} />
      </FormCard>
    </FormPage>
  )
}
