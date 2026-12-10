"""Screenshot every replica route and stack it under its reference (half size) for review.
usage: python -I compare_all.py [--fullpage] <out_dir> [name ...]   (needs a production build in ../app/dist; the preview
server on :4173 is started automatically when nothing is listening and stopped again afterwards)

Default mode: viewport screenshots (1903x915), replica stacked under the reference.
--fullpage:   full-height screenshots against raw/*.styles.fullpage.png. Writes <name>.full.png
              (reference left, replica right, half size) and prints the page-height delta plus the
              mean pixel difference (sidebar excluded) for every 300px band, so below-the-fold drift shows up as numbers.
              Only pages that have a fullpage reference are compared; the rest are listed as skipped.
"""
import sys, os, time, subprocess, urllib.request
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw')
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'screenshots')
PAGES = {
    'dashboard': ('/', 'raw:01-dashboard'),
    'calendar': ('/calendar', 'raw:04-calendar'),
    'discussions': ('/discussion_center', 'raw:05-discussions'),
    'leads': ('/leads', 'raw:06-leads'),
    'bookings': ('/bookings', 'shot:07-bookings'),
    'events': ('/events', 'shot:08-events'),
    'tasks': ('/tasks', 'raw:09-tasks'),
    'contacts': ('/contacts', 'raw:10-contacts'),
    'accounts': ('/accounts', 'raw:11-accounts'),
    'reports': ('/reports', 'raw:12-reports'),
    'profile': ('/profile', 'raw:13-profile'),
    'settings': ('/settings', 'raw:14-settings'),
    'event': ('/events/1009', 'shot:15-event-detail'),
    'booking': ('/bookings/7008', 'shot:19-booking-detail'),
    'lead': ('/leads/809', 'shot:20-lead-detail'),
    'contact': ('/contacts/601', 'raw:19-contact-detail'),
    'account': ('/accounts/501', 'raw:20-account-detail'),
    'lead-new': ('/leads/new', 'shot:21-lead-new'),
    'event-new': ('/events/new', 'shot:22-event-new'),
    'contact-new': ('/contacts/new', 'shot:23-contact-new'),
    'account-new': ('/accounts/new', 'shot:24-account-new'),
    'event-edit': ('/events/1009/edit', 'shot:25-event-edit'),
    'notification-center': ('/notification_center', 'shot:26-notification-center'),
    'set-users': ('/settings/users', 'shot:30-settings-users'),
    'set-locations': ('/settings/locations', 'shot:31-settings-locations'),
    'set-custom-fields': ('/settings/custom_fields', 'raw:32-settings-custom-fields'),
    'set-db-configure': ('/settings/direct_bookings/configure', 'raw:33-settings-directbook-configure'),
    'set-db-hours': ('/settings/direct_bookings/hours', 'shot:34-settings-directbook-hours'),
    'set-promo': ('/settings/promo_codes', 'shot:36-settings-promo-codes'),
    'set-db-forms': ('/settings/direct_booking_forms', 'shot:35-settings-directbook-forms'),
    'set-groups': ('/settings/discussion_groups', 'shot:37-settings-discussion-groups'),
    'set-billings': ('/settings/billings', 'shot:38-settings-billings'),
    'set-automations': ('/settings/automations', 'shot:39-settings-automations'),
    'set-picklists': ('/settings/picklist_categories', 'shot:40-settings-picklists'),
    'set-notifications': ('/settings/notifications', 'shot:41-settings-notifications'),
    'set-menus': ('/settings/menus', 'shot:42-settings-menus'),
    'set-item-categories': ('/settings/line_item_categories', 'shot:43-settings-line-item-categories'),
    'set-lead-forms': ('/settings/lead_forms', 'shot:44-settings-lead-forms'),
    'set-file-library': ('/settings/file_library', 'shot:45-settings-file-library'),
    'set-email-templates': ('/settings/email_templates', 'shot:46-settings-email-templates'),
    'set-documents': ('/settings/template_documents', 'shot:47-settings-template-documents'),
    'set-template-folders': ('/settings/template_categories', 'shot:48-settings-template-categories'),
    'set-sales-goals': ('/settings/sales_goals', 'shot:49-settings-sales-goals'),
    'set-listings': ('/settings/public_listings', 'shot:50-settings-public-listings'),
    'cal-week': ('/calendar#/week', 'shot:51-calendar-week'),
    'cal-day': ('/calendar#/day', 'shot:52-calendar-day'),
    'cal-timeline': ('/calendar#/timeline', 'shot:53-calendar-timeline'),
    'lead-edit': ('/leads/809/edit', 'shot:60-lead-edit'),
    'booking-edit': ('/bookings/7008/edit', 'shot:61-booking-edit-a'),
    'contact-edit': ('/contacts/601/edit', 'shot:62-contact-edit-a'),
    'account-edit': ('/accounts/501/edit', 'shot:63-account-edit'),
    'set-db-capacity': ('/settings/direct_bookings/capacity', 'shot:66-directbook-capacity-a'),
    'set-packages': ('/settings/packages', 'shot:67-menus-packages-a'),
    'set-menu-items': ('/settings/menu_items', 'shot:67-menus-items-a'),
}

args = [a for a in sys.argv[1:] if not a.startswith('--')]
FULL = '--fullpage' in sys.argv
out = args[0]
names = args[1:] or list(PAGES)
os.makedirs(out, exist_ok=True)
BAND = 300
SIDEBAR = 210


def server_up():
    try:
        urllib.request.urlopen('http://localhost:4173/', timeout=2)
        return True
    except Exception:
        return False


def ensure_server():
    """Start `vite preview` on :4173 if nothing answers; return the process to stop later (or None)."""
    if server_up():
        return None
    app = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
    proc = subprocess.Popen('npx vite preview --port 4173 --strictPort', cwd=app, shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(40):
        if server_up():
            return proc
        time.sleep(0.5)
    proc.terminate()
    raise SystemExit('could not start the preview server (run `npm run build` in app/ first)')


def fullpage_ref(ref):
    f = ref.split(':')[1]
    p = os.path.join(RAW, f + '.styles.fullpage.png')
    return p if os.path.exists(p) else None


def run_full(page, n):
    route, ref = PAGES[n]
    refp = fullpage_ref(ref)
    if not refp:
        print(f'{n:22} skipped (no fullpage reference)')
        return
    page.goto('http://localhost:4173' + route, wait_until='networkidle')
    page.wait_for_timeout(300)
    rp = os.path.join(out, n + '.replica.full.png')
    page.screenshot(path=rp, full_page=True)
    a = Image.open(refp).convert('RGB')
    a = a.crop((0, 0, min(a.width, 1903), a.height))  # drop the 15px scrollbar strip some captures include
    r = Image.open(rp).convert('RGB')
    h = max(a.height, r.height)
    pa = Image.new('RGB', (1903, h), 'white'); pa.paste(a, (0, 0))
    pr = Image.new('RGB', (1903, h), 'white'); pr.paste(r, (0, 0))
    bands = []
    for y in range(0, h, BAND):
        box = (SIDEBAR, y, 1903, min(y + BAND, h))  # skip the sidebar: it is fixed in the app but stretched in the stitched captures
        d = ImageChops.difference(pa.crop(box), pr.crop(box)).convert('L')
        bands.append(ImageStat.Stat(d).mean[0])
    c = Image.new('RGB', (1903 * 2 + 8, h), 'red')
    c.paste(pa, (0, 0)); c.paste(pr, (1911, 0))
    c.resize((c.width // 2, c.height // 2)).save(os.path.join(out, n + '.full.png'))
    worst = max(range(len(bands)), key=bands.__getitem__)
    print(f'{n:22} ref h={a.height:5} replica h={r.height:5} delta={r.height - a.height:+5}  '
          f'mean diff={sum(bands) / len(bands):5.2f}  worst band y={worst * BAND}-{worst * BAND + BAND} ({bands[worst]:.1f})')


server = ensure_server()
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1903, 'height': 915})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    for n in names:
        if FULL:
            run_full(page, n)
            continue
        route, ref = PAGES[n]
        errors.clear()
        page.goto('http://localhost:4173' + route, wait_until='networkidle')
        page.wait_for_timeout(300)
        rp = os.path.join(out, n + '.replica.png')
        page.screenshot(path=rp)
        kind, f = ref.split(':')
        refp = os.path.join(RAW, f + '.styles.offline.png') if kind == 'raw' else os.path.join(SHOTS, f + '.png')
        box = (0, 0, 1903, 915) if kind == 'raw' else (4, 114, 1907, 1029)
        a = Image.open(refp).convert('RGB').crop(box)
        a.save(os.path.join(out, n + '.ref.png'))
        r = Image.open(rp).convert('RGB')
        c = Image.new('RGB', (1903, 915 * 2 + 8), 'red')
        c.paste(a, (0, 0)); c.paste(r, (0, 923))
        c = c.resize((c.width // 2, c.height // 2))
        c.save(os.path.join(out, n + '.cmp.png'))
        print(n, 'errors:', errors[:3])
    b.close()
if server:
    subprocess.run(f'taskkill /F /T /PID {server.pid}', shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
