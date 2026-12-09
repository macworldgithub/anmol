"""Screenshot every replica route and stack it under its reference (half size) for review.
usage: python -I compare_all.py <out_dir> [name ...]   (preview server on :4173)
"""
import sys, os
from PIL import Image
from playwright.sync_api import sync_playwright

RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw')
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'screenshots')
PAGES = {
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

out = sys.argv[1]
names = sys.argv[2:] or list(PAGES)
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1903, 'height': 915})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    for n in names:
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
        r = Image.open(rp).convert('RGB')
        c = Image.new('RGB', (1903, 915 * 2 + 8), 'red')
        c.paste(a, (0, 0)); c.paste(r, (0, 923))
        c = c.resize((c.width // 2, c.height // 2))
        c.save(os.path.join(out, n + '.cmp.png'))
        print(n, 'errors:', errors[:3])
    b.close()
