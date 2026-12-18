"""Fills the app's forms in a real browser and checks the saved documents directly in MongoDB.

Run against a freshly seeded database, with the API serving the built front end:
    cd app && npx vite build
    cd backend && cargo run -- seed --reset && STATIC_DIR=../app/dist cargo run -- serve
    python tests/browser/forms_e2e.py            (needs: pip install playwright pymongo; playwright install chromium)
It creates fake "Testwell" records; reseed afterwards (`cargo run -- seed --reset`)."""
import re, sys
from pymongo import MongoClient
from playwright.sync_api import sync_playwright, expect
import os
APP = os.environ.get('APP_URL', 'http://localhost:8080')
# Raise for a remote deployment, e.g. E2E_TIMEOUT_MS=20000 (each page loads its data over the network).
TIMEOUT = int(os.environ.get('E2E_TIMEOUT_MS', '5000'))
expect.set_options(timeout=TIMEOUT)
db = MongoClient(os.environ.get('MONGODB_URI', 'mongodb://127.0.0.1:27017'))[os.environ.get('MONGODB_DB', 'eventdesk')]
ok = []
def check(label, cond, detail=''):
    ok.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + label + (f'  [{detail}]' if detail and not cond else ''))

def login(pg, email):
    pg.goto(APP + '/'); pg.fill('input[type=email]', email); pg.fill('input[type=password]', 'eventdesk-demo-2026')
    pg.click('button[type=submit]'); pg.wait_for_selector('main')

def field(pg, name, value): pg.locator(f'[name="{name}"]').first.fill(value)
def submit(pg): pg.locator('button[type=submit]').click()
def saved_id(pg, kind):
    pg.wait_for_url(re.compile(rf'/{kind}/\d+$'), timeout=TIMEOUT * 2); return int(pg.url.rsplit('/', 1)[1])
def event_musts(pg):
    """Like Tripleseat, an event is refused without a contact and the four Offsite Location fields: fill any that are empty."""
    cf = {c['name']: c['id'] for c in db.custom_fields.find({'record_type': 'event'})}
    for n, v in {'Offsite Location Name': 'Testwell Hall', 'Offsite Location Address': '1 Testwell Street',
                 'Offsite Location Contact': 'Testwell Person', 'Offsite Location Phone': '555-0100'}.items():
        box = pg.locator(f'[name=cf_{cf[n]}]')
        if box.count() and not box.input_value(): box.fill(v)
    if not pg.locator('input[type=hidden][name=contact_ids]').count() and not pg.get_by_label('Contact').count():
        pg.get_by_role('button', name='+ Add a Contact').click(); c = pg.get_by_label('Contact').last
        c.select_option(c.locator('option').nth(1).get_attribute('value'))

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1903, 'height': 1000}); pg.set_default_timeout(TIMEOUT * 6)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    login(pg, 'sam.rivera@eventdesk.example')

    # 1. empty lead -> validation messages, nothing stored
    n0 = db.leads.count_documents({})
    pg.goto(APP + '/leads/new'); submit(pg)
    alert = pg.locator('[role=alert]'); expect(alert).to_be_visible()
    t = alert.inner_text()
    check('empty lead shows field errors', 'First Name' in t and "can't be blank" in t, t)
    check('empty lead not stored', db.leads.count_documents({}) == n0)

    # 2. new lead
    pg.goto(APP + '/leads/new')
    for k, v in {'first_name': 'Zara', 'last_name': 'Testwell', 'company': 'Demo Co', 'email_address': 'zara.testwell@example.com', 'phone_number': '(312) 555-0199',
                 'event_date': '2/14/2027', 'start_time': '6pm', 'end_time': '10:30 pm', 'event_description': 'Anniversary', 'guest_count': '85',
                 'additional_information': 'Needs a vegetarian menu'}.items(): field(pg, k, v)
    pg.select_option('[name=event_style]', 'Full-Service Catering'); pg.select_option('[name=lead_source]', 'Google')
    submit(pg); lid = saved_id(pg, 'leads')
    d = db.leads.find_one({'id': lid})
    check('lead stored in Mongo', d and d['first_name'] == 'Zara' and d['email_address'] == 'zara.testwell@example.com', d)
    check('lead date/time/guests parsed', d and (d['event_date'], d['start_time'], d['end_time'], d['guest_count']) == ('2027-02-14', '18:00', '22:30', 85), d and (d['event_date'], d['start_time'], d['end_time'], d['guest_count']))
    check('lead style + source', d and d['event_style'] == 'catering' and len(d['selected_lead_sources']) == 1)
    expect(pg.locator('h1').first).to_contain_text('Zara Testwell'); check('lead page shows it', True)
    pg.goto(APP + '/leads'); expect(pg.get_by_text('Zara Testwell').first).to_be_visible(); check('lead in Leads list', True)

    # 3. edit the lead
    pg.goto(f'{APP}/leads/{lid}/edit'); field(pg, 'guest_count', '90'); field(pg, 'company', 'Demo Company'); submit(pg); saved_id(pg, 'leads')
    d = db.leads.find_one({'id': lid})
    check('lead edit stored', d['guest_count'] == 90 and d['company'] == 'Demo Company' and d['additional_information'] == 'Needs a vegetarian menu', (d['guest_count'], d['company']))
    check('lead edit logged in activity', db.activities.count_documents({'subject_type': 'lead', 'subject_id': lid}) >= 2)

    # 4. new event -> auto booking
    pg.goto(APP + '/events/new')
    for k, v in {'name': 'Testwell Gala', 'event_date': '3/6/2027', 'start_time': '7pm', 'end_time': '11pm', 'guest_count': '120', 'grand_total': '$4,250.50', 'description': 'Stage needed'}.items(): field(pg, k, v)
    pg.locator('[name=room][value="Banquets"]').check(); pg.locator('[name=status][value=tentative]').check()
    event_musts(pg); submit(pg); eid = saved_id(pg, 'events')
    e = db.events.find_one({'id': eid})
    check('event stored', e and e['name'] == 'Testwell Gala' and e['event_date'] == '2027-03-06' and e['status'] == 'tentative', e)
    check('event money in cents + room', e['grand_total'] == 425050 and len(e['room_ids']) == 1, (e['grand_total'], e['room_ids']))
    bk = db.bookings.find_one({'id': e['booking_id']})
    check('booking auto-created', bk and bk['name'] == 'Testwell Gala' and bk['start_date'] == '2027-03-06', bk)

    # 5. closed event is locked for Sales Team
    pg.goto(APP + '/events/1009/edit'); submit(pg)
    expect(pg.locator('[role=alert]')).to_be_visible()
    check('closed event refused', 'only editable by administrators' in pg.locator('[role=alert]').inner_text())

    # 6. edit an open event (status change)
    pg.goto(APP + '/events/1011/edit'); before = db.events.find_one({'id': 1011})
    pg.locator('[name=status][value=tentative]').check(); field(pg, 'guest_count', '77'); event_musts(pg); submit(pg); saved_id(pg, 'events')
    e = db.events.find_one({'id': 1011})
    check('event edit stored', e['status'] == 'tentative' and e['guest_count'] == 77, (e['status'], e['guest_count']))
    check('event edit kept untouched fields', e['contact_ids'] == before['contact_ids'] and e['booking_id'] == before['booking_id'])
    check('status change logged', db.activities.count_documents({'subject_type': 'event', 'subject_id': 1011, 'action': 'status_changed'}) >= 1)

    # 7. booking edit
    pg.goto(f"{APP}/bookings/{bk['id']}/edit"); field(pg, 'name', 'Testwell Gala 2027'); field(pg, 'booking_deposit', '500'); submit(pg); saved_id(pg, 'bookings')
    bk2 = db.bookings.find_one({'id': bk['id']})
    check('booking edit stored', bk2['name'] == 'Testwell Gala 2027' and bk2['booking_deposit'] == 50000, (bk2['name'], bk2['booking_deposit']))

    # 7b. event extras: ticketed toggle, managers, a second lead source, an extra contact, custom fields (timing + style of service)
    cf = {c['name']: c['id'] for c in db.custom_fields.find({'record_type': 'event'})}
    pg.goto(APP + '/events/1011/edit'); pg.wait_for_selector('[name=name]')
    pg.locator('button[aria-pressed]').first.click()
    pg.get_by_role('button', name='+ Add a Manager').click(); pg.get_by_label('Manager').last.select_option('Ali Raza')
    pg.get_by_role('button', name='+ Add a Lead Source').click(); pg.get_by_label('Lead Source').last.select_option('Social Media')
    pg.get_by_role('button', name='+ Add a Contact').click(); extra = pg.get_by_label('Contact').last
    extra_id = int(extra.locator('option').nth(2).get_attribute('value')); extra.select_option(str(extra_id))
    pg.locator(f'[name=cf_{cf["Exit Time"]}]').fill('11:15 pm'); pg.locator(f'[name=cf_{cf["Offsite Location Name"]}]').fill('Testwell Hall')
    pg.locator(f'select[name=cf_{cf["Appetizer"]}]').select_option(['Buffet', 'Platted'])
    event_musts(pg); submit(pg); saved_id(pg, 'events')
    e = db.events.find_one({'id': 1011}); vals = {v['custom_field_id']: v['value'] for v in e.get('custom_field_values', [])}
    ali = db.users.find_one({'email': 'ali.raza@eventdesk.example'})['id']
    check('ticketed stored', e['ticketed_event'] is True)
    check('manager stored', ali in e['managing_user_ids'], e['managing_user_ids'])
    check('two lead sources stored', len(e['selected_lead_sources']) == 2, e['selected_lead_sources'])
    check('extra contact stored', e['contact_ids'][-1] == extra_id and len(e['contact_ids']) == 2, e['contact_ids'])
    check('custom fields stored', vals.get(cf['Exit Time']) == '23:15' and vals.get(cf['Offsite Location Name']) == 'Testwell Hall' and vals.get(cf['Appetizer']) == ['Buffet', 'Platted'], vals)
    expect(pg.get_by_text('11:15 PM')).to_be_visible(); expect(pg.get_by_text('Buffet, Platted')).to_be_visible(); check('detail shows custom fields', True)
    pg.goto(APP + '/events/1011/edit'); pg.wait_for_selector('[name=name]')
    check('edit form shows stored extras', pg.locator(f'[name=cf_{cf["Exit Time"]}]').input_value().lower() == '11:15 pm' and pg.get_by_label('Manager').count() == 1 and pg.locator('button[aria-pressed=true]').count() == 1)
    pg.locator(f'select[name=cf_{cf["Appetizer"]}]').select_option([]); event_musts(pg); submit(pg); saved_id(pg, 'events')
    vals = {v['custom_field_id']: v['value'] for v in db.events.find_one({'id': 1011}).get('custom_field_values', [])}
    check('cleared multi-select removed, others kept', cf['Appetizer'] not in vals and vals.get(cf['Exit Time']) == '23:15', vals)

    # 8. new contact + new account
    pg.goto(APP + '/contacts/new')
    for k, v in {'first_name': 'Noor', 'last_name': 'Testwell', 'title': 'Planner', 'phone_number': '(630) 555-0142', 'email_address': 'noor.t@example.com', 'city': 'Naperville', 'address1': '12 Elm St'}.items(): field(pg, k, v)
    submit(pg); cid = saved_id(pg, 'contacts'); c = db.contacts.find_one({'id': cid})
    check('contact stored', c and c['email_addresses'][0]['address'] == 'noor.t@example.com' and c['addresses'][0]['city'] == 'Naperville' and c['account_id'], c)
    pg.goto(APP + '/accounts/new'); field(pg, 'name', 'Testwell Holdings'); field(pg, 'website', 'testwell.example.com'); submit(pg)
    aid = saved_id(pg, 'accounts'); a = db.accounts.find_one({'id': aid})
    check('account stored', a and a['name'] == 'Testwell Holdings' and a['websites'][0]['url'] == 'testwell.example.com', a)

    # 9. Sales Team cannot edit contacts; Admin can
    pg.goto(f'{APP}/contacts/{cid}/edit')
    try: expect(pg.locator('main')).to_contain_text("You don't have permission"); denied = True
    except AssertionError: denied = False
    check('Sales Team redirected from contact edit', denied, pg.locator('main').inner_text()[:200])
    pg.locator('button[aria-label="My Profile"]').click(); pg.get_by_text('Log Out').click(); pg.wait_for_selector('input[type=email]')
    login(pg, 'ali.raza@eventdesk.example')
    pg.goto(f'{APP}/contacts/{cid}/edit'); pg.wait_for_selector('[name=title]')
    check('admin edit form prefilled', pg.locator('[name=title]').input_value() == 'Planner' and pg.locator('[name=city]').input_value() == 'Naperville')
    field(pg, 'title', 'Lead Planner'); submit(pg); saved_id(pg, 'contacts')
    c = db.contacts.find_one({'id': cid})
    check('admin contact edit stored, rest kept', c['title'] == 'Lead Planner' and c['addresses'][0]['city'] == 'Naperville', c['title'])

    check('no page errors', not errs, errs[:3])
    b.close()
print(f'{sum(ok)}/{len(ok)} passed')
sys.exit(0 if all(ok) else 1)
