"""Screenshot the replica and stack it under the reference for visual comparison.
usage: python -I compare.py <replica_url> <reference_png> <out_png> [--full]
Run the replica first: cd app && npm run preview -- --port 4173
"""
import sys
from PIL import Image
from playwright.sync_api import sync_playwright

url, ref, out = sys.argv[1:4]
full = '--full' in sys.argv
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1903, 'height': 915})
    page.goto(url, wait_until='networkidle')
    page.wait_for_timeout(500)
    page.screenshot(path=out + '.replica.png', full_page=full)
    b.close()

a = Image.open(ref).convert('RGB')
r = Image.open(out + '.replica.png').convert('RGB')
w = max(a.width, r.width)
canvas = Image.new('RGB', (w, a.height + r.height + 10), 'red')
canvas.paste(a, (0, 0))
canvas.paste(r, (0, a.height + 10))
canvas.save(out)
print('saved', out, 'reference on top, replica below')
