"""usage: python -I shoot.py outdir path1 path2 ... (screenshots localhost:5173 pages, full page)"""
import sys, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1903, 'height': 915})
    for path in sys.argv[2:]:
        pg.goto('http://localhost:5173' + path, wait_until='networkidle'); pg.wait_for_timeout(400)
        name = path.strip('/').replace('/', '_').replace('#', '_').replace('?', '_') or 'home'
        pg.screenshot(path=str(out / f'{name}.png'), full_page=True); print(name)
    b.close()
