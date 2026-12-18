"""Detail tabs, draft autosave, discussions and notifications, driven in a real browser and checked in MongoDB.
Same setup as forms_e2e.py (fresh seed, API serving app/dist). Creates fake records; reseed afterwards."""
import os, re, sys, time, tempfile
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
def login(pg, email):
    pg.goto(APP + '/'); pg.fill('input[type=email]', email); pg.fill('input[type=password]', 'eventdesk-demo-2026')
    pg.click('button[type=submit]'); pg.wait_for_selector('main')
def tab(pg, label): pg.locator('main').get_by_role('button', name=re.compile('^' + label)).first.click()
def inline(pg, name): return pg.locator(f'form[aria-label="{name}"]')
sam = db.users.find_one({'email': 'sam.rivera@eventdesk.example'})['id']

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1903, 'height': 1000}); pg.set_default_timeout(TIMEOUT * 6)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: d.accept())
    login(pg, 'sam.rivera@eventdesk.example')

    # 1. draft autosave: type, reload, value comes back; cancel drops it
    pg.goto(APP + '/leads/new'); pg.locator('[name=first_name]').fill('Draftina'); pg.locator('[name=company]').fill('Autosave LLC')
    d = wait_for(lambda: db.drafts.find_one({'user_id': sam, 'key': '/leads/new'}))
    check('typing is stored as a draft', d and ['first_name', 'Draftina'] in d['data']['fields'], d)
    pg.reload(); pg.wait_for_selector('[name=first_name]')
    expect(pg.locator('[name=first_name]')).to_have_value('Draftina', timeout=5000)
    check('draft restored after reload', pg.locator('[name=company]').input_value() == 'Autosave LLC')
    check('restore notice shown', pg.get_by_role('status').filter(has_text='restored').count() == 1)
    pg.get_by_role('button', name='Cancel').click()
    check('cancel drops the draft', wait_for(lambda: db.drafts.count_documents({'user_id': sam, 'key': '/leads/new'}) == 0))
    # saving drops the draft too
    pg.wait_for_load_state('networkidle'); pg.goto(APP + '/contacts/new'); pg.locator('[name=first_name]').fill('Nova'); pg.locator('[name=last_name]').fill('Testwell')
    wait_for(lambda: db.drafts.find_one({'user_id': sam, 'key': '/contacts/new'}))
    pg.locator('button[type=submit]').click(); pg.wait_for_url(re.compile(r'/contacts/\d+$'))
    cid = int(pg.url.rsplit('/', 1)[1])
    check('save drops the draft', wait_for(lambda: db.drafts.count_documents({'user_id': sam, 'key': '/contacts/new'}) == 0))

    # 2. event 1009 tabs show stored data
    pg.goto(APP + '/events/1009')
    expect(pg.locator('main').get_by_role('button', name=re.compile('^Notes'))).to_contain_text('2')
    tab(pg, 'Notes'); expect(pg.get_by_text('Client confirmed final headcount of 200')).to_be_visible(); check('notes tab from API', True)
    tab(pg, 'Log'); expect(pg.get_by_text('changed status from Definite to Closed')).to_be_visible(); check('log tab from API', True)
    tab(pg, 'Docs'); expect(pg.get_by_text('Kitchen Sheet')).to_be_visible(); check('docs tab from API', True)
    tab(pg, 'Discussion'); expect(pg.get_by_text('swapped the karahi', exact=False)).to_be_visible(); check('discussion tab from API', True)
    tab(pg, 'Payments'); expect(pg.get_by_text('Deposit amount')).to_be_visible(); check('payments tab from API', True)

    # 3. add a note / task / payment / document / discussion on event 1011
    pg.goto(APP + '/events/1011')
    tab(pg, 'Notes'); pg.get_by_role('button', name='Add a Note').click()
    inline(pg, 'New note').locator('textarea').fill('Testwell note: bring extra chairs'); inline(pg, 'New note').get_by_role('button', name='Save').click()
    expect(pg.get_by_text('Testwell note: bring extra chairs')).to_be_visible()
    n = db.notes.find_one({'body': 'Testwell note: bring extra chairs'})
    check('note stored', n and n['notable_type'] == 'event' and n['notable_id'] == 1011 and n['created_by'] == sam, n)

    tab(pg, 'Tasks'); pg.get_by_role('button', name='Add Task').click()
    f = inline(pg, 'New task'); f.locator('textarea').fill('Testwell task: confirm linens'); f.locator('[name=due_date]').fill('2026-12-20'); f.locator('[name=priority]').select_option('High'); f.get_by_role('button', name='Save').click()
    expect(pg.get_by_text('Testwell task: confirm linens')).to_be_visible()
    t = db.tasks.find_one({'body': 'Testwell task: confirm linens'})
    check('task stored', t and t['subject_type'] == 'event' and t['subject_id'] == 1011 and t['due_date'] == '2026-12-20' and t['priority'] == 'High', t)
    pg.get_by_role('checkbox', name='Complete').first.click()
    check('task completed', wait_for(lambda: db.tasks.find_one({'id': t['id']}).get('completed_at')))

    tab(pg, 'Payments'); pg.get_by_role('button', name='Add a Payment').click()
    f = inline(pg, 'New payment'); f.locator('[name=amount]').fill('$1,250.50'); f.locator('[name=payment_method]').select_option('Check'); f.locator('[name=paid_on]').fill('2026-12-08'); f.locator('[name=description]').fill('Deposit'); f.get_by_role('button', name='Save').click()
    expect(pg.get_by_text('-$1,250.50')).to_be_visible()
    pay = db.payments.find_one({'payable_type': 'event', 'payable_id': 1011, 'deleted_at': None})
    check('payment stored in cents', pay and pay['amount'] == 125050 and pay['payment_method'] == 'Check' and pay['paid_on'] == '2026-12-08', pay)

    tab(pg, 'Docs'); n_docs = db.documents.count_documents({'event_id': 1011, 'deleted_at': None})
    pg.get_by_role('button', name='Add a document to this event').click(); pg.get_by_text('Proposal', exact=True).click()
    check('document created', wait_for(lambda: db.documents.count_documents({'event_id': 1011, 'deleted_at': None}) == n_docs + 1))
    ag = db.documents.find_one({'event_id': 1011, 'name': 'Agreement'})
    pg.locator('div.border-t', has_text='Agreement').get_by_role('button', name='Share').first.click()
    check('document shared', wait_for(lambda: db.documents.find_one({'id': ag['id']})['shared'] != ag['shared']))

    tab(pg, 'Discussion'); pg.get_by_role('button', name='New Guest Message').click()
    f = inline(pg, 'New message'); f.locator('[name=subject]').fill('Testwell menu question'); f.locator('[name=body]').fill('Can we add a dessert table?'); f.get_by_role('button', name='Save').click()
    expect(pg.get_by_text('Testwell menu question')).to_be_visible()
    disc = db.discussions.find_one({'subject': 'Testwell menu question'})
    check('discussion stored', disc and disc['subject_type'] == 'event' and disc['subject_id'] == 1011, disc)
    pg.get_by_text('Testwell menu question').click(); pg.get_by_role('textbox', name='Reply').fill('Yes, added.'); pg.get_by_role('button', name='Reply').click()
    check('reply stored', wait_for(lambda: db.messages.count_documents({'discussion_id': disc['id']}) == 2))

    check('activities logged for event 1011', db.activities.count_documents({'subject_type': 'event', 'subject_id': 1011}) >= 3)

    # 3b. menu selections
    tab(pg, 'Menu Selections')
    # Tripleseat-style: each section has "Add from Menu" (picklist items in a dialog) and "Add Freehand"
    pg.locator('section[aria-label="Food"]').get_by_role('button', name='Add from Menu').click()
    dlg = pg.get_by_role('dialog', name='Select Items to Add'); dlg.locator('button[aria-expanded]').first.click()
    box = dlg.locator('input[type=checkbox][aria-label^="Select "]').first; item = box.get_attribute('aria-label')[len('Select '):]
    box.check(); dlg.get_by_label(f'Qty. for {item}').fill('40'); dlg.get_by_label(f'Price for {item}').fill('3.25')
    dlg.get_by_role('button', name='Add Selected').click(); expect(dlg).to_be_hidden()
    expect(pg.get_by_text('$130.00').first).to_be_visible()
    ms = db.menu_selections.find_one({'event_id': 1011, 'name': item})
    check('menu selection stored', ms and ms['quantity'] == 40 and ms['unit_price'] == 325, ms)
    pg.get_by_role('button', name=f'Remove {item}').click()
    check('menu selection removed', wait_for(lambda: db.menu_selections.count_documents({'event_id': 1011, 'name': item}) == 0))

    # 4. attach a file to the event
    tmp = os.path.join(tempfile.gettempdir(), 'testwell-floorplan.txt'); open(tmp, 'w').write('fake floor plan')
    pg.locator('input[type=file]').set_input_files(tmp)
    expect(pg.get_by_role('link', name='testwell-floorplan.txt')).to_be_visible()
    check('file stored', db.files.count_documents({'attachable_type': 'event', 'attachable_id': 1011, 'filename': 'testwell-floorplan.txt'}) == 1)

    # 5. contact page notes (RelatedTabs)
    pg.goto(f'{APP}/contacts/{cid}'); tab(pg, 'Notes'); pg.get_by_role('button', name='Add a Note').click()
    inline(pg, 'New note').locator('textarea').fill('Testwell contact note'); inline(pg, 'New note').get_by_role('button', name='Save').click()
    expect(pg.get_by_text('Testwell contact note')).to_be_visible()
    check('contact note stored', db.notes.count_documents({'notable_type': 'contact', 'notable_id': cid}) == 1)

    # 6. Discussion Center + notifications pages load from the API
    pg.goto(APP + '/discussion_center'); pg.get_by_role('button', name='Sent', exact=True).click()
    expect(pg.get_by_text('Testwell menu question')).to_be_visible(); check('discussion center Sent folder from API', True)
    pg.goto(APP + '/notification_center'); expect(pg.locator('h1')).to_have_text('Notification Center'); check('notification center loads', True)

    check('no page errors', not errs, errs)
    b.close()
print(f'{sum(ok)}/{len(ok)} passed'); sys.exit(0 if all(ok) else 1)
