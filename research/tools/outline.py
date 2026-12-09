"""Compact structural outline of saved pages (main content only, sidebar/topbar excluded).
usage: python -I outline.py <out.md> <file1> <file2> ...
"""
import sys, pathlib
from playwright.sync_api import sync_playwright

JS = r"""
() => {
  const root = document.querySelector('#page-wrapper, .rs26-main, main, #content') || document.body;
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const t = el => (el.innerText || el.value || el.placeholder || el.getAttribute('aria-label') || '').replace(/\s+/g,' ').trim().slice(0,70);
  const skip = el => el.closest('#sidebar-nav, nav.rs26-sidebar, header.rs26-topbar');
  const out = [];
  const add = (kind, el, extra='') => { if (skip(el)) return; const x = t(el); if (x || extra) out.push(`${kind}: ${x}${extra}`); };
  const seen = new Set();
  root.querySelectorAll('h1,h2,h3,h4,h5,.nav-tabs a,.btn,button,label,th,.k-grid-header th,input,select,textarea,.dropdown-menu a,.panel-title,.ibox-title,dt').forEach(el => {
    const tag = el.tagName.toLowerCase();
    let kind = tag;
    if (el.closest('.nav-tabs')) kind = 'tab';
    else if (el.closest('.dropdown-menu')) kind = 'menu-item';
    else if (el.classList.contains('btn') || tag === 'button') kind = 'button';
    else if (tag === 'th') kind = 'col';
    else if (['input','select','textarea'].includes(tag)) kind = `field(${el.type||tag})`;
    const hidden = !vis(el);
    if (hidden && !['menu-item'].includes(kind)) return;
    const key = kind + '|' + t(el);
    if (seen.has(key)) return; seen.add(key);
    add(kind, el);
  });
  return out.slice(0, 220);
}
"""

out = pathlib.Path(sys.argv[1])
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1903, 'height': 915}, java_script_enabled=False)
    page = ctx.new_page()
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    parts = []
    for f in sys.argv[2:]:
        page.goto(pathlib.Path(f).resolve().as_uri(), wait_until='load')
        lines = page.evaluate(JS)
        parts.append(f"## {pathlib.Path(f).stem}  ({page.title()})\n" + "\n".join("- " + l for l in lines))
    out.write_text("\n\n".join(parts), encoding='utf-8')
    b.close()
print('ok')
