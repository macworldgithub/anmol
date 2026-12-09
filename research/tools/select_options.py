"""Print label -> options for every visible <select> in saved pages. usage: python -I select_options.py files..."""
import sys, pathlib
from playwright.sync_api import sync_playwright
JS = r"""() => [...document.querySelectorAll('select')].filter(s=>s.getBoundingClientRect().width>0).map(s => {
  const id = s.id; const lab = (id && document.querySelector(`label[for="${id}"]`)) ;
  return [(lab ? lab.innerText : (s.getAttribute('aria-label')||s.name)).trim(), [...s.options].map(o=>o.text.trim())];
})"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={'width':1903,'height':915}, java_script_enabled=False).new_page()
    pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    for f in sys.argv[1:]:
        pg.goto(pathlib.Path(f).resolve().as_uri(), wait_until='domcontentloaded')
        print('##', pathlib.Path(f).stem)
        for lab, opts in pg.evaluate(JS):
            if 'Owner' in lab or len(opts) > 60: print(f'- {lab}: ({len(opts)} options, first: {opts[:3]})'); continue
            print(f'- {lab}: {opts}')
    b.close()
