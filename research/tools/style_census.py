"""Open a saved page offline (JS off, network blocked) and dump design facts.
usage: python -I style_census.py <saved.html> <out.json> [width] [height]
"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright

html = pathlib.Path(sys.argv[1]).resolve()
out = pathlib.Path(sys.argv[2])
w = int(sys.argv[3]) if len(sys.argv) > 3 else 1903
h = int(sys.argv[4]) if len(sys.argv) > 4 else 915

JS = r"""
() => {
  const props = ['color','backgroundColor','fontFamily','fontSize','fontWeight','lineHeight',
    'letterSpacing','textTransform','borderTopWidth','borderTopColor','borderTopStyle','borderBottomColor','borderBottomWidth',
    'borderRadius','boxShadow','paddingTop','paddingRight','paddingBottom','paddingLeft','marginBottom','display','gap'];
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const pick = el => { const s = getComputedStyle(el); const o = {}; props.forEach(p => o[p] = s[p]);
    const r = el.getBoundingClientRect(); o.rect = [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]; return o; };
  const label = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
     (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0,4).join('.') : '');
  const census = {color:{}, bg:{}, font:{}, radius:{}, shadow:{}, border:{}};
  const inc = (m,k) => { if (k) m[k] = (m[k]||0) + 1; };
  const items = [];
  document.querySelectorAll('body *').forEach(el => {
    if (!vis(el)) return;
    const s = getComputedStyle(el);
    const ownText = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
    if (ownText) { inc(census.color, s.color); inc(census.font, `${s.fontSize}/${s.fontWeight}/${s.fontFamily.split(',')[0]}`); }
    if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') inc(census.bg, s.backgroundColor);
    if (s.borderRadius !== '0px') inc(census.radius, s.borderRadius);
    if (s.boxShadow !== 'none') inc(census.shadow, s.boxShadow);
    if (s.borderTopWidth !== '0px' && s.borderTopStyle !== 'none') inc(census.border, `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`);
    if (ownText && ownText.length < 60 && items.length < 400) items.push({el: label(el), text: ownText, ...pick(el)});
  });
  const sort = m => Object.entries(m).sort((a,b) => b[1]-a[1]).slice(0, 30);
  for (const k in census) census[k] = sort(census[k]);
  const landmarks = {};
  ['body','nav','header','#sidebar','.sidebar','.navbar','.main-nav','h1','h2','h3','.btn','.btn-primary','.panel','.card','table','th','td','input','.label','.badge']
    .forEach(sel => { const el = [...document.querySelectorAll(sel)].find(vis); if (el) landmarks[sel] = {el: label(el), ...pick(el)}; });
  return {title: document.title, census, landmarks, textItems: items};
}
"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': w, 'height': h}, java_script_enabled=False)
    page = ctx.new_page()
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') or 'assets2.3se.at' in r.request.url and r.request.resource_type in ('font','stylesheet','image') else r.abort())
    page.goto(html.as_uri(), wait_until='load')
    page.wait_for_timeout(800)
    data = page.evaluate(JS)
    out.write_text(json.dumps(data, indent=1))
    page.screenshot(path=str(out.with_suffix('.offline.png')))
    page.screenshot(path=str(out.with_suffix('.fullpage.png')), full_page=True)
    b.close()
print('ok', out)
