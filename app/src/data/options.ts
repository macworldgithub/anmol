// Option lists copied from the reference forms and settings (generic venue settings, no client data).
// Shared by the pages and by the back end seed exporter (backend/seed/export.mjs).
import { BRAND } from '../brand'
import { OWNERS } from './seed'

export const ME = `${BRAND.user.first} ${BRAND.user.last}`

export const EVENT_STYLES = ['On-Premise Event', 'Full-Service Catering', 'Pick-Up Catering', 'Drop-Off Catering']
export const LEAD_SOURCES = ['Please Select', 'Direct Book', 'EventUp', 'Floor Plans Showroom', 'Google Integration', `${BRAND.name} Web Lead`, `Venues By ${BRAND.name}`, 'Cold Call', 'Google', 'Phone', 'Refferal', 'Repeat', 'Social Media', 'Walk-in']
export const REFERRED_BY = ['Select an option', 'EventUp', 'Instagram', 'Facebook', `Venues by ${BRAND.name}`, 'Search Engine', 'Email', 'Other']
export const EVENT_TYPES = ['Please select', 'Wedding Reception', 'Fundraising Event', 'Religious Gathering', 'Birthday/Aqeeqa', 'Valima Reception', 'Mehndi/Dholki', 'Private Event', 'Bridal/Baby Shower', 'Social Event', 'Iftar Party']
export const SETUP_TYPES = ['Please select', 'Standard Buffet', 'Family Style', 'Platted', 'Drop Off', 'Live Event', 'Pick Up', 'Stations']
export const DEPOSIT_TYPES = ['Please select', 'Check', 'Cash', 'Credit']
export const AREAS = ['Hotel', 'Banquets', 'Clubs', 'In House', 'Outdoors', 'Raw Banquets', 'Dining Room (Food Tastings)']
export const PHONE_TYPES = ['Main', 'Mobile', 'Fax', 'Work', 'Home', 'Pager', 'Skype']
export const ADDRESS_TYPES = ['Main', 'Work', 'Home', 'Other']
export const CONTACT_TYPES = ['Please select', '', 'Owner', 'Decision maker']
export const STATES = ['', 'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Puerto Rico', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming']
export const COUNTRIES = ['', 'Canada', 'United States', 'Australia', 'India', 'Pakistan', 'United Arab Emirates', 'United Kingdom']
export const SERVICE: [string, string[]][] = [
  ['Appetizer', ['Buffet', 'Displayed Buffet', 'Butler/Passed', 'Family Style', 'Platted', 'Action Station', 'Self Serve Station', 'Drop Off', 'Live', 'Passed Buffet', 'N/A', 'Pick Up']],
  ['Cold Beverages', ['Buffet', 'Action Station', 'Self Serve Station', 'Table Service', 'Dry Bar', 'Drop Off', 'Station', 'N/A', 'Butler/Passed']],
  ['Main Course', ['Buffet', 'Buffet- Displayed', 'Passed/Butler', 'Family Style', 'Platted', 'Action Station', 'Self Serve Station', 'Drop Off', 'Carving Station', 'Passed Buffet', 'Buffet Station', 'Pick-Up']],
  ['Hot Beverages', ['Station', 'Table Service', 'Action Station', 'Self Serve Station', 'Drop Off', 'Chai Cart']],
  ['Dessert', ['Buffet', 'Buffet-Displayed', 'Family Style', 'Platted', 'Passed/Butler', 'Action Station', 'Self Serve Station', 'Drop Off', 'Pick-Up']],
  ['Snacks', ['Buffet', 'Buffet- Displayed', 'Passed/Butler', 'Action Station', 'Self Serve Station', 'Drop Off', 'Family Style', 'Platted']],
]

/** Event custom fields the forms and the event page lay out by name (the client's fields). */
export const LAID_OUT_EVENT_CFS = new Set([
  'Deposit Due Date', 'Balance Due Date', 'Exit Time', 'Arrival Time', 'Appetizer Time', 'Main Course Time', 'Dessert Time', 'Cold Beverage Time',
  'Hot Beverage Time', 'Shipping Date', 'Appetizer End', 'Main Course End', 'Dessert End', 'Post Dinner Time', 'Snack Time', 'Offsite Location Name',
  'Offsite Location Address', 'Offsite Location Contact', 'Offsite Location Phone', 'Offsite Location Email', 'Offsite Location Directions/Notes',
  ...SERVICE.map(([l]) => l),
])

export const ROOMS = ['Hotel', 'Banquets', 'Clubs', 'In House', 'Outdoors', 'Raw Banquets', 'Dining Room (Food Tastings)']

export const TITLES = ['Event Coordinator', 'General Manager', 'Sales Associate', 'Accounting Supervisor', 'Email Marketing', 'Sales Team', 'President', 'Event Coordinator - In Training']
export const ROLES = ['Admin', 'Junior Admin', 'Marketing', 'Sales Team', 'Event Leads']
export const USERS = [...OWNERS, ME, `${BRAND.name} Sales`].sort().map((n, i) => ({
  name: n,
  email: `${n.toLowerCase().replace(/[^a-z]+/g, '.')}@eventdesk.example`,
  title: TITLES[i % TITLES.length],
  role: ROLES[(i * 3) % ROLES.length],
  created: ['March 02, 2026 11:37', 'August 29, 2025 16:29', 'May 13, 2021 01:10', 'October 31, 2019 15:11', 'December 16, 2025 13:33', 'June 19, 2026 21:34', 'August 10, 2022 20:11', 'January 29, 2024 11:55', 'October 31, 2019 15:17'][i % 9],
}))
