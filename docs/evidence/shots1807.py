import json, os
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8787/"
OUT = "/tmp/chk1807/docs/evidence/shots"
os.makedirs(OUT, exist_ok=True)
WIDTHS = [375, 390, 414]
STEPS = ["entry", "consent", "apply", "policy", "station", "booking", "result"]
rows, font_rows = [], []

with sync_playwright() as p:
    b = p.chromium.connect_over_cdp("http://127.0.0.1:9222")
    ctx = b.contexts[0]
    for w in WIDTHS:
        pg = ctx.new_page()
        pg.set_viewport_size({"width": w, "height": 900})
        for s in STEPS:
            pg.goto(f"{BASE}?demo=1&s={s}", wait_until="load")
            pg.wait_for_timeout(300)
            m = pg.evaluate("""() => ({
                sw: document.documentElement.scrollWidth,
                cw: document.documentElement.clientWidth,
                title: document.title,
                ai: (document.body.innerText.match(/AI/g) || []).length,
                overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                wide: [...document.querySelectorAll('body *')]
                    .filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
                    .slice(0, 4).map(e => e.tagName + '.' + (e.className || ''))
            })""")
            pg.screenshot(path=f"{OUT}/{w}-{s}.png", full_page=True)
            rows.append({"width": w, "step": s, **m})
        for s in ["entry", "apply", "result"]:
            pg.goto(f"{BASE}?demo=1&s={s}", wait_until="load")
            pg.add_style_tag(content="html{font-size:150% !important}")
            pg.wait_for_timeout(300)
            m = pg.evaluate("""() => ({
                fs: getComputedStyle(document.documentElement).fontSize,
                sw: document.documentElement.scrollWidth,
                cw: document.documentElement.clientWidth,
                overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                wide: [...document.querySelectorAll('body *')]
                    .filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
                    .slice(0, 4).map(e => e.tagName + '.' + (e.className || ''))
            })""")
            pg.screenshot(path=f"{OUT}/{w}-{s}-font150.png", full_page=True)
            font_rows.append({"width": w, "step": s, **m})
        pg.close()
print(json.dumps({"widths": rows, "font150": font_rows}, ensure_ascii=False))
