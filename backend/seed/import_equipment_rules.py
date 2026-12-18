"""Load the equipment count rules (research/raw/EQUIPMENT_CALCULATIONS.xlsx, as JSON) into EventDesk.

EventDesk counts every "(X)" on an Equipment line added from the menu (see backend/src/equipment.rs). The rules
come from the analysis of the past Tripleseat events. Input is the JSON file the analysis writes (it names the
venue's whole equipment list, so it stays out of git):

    {"steps": [0, 101, ...], "units": [{name, kind, t1, t2, t3 | guests_per, note}],
     "rows": [{list, row, ware, course, unit, pieces: [{text, kind, fixed | per_unit | per_guest + round | steps,
               learned, past, matched}]}]}

Each menu row becomes, or updates, an `equipment_row` settings record. Rows are matched by list, row and the
row's place among rows with the same list and name. Rows no longer in the file are switched off.
Station / server / table rules become `equipment_unit` records. Existing ones are left as they are unless
--replace-units is given, because staff may have tuned them.

    python import_equipment_rules.py equipment_rules.json --mongo mongodb://127.0.0.1:27027 --db qa_e2e [--dry-run]
"""
import argparse
import json
from collections import Counter
from datetime import datetime, timezone

from pymongo import MongoClient, ReturnDocument


def stamp():
    n = datetime.now(timezone.utc)
    return n.strftime('%Y-%m-%dT%H:%M:%S.') + f'{n.microsecond // 1000:03d}Z'


def new_id(db):
    c = db.counters.find_one_and_update({'_id': 'settings_records'}, {'$inc': {'seq': 1}}, upsert=True,
                                        return_document=ReturnDocument.AFTER)
    return int(c['seq'])


def record(db, section, name, pos, data, now):
    return {'id': new_id(db), 'section': section, 'name': name, 'position': pos, 'active': True, 'data': data,
            'created_at': now, 'updated_at': now, 'created_by': None, 'updated_by': None, 'deleted_at': None}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('file')
    ap.add_argument('--mongo', default='mongodb://127.0.0.1:27017')
    ap.add_argument('--db', required=True)
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--replace-units', action='store_true')
    a = ap.parse_args()
    src = json.load(open(a.file, encoding='utf-8'))
    db = MongoClient(a.mongo)[a.db]
    recs = db.settings_records
    now = stamp()

    # station / server / table rules, and the guest steps
    units = list(src['units']) + [{'name': 'Guest steps', 'kind': 'steps', 'steps': src['steps'],
                                   'note': 'guest ranges for the "guest steps" rules'}]
    have_u = {r['name'].lower(): r for r in recs.find({'section': 'equipment_unit', 'deleted_at': None})}
    u_new = u_upd = 0
    for pos, u in enumerate(units, start=1):
        old = have_u.get(u['name'].lower())
        if old is None:
            u_new += 1
            if not a.dry_run:
                recs.insert_one(record(db, 'equipment_unit', u['name'], pos, u, now))
        elif a.replace_units:
            u_upd += 1
            if not a.dry_run:
                recs.update_one({'_id': old['_id']}, {'$set': {'data': u, 'position': pos, 'updated_at': now}})

    # menu rows
    have = {}
    for r in recs.find({'section': 'equipment_row', 'deleted_at': None}):
        have[(r.get('data') or {}).get('key')] = r
    seen, n = set(), Counter()
    created = updated = 0
    for pos, row in enumerate(src['rows'], start=1):
        base = f"{row['list'].lower()}|{row['row'].lower()}"
        n[base] += 1
        key = f'{base}|{n[base]}'
        seen.add(key)
        data = dict(row, key=key)
        old = have.get(key)
        if old:
            updated += 1
            if not a.dry_run:
                recs.update_one({'_id': old['_id']}, {'$set': {'data': data, 'name': row['row'][:200], 'position': pos,
                                                               'active': True, 'updated_at': now}})
        else:
            created += 1
            if not a.dry_run:
                recs.insert_one(record(db, 'equipment_row', row['row'][:200], pos, data, now))
    off = [r for k, r in have.items() if k not in seen and r.get('active', True)]
    if not a.dry_run:
        for r in off:
            recs.update_one({'_id': r['_id']}, {'$set': {'active': False, 'updated_at': now}})
    pieces = sum(len(r['pieces']) for r in src['rows'])
    counted = sum(1 for r in src['rows'] for p in r['pieces'] if p.get('kind') not in (None, '', 'none'))
    verb = 'would ' if a.dry_run else ''
    print(f'{verb}create {created}, {verb}update {updated}, {verb}switch off {len(off)} equipment rows '
          f'({pieces} pieces with (X), {counted} with a rule); units: {verb}create {u_new}, {verb}update {u_upd} in {a.db}')


if __name__ == '__main__':
    main()
