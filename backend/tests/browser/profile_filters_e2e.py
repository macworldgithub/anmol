"""My Profile and saved filter favourites, driven in a real browser and checked in MongoDB.
Same setup as forms_e2e.py. Changes Sam's profile; reseed afterwards."""
import os, re, sys, time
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
def wait_for(fn, timeout=None):
    timeout = timeout or max(6.0, TIMEOUT / 1000)
    end = time.time() + timeout
    while time.time() < end:
        v = fn()
        if v: return v
        time.sleep(0.2)
    return fn()
def login(pg, email, pw='eventdesk-demo-2026'):
    pg.goto(APP + '/'); pg.fill('input[type=email]', email); pg.fill('input[type=password]', pw)
    pg.click('button[type=submit]'); pg.wait_for_selector('main')
user = lambda: db.users.find_one({'email': {'$in': ['sam.rivera@eventdesk.example', 'sam.testwell@eventdesk.example']}})

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1903, 'height': 1000}); pg.set_default_timeout(TIMEOUT * 6)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    prompts = []
    pg.on('dialog', lambda d: d.accept(prompts.pop(0)) if prompts else d.accept())
    login(pg, 'sam.rivera@eventdesk.example')

    # 1. profile shows stored values
    pg.goto(APP + '/profile'); expect(pg.locator('[name=first_name]')).to_have_value('Sam')
    check('profile title from DB', pg.locator('[name=title]').input_value() == user()['title'])

    # 2. edit + update
    pg.locator('[name=title]').fill('Testwell Coordinator'); pg.locator('[name=phone]').fill('(312) 555-0142')
    pg.locator('[name=calendar_month]').select_option('Booking Name'); pg.locator('[name=cc_self]').check()
    pg.locator('label', has_text='Ticketing').locator('input').uncheck()
    pg.get_by_role('button', name='Update').click()
    expect(pg.get_by_role('status')).to_contain_text('updated')
    u = user()
    check('profile stored', u['title'] == 'Testwell Coordinator' and u['phone_numbers'][0]['number'] == '(312) 555-0142', (u['title'], u['phone_numbers']))
    check('preferences stored', u['preferences']['calendar_month_view_event_title'] == 'Booking Name' and u['preferences']['cc_self_for_discussions'] and 'Ticketing' not in u['preferences']['event_parts'], u['preferences'])
    pg.reload(); expect(pg.locator('[name=title]')).to_have_value('Testwell Coordinator'); check('profile reloads stored values', True)

    # 3. validation
    pg.locator('[name=first_name]').fill(''); pg.get_by_role('button', name='Update').click()
    expect(pg.get_by_role('alert')).to_contain_text("First name can't be blank"); check('profile validation shown', True)
    pg.get_by_role('button', name='Cancel').click()

    # 4. password change: wrong current, then right
    pg.locator('[name=current_password]').fill('wrong-password'); pg.locator('[name=password]').fill('Testwell-pass-2027'); pg.locator('[name=password_confirmation]').fill('Testwell-pass-2027')
    pg.get_by_role('button', name='Update').click(); expect(pg.get_by_role('alert')).to_contain_text('Current Password is incorrect'); check('wrong current password refused', True)
    pg.locator('[name=current_password]').fill('eventdesk-demo-2026'); pg.locator('[name=password]').fill('Testwell-pass-2027'); pg.locator('[name=password_confirmation]').fill('Testwell-pass-2027')
    pg.get_by_role('button', name='Update').click(); expect(pg.get_by_role('status')).to_contain_text('updated')
    ctx2 = b.new_page(); login(ctx2, 'sam.rivera@eventdesk.example', 'Testwell-pass-2027'); check('new password works', ctx2.locator('main').count() == 1); ctx2.close()

    # 5. other tabs save immediately
    pg.get_by_role('link', name='Notifications').or_(pg.get_by_role('button', name='Notifications')).last.click()
    pg.get_by_label('Payment received').uncheck()
    check('notification pref stored', wait_for(lambda: 'payment' not in user()['preferences']['notify']))
    pg.get_by_role('link', name='Email Signature').or_(pg.get_by_role('button', name='Email Signature')).last.click()
    pg.locator('textarea').fill('Sam Testwell\nEvents team')
    check('signature stored', wait_for(lambda: user()['preferences']['email_signature'] == 'Sam Testwell\nEvents team'))

    # 6. saved filter favourites on the calendar + filters actually filter
    pg.goto(APP + '/calendar#/month'); pg.wait_for_selector('table')
    n_all = pg.locator('td a[href^="/events/"]').count()
    pg.get_by_role('button', name='Filters').click()
    pg.locator('aside label', has_text='prospect').locator('input').uncheck()
    prompts.append('Testwell no prospects')
    pg.get_by_text('Save current filters as…').click()
    expect(pg.locator('aside').get_by_text('Testwell no prospects')).to_be_visible()
    sf = db.sidebar_filters.find_one({'name': 'Testwell no prospects'})
    check('favourite stored', sf and sf['page'] == 'calendar' and sf['filters'].get('Status') == ['prospect'], sf)
    pg.get_by_role('button', name='Apply Filters').click()
    n_f = pg.locator('td a[href^="/events/"]').count()
    check('filter hides prospect events', n_f < n_all, (n_all, n_f))
    pg.get_by_role('button', name='Filters').click(); pg.get_by_role('button', name='Clear').click()
    check('clear restores all', pg.locator('td a[href^="/events/"]').count() == n_all)
    pg.get_by_role('button', name='Filters').click(); pg.locator('aside').get_by_text('Testwell no prospects').click()
    check('favourite re-applies', pg.locator('td a[href^="/events/"]').count() == n_f)
    pg.get_by_role('button', name='Filters').click(); pg.locator('aside').get_by_text('Testwell no prospects').hover(); pg.locator('aside').get_by_role('button', name='Delete Testwell no prospects').click()
    check('favourite deleted', wait_for(lambda: db.sidebar_filters.count_documents({'name': 'Testwell no prospects'}) == 0))

    check('no page errors', not errs, errs)
    b.close()
print(f'{sum(ok)}/{len(ok)} passed'); sys.exit(0 if all(ok) else 1)
