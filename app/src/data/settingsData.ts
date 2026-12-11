// Settings page data copied from the reference (generic venue settings, no client data).
// Shared by the settings pages and the back end seed exporter (backend/seed/export.mjs).
import { OWNERS } from './seed'

export const AUTOMATIONS = [
  ['Task', 'BEO Review', 'Event status changed to definite', '1 days after Trigger action', 'All', 'On-Premise Event and Full-Service Catering'],
  ['Discussion', 'Customer Feedback Email sent 1 day after event date', 'Event status changed to closed', '1 days after Event date', 'All', 'All'],
  ['Task', 'Event Created', 'Event created', '0 days after Trigger action', 'All', 'On-Premise Event, Large Party Reservation, and Full-Service Catering'],
  ['Task, Discussion', 'Lead Follow Up', 'Lead created', '0 days after Trigger action', '', ''],
]
export const PICKLISTS: [string, string][] = [
  ['Appetizer - Buffet Style - (X - Station)', 'Sat, Jun 21, 2025'], ['Appetizer - Action Station - (X - Station)', 'Sat, Jun 21, 2025'],
  ['Appetizer - Butler Style - (X - Servers)', 'Sat, Jun 21, 2025'], ['Appetizer - Display Station - (X - Station)', 'Sat, Jun 21, 2025'],
  ['Main Course - Buffet Style - (X - Station)', 'Thu, Jul 3, 2025'], ['Main Course - Family Style - (X - Tables)', 'Tue, Oct 28, 2025'],
  ['Main Course - Pre Set - (X Tables)', 'Mon, Dec 8, 2025'], ['Main Course - Action Station - (X - Station)', 'Wed, Oct 22, 2025'],
  ['Main Course - Course Meals - (X) Guest', 'Thu, Oct 23, 2025'], ['Main Course - Display Station - (X - Station)', 'Thu, Oct 16, 2025'],
  ['Dessert - Buffet Style - (X - Stations)', 'Sun, Jun 22, 2025'], ['Dessert - Action Station - (X - Stations)', 'Sun, Jun 22, 2025'],
  ['Dessert - Display Station - (X - Stations)', 'Sun, Jun 22, 2025'], ['Fusion', 'Wed, Nov 6, 2019'], ['Beverages', 'Wed, Nov 6, 2019'],
  ['Linens', 'Wed, Nov 6, 2019'], ['Disposables', 'Wed, Nov 6, 2019'], ['Equipment', 'Wed, Nov 6, 2019'],
]
export const MENUS = ['Appetizers', 'Rice', 'Barbecue', 'Vegetables', 'Curries', 'Bread', 'Condiment', 'Desserts', 'Beverages', 'Party Trays']
export const PACKAGES: string[] = []
export const ITEMS = ['Aaloo Boti Kabab', 'Aloo Bun Kabab', 'Aloo Pakora', 'Basmati Rice', 'Beef Seekh Kabab', 'Bhindi Masala', 'Bihari Kabab', 'Breaded Cheese Roll', 'Chicken Biryani', 'Chicken Karrahi', 'Chicken Korma', 'Chicken Makhani', 'Chicken Pakora', 'Chicken Sixty Five', 'Chicken Tikka', 'Cholay Bun Kabab', 'Cilantro Chatnee', 'Copy of Haleem', 'Daal Channa Fry', 'Daal Gosht', 'Doodh Dulari', 'Dubai Chocolate Dates', 'Fish Pakora', 'Gajar Halwa', 'Garden Salad']
export const FOLDERS = ['My Files', 'General', 'Appetizer - Buffet Style', 'Appetizer - Buttler Style', 'Appetizer - Dispalyed', 'Barbeque - Live', 'Beverages', 'Buffet Diagrams', 'Dessert - Displayed', 'Dessert Table', 'Disposable Products', 'Floor Plans', 'Food Images', 'Halls Rental', 'Menus', 'Policies']
export const FILES: Record<string, string[]> = {
  General: ['Business_Profile.pdf', 'COI_-_Sop.docx', 'W9_Form_2023.pdf', 'Request_form.pdf', 'Kitchen_W9_Form.pdf', 'ACH-And-CC-Authorization-Form.pdf', 'reaheating.docx', 'reaheating.docx'],
  'Food Images': ['Shrimp_in_Tropical_Shooter.png', 'Lamb_Shashlik.jpg', 'Family_Style_Sample.jpg', 'Fruit_Table_Display_2.jpg', 'Shrimp_Tempura_Butler.jpg', 'Custard_Cups_Dessert_Table_Display.jpg', 'Macaroons_Dessert_Display_Table.jpg', 'Paneer_Tikka_Buffet.jpg'],
}
export const PAGES: Record<string, number> = { General: 3, 'Food Images': 4 }
export const EVENT_TEMPLATES = ['Payment Request for Full Payment (Within 2 Weeks)', 'BEO For Venue', 'Cancellation / Refund Policy', 'Contract - Follow Up 1', 'Contract - Follow Up 2', 'Contract Received - Final Meeting Review', 'Contract Received - Next Step', 'Cyber Monday & New Years Promotional Offer!', 'Day of Event', 'Event Qualifier for Tasting Offer', 'Invoice Reminder', 'Post Event Thank You', 'Proposal Sent', 'Tasting Confirmation']

export const LAYOUTS: [string, boolean][] = [['Banquet Event Order', false], ['Contract', false], ['Invoice', false], ['Kitchen Sheet', true], ['Menu', false], ['Pack List', true], ['Proposal', false]]
export const MONTHS = [['Jul', 'Jul 1 - Jul 31'], ['Aug', 'Aug 1 - Aug 31'], ['Sep', 'Sep 1 - Sep 30'], ['Oct', 'Oct 1 - Oct 31'], ['Nov', 'Nov 1 - Nov 30'], ['Dec', 'Dec 1 - Dec 31']]
export const GOAL_ROWS: [string, [number, number][]][] = [
  [OWNERS[0], [[58176, 0], [76086, 40000], [38346.8, 0], [22703, 0], [24024, 0], [0, 0]]],
  [OWNERS[1], [[136280.3, 192556.84], [200348.95, 192578.28], [322037.8, 230201.68], [140842.38, 119453.6], [72110, 107439.64], [9857, 89789.56]]],
  [OWNERS[2], [[0, 0], [0, 0], [0, 0], [0, 0], [4395, 0], [11233.9, 0]]],
  [OWNERS[3], [[0, 0], [0, 0], [0, 0], [0, 0], [2105, 0], [0, 0]]],
  [OWNERS[4], [[36881, 116909.51], [76261.3, 134779.67], [42621.5, 79051.02], [201778.88, 179181], [118344.3, 65231.21], [3438, 54514.09]]],
  [OWNERS[5], [[230986.8, 206310.9], [480741.9, 184905.3], [173231.3, 139501.8], [117768.95, 127986], [54820.44, 211042.15], [64381, 176373.35]]],
]

export type Cat = { name: string; fields: [string, string][]; split?: number; sortable?: boolean }
export const EVENT_CATS: Cat[] = [
  { name: 'Custom Fields (No Category)', fields: [['Deposit Due Date', 'Date'], ['Balance Due Date', 'Date']], split: 1 },
  { name: 'Event Timing', sortable: true, split: 7, fields: [['Exit Time', 'Time'], ['Arrival Time', 'Time'], ['Appetizer Time', 'Time'], ['Main Course Time', 'Time'], ['Dessert Time', 'Time'], ['Cold Beverage Time', 'Time'], ['Hot Beverage Time', 'Time'], ['Shipping Date', 'Date'], ['Appetizer End', 'Time'], ['Main Course End', 'Time'], ['Dessert End', 'Time'], ['Post Dinner Time', 'Time'], ['Snack Time', 'Time']] },
  { name: 'Offsite/Delivery Info', sortable: true, split: 3, fields: [['Offsite Location Name', 'Text (short)*'], ['Offsite Location Address', 'Text (short)*'], ['Offsite Location Contact', 'Text (short)'], ['Offsite Location Phone', 'Text (short)*'], ['Offsite Location Email', 'Text (short)'], ['Offsite Location Directions/Notes', 'Text (short)']] },
  { name: 'Style of Service', sortable: true, split: 3, fields: [['Appetizer', 'Multiple Selection'], ['Main Course', 'Multiple Selection'], ['Dessert', 'Multiple Selection'], ['Cold Beverages', 'Multiple Selection'], ['Hot Beverages', 'Multiple Selection'], ['Snacks', 'Multiple Selection']] },
]
export const NO_CAT = 'Custom Fields (No Category)'
export const CATS_BY_TAB: Record<string, Cat[]> = {
  Lead: [], Account: [], Contact: [],
  Event: EVENT_CATS,
  Booking: [{ name: NO_CAT, fields: [['Deposit Due Date', 'Date'], ['Balance Due Date', 'Date']], split: 1 }],
  Location: [{ name: NO_CAT, fields: [] }, { name: 'Premises', sortable: true, split: 2, fields: [['Springfield', 'Rich Text'], ['Riverton', 'Rich Text'], ['Lakeside', 'Rich Text']] }],
}
export const LEAD_TIME: [string, number, number][] = [['On-Premise Event', 0, 0], ['Large Party Reservation', 0, 0], ['Full-Service Catering', 0, 0], ['Drop-Off Catering', 3, 60], ['Pick-Up Catering', 3, 60]]
export const BLACKOUTS = ['2025-03-22', '2025-04-12', '2025-05-31', '2025-06-07', '2025-06-14', '2025-06-21', '2025-07-04', '2025-07-05', '2025-08-02', '2025-08-16', '2025-08-30', '2025-12-20', '2025-12-24', '2025-12-25', '2025-12-31', '2026-03-21', '2026-04-04', '2026-04-18', '2026-05-09', '2026-05-23', '2026-05-30', '2026-06-06', '2026-06-13', '2026-06-20', '2026-07-04', '2026-07-11', '2026-08-01', '2026-08-15', '2026-08-29', '2026-10-10']
export const ALL_BLACKOUTS = [...BLACKOUTS, ...BLACKOUTS.map(d => d.replace(/^2025/, '2027').replace(/^2026/, '2028'))]


/* Lists the settings pages now read from the API (settings_records); kept here so the seed exporter can store them. */
export const BILLING_DETAILS = ['Credit Card Processing Fee', 'Delivery', 'Family Style', 'Gratuity', 'Sales Tax']
export const ITEM_CATEGORIES = ['Beverage', 'Delivery', 'Equiptment', 'Food', 'Heading', 'Labor']
export const TEMPLATE_FOLDERS = ['Terms & Conditions', 'Dietary Restriction', 'Standard Buffet', 'Banquet halls rental', 'Kitchen Notes', 'Banquet Event Orders (BEOs)']
/** [name, events submitted, created (YYYY-MM-DD)] */
export const DIRECT_BOOK_FORMS: [string, number, string][] = [['Party Trays - Order Online', 723, '2023-05-05']]

/* ---------- Serviceware calculator (settings sections `ware_template` and `ware_rule`) ---------- */
/** Serviceware templates as the venue keeps them in its picklists ("<Course> - <Style> - (X <unit>) <Ware>"):
 *  one per style, ware type and item, plus a heading row per style (empty item). Each "(X)" gets a count.
 *  A demo subset; spelling as in the source ("Remekin"). */
export type WareTemplate = { name: string; style: string; ware: string; item: string; lines: string[]; sauces?: number }
const BUTLER = 'Appetizer - Butler Style - (X - Servers)'
const DISPLAY = 'Appetizer - Display Station - (X - Station)'
const SLATE_SET = ['(X) 21" Black Slate Plate', '(X) 4" Chrome Pastry Tong', '(X) 5oz White Porcelain Remekin', '(X) 4" Stainless Steel Teaspoon']
export const WARE_TEMPLATES: WareTemplate[] = [
  { name: 'Butler Pass - Serviceware', style: BUTLER, ware: 'Serviceware', item: '', lines: ['(X) White Cotton Gloves', '(X) 5" Black Cocktail Napkins', '(X) 10" Round Chrome Tray', '(X) Mini Label Holder'] },
  { name: 'Butler Style - Vegetable Pakora', style: BUTLER, ware: 'Serviceware', item: 'Vegetable Pakora', lines: SLATE_SET, sauces: 1 },
  { name: 'Butler Style - Chicken Pakora', style: BUTLER, ware: 'Serviceware', item: 'Chicken Pakora', lines: SLATE_SET.map(l => l.replace('Remekin', 'Ramekin')), sauces: 1 },
  { name: 'Butler Style - Fish Pakora', style: BUTLER, ware: 'Serviceware', item: 'Fish Pakora', lines: ['(X) 21" Black Slate Plate', '(X) 4" Chrome Pastry Tong', '(X) 9oz Acrylic Rock Glass', '(X) 5oz White Porcelain Ramekin', '(X) 4" Stainless Steel Teaspoon'], sauces: 1 },
  { name: 'Butler Style - Vegetable Pakora - Disposable', style: BUTLER, ware: 'Disposable Guestware', item: 'Vegetable Pakora', lines: ['(X) 3X3 Disposable Clear Wavy Edge Plate'] },
  { name: 'Displayed - Serviceware', style: DISPLAY, ware: 'Serviceware', item: '', lines: ['(X) 12" Large Chrome Label Stand', '(X) 2" Mini Chrome Label Holder'] },
  { name: 'Displayed - Vegetable Pakora', style: DISPLAY, ware: 'Serviceware', item: 'Vegetable Pakora', sauces: 1, lines: [
    '(X) 24" Round Iron Griddle on a Stand', '(X) 120V Single Head Heat Lamp', '(X) 10Ft Black Extension Chord', '(X) Black Masking Tape', '(X) 9" Serrated Serving Tong',
    '(X) 1Q Chrome Hammered Sauce Bowl', '(X) 2Q Chrome Hammered Sauce Bowl', '(X) 3Q Chrome Hammered Sauce Bowl', '(X) 4" Chrome Wired Riser', '(X) 8" Chrome Wired Rise', '(X) 8" Stainless Steel Serving Spoon',
  ] },
]
/** Menu items the serviceware demo needs that are not among ITEMS (the captured page of items stops at G). */
export const WARE_DEMO_ITEMS = ['Vegetable Pakora']
/** Only the count rules the user accepted as defaults (2026-12-10). How many plates, servers, stations and napkins
 *  per guest count is the venue's call, so those rules are added in Settings > Serviceware, not seeded. */
export const WARE_RULES: [string, Record<string, unknown>][] = [
  ['Tong: 1 per plate or platter', { piece: 'Tong', per: 'main' }],
  ['Ramekin: 1 per plate for each sauce', { piece: 'Ramekin|Remekin', per: 'main', each_sauce: true }],
  ['Teaspoon: 1 per ramekin', { piece: 'Teaspoon', per: 'piece', of: 'Ramekin|Remekin' }],
]

/* ---------- Catering calculator (settings sections `food_item` and `food_rule`) ---------- */
/** What the Excel does not say, taken from 221 closed events (research/MENU_CALCULATOR_RESEARCH.md §14). */
export const FOOD_RULES = {
  small_max: 1 / 3, // leftover above whole Full Trays up to this: add a Small Tray (a Small holds 1/3 of a Full)
  medium_max: 2 / 3, // up to this: add a Medium Tray (a Medium holds 2/3 of a Full); above: another Full
  round_pieces: 10, // piece counts are rounded up to tens
  insert_per_ft: 4 / 3, // insert pans per Full Tray
  vacuum_per_ft: 5 / 3, // vacuum seals per Full Tray (food sent cold)
  oz_per_gallon: 128, // drinks are written in gallons
}
