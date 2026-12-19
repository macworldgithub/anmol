// FAKE demo data only. Names, phones and emails are invented.
import type { Status } from '../components/ui'

export let TODAY = '2026-12-08'
/** The API sets the venue's today at startup. */
export const setToday = (t: string) => { TODAY = t }
export const LOCATION = 'Anmol'

export type EventStyle = 'onpremise' | 'largeparty' | 'catering' | 'pickup' | 'dropoff'
export const EVENT_STYLE_LABEL: Record<EventStyle, string> = {
  onpremise: 'On-Premise Event',
  largeparty: 'Large Party Reservation',
  catering: 'Full-Service Catering',
  pickup: 'Pick-Up Catering',
  dropoff: 'Drop-Off Catering',
}
export const STATUSES: Status[] = ['pending', 'prospect', 'tentative', 'definite', 'closed', 'lost', 'waitlist']

export const OWNERS = ['Ali Raza', 'Ayesha Noor', 'Bilal Ahmed', 'Hassan Ali', 'Maria Khan', 'Sana Iqbal', 'Usman Tariq']

export interface Account {
  id: number; name: string; contactIds: number[]; website?: string; owner: string; segment?: string; ytd: number; allTime: number; forecast: number
  phones?: string[]; addresses?: string[]; description?: string
}
export interface Contact {
  id: number; first: string; last: string; accountId: number; email: string; phone: string; owner: string; source: string; star?: boolean
  optIn?: boolean; title?: string; type?: string; description?: string; emails?: string[]; phones?: string[]; websites?: string[]; addresses?: string[]
}
export interface Booking { id: number; name: string; status: Status; accountId: number; contactId: number; owner: string; date: string; deposit: number; actual: number; grandTotal: number; created: string; updated: string; endDate?: string; bookingDeposit?: number; description?: string }
export interface EventRow {
  id: number; bookingId: number; name: string; status: Status; contactId: number; date: string; start: string; end?: string
  room: string; guests?: number; actual: number; style: EventStyle; owner: string; leadSource?: string; offsite?: string
  grandTotal: number; created: string; updated: string; nature?: string
  /** Stored form values (filled from the API) for the edit form. */
  ticketed?: boolean; managers?: string[]; contactIds?: number[]; leadSources?: string[]; cf?: Record<string, unknown>
  rooms?: string[]; guaranteed?: number; eventType?: string; setupType?: string; fnbMin?: number; rentalFee?: number; deposit?: number
  amountDue?: number; perPerson?: number; paymentType?: string; description?: string; deliveryInstructions?: string
  offsiteAddress?: { address1: string; address2: string; city: string; state: string; zip_code: string }
  leadId?: number; meals?: string[]; lostReason?: string; lostDetails?: string; setup?: string; teardown?: string
  /** The money comes from the menu (as in Tripleseat once there is a document): Deposit, Actual, Grand Total and
   *  Amount Due are worked out and locked on the edit form. */
  moneyLocked?: boolean
}
/** "Where" column: the event's area, or for an off-site event without one its style (as the live list shows it). */
export const OFFSITE_WHERE: Partial<Record<EventStyle, string>> = { catering: 'Full-Service', pickup: 'Pick-Up', dropoff: 'Drop-Off' }
export const whereOf = (e: Pick<EventRow, 'room' | 'style'>) => e.room || OFFSITE_WHERE[e.style] || ''
export interface Lead {
  id: number; first: string; last: string; company?: string; email: string; phone?: string; date: string; start?: string; end?: string
  guests?: number; nature?: string; style: EventStyle; submitted: string; source: string; owner: string; comments: number; notes: number
  form: string; referredBy?: string; info?: string; preference: string
  /** open, converted_contact, converted_booking or turned_down */
  status?: string; optIn?: boolean; eventDate?: string; turnedDownReason?: string; convertedContactId?: number; convertedEventId?: number; convertedBookingId?: number
}
export interface Task { id: number; title: string; due: string; priority: 'High' | 'Medium' | 'Low'; assignee: string; related: string; done: boolean }

/* Record arrays. Empty until the API loads them (api/store.ts refresh()); the demo content lives in data/fixtures.ts. */
export const ACCOUNTS: Account[] = []
export const CONTACTS: Contact[] = []
export const EVENTS: EventRow[] = []
export const BOOKINGS: Booking[] = []
export const LEADS: Lead[] = []

export const TASKS: Task[] = []
export interface Doc { name: string; signed?: boolean; versions?: number; share: 'share' | 'unshare' | 'none' }

export const INCOMING_LEADS_7D: number[] = []
export const INCOMING_LEADS_LABELS: string[] = []
export const UPCOMING_EVENTS_7D: number[] = []
export const UPCOMING_EVENTS_LABELS: string[] = []
export const RECENTLY_VIEWED: { type: string; name: string; to: string }[] = []
/** Mini calendar chips: date -> counts per status. */
export const MINI_CAL: Record<string, Partial<Record<Status, number>>> = {}
export const HOLIDAYS: Record<string, string> = {}
export const BLOCKED: string[] = []
export const SALES_GOAL = { start: '', end: '', actual: 0, goal: 0, today: '', todayFraction: 0 }

// helpers
export const contactName = (id: number) => { const c = CONTACTS.find(c => c.id === id); return c ? `${c.first} ${c.last}` : '' }
export const contactById = (id: number) => CONTACTS.find(c => c.id === id)
export const accountById = (id: number) => ACCOUNTS.find(a => a.id === id)
export const accountOfContact = (id: number) => accountById(contactById(id)?.accountId ?? 0)
/** $1,234.50; a negative amount as -$10.00 (as Tripleseat shows a credit) */
export const money = (n: number) => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const longDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
export const shortDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase()
export const daysFromToday = (iso: string) => Math.round((new Date(iso + 'T12:00:00').getTime() - new Date(TODAY + 'T12:00:00').getTime()) / 86400000)
