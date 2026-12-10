// FAKE demo data only (names, phones and emails are invented). Used by backend/seed/export.mjs to build the
// database seed; the app itself loads everything from the API and never imports this file.
import type { Status } from '../components/ui'
import type { Account, Booking, Contact, Doc, EventRow, Lead, EventStyle } from './seed'
import { OWNERS } from './seed'

export const ACCOUNTS: Account[] = [
  { id: 501, name: 'Anmol', contactIds: [601, 609, 610], owner: 'Ali Raza', ytd: 0, allTime: 25463.99, forecast: 990, segment: '' },
  { id: 502, name: 'Sara Malik', contactIds: [602], owner: 'Maria Khan', ytd: 70, allTime: 70, forecast: 0 },
  { id: 503, name: 'Helen Carter', contactIds: [603], owner: 'Sana Iqbal', ytd: 81, allTime: 81, forecast: 0 },
  { id: 504, name: 'Rania Qureshi', contactIds: [604], owner: 'Bilal Ahmed', ytd: 115, allTime: 115, forecast: 0 },
  { id: 505, name: 'Kate Ellis', contactIds: [605], owner: 'Usman Tariq', ytd: 5175, allTime: 5175, forecast: 0, website: 'kateandben.com' },
  { id: 506, name: 'Oakwood Grille & Banquets', contactIds: [606], owner: 'Hassan Ali', ytd: 4355, allTime: 9120, forecast: 1200, website: 'oakwoodgrille.com', segment: 'Corporate' },
  { id: 507, name: 'Omar Khan', contactIds: [607], owner: 'Usman Tariq', ytd: 2634, allTime: 2634, forecast: 0 },
  { id: 508, name: 'Northline Labs', contactIds: [608], owner: 'Ayesha Noor', ytd: 0, allTime: 0, forecast: 6400, website: 'northlinelabs.com', segment: 'Corporate' },
  { id: 509, name: 'Grooms Mom', contactIds: [611], owner: 'Maria Khan', ytd: 0, allTime: 0, forecast: 0 },
]

export const CONTACTS: Contact[] = [
  { id: 601, first: 'Farah', last: 'Mirza', accountId: 501, email: 'farah.mirza@example.com', phone: '(312) 555-0142', owner: 'Ali Raza', source: 'Referral', star: true },
  { id: 602, first: 'Sara', last: 'Malik', accountId: 502, email: 'sara.malik@example.com', phone: '(312) 555-0118', owner: 'Maria Khan', source: 'Repeat' },
  { id: 603, first: 'Helen', last: 'Carter', accountId: 503, email: 'helen.carter@example.com', phone: '(847) 555-0190', owner: 'Sana Iqbal', source: 'Web Lead' },
  { id: 604, first: 'Rania', last: 'Qureshi', accountId: 504, email: 'rania.q@example.com', phone: '(630) 555-0133', owner: 'Bilal Ahmed', source: 'Instagram' },
  { id: 605, first: 'Kate', last: 'Ellis', accountId: 505, email: 'kate.ellis@example.com', phone: '(773) 555-0171', owner: 'Usman Tariq', source: 'Referral' },
  { id: 606, first: 'Amy', last: 'Garner', accountId: 506, email: 'amy@oakwoodgrille.com', phone: '(847) 555-0164', owner: 'Hassan Ali', source: 'Walk-in' },
  { id: 607, first: 'Omar', last: 'Khan', accountId: 507, email: 'omar.khan@example.com', phone: '(312) 555-0109', owner: 'Usman Tariq', source: 'Repeat' },
  { id: 608, first: 'Daniel', last: 'Novak', accountId: 508, email: 'dnovak@northlinelabs.com', phone: '(312) 555-0187', owner: 'Ayesha Noor', source: 'Web Lead' },
  { id: 609, first: 'Imran', last: 'Siddiq', accountId: 501, email: 'imran.s@example.com', phone: '(224) 555-0126', owner: 'Ali Raza', source: 'Referral' },
  { id: 610, first: 'Zoya', last: 'Haider', accountId: 501, email: 'zoya.h@example.com', phone: '(708) 555-0155', owner: 'Ali Raza', source: 'Referral' },
  { id: 611, first: 'Nadia', last: 'Shah', accountId: 509, email: 'nadia.shah@example.com', phone: '(630) 555-0148', owner: 'Maria Khan', source: 'Instagram' },
  { id: 612, first: 'Lina', last: 'Saeed', accountId: 501, email: 'lina.saeed@example.com', phone: '(312) 555-0177', owner: 'Sana Iqbal', source: 'Walk-in' },
]

const ev = (e: Partial<EventRow> & Pick<EventRow, 'id' | 'name' | 'status' | 'contactId' | 'date' | 'start' | 'room' | 'actual' | 'style'>): EventRow => ({
  bookingId: 7000 + (e.id % 100), owner: 'Usman Tariq', grandTotal: e.actual, created: 'Sun, Nov 15, 2026 2:03 pm', updated: 'Mon, Dec 7, 2026 7:45 pm', leadSource: 'Repeat', ...e,
})

export const EVENTS: EventRow[] = [
  ev({ id: 1001, name: 'Sara Malik - Pick-Up', status: 'closed', contactId: 602, date: '2026-12-09', start: '4:00 pm', room: 'Pick-Up', actual: 70, style: 'pickup' }),
  ev({ id: 1002, name: 'Nora and James - Wedding Tasting', status: 'closed', contactId: 603, date: '2026-12-10', start: '3:00 pm', end: '4:00 pm', room: 'Dining Room (Food Tastings)', guests: 3, actual: 81, style: 'onpremise' }),
  ev({ id: 1003, name: 'Rania - Engagement Tasting Meeting', status: 'closed', contactId: 604, date: '2026-12-11', start: '3:00 pm', end: '4:00 pm', room: 'Dining Room (Food Tastings)', guests: 2, actual: 115, style: 'onpremise' }),
  ev({ id: 1004, name: 'Kate & Ben - Wedding Reception', status: 'closed', contactId: 605, date: '2026-12-12', start: '10:30 am', end: '7:00 pm', room: 'Clubs', guests: 300, actual: 5175, style: 'catering' }),
  ev({ id: 1005, name: 'Lina Private Event - Pickup', status: 'closed', contactId: 612, date: '2026-12-12', start: '3:00 pm', room: 'Pick-Up', actual: 90, style: 'pickup' }),
  ev({ id: 1006, name: 'Imran Siddiq - Pick up', status: 'closed', contactId: 609, date: '2026-12-12', start: '3:00 pm', room: 'Pick-Up', guests: 30, actual: 810, style: 'pickup' }),
  ev({ id: 1007, name: 'Zoya Haider - Pick-Up', status: 'definite', contactId: 610, date: '2026-12-12', start: '5:30 pm', room: 'Pick-Up', guests: 15, actual: 367, style: 'pickup' }),
  ev({ id: 1008, name: 'Oakwood Grille & Banquets - 12/13/26', status: 'closed', contactId: 606, date: '2026-12-13', start: '2:30 pm', end: '10:00 pm', room: 'Banquets', guests: 90, actual: 4355, style: 'catering' }),
  ev({ id: 1009, name: 'Omar Khan - Drop-Off', status: 'closed', contactId: 607, date: '2026-12-13', start: '4:30 pm', room: 'Drop-Off', guests: 200, actual: 2634, grandTotal: 2807.66, style: 'dropoff', offsite: '1200 Lake Rd.\nRolling Meadows, Illinois 60008' }),
  ev({ id: 1010, name: 'Northline Labs - Lunch', status: 'prospect', contactId: 608, date: '2026-12-16', start: '11:00 am', end: '1:00 pm', room: 'In House', guests: 350, actual: 6400, style: 'catering' }),
  ev({ id: 1011, name: 'Hina & Noah - Food Tasting', status: 'definite', contactId: 611, date: '2026-12-16', start: '3:00 pm', end: '4:00 pm', room: 'Dining Room (Food Tastings)', guests: 6, actual: 120, style: 'onpremise' }),
  ev({ id: 1012, name: 'Carter & Associates - Holiday Buffet', status: 'tentative', contactId: 603, date: '2026-12-18', start: '5:00 pm', end: '9:00 pm', room: 'In House', guests: 30, actual: 1450, style: 'catering' }),
  ev({ id: 1013, name: 'Ayaan Yusuf - Pick-Up', status: 'definite', contactId: 609, date: '2026-12-19', start: '3:00 pm', room: 'Pick-Up', guests: 50, actual: 980, style: 'pickup' }),
  ev({ id: 1014, name: 'Hamza & Leila - Wedding Reception', status: 'definite', contactId: 610, date: '2026-12-20', start: '5:00 pm', end: '11:00 pm', room: 'Hotel', guests: 380, actual: 18200, style: 'catering' }),
  ev({ id: 1015, name: 'Hira Paracha - Pick-Up', status: 'definite', contactId: 612, date: '2026-12-24', start: '5:30 pm', room: 'Pick-Up', actual: 240, style: 'pickup' }),
  ev({ id: 1016, name: 'Dua & Aryan - Wedding Reception', status: 'definite', contactId: 604, date: '2026-12-26', start: '6:00 pm', end: '11:00 pm', room: 'Banquets', guests: 250, actual: 14600, style: 'catering' }),
  ev({ id: 1017, name: 'Zara & Sami - Engagement Party', status: 'definite', contactId: 611, date: '2026-12-27', start: '6:00 pm', end: '10:00 pm', room: 'Full-Service', guests: 50, actual: 2650, style: 'catering' }),
  ev({ id: 1018, name: '50th Anniversary - Mr & Mrs. Mirza', status: 'definite', contactId: 601, date: '2026-12-27', start: '6:30 pm', room: 'Drop-Off', actual: 990, style: 'dropoff' }),
  ev({ id: 1019, name: 'Omar Khan - New Year\'s Dinner', status: 'prospect', contactId: 607, date: '2026-12-31', start: '4:00 pm', room: 'Drop-Off', guests: 100, actual: 1900, style: 'dropoff' }),
  ev({ id: 1020, name: 'Mariam & Adeel - Engagement Ceremony', status: 'prospect', contactId: 604, date: '2027-01-09', start: '5:00 pm', room: 'Banquets', guests: 250, actual: 9800, style: 'onpremise' }),
  ev({ id: 1021, name: 'Nimra - Get-together', status: 'prospect', contactId: 611, date: '2027-01-09', start: '5:00 pm', room: 'Clubs', guests: 120, actual: 3100, style: 'onpremise' }),
  ev({ id: 1022, name: 'Hiba & Nathan - Nikkah', status: 'definite', contactId: 603, date: '2027-01-09', start: '6:00 pm', room: 'Raw Banquets', guests: 100, actual: 4200, style: 'onpremise' }),
  ev({ id: 1023, name: 'Selma & Idris - Food Tasting', status: 'closed', contactId: 611, date: '2026-12-02', start: '4:00 pm', end: '5:00 pm', room: 'Dining Room (Food Tastings)', guests: 9, actual: 135, style: 'onpremise' }),
  ev({ id: 1024, name: 'Harbor Club - Thursday Tasting', status: 'closed', contactId: 603, date: '2026-12-03', start: '1:00 pm', end: '2:00 pm', room: 'Dining Room (Food Tastings)', guests: 40, actual: 310, style: 'onpremise' }),
  ev({ id: 1025, name: 'Dina and Faris - Menu Tasting', status: 'closed', contactId: 604, date: '2026-12-03', start: '5:00 pm', end: '6:00 pm', room: 'Dining Room (Food Tastings)', guests: 2, actual: 90, style: 'onpremise' }),
  ev({ id: 1026, name: 'Mina Farooq - Pick-Up', status: 'closed', contactId: 612, date: '2026-12-04', start: '2:00 pm', room: 'Pick-Up', actual: 120, style: 'pickup' }),
  ev({ id: 1027, name: 'Rafi Kazmi - Pick-Up', status: 'closed', contactId: 609, date: '2026-12-04', start: '3:00 pm', room: 'Pick-Up', guests: 50, actual: 940, style: 'pickup' }),
  ev({ id: 1028, name: 'Tala Qureshi - Pick up', status: 'closed', contactId: 610, date: '2026-12-04', start: '4:00 pm', room: 'Pick-Up', guests: 25, actual: 560, style: 'pickup' }),
  ev({ id: 1029, name: 'Riverton Fellowship - Drop-off', status: 'closed', contactId: 608, date: '2026-12-04', start: '5:45 pm', room: 'Drop-Off', guests: 600, actual: 7800, style: 'dropoff' }),
  ev({ id: 1030, name: 'Yusra Latif - Pick-Up', status: 'closed', contactId: 602, date: '2026-12-05', start: '3:00 pm', room: 'Pick-Up', actual: 75, style: 'pickup' }),
  ev({ id: 1031, name: 'Kamal Ansari - Pick-Up', status: 'closed', contactId: 605, date: '2026-12-05', start: '4:30 pm', room: 'Pick-Up', actual: 140, style: 'pickup' }),
  ev({ id: 1032, name: 'Ehsan Rauf - Drop-Off', status: 'definite', contactId: 609, date: '2027-01-04', start: '4:00 pm', room: 'Drop-Off', guests: 100, actual: 1800, style: 'dropoff' }),
  ev({ id: 1033, name: 'Dina and Faris - Rehearsal Dinner', status: 'definite', contactId: 604, date: '2027-01-01', start: '5:30 pm', room: 'Drop-Off', guests: 350, actual: 5100, style: 'dropoff' }),
  ev({ id: 1034, name: 'Harbor Club - 1/1/2027', status: 'prospect', contactId: 606, date: '2027-01-01', start: '6:00 pm', room: 'Drop-Off', guests: 200, actual: 2400, style: 'dropoff' }),
  ev({ id: 1035, name: 'Dina and Faris - Wedding Lunch', status: 'definite', contactId: 604, date: '2027-01-02', start: '1:00 pm', room: 'Drop-Off', guests: 350, actual: 5400, style: 'dropoff' }),
  ev({ id: 1036, name: 'Zain Chaudhry - Drop off', status: 'prospect', contactId: 612, date: '2027-01-02', start: '5:30 pm', room: 'Drop-Off', guests: 65, actual: 1250, style: 'dropoff' }),
  ev({ id: 1037, name: 'Omar & Dilnaz - Wedding Reception', status: 'definite', contactId: 603, date: '2026-12-27', start: '6:00 pm', end: '10:00 pm', room: 'Banquets', guests: 150, actual: 8891.25, style: 'onpremise' }),
  ev({ id: 1038, name: 'Mariam & Yusuf - Walima Reception', status: 'prospect', contactId: 604, date: '2026-12-27', start: '6:00 pm', end: '10:00 pm', room: 'Banquets', guests: 250, actual: 14265, style: 'onpremise' }),
]

export const BOOKINGS: Booking[] = [
  { id: 7008, name: 'Oakwood Grille & Banquets - 12/18/26', status: 'closed', accountId: 506, contactId: 606, owner: 'Hassan Ali', date: '2026-12-13', deposit: 3761, actual: 4355, grandTotal: 3761, created: 'Thu, Nov 12, 2026 4:16 pm', updated: 'Sat, Dec 5, 2026 12:56 pm' },
  { id: 7009, name: 'Omar Khan - Drop-Off', status: 'closed', accountId: 507, contactId: 607, owner: 'Usman Tariq', date: '2026-12-13', deposit: 2807.66, actual: 2634, grandTotal: 2807.66, created: 'Sun, Nov 15, 2026 2:03 pm', updated: 'Mon, Dec 7, 2026 7:45 pm' },
  { id: 7004, name: 'Kate Ellis - Event', status: 'closed', accountId: 505, contactId: 605, owner: 'Usman Tariq', date: '2026-12-12', deposit: 2000, actual: 5175, grandTotal: 5175, created: 'Mon, Oct 5, 2026 9:12 am', updated: 'Fri, Dec 4, 2026 3:30 pm' },
  { id: 7005, name: 'Lina Private Event - Pickup', status: 'closed', accountId: 501, contactId: 612, owner: 'Sana Iqbal', date: '2026-12-12', deposit: 90, actual: 90, grandTotal: 90, created: 'Tue, Dec 1, 2026 1:00 pm', updated: 'Tue, Dec 1, 2026 1:20 pm' },
  { id: 7006, name: 'Imran Siddiq', status: 'closed', accountId: 501, contactId: 609, owner: 'Ali Raza', date: '2026-12-12', deposit: 810, actual: 810, grandTotal: 810, created: 'Wed, Nov 25, 2026 10:00 am', updated: 'Thu, Dec 3, 2026 11:00 am' },
  { id: 7007, name: 'Dinner', status: 'definite', accountId: 501, contactId: 610, owner: 'Ali Raza', date: '2026-12-12', deposit: 0, actual: 367, grandTotal: 367, created: 'Sat, Nov 28, 2026 5:00 pm', updated: 'Sat, Nov 28, 2026 5:00 pm' },
  { id: 7003, name: 'Rania - Engagement Tasting Meeting', status: 'closed', accountId: 504, contactId: 604, owner: 'Bilal Ahmed', date: '2026-12-11', deposit: 115, actual: 115, grandTotal: 115, created: 'Fri, Nov 20, 2026 2:00 pm', updated: 'Fri, Nov 20, 2026 2:00 pm' },
  { id: 7002, name: 'Nora and James - Wedding Tasting', status: 'closed', accountId: 503, contactId: 603, owner: 'Sana Iqbal', date: '2026-12-10', deposit: 81, actual: 81, grandTotal: 81, created: 'Thu, Nov 19, 2026 9:00 am', updated: 'Thu, Nov 19, 2026 9:00 am' },
  { id: 7001, name: 'Home food', status: 'closed', accountId: 502, contactId: 602, owner: 'Maria Khan', date: '2026-12-09', deposit: 70, actual: 70, grandTotal: 70, created: 'Mon, Dec 7, 2026 6:00 pm', updated: 'Mon, Dec 7, 2026 6:00 pm' },
  { id: 7010, name: 'Northline Labs - Lunch', status: 'prospect', accountId: 508, contactId: 608, owner: 'Ayesha Noor', date: '2026-12-16', deposit: 0, actual: 6400, grandTotal: 6400, created: 'Tue, Dec 1, 2026 8:00 am', updated: 'Tue, Dec 1, 2026 8:00 am' },
  { id: 7014, name: 'Hamza & Leila - Wedding', status: 'definite', accountId: 501, contactId: 610, owner: 'Ali Raza', date: '2026-12-20', deposit: 5000, actual: 18200, grandTotal: 18200, created: 'Fri, Aug 14, 2026 12:00 pm', updated: 'Sun, Dec 6, 2026 4:00 pm' },
  { id: 7016, name: 'Dua & Aryan - Wedding', status: 'definite', accountId: 504, contactId: 604, owner: 'Bilal Ahmed', date: '2026-12-26', deposit: 4000, actual: 14600, grandTotal: 14600, created: 'Wed, Sep 2, 2026 3:00 pm', updated: 'Wed, Dec 2, 2026 3:00 pm' },
  { id: 7020, name: 'Rania - Engagement Ceremony', status: 'prospect', accountId: 504, contactId: 604, owner: 'Bilal Ahmed', date: '2028-06-03', deposit: 0, actual: 0, grandTotal: 0, created: 'Fri, Nov 20, 2026 2:00 pm', updated: 'Fri, Nov 20, 2026 2:00 pm' },
  { id: 7021, name: 'Ilham & Michael - Wedding', status: 'prospect', accountId: 503, contactId: 603, owner: 'Sana Iqbal', date: '2027-10-17', deposit: 0, actual: 0, grandTotal: 0, created: 'Mon, Nov 30, 2026 10:00 am', updated: 'Mon, Nov 30, 2026 10:00 am' },
  { id: 7022, name: 'Nadia & Josh - Wedding', status: 'tentative', accountId: 509, contactId: 611, owner: 'Maria Khan', date: '2027-10-02', deposit: 0, actual: 0, grandTotal: 0, created: 'Sun, Nov 1, 2026 11:00 am', updated: 'Sun, Nov 1, 2026 11:00 am' },
]
// link events to bookings where names match
EVENTS.forEach(e => {
  const b = BOOKINGS.find(b => b.id === e.bookingId) ?? BOOKINGS.find(b => b.date === e.date && b.contactId === e.contactId)
  if (b) e.bookingId = b.id
})

export const LEADS: Lead[] = [
  { id: 801, first: 'Amina', last: 'Haider', email: 'amina.h@example.com', phone: '(703) 555-0173', date: 'Fri, Jan 1, 2027 12:00 pm', style: 'pickup', submitted: '12/8/2026 10:44 am', source: 'Refferal', owner: 'Sana Iqbal', comments: 1, notes: 0, form: 'Anmol Lead Form', preference: 'Phone' },
  { id: 802, first: 'Fatima', last: 'Noor', email: 'fatima.noor@example.com', date: 'Sat, Mar 20, 2027', nature: 'Nikkah', style: 'catering', submitted: '12/7/2026 5:37 pm', source: 'Walk-in', owner: 'Sana Iqbal', comments: 1, notes: 0, form: 'Anmol Lead Form', preference: 'Email' },
  { id: 803, first: 'Aisha', last: 'Karim', email: 'aisha.k@example.com', phone: '(612) 555-0180', date: 'Fri, Sep 3, 2027', nature: 'Wedding', style: 'onpremise', submitted: '12/5/2026 1:27 pm', source: 'No Lead Source', owner: 'Usman Tariq', comments: 2, notes: 0, form: 'Anmol Lead Form', preference: 'Email' },
  { id: 804, first: 'Fuad', last: 'Arif', email: 'fuad.arif@example.com', phone: '(847) 555-0132', date: 'Sat, Jul 24, 2027', style: 'onpremise', submitted: '12/4/2026 7:14 pm', source: 'Refferal', owner: 'Usman Tariq', comments: 7, notes: 1, form: 'Anmol Lead Form', preference: 'Phone' },
  { id: 805, first: 'Uzma', last: 'Rafiq', email: 'uzma.rafiq@example.com', phone: '6305550146', date: 'Sun, Apr 25, 2027', start: '6:00 pm', end: '11:00 pm', guests: 500, nature: 'Valima', style: 'onpremise', submitted: '12/3/2026 7:15 pm', source: 'Web Lead', owner: 'Hassan Ali', comments: 2, notes: 2, form: 'Anmol Lead Form', preference: 'Email' },
  { id: 806, first: 'Uzma', last: 'Rafiq', email: 'uzma.rafiq@example.com', phone: '6305550146', date: 'Thu, Apr 22, 2027', start: '6:00 pm', end: '11:00 pm', guests: 370, nature: 'Mehndi', style: 'onpremise', submitted: '12/3/2026 7:11 pm', source: 'Web Lead', owner: 'Hassan Ali', comments: 2, notes: 2, form: 'Anmol Lead Form', preference: 'Email' },
  { id: 807, first: 'Asma', last: 'Chaudry', email: 'asma.wedding@example.com', phone: '2245550119', date: 'Wed, Aug 11, 2027', start: '6:00 pm', end: '11:00 pm', guests: 300, nature: 'Mehndi', style: 'catering', submitted: '12/3/2026 3:40 pm', source: 'Web Lead', owner: 'Hassan Ali', comments: 2, notes: 2, form: 'Anmol Lead Form', preference: 'Email' },
  { id: 808, first: 'Niamh', last: 'Harper', email: 'niamh.h@example.com', phone: '7735550199', date: 'Fri, Dec 31, 2027', start: '6:30 pm', end: '12:30 am', guests: 200, nature: 'Wedding at the Riverside Square', style: 'catering', submitted: '12/3/2026 9:07 am', source: 'Web Lead', owner: 'Hassan Ali', comments: 1, notes: 0, form: 'Anmol Lead Form', preference: 'Email' },
  { id: 809, first: 'Leo', last: 'Marsh', company: 'NA', email: 'leo.marsh@example.com', phone: '5105550125', date: 'Sat, Jan 9, 2027', start: '2:30 pm', end: '9:30 pm', guests: 100, nature: 'Wedding Inquiry', style: 'onpremise', submitted: 'Thu, Nov 19, 2026 at 7:05 am', source: 'Web Lead', owner: 'Bilal Ahmed', comments: 7, notes: 9, form: 'Anmol Lead Form', referredBy: 'Instagram', preference: 'Email', info: 'Hi! We\'re planning a wedding reception, but nothing is finalized yet as we\'re still in the planning stage. I\'d like to ask about your available packages, rates, menu options, and venue arrangements. May I please get in touch with your event manager or coordinator for recommendations and guidance to help us plan a memorable celebration?\n\nThank you, and I look forward to hearing from you!' },
]

/* ---------- generated filler data ----------
 * The live pages show full lists (20 leads a page, 13 rows a page on Bookings/Events, 20 contacts, 16 accounts).
 * The curated records above are hand-written; the rest is produced here from invented names with a fixed seed,
 * so every load looks the same. Curated records always come first so the pages keep their top rows. */
const rng = (() => { let a = 20261209; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } })()
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]
const between = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1))
const FIRSTS = ['Adel', 'Amara', 'Bashir', 'Camille', 'Dalia', 'Elias', 'Farid', 'Gianna', 'Hadi', 'Iris', 'Jamal', 'Kiran', 'Layla', 'Marek', 'Nadine', 'Omid', 'Priya', 'Quinn', 'Rafael', 'Selma', 'Tariq', 'Uma', 'Vikram', 'Wren', 'Yara', 'Zane', 'Anika', 'Basma', 'Corin', 'Dev', 'Esme', 'Faisal', 'Greta', 'Hana', 'Idris', 'Junaid', 'Karina', 'Lucas', 'Mina', 'Nico']
const LASTS = ['Abbasi', 'Barlow', 'Castillo', 'Dawson', 'Ellery', 'Fontaine', 'Gill', 'Hartman', 'Iqbal', 'Jensen', 'Kaplan', 'Lowe', 'Mahmood', 'Navarro', 'Okafor', 'Pruitt', 'Qadir', 'Rowan', 'Soto', 'Thorne', 'Usmani', 'Varga', 'Whitlock', 'Yilmaz', 'Zielinski', 'Ashby', 'Bukhari', 'Crane', 'Delaney', 'Ferraro']
const SOURCES = ['Web Lead', 'Referral', 'Walk-in', 'Phone', 'No Lead Source', 'Repeat']
const iso = (d: Date) => d.toISOString().slice(0, 10)
const fmtLong = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const fmtTime = (h: number, m: number) => `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
const nameOf = () => ({ first: pick(FIRSTS), last: pick(LASTS) })

// contacts + one account each (the first 8 / 7 are shown on the Directory "Recent" views after the curated ones)
for (let i = 0; i < 60; i++) {
  const n = nameOf(); const cid = 620 + i; const aid = 520 + i
  const owner = pick(OWNERS)
  ACCOUNTS.push({ id: aid, name: `${n.first} ${n.last}`, contactIds: [cid], owner, ytd: 0, allTime: 0, forecast: 0 })
  CONTACTS.push({ id: cid, first: n.first, last: n.last, accountId: aid, email: `${n.first}.${n.last}@example.com`.toLowerCase(), phone: `(${pick([312, 224, 630, 708, 773, 847])}) 555-${String(between(100, 199)).padStart(4, '0')}`, owner, source: pick(SOURCES) })
}

// future bookings with one event each (after the curated ones, which end Jan 9 2027); dates run into late September 2027
const KINDS: { style: EventStyle; room: string[]; name: (a: string, b: string, l: string) => string; guests: [number, number]; rate: [number, number] }[] = [
  { style: 'onpremise', room: ['Banquets', 'Clubs', 'Hotel', 'Full-Service'], name: (a, b) => `${a} & ${b} - Wedding Reception`, guests: [120, 420], rate: [55, 95] },
  { style: 'onpremise', room: ['Banquets', 'Dining Room (Food Tastings)'], name: (a, _b, l) => `${a} ${l} - Engagement Party`, guests: [40, 220], rate: [40, 80] },
  { style: 'catering', room: ['In House', 'Hotel'], name: (_a, _b, l) => `${l} & Associates - Corporate Lunch`, guests: [30, 250], rate: [22, 45] },
  { style: 'pickup', room: ['Pick-Up'], name: (a, _b, l) => `${a} ${l} - Pick-Up`, guests: [10, 60], rate: [14, 30] },
  { style: 'dropoff', room: ['Drop-Off'], name: (a, _b, l) => `${a} ${l} - Drop-Off`, guests: [20, 120], rate: [16, 34] },
]
const STARTS: [number, number][] = [[11, 0], [12, 0], [17, 0], [18, 0], [18, 30], [19, 0]]
let day = new Date('2027-01-10T12:00:00Z')
for (let i = 0; i < 139; i++) {
  day = new Date(day.getTime() + pick([0, 1, 2, 2, 3, 2, 3, 2, 1, 2]) * 86400000)
  const kind = pick(KINDS); const c = CONTACTS[12 + (i % 60) + 0] ?? CONTACTS[0]
  const n2 = pick(FIRSTS); const guests = between(...kind.guests); const actual = Math.round(guests * between(...kind.rate) / 5) * 5
  const r = rng(); const status: Status = r < 0.55 ? 'definite' : r < 0.85 ? 'prospect' : 'tentative'
  const [h, m] = pick(STARTS); const name = kind.name(c.first, n2, c.last)
  const bid = 8000 + i; const eid = 2000 + i
  const created = 'Mon, Nov 2, 2026 10:00 am'; const updated = 'Tue, Dec 1, 2026 3:30 pm'
  const owner = pick(OWNERS)
  BOOKINGS.push({ id: bid, name, status, accountId: c.accountId, contactId: c.id, owner, date: iso(day), deposit: status === 'definite' ? Math.round(actual * 0.3) : 0, actual, grandTotal: actual, created, updated })
  if (i < 3) continue // three bookings without an event, so Events (156) and Bookings (145) both land on 13 pages
  EVENTS.push({ id: eid, bookingId: bid, name, status, contactId: c.id, date: iso(day), start: fmtTime(h, m), end: kind.style === 'pickup' || kind.style === 'dropoff' ? undefined : fmtTime((h + 4) % 24, m), room: pick(kind.room), guests, actual, style: kind.style, owner, leadSource: pick(SOURCES), grandTotal: actual, created, updated })
}

// leads: curated 801-808, then generated ones in submission order, then curated 809 (submitted Nov 19), then the older generated ones
{
  const NATURE = ['Wedding', 'Mehndi', 'Valima', 'Nikkah', 'Engagement', 'Birthday', 'Corporate Dinner', 'Baby Shower', 'Anniversary']
  let sub = new Date('2026-12-02T17:11:00Z')
  const made: Lead[] = []
  for (let i = 0; i < 91; i++) {
    sub = new Date(sub.getTime() - between(5, 15) * 3600000)
    const n = nameOf(); const ev = new Date(Date.UTC(2027, between(0, 11), between(1, 28), 12))
    const kind = pick(KINDS)
    const h = sub.getUTCHours(); const submitted = `${sub.getUTCMonth() + 1}/${sub.getUTCDate()}/${sub.getUTCFullYear()} ${fmtTime(h, sub.getUTCMinutes())}`
    const timed = rng() < 0.6
    made.push({
      id: 810 + i, first: n.first, last: n.last, email: `${n.first}.${n.last}@example.com`.toLowerCase(), phone: rng() < 0.93 ? `(${pick([312, 224, 630, 708, 773, 847])}) 555-${String(between(100, 199)).padStart(4, '0')}` : undefined,
      date: fmtLong(ev), start: timed ? '6:00 pm' : undefined, end: timed ? '11:00 pm' : undefined, guests: timed ? between(50, 400) : undefined, nature: pick(NATURE),
      style: kind.style, submitted, source: pick(SOURCES), owner: pick(OWNERS), comments: between(1, 6), notes: rng() < 0.4 ? between(1, 4) : 0, form: 'Anmol Lead Form', preference: pick(['Phone', 'Email']),
    })
  }
  const leo = LEADS[8]
  LEADS.splice(0, LEADS.length, ...LEADS.slice(0, 8), ...made.slice(0, 11), leo, ...made.slice(11))
}


export const DOCS: Doc[] = [
  { name: 'Agreement', share: 'share' },
  { name: 'Event Order', share: 'share' },
  { name: 'Internal Event Order', share: 'none' },
  { name: 'Invoice', signed: true, versions: 1, share: 'unshare' },
  { name: 'Kitchen Sheet', share: 'none' },
]

export const DISCUSSIONS = [
  { subject: 'Omar Khan - Drop-Off on December 13, 2026 at Anmol', preview: 'Hello, I have swapped the karahi for makhani as you requested...', count: 2, who: 'Usman Tariq, Omar Khan', date: 'Dec 3' },
  { subject: 'Omar Khan - Drop-Off on December 13, 2026 at Anmol', preview: 'As discussed on the phone, I have adjusted the naan quantity...', count: 0, who: 'Usman Tariq, Omar Khan', date: 'Nov 29' },
  { subject: 'Omar Khan - Drop-Off on December 13, 2026 at Anmol', preview: 'Hello, I shared the updated invoice yesterday. Were you able to...', count: 4, who: 'Usman Tariq, Omar Khan', date: 'Nov 26' },
  { subject: 'Thank you for reaching out, Check out our Menus', preview: 'Dear Omar Khan, Thank you for inquiring with Anmol Catering & Events...', count: 0, who: 'Anmol Catering & Events', date: 'Nov 15', auto: true },
]

export const NOTES = [
  { author: 'Usman Tariq', date: 'Mon, Dec 7, 2026 7:45 pm', text: 'Client confirmed final headcount of 200. Delivery window 4:00-4:30 pm.' },
  { author: 'Usman Tariq', date: 'Thu, Dec 3, 2026 1:10 pm', text: 'Deposit received in cash. Receipt emailed.' },
]

export const ACTIVITY = [
  { who: 'Usman Tariq', what: 'changed status from Definite to Closed', when: 'Mon, Dec 7, 2026 7:45 pm' },
  { who: 'Usman Tariq', what: 'added a payment of $2,807.66', when: 'Thu, Dec 3, 2026 1:10 pm' },
  { who: 'Usman Tariq', what: 'created the document Invoice', when: 'Sun, Nov 29, 2026 4:02 pm' },
  { who: 'Usman Tariq', what: 'created this event', when: 'Sun, Nov 15, 2026 2:03 pm' },
]

export const INCOMING_LEADS_7D = [4, 7, 7, 1, 3, 0, 3]
export const INCOMING_LEADS_LABELS = ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon']
export const UPCOMING_EVENTS_7D = [1, 1, 1, 4, 2, 0, 0]
export const UPCOMING_EVENTS_LABELS = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue']

export const RECENTLY_VIEWED = [
  { type: 'E', name: 'Omar Khan - Drop-Off', to: '/events/1009' },
  { type: 'E', name: 'Nora and James - Wedding Tasting', to: '/events/1002' },
  { type: 'E', name: 'Sara Malik - Pick-Up', to: '/events/1001' },
  { type: 'L', name: 'Leo Marsh', to: '/leads/809' },
  { type: 'B', name: 'Oakwood Grille & Banquets - 12/18/26', to: '/bookings/7008' },
]

/** Mini calendar chips: date -> counts per status. */
export const MINI_CAL: Record<string, Partial<Record<Status, number>>> = {
  '2026-12-02': { closed: 1 }, '2026-12-03': { closed: 2 }, '2026-12-04': { closed: 4 }, '2026-12-05': { closed: 2 },
  '2026-12-09': { closed: 1 }, '2026-12-10': { closed: 1 }, '2026-12-11': { closed: 1 }, '2026-12-12': { closed: 3, definite: 1 }, '2026-12-13': { closed: 2 },
  '2026-12-16': { definite: 1, prospect: 1 }, '2026-12-18': { tentative: 1 }, '2026-12-19': { definite: 1 }, '2026-12-20': { definite: 1 },
  '2026-12-24': { definite: 1 }, '2026-12-26': { definite: 1 }, '2026-12-27': { definite: 3, prospect: 1 },
  '2026-12-31': { prospect: 1 }, '2027-01-01': { definite: 1, prospect: 1 }, '2027-01-02': { definite: 1, prospect: 1 },
}

export const HOLIDAYS: Record<string, string> = { '2026-12-25': 'Christmas Day', '2026-12-26': 'Boxing Day', '2027-01-01': "New Year's Day" }
export const BLOCKED = ['2026-12-25', '2027-01-01']

export const SALES_GOAL = { start: '12/1/2026', end: '12/31/2026', actual: 88909.9, goal: 320677, today: 'Dec 8', todayFraction: 8 / 31 }
