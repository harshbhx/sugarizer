// Logs and stills only: what really happens, per browser. Nothing is added to the page.
const pw = require('playwright'); const fs = require('fs');
const B = process.env.BROWSER, L = process.env.LABEL, O = 'http://localhost:8080';
fs.mkdirSync('out', { recursive: true });
const log = (...a) => console.log(`[${L}/${B}]`, ...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)));
const LONG = 'Yesterday afternoon the schoolchildren collected extraordinary butterflies near the riverside, photographed them carefully, and wrote enthusiastic descriptions for their classmates. '.repeat(4).trim();
(async () => {
  const browser = await pw[B].launch(B === 'chromium' ? { channel: 'chrome' } : {});
  log('version', browser.version());
  const seed = async (opts, act) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 640 }, ...opts });
    const page = await ctx.newPage();
    page.on('pageerror', e => log('pageerror', e.message));
    await page.goto(O + '/icons/');
    await page.evaluate(a => localStorage.setItem('sugar_settings', JSON.stringify({ name: 'Tester', color: 22, colorvalue: { stroke: '#FF2B34', fill: '#005FE4' }, language: 'en', activities: [a] })), act);
    await page.goto(`${O}/${act.directory}/index.html?aid=check-1&a=${act.id}&n=${encodeURIComponent(act.name)}`);
    await page.waitForTimeout(5000);
    return page;
  };
  const shot = (p, n) => p.screenshot({ path: `out/${L}-${B}-${n}.png` });
  // ---- Write
  const W = { id: 'org.sugarlabs.Write', name: 'Write', directory: 'activities/Write.activity' };
  for (const [kind, text] of [['wrapped', LONG], ['oneline', 'A short line.']]) {
    const p = await seed({}, W);
    if (kind === 'wrapped') await shot(p, 'write-0-open');
    await p.click('.ql-editor'); await p.keyboard.press('Control+A'); await p.keyboard.press('Delete');
    await p.keyboard.type(text);
    const st = () => p.evaluate(() => {
      const el = document.querySelector('.ql-editor p'), cs = getComputedStyle(el), ed = el.getBoundingClientRect();
      const lines = {};
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = w.currentNode; for (let i = 0; i < n.length; i++) { if (n.data[i] === ' ') continue; const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); const k = Math.round(b.top); lines[k] = lines[k] || [1e9, 0]; lines[k][0] = Math.min(lines[k][0], b.left); lines[k][1] = Math.max(lines[k][1], b.right); } }
      return { cls: el.className, align: cs.textAlign, ws: cs.whiteSpace, box: [Math.round(ed.left), Math.round(ed.right)], lines: Object.values(lines).map(a => a.map(Math.round)) };
    });
    const step = async (id, name) => { await p.click('#paragraph'); await p.waitForTimeout(400); if (id === 13 && kind === 'wrapped') await shot(p, 'write-palette'); log('button title', await p.getAttribute(`[id="${id}"]`, 'title')); await p.click(`[id="${id}"]`); await p.waitForTimeout(400); log('WRITE', kind, name, await st()); await shot(p, `write-${kind}-${name}`); };
    log('WRITE', kind, 'typed', await st()); await shot(p, `write-${kind}-typed`);
    await step(13, 'center'); await step(11, 'left'); await step(12, 'right'); await step(11, 'left2');
    await p.context().close();
  }
  // ---- XmasLights
  const X = { id: 'org.olpcfrance.XmasLights', name: 'Xmas Lights', directory: 'activities/XmasLights.activity' };
  const mk = async (opts) => {
    const p = await seed(opts || {}, X);
    await p.waitForFunction(() => window.app && app.activitiesIcons && app.activitiesIcons.color);
    if (!opts) await shot(p, 'xmas-0-grid');
    await p.click('#settings-button'); await p.waitForTimeout(800);
    if (!opts) await shot(p, 'xmas-1-editor');
    await p.click('#delete-colors-button'); await p.waitForTimeout(300);
    return p;
  };
  const icons = (p, z) => p.evaluate(z => { const zb = document.getElementById(z).getBoundingClientRect(); return [...document.querySelectorAll(`#${z} .padded-icon`)].map(e => { const b = e.getBoundingClientRect(); const s = e.querySelector('svg'); const cs = [...s.querySelectorAll('*')].map(n => getComputedStyle(n)).filter(c => c.fill !== 'none'); return { id: e.id, x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), vis: b.bottom < Math.min(zb.bottom, innerHeight), cls: s.getAttribute('class'), fill: cs.length ? cs[cs.length - 1].fill : '', stroke: cs.length ? cs[cs.length - 1].stroke : '' }; }); }, z);
  const order = async p => p.evaluate(() => [...document.querySelectorAll('#drop-colors-zone .padded-icon')].map(e => e.id));
  const drag = async (p, a, b) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(250); };
  const build = async (p, n) => { const pal = (await icons(p, 'drag-colors-zone')).filter(i => i.vis); if (n === 4 && !build.done) { build.done = 1; log('visible palette', pal.map(i => [i.fill, i.stroke, i.cls].join('|'))); } const z = await p.locator('#drop-colors-zone').boundingBox(); for (let i = 0; i < n; i++) await drag(p, pal[1 + i * 3], { x: z.x + z.width - 30, y: z.y + z.height - 15 }); };
  const name = (base, o) => o.map(i => 'ABCDEF'[base.indexOf(i)]).join('');
  for (const n of [1, 2, 3, 4]) for (let k = 0; k < n; k++) {
    const p = await mk(k || n !== 4 ? {} : undefined); await build(p, n); const base = await order(p); if (base.length !== n) log('SETUP wrong length', base.length);
    const seq = [name(base, base)];
    for (let c = 0; c < 4; c++) { const i = (await icons(p, 'drop-colors-zone'))[k]; await p.mouse.move(i.x, i.y); await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(200); seq.push(name(base, await order(p))); if (n === 4 && k === 0 && c < 2) await shot(p, 'xmas-2-click' + c); }
    log(`XMAS n=${n} click position ${k + 1}, 0px:`, seq.join(' > '));
    await p.context().close();
  }
  for (const j of [1, 3, 8]) { const p = await mk({}); await build(p, 4); const base = await order(p); const i = (await icons(p, 'drop-colors-zone'))[0]; await drag(p, i, { x: i.x + j, y: i.y + j }); log(`XMAS jitter ${j}px:`, name(base, base), '>', name(base, await order(p))); await p.context().close(); }
  { const p = await mk({}); await build(p, 4); const base = await order(p); const i = await icons(p, 'drop-colors-zone'); await drag(p, i[0], i[2]); log('XMAS real drag 1st onto 3rd:', name(base, base), '>', name(base, await order(p))); await p.context().close(); }
  if (B === 'chromium') { const p = await mk({ hasTouch: true }); await build(p, 4); const base = await order(p); const i = (await icons(p, 'drop-colors-zone'))[0]; await p.touchscreen.tap(i.x, i.y); await p.waitForTimeout(600); log('XMAS emulated touch tap on 1st:', name(base, base), '>', name(base, await order(p))); }
  await browser.close();
  // ---- the README way (file://), sign-up and list view, to check manual steps
  if (B === 'chromium' && L === 'dev') {
    const ctx = await pw.chromium.launchPersistentContext('/tmp/prof', { channel: 'chrome', viewport: { width: 1280, height: 640 }, args: ['--allow-file-access-from-files'] });
    const p = ctx.pages()[0]; let n = 0; const s = () => p.screenshot({ path: `out/manual-${n++}.png` });
    await p.goto('file://' + process.env.APP + '/index.html'); await p.waitForTimeout(3000); await s();
    try {
      await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      await p.click('#newuser-icon'); await p.waitForTimeout(800); await s();
      await p.fill('#namebox', 'Tester'); await p.click('#next-btn'); await p.waitForTimeout(800); await s();
      await p.click('#next-btn'); await p.waitForTimeout(4000); await s();
      await p.keyboard.press('Escape'); await p.waitForTimeout(800); await s();
      log('ids', await p.evaluate(() => [...document.querySelectorAll('[id]')].map(e => e.id).filter(i => /search|view|list|Write|Xmas/i.test(i))));
      await p.fill('input[type=text]', 'xmas'); await p.waitForTimeout(1500); await s();
    } catch (e) { log('manual path stopped:', e.message.split('\n')[0]); await s(); }
    await ctx.close();
  }
})().catch(e => { console.error(e); process.exit(3); });
