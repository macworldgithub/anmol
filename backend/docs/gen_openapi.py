"""Builds docs/openapi.json from the axum route declarations in src/routes/*.rs.

    python docs/gen_openapi.py          write docs/openapi.json
    python docs/gen_openapi.py --check  exit 1 if the file is out of date (used in CI)

Paths and methods come straight from the source, so a route added in Rust shows up here on the next run.
Summaries come from SUMMARY below, or are derived from the path."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SUBJECTS = {'leads': 'Lead', 'bookings': 'Booking', 'events': 'Event', 'contacts': 'Contact', 'accounts': 'Account'}
LOOPS = {  # format!("/{path}/...") routes are registered for these record kinds
    'discussions': list(SUBJECTS), 'files': list(SUBJECTS), 'notes': list(SUBJECTS), 'tasks': list(SUBJECTS),
    'activities': list(SUBJECTS), 'payments': ['bookings', 'events'],
}
PUBLIC = {('post', '/session'), ('get', '/health'), ('post', '/lead_forms/{key}/submit'), ('get', '/openapi.json'), ('get', '/docs')}

SUMMARY = {
    ('get', '/health'): 'Liveness and database check',
    ('get', '/openapi.json'): 'This OpenAPI document', ('get', '/docs'): 'API reference page (HTML)',
    ('post', '/session'): 'Sign in (sets the ed_session cookie, returns the user and CSRF token)',
    ('get', '/session'): 'Current user and CSRF token',
    ('delete', '/session'): 'Sign out',
    ('get', '/profile'): 'My profile and preferences', ('put', '/profile'): 'Update my profile and preferences',
    ('put', '/profile/password'): 'Change my password',
    ('get', '/lookups'): 'Reference data for forms: users, rooms, picklists, custom fields, holidays',
    ('post', '/lead_forms/{key}/submit'): 'Public lead form submission (no sign-in)',
    ('get', '/draft_recovery'): 'Saved draft of a form (by key = page path)',
    ('put', '/draft_recovery'): 'Save what the user has typed into a form',
    ('delete', '/draft_recovery'): 'Discard a form draft',
    ('get', '/search'): 'Global search across records', ('get', '/recent_views'): 'Recently viewed records',
    ('get', '/data_popups/{kind}/{id}'): 'Hover card for a record',
    ('get', '/dashboard'): 'Dashboard aggregates', ('get', '/calendar'): 'Calendar events for a date range',
    ('get', '/notifications'): 'My notifications', ('post', '/notifications/mark_all_read'): 'Mark all notifications read',
    ('get', '/sidebar_filters'): 'Saved filter favourites for a page', ('post', '/sidebar_filters'): 'Save the current filters as a favourite',
    ('delete', '/sidebar_filters/{id}'): 'Delete a saved filter favourite',
    ('get', '/events/{id}/menu_selections'): 'Menu items selected for an event', ('post', '/events/{id}/menu_selections'): 'Add a menu item to an event',
    ('put', '/menu_selections/{id}'): 'Change quantity, price, notes, style, item guest count, made-on-site or packaging of a menu selection', ('delete', '/menu_selections/{id}'): 'Remove a menu selection',
    ('get', '/events/{id}/serviceware'): 'Serviceware for the event menu, with each (X) counted from the guest count and the count rules',
    ('get', '/serviceware/preview'): 'Try the count rules: serviceware for one food item in one style at a guest count',
    ('get', '/events/{id}/catering'): 'How much of each menu item to send (Excel amounts for the guest count), written as long descriptions',
    ('get', '/catering/preview'): 'Try the catering calculator: one food item in one style at a guest count',
    ('post', '/events/{id}/status'): 'Change an event status', ('get', '/events/{id}/conflicts'): 'Room conflicts for an event',
    ('post', '/leads/{id}/turn_down'): 'Turn a lead down', ('post', '/leads/{id}/restore'): 'Restore a turned-down or deleted lead',
    ('post', '/leads/{id}/convert'): 'Convert a lead to a contact, booking and event',
    ('get', '/reports/run/{report}'): 'Run a report', ('get', '/exports/{what}'): 'CSV export (leads, events, calendar)',
}

def routes():
    out = []
    for f in sorted((ROOT / 'src/routes').glob('*.rs')):
        src = f.read_text(encoding='utf-8')
        for m in re.finditer(r'\.route\(\s*(?:&format!\("([^"]+)"\)|"([^"]+)")\s*,(.*?)\)\s*(?=\.route|\.merge|\.fallback|;|\))', src, re.S):
            path = (m.group(1) or m.group(2)).replace('{{', '{').replace('}}', '}')
            methods = re.findall(r'\b(get|post|put|patch|delete)\(', m.group(3))
            out.append((f.stem, path, methods))
    return out

def summary(method, path):
    if (method, path) in SUMMARY: return SUMMARY[(method, path)]
    parts = [p for p in path.split('/') if p]
    noun = parts[-1] if not parts[-1].startswith('{') else parts[-2]
    one = noun.rstrip('s').replace('_', ' ')
    item = path.endswith('}')
    verb = {'get': 'Get' if item else 'List', 'post': 'Create' if not item else 'Run', 'put': 'Replace', 'patch': 'Update', 'delete': 'Delete'}[method]
    if parts[-1] in ('order',): return f'Reorder {parts[-2].replace("_", " ")}'
    if parts[-1] in ('copy', 'star', 'archive', 'share', 'complete', 'reopen', 'deactivate', 'retire', 'messages'):
        return {'copy': 'Copy', 'star': 'Star or unstar', 'archive': 'Archive', 'share': 'Share or unshare', 'complete': 'Complete',
                'reopen': 'Reopen', 'deactivate': 'Deactivate', 'retire': 'Retire', 'messages': 'Reply to'}[parts[-1]] + f' a {parts[-3].rstrip("s").replace("_", " ")}'
    return f'{verb} {one if item or method != "get" else noun.replace("_", " ")}'

def build():
    paths = {}
    for module, path, methods in routes():
        expanded = [path]
        m = re.match(r'^/\{path\}/\{id\}/(\w+)$', path)
        if m: expanded = [f'/{k}/{{id}}/{m.group(1)}' for k in LOOPS[m.group(1)]]
        for p in expanded:
            tag = p.split('/')[1] if not p.startswith('/settings') else 'settings'
            for meth in methods:
                params = [{'name': n, 'in': 'path', 'required': True, 'schema': {'type': 'integer' if n == 'id' else 'string'}} for n in re.findall(r'\{(\w+)\}', p)]
                op = {'tags': [tag], 'summary': summary(meth, p), 'operationId': f'{meth}_{re.sub(r"[^a-z0-9]+", "_", p.lower()).strip("_")}',
                      'responses': {'200': {'description': 'OK'}, '201': {'description': 'Created'}, '204': {'description': 'No content'},
                                    '401': {'$ref': '#/components/responses/Unauthorized'}, '403': {'$ref': '#/components/responses/Forbidden'},
                                    '404': {'$ref': '#/components/responses/NotFound'}, '422': {'$ref': '#/components/responses/Invalid'}}}
                if params: op['parameters'] = params
                if meth in ('post', 'put', 'patch'):
                    op['requestBody'] = {'required': meth != 'post' or not p.endswith(('/star', '/archive', '/share', '/complete', '/reopen', '/copy', '/mark_all_read', '/turn_down', '/restore', '/deactivate', '/retire')),
                                         'content': {'multipart/form-data' if p.endswith('/files') else 'application/json': {'schema': {'type': 'object'}}}}
                if (meth, p) in PUBLIC: op['security'] = []
                paths.setdefault('/api/v1' + p, {})[meth] = op
    return {
        'openapi': '3.1.0',
        'info': {'title': 'EventDesk API', 'version': '0.1.0',
                 'description': 'Back end of the EventDesk catering/events CRM. JSON over HTTPS; money in integer cents, dates YYYY-MM-DD, '
                                'times HH:MM (24h), timestamps RFC 3339. Sign in with POST /api/v1/session; send the returned csrf_token '
                                'as X-CSRF-Token on every non-GET request. Errors: {"error":{"code","message","fields"}}.'},
        'servers': [{'url': '/'}],
        'security': [{'session': [], 'csrf': []}],
        'components': {
            'securitySchemes': {'session': {'type': 'apiKey', 'in': 'cookie', 'name': 'ed_session'},
                                'csrf': {'type': 'apiKey', 'in': 'header', 'name': 'X-CSRF-Token'}},
            'schemas': {'Error': {'type': 'object', 'properties': {'error': {'type': 'object', 'properties': {
                'code': {'type': 'string'}, 'message': {'type': 'string'}, 'fields': {'type': 'object', 'additionalProperties': {'type': 'string'}}}}}}},
            'responses': {k: {'description': d, 'content': {'application/json': {'schema': {'$ref': '#/components/schemas/Error'}}}} for k, d in
                          [('Unauthorized', 'Not signed in'), ('Forbidden', 'Not allowed for this role, or CSRF token missing'),
                           ('NotFound', 'No such record'), ('Invalid', 'Validation failed; `fields` names each bad field')]},
        },
        'paths': dict(sorted(paths.items())),
    }

if __name__ == '__main__':
    out = ROOT / 'docs/openapi.json'
    text = json.dumps(build(), indent=1) + '\n'
    if '--check' in sys.argv:
        ok = out.exists() and out.read_text(encoding='utf-8') == text
        print('openapi.json is up to date' if ok else 'openapi.json is out of date: run python docs/gen_openapi.py'); sys.exit(0 if ok else 1)
    out.write_text(text, encoding='utf-8')
    spec = json.loads(text); n = sum(len(v) for v in spec['paths'].values())
    print(f'{len(spec["paths"])} paths, {n} operations -> {out}')
