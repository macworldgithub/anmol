"""Copy Tripleseat's picklists (their items, prices, quantities and long descriptions) into EventDesk.

EventDesk's "Add from Menu" (event > Menu Selections) lists these items, as Tripleseat's does. Input is the
JSON list Tripleseat returns for GET /data/picklists?location_id=<id>&template_component_id=<id>, saved to a
local file (the venue's prices stay out of git). Each picklist becomes, or updates, a `picklist_category`
settings record with the same name:

    data.items = [{name, price (cents or null), quantity (or null), long_description (text), category}]

Records are matched by name (spaces tidied), so the food styles keep their ids. EventDesk-only picklists are
left alone. Run again whenever the picklists change in Tripleseat.

    python import_picklists.py picklists.json --mongo mongodb://127.0.0.1:27027 --db qa_e2e [--dry-run]
"""
import argparse
import html
import json
import re
from datetime import datetime, timezone

from pymongo import MongoClient

# Tripleseat line item categories of this venue -> what EventDesk calls them. Ids not listed become "other".
CATEGORIES = {42731: 'food', 42732: 'beverage', 42734: 'heading', 42735: 'service_reps', 42736: 'equipment',
              43931: 'misc'}


def tidy(s):
    return re.sub(r'\s+', ' ', (s or '').replace('\xa0', ' ')).strip()


def text_lines(h):
    """Rich text -> plain lines ('<p>1 QT</p><p>2 QT</p>' -> '1 QT\\n2 QT')."""
    if not h:
        return ''
    s = re.sub(r'(?i)<br\s*/?>|</p>|</div>|</li>', '\n', h)
    s = html.unescape(re.sub(r'<[^>]+>', '', s))
    return '\n'.join(x for x in (tidy(line) for line in s.split('\n')) if x)


def number(v):
    if v in (None, ''):
        return None
    f = float(v)
    return int(f) if f.is_integer() else f


def item(li):
    price = li.get('price')
    return {
        'name': tidy(li.get('reporting_description')) or tidy(text_lines(li.get('description'))),
        'price': None if price in (None, '') else round(float(price) * 100),
        'quantity': number(li.get('quantity')),
        'long_description': text_lines(li.get('long_description')),
        'category': CATEGORIES.get(li.get('line_item_category_id'), 'other'),
    }


def stamp():
    n = datetime.now(timezone.utc)
    return n.strftime('%Y-%m-%dT%H:%M:%S.') + f'{n.microsecond // 1000:03d}Z'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('file')
    ap.add_argument('--mongo', default='mongodb://127.0.0.1:27017')
    ap.add_argument('--db', required=True)
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    raw = json.load(open(a.file, encoding='utf-8'))
    picklists = raw.get('data', raw) if isinstance(raw, dict) else raw
    db = MongoClient(a.mongo)[a.db]
    recs = db.settings_records
    have = {tidy(r['name']).lower(): r for r in recs.find({'section': 'picklist_category', 'deleted_at': None})}
    top = max([r.get('position', 0) for r in have.values()] or [0])
    now = stamp()
    updated = created = 0
    for p in sorted(picklists, key=lambda x: x.get('position') or 0):
        name = tidy(p['name'])
        items = [i for i in (item(li) for li in sorted(p.get('line_items') or [], key=lambda x: x.get('position') or 0))
                 if i['name']]
        old = have.get(name.lower())
        if old:
            data = dict(old.get('data') or {})
            data.update(items=items, ts_id=p['id'])
            if not a.dry_run:
                recs.update_one({'_id': old['_id']}, {'$set': {'data': data, 'updated_at': now}})
            updated += 1
        else:
            top += 1
            if not a.dry_run:
                counter = db.counters.find_one_and_update({'_id': 'settings_records'}, {'$inc': {'seq': 1}},
                                                          upsert=True, return_document=True) or {}
                rid = counter['seq']
                recs.insert_one({'id': int(rid), 'section': 'picklist_category', 'name': name, 'position': top,
                                 'active': True, 'data': {'updated_at': now, 'items': items, 'ts_id': p['id']},
                                 'created_at': now, 'updated_at': now, 'created_by': None, 'updated_by': None,
                                 'deleted_at': None})
            created += 1
    total = sum(len(p.get('line_items') or []) for p in picklists)
    print(f'{"would update" if a.dry_run else "updated"} {updated}, {"would create" if a.dry_run else "created"} '
          f'{created} picklists ({total} items) in {a.db}')


if __name__ == '__main__':
    main()
