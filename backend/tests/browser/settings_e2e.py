"""Edits every Settings page in a real browser and checks the saved documents directly in MongoDB.

Run against a freshly seeded database, with the API serving the built front end:
    cd app && npx vite build
    cd backend && cargo run -- seed --reset && STATIC_DIR=../app/dist cargo run -- serve
    python tests/browser/settings_e2e.py         (needs: pip install playwright pymongo; playwright install chromium)
It creates fake "Testwell" records; reseed afterwards (`cargo run -- seed --reset`)."""
import os, sys, tempfile, time
from pymongo import MongoClient
from playwright.sync_api import sync_playwright, expect
APP = os.environ.get('APP_URL', 'http://localhost:8080')
# Raise for a remote deployment, e.g. E2E_TIMEOUT_MS=20000 (each page loads its data over the network).
TIMEOUT = int(os.environ.get('E2E_TIMEOUT_MS', '5000'))
expect.set_options(timeout=TIMEOUT)
db = MongoClient(os.environ.get('MONGODB_URI', 'mongodb://127.0.0.1:27017'))[os.environ.get('MONGODB_DB', 'eventdesk')]
ok = []
def check(label, cond, detail=''):
    ok.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + label + (f'  [{detail}]' if detail and not cond else ''))

def wait_for(f, timeout=None):
    timeout = timeout or max(8.0, TIMEOUT / 1000)
    """Poll MongoDB until f() is truthy (the UI saves asynchronously)."""
    end = time.time() + timeout
    while True:
        v = f()
        if v or time.time() > end: return v
        time.sleep(0.15)

def rec(section, name, **extra): return db.settings_records.find_one({'section': section, 'name': name, **extra})
def live(section, name): return rec(section, name, deleted_at=None)
def gone(section, name): return db.settings_records.find_one({'section': section, 'name': name, 'deleted_at': {'$ne': None}})
def cfg(key): return db.venue_settings.find_one({'_id': key}) or {}

def login(pg, email):
    pg.goto(APP + '/'); pg.fill('input[type=email]', email); pg.fill('input[type=password]', 'eventdesk-demo-2026')
    pg.click('button[type=submit]'); pg.wait_for_selector('main')

def open_page(pg, path):
    pg.goto(APP + path); pg.wait_for_load_state('networkidle')

def form(pg, label): f = pg.locator(f'form[aria-label="{label}"]'); expect(f).to_be_visible(); return f
def fill_save(pg, label, **values):
    f = form(pg, label)
    for k, v in values.items():
        el = f.locator(f'[name="{k}"]')
        if el.evaluate('e => e.tagName') == 'SELECT': el.select_option(v)
        elif el.get_attribute('type') == 'checkbox': el.set_checked(bool(v))
        else: el.fill(v)
    f.locator('button[type=submit]').click()
    # Wait for the save response to close the editor (on a remote server it can land after the DB already shows the change).
    try: expect(f).to_be_hidden()
    except AssertionError: pass
    return f
def click_text(pg, text, exact=True): pg.get_by_role('button', name=text, exact=exact).first.click()
def gear(pg, row_name, item):
    # menus close when the page scrolls, so bring the row into view before opening its options
    b = pg.get_by_role('button', name=f'{row_name} options'); b.scroll_into_view_if_needed(); pg.wait_for_timeout(300); b.click()
    # the options open as a menu (menuitem); older screens used plain buttons
    m = pg.get_by_role('menuitem', name=item, exact=True)
    (m if m.count() else pg.get_by_role('button', name=item, exact=True)).last.click()

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1903, 'height': 1000}); pg.set_default_timeout(TIMEOUT * 6)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: d.accept())
    login(pg, 'ali.raza@eventdesk.example')

    # ---------- Users ----------
    open_page(pg, '/settings/users'); click_text(pg, 'New User')
    fill_save(pg, 'New User', first_name='Zed', last_name='Testwell', email='zed.testwell@example.com', title='Planner', role='Marketing', password='testwell-pass-123')
    u = wait_for(lambda: db.users.find_one({'email': 'zed.testwell@example.com'}))
    check('users: new user stored', u and u['first_name'] == 'Zed' and u['role'] == 'Marketing', u)
    expect(pg.get_by_role('link', name='Zed Testwell')).to_be_visible()
    pg.get_by_role('link', name='Zed Testwell').click(); fill_save(pg, 'Edit Zed Testwell', title='Senior Planner')
    check('users: edit stored', wait_for(lambda: db.users.find_one({'id': u['id'], 'title': 'Senior Planner'})))
    pg.get_by_role('link', name='Zed Testwell').click(); form(pg, 'Edit Zed Testwell').get_by_role('button', name='Suspend User').click()
    check('users: suspend stored', wait_for(lambda: db.users.find_one({'id': u['id'], 'active': False})))

    # ---------- Locations / rooms ----------
    open_page(pg, '/settings/locations'); click_text(pg, 'Edit Room Details')
    box = pg.locator('[aria-label="Edit Room Details"]')
    box.get_by_label('New room name').fill('Testwell Room'); box.get_by_role('button', name='Add Room').click()
    room = wait_for(lambda: db.rooms.find_one({'name': 'Testwell Room', 'deleted_at': None}))
    check('locations: room added', room, room)
    expect(pg.locator('td').filter(has_text='Testwell Room').first).to_be_visible()
    row = box.locator('form').filter(has=pg.locator('input[value="Testwell Room"]'))
    row.get_by_label('Capacity').fill('80'); row.get_by_role('button', name='Save').click()
    check('locations: room capacity saved', wait_for(lambda: db.rooms.find_one({'id': room['id'], 'capacity': 80})))
    box.get_by_role('button', name='Delete Testwell Room').click()
    check('locations: room deleted', wait_for(lambda: db.rooms.find_one({'id': room['id'], 'deleted_at': {'$ne': None}})))
    click_text(pg, 'Edit Details'); fill_save(pg, 'Edit Anmol', phone='(312) 555-0177')
    check('locations: details saved', wait_for(lambda: db.locations.find_one({'id': 1, 'phone': '(312) 555-0177'})))

    # ---------- Custom fields ----------
    open_page(pg, '/settings/custom_fields?model_type=event'); click_text(pg, '+ New Event Category')
    fill_save(pg, 'New Event Category', name='Testwell Category')
    cat = wait_for(lambda: db.custom_field_categories.find_one({'name': 'Testwell Category', 'deleted_at': None}))
    check('custom fields: category stored', cat and cat['record_type'] == 'event', cat)
    expect(pg.get_by_role('heading', name='Testwell Category')).to_be_visible()
    pg.locator('div.bg-white').filter(has=pg.get_by_role('heading', name='Testwell Category')).last.get_by_role('button', name='+ Add Field').click()
    fill_save(pg, 'New Event Field', name='Testwell Field', field_type='number')
    fld = wait_for(lambda: db.custom_fields.find_one({'name': 'Testwell Field'}))
    check('custom fields: field stored in category', fld and fld['category_id'] == cat['id'] and fld['field_type'] == 'number', fld)
    pg.get_by_role('button', name='Retire Testwell Field').click()
    check('custom fields: field retired', wait_for(lambda: db.custom_fields.find_one({'id': fld['id'], 'retired': True})))
    pg.get_by_role('button', name='Delete Testwell Category').click()
    check('custom fields: category deleted', wait_for(lambda: db.custom_field_categories.find_one({'id': cat['id'], 'deleted_at': {'$ne': None}})))

    # ---------- Direct Book: configure, hours, capacity, promo codes, forms ----------
    open_page(pg, '/settings/direct_bookings/configure')
    click_text(pg, 'Save')  # unlocks editing
    pg.get_by_label('Drop-Off Catering minimum days').fill('5')
    first_bo = cfg('blackout_dates')['dates'][0]
    pg.get_by_text(first_bo, exact=True).click()
    click_text(pg, 'Save')
    check('direct book: lead time saved', wait_for(lambda: cfg('direct_book').get('lead_times', {}).get('Drop-Off Catering', {}).get('min_days') == 5), cfg('direct_book').get('lead_times'))
    check('direct book: blackout date removed', wait_for(lambda: first_bo not in cfg('blackout_dates')['dates']))

    open_page(pg, '/settings/direct_bookings/hours')
    pg.locator('select:has(option:text-is("Select a Location"))').select_option(label='Anmol')
    pg.get_by_label('Monday opens').fill('10:00'); pg.get_by_label('Monday closes').fill('22:00'); click_text(pg, 'Save Hours')
    check('direct book: hours saved', wait_for(lambda: cfg('direct_book_hours').get('locations', {}).get('1', {}).get('Monday', {}).get('open') == '10:00'), cfg('direct_book_hours'))

    open_page(pg, '/settings/direct_bookings/capacity')
    pg.get_by_role('button', name='Add Monday capacity').click(); fill_save(pg, 'Monday capacity', max_events='4')
    expect(pg.get_by_text('9:00 - 23:00')).to_be_visible(); click_text(pg, 'Save')
    check('direct book: capacity saved', wait_for(lambda: cfg('direct_book_capacity').get('styles', {}).get('On-premise Event', {}).get('default', {}).get('Monday', {}).get('max_events') == 4), cfg('direct_book_capacity'))

    open_page(pg, '/settings/promo_codes'); click_text(pg, '+ Promo Code')
    fill_save(pg, 'New Promo Code', name='TESTWELL10', discount='10%', start_date='2027-01-01', end_date='2027-03-31')
    pc = wait_for(lambda: live('promo_code', 'TESTWELL10'))
    check('promo codes: created', pc and pc['data']['discount'] == '10%' and pc['data']['start_date'] == '2027-01-01', pc)
    expect(pg.get_by_text('TESTWELL10', exact=True)).to_be_visible()
    pg.get_by_role('button', name='Active', exact=True).last.click()
    check('promo codes: deactivated', wait_for(lambda: rec('promo_code', 'TESTWELL10', active=False)))
    click_text(pg, 'Inactive'); pg.get_by_role('button', name='Delete TESTWELL10').click()
    check('promo codes: deleted', wait_for(lambda: gone('promo_code', 'TESTWELL10')))

    open_page(pg, '/settings/direct_booking_forms'); click_text(pg, '+ New Form'); fill_save(pg, 'New Direct Book Form', name='Testwell Form')
    check('direct book forms: created', wait_for(lambda: live('direct_book_form', 'Testwell Form')))
    gear(pg, 'Testwell Form', 'Edit'); fill_save(pg, 'Edit Testwell Form', name='Testwell Form 2')
    check('direct book forms: renamed', wait_for(lambda: live('direct_book_form', 'Testwell Form 2')))
    gear(pg, 'Testwell Form 2', 'Archive')
    check('direct book forms: archived', wait_for(lambda: rec('direct_book_form', 'Testwell Form 2', active=False)))

    # ---------- Discussions ----------
    open_page(pg, '/settings/discussion_groups'); click_text(pg, 'New Group')
    fill_save(pg, 'New Group', name='Testwell Group', u1=True, u2=True)
    g = wait_for(lambda: live('discussion_group', 'Testwell Group'))
    check('discussion groups: created with members', g and sorted(g['data']['user_ids']) == [1, 2], g)
    pg.get_by_role('button', name='Delete Testwell Group').click()
    check('discussion groups: deleted', wait_for(lambda: gone('discussion_group', 'Testwell Group')))

    open_page(pg, '/settings/notifications'); pg.get_by_role('button', name='Edit', exact=True).first.click()
    fill_save(pg, 'Users always included for Anmol', u2=True)
    check('notifications: saved', wait_for(lambda: cfg('notifications').get('always_included', {}).get('1') == [2]), cfg('notifications'))

    open_page(pg, '/settings/email_templates'); pg.get_by_role('button', name='Add Template').first.click()
    fill_save(pg, 'New Contact Template', name='Testwell Template')
    t = wait_for(lambda: live('email_template', 'Testwell Template'))
    check('email templates: created in group', t and t['data']['group'] == 'Contact Templates', t)
    pg.get_by_role('button', name='Delete Testwell Template').click()
    check('email templates: deleted', wait_for(lambda: gone('email_template', 'Testwell Template')))

    # ---------- Lists: billing details, automations, picklists, item categories, template folders ----------
    for path, btn, section in [('/settings/billings', 'New Billing Detail', 'billing_detail'), ('/settings/line_item_categories', 'New Menu Item Category', 'line_item_category')]:
        open_page(pg, path); click_text(pg, btn); fill_save(pg, btn, name='Testwell Item')
        check(f'{section}: created', wait_for(lambda: live(section, 'Testwell Item')))
        pg.locator('div.flex').filter(has_text='Testwell Item').last.get_by_role('button', name='Edit').click()
        fill_save(pg, 'Edit Testwell Item', name='Testwell Item 2')
        check(f'{section}: renamed', wait_for(lambda: live(section, 'Testwell Item 2')))
        pg.get_by_role('button', name='Delete Testwell Item 2').click()
        check(f'{section}: deleted', wait_for(lambda: gone(section, 'Testwell Item 2')))

    open_page(pg, '/settings/template_categories'); click_text(pg, 'New Template Folder'); fill_save(pg, 'New Template Folder', name='Testwell Folder')
    check('template folders: created', wait_for(lambda: live('template_category', 'Testwell Folder')))
    pg.get_by_role('button', name='Delete Testwell Folder').click()
    check('template folders: deleted', wait_for(lambda: gone('template_category', 'Testwell Folder')))

    open_page(pg, '/settings/automations'); click_text(pg, 'New Automation')
    fill_save(pg, 'New Automation', name='Testwell Automation', kind='Discussion', trigger='Lead created')
    a = wait_for(lambda: live('automation', 'Testwell Automation'))
    check('automations: created', a and a['data']['kind'] == 'Discussion' and a['data']['trigger'] == 'Lead created', a)
    pg.get_by_role('link', name='Testwell Automation').click(); fill_save(pg, 'Edit Testwell Automation', timing='2 days after Trigger action')
    check('automations: edited', wait_for(lambda: (live('automation', 'Testwell Automation') or {}).get('data', {}).get('timing') == '2 days after Trigger action'))
    pg.get_by_role('button', name='Delete Testwell Automation').click()
    check('automations: deleted', wait_for(lambda: gone('automation', 'Testwell Automation')))

    open_page(pg, '/settings/picklist_categories'); click_text(pg, 'New Picklist'); fill_save(pg, 'New Picklist', name='Testwell Picklist')
    check('picklists: created', wait_for(lambda: live('picklist_category', 'Testwell Picklist')))
    gear(pg, 'Testwell Picklist', 'Edit'); fill_save(pg, 'Edit Testwell Picklist', name='Testwell Picklist 2')
    check('picklists: renamed', wait_for(lambda: live('picklist_category', 'Testwell Picklist 2')))
    gear(pg, 'Testwell Picklist 2', 'Delete')
    check('picklists: deleted', wait_for(lambda: gone('picklist_category', 'Testwell Picklist 2')))

    # ---------- Menus ----------
    open_page(pg, '/settings/menus'); click_text(pg, 'New Menu'); fill_save(pg, 'New Menu', name='Testwell Menu')
    check('menus: created', wait_for(lambda: live('menu', 'Testwell Menu')))
    gear(pg, 'Testwell Menu', 'Hide')
    check('menus: hidden', wait_for(lambda: rec('menu', 'Testwell Menu', active=False)))
    click_text(pg, 'Items'); click_text(pg, 'New Item'); fill_save(pg, 'New Item', name='Testwell Kabab')
    check('menu items: created', wait_for(lambda: live('menu_item', 'Testwell Kabab')))
    gear(pg, 'Testwell Kabab', 'Delete')
    check('menu items: deleted', wait_for(lambda: gone('menu_item', 'Testwell Kabab')))

    # ---------- File library ----------
    open_page(pg, '/settings/file_library'); click_text(pg, 'Upload to Library')
    tmp = os.path.join(tempfile.mkdtemp(), 'Testwell_Menu.pdf'); open(tmp, 'wb').write(b'%PDF-1.4 fake')
    pg.get_by_label('Upload to Library').set_input_files(tmp)
    f = wait_for(lambda: live('library_file', 'Testwell_Menu.pdf'))
    check('file library: upload recorded in General', f and f['data']['folder'] == 'General', f)
    pg.locator('[aria-label="Rename Testwell_Menu.pdf"]').click(); fill_save(pg, 'Rename Testwell_Menu.pdf', name='Testwell_Menu_2.pdf')
    check('file library: renamed', wait_for(lambda: live('library_file', 'Testwell_Menu_2.pdf')))
    pg.locator('[aria-label="Delete Testwell_Menu_2.pdf"]').click()
    check('file library: deleted', wait_for(lambda: gone('library_file', 'Testwell_Menu_2.pdf')))

    # ---------- Documents ----------
    open_page(pg, '/settings/template_documents'); pg.get_by_role('button', name='Add Layout').last.click()
    fill_save(pg, 'Add Layout to Proposal', name='Testwell Layout', internal=True)
    lay = wait_for(lambda: live('template_document', 'Testwell Layout'))
    check('documents: layout added to Proposal', lay and lay['data'] == {'internal': True, 'template': 'Proposal'}, lay)
    pg.locator('div.flex').filter(has_text='Testwell Layout').last.get_by_role('button', name='Edit Layout').click()
    form(pg, 'Edit Testwell Layout').get_by_role('button', name='Delete Layout').click()
    check('documents: layout deleted', wait_for(lambda: gone('template_document', 'Testwell Layout')))

    # ---------- Sales goals, marketplace ----------
    open_page(pg, '/settings/sales_goals')
    pg.get_by_title('Click to change the goal').first.click()
    inp = pg.locator('input[aria-label$="Jul goal"]'); inp.fill('1234.50'); inp.press('Enter')
    click_text(pg, 'Save Changes')
    check('sales goals: saved', wait_for(lambda: cfg('sales_goals')['users'][0]['months'][0]['goal'] == 123450), cfg('sales_goals')['users'][0]['months'][0])

    open_page(pg, '/settings/public_listings'); pg.get_by_role('button', name='Listing for Anmol off').click()
    check('marketplace: listing turned on', wait_for(lambda: cfg('public_listing').get('listings', {}).get('1', {}).get('enabled') is True), cfg('public_listing'))
    pg.get_by_role('button', name='Edit', exact=True).click(); fill_save(pg, 'Edit listing for Anmol', headline='Testwell banquet hall')
    check('marketplace: headline saved', wait_for(lambda: cfg('public_listing')['listings']['1'].get('headline') == 'Testwell banquet hall'))

    # ---------- Sales Team: server refuses, page shows the message ----------
    pg.context.clear_cookies(); login(pg, 'sam.rivera@eventdesk.example')
    open_page(pg, '/settings/billings'); click_text(pg, 'New Billing Detail')
    f = fill_save(pg, 'New Billing Detail', name='Testwell Denied')
    expect(f.locator('[role=alert]')).to_be_visible()
    check('sales team: create refused with message', 'permission' in f.locator('[role=alert]').inner_text() and not rec('billing_detail', 'Testwell Denied'))
    open_page(pg, '/settings/direct_bookings/configure'); click_text(pg, 'Save'); pg.get_by_label('Pick-Up Catering minimum days').fill('9'); click_text(pg, 'Save')
    expect(pg.locator('[role=alert]')).to_be_visible()
    check('sales team: config save refused with message', 'permission' in pg.locator('[role=alert]').inner_text())
    open_page(pg, '/settings/automations'); pg.get_by_role('button', name='Delete BEO Review').click()
    expect(pg.locator('[role=alert]')).to_be_visible()
    check('sales team: delete refused, record kept', 'permission' in pg.locator('[role=alert]').inner_text() and live('automation', 'BEO Review'))

    check('no page errors', not errs, errs[:3])
    b.close()
print(f'{sum(ok)}/{len(ok)} passed')
sys.exit(0 if all(ok) else 1)
