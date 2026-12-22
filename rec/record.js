// Records one activity in a real browser window with real X11 mouse/keyboard events (xdotool).
// Nothing is added to the page: captions and click rings are drawn afterwards by ffmpeg.
// The page is only read (positions, order, alignment). Captions about results come from those readings.
const pw = require('playwright'), fs = require('fs'), { execFileSync, spawn, execSync } = require('child_process');
const { BROWSER: B, CASE: C, STATE: S, REFNAME } = process.env, O = 'http://localhost:8080', OUT = `out/${C}-${S}-${B}`;
fs.mkdirSync('out', { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(`[${C}-${S}/${B}]`, ...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)));
const xd = (...a) => execFileSync('xdotool', a.map(String));
const ev = []; const cap = t => { ev.push({ t: Date.now(), cap: t }); log('CAPTION', t.replace(/\n/g, ' / ')); };
let cur = [640, 500], page;
const toScreen = async (x, y) => { const o = await page.evaluate(() => window.mozInnerScreenX !== undefined ? [mozInnerScreenX, mozInnerScreenY] : [screenX + (outerWidth - innerWidth) / 2, screenY + outerHeight - innerHeight]); return [Math.round(x + o[0]), Math.round(y + o[1])]; };
const glide = async (tx, ty, ms = 700) => { const [sx, sy] = cur, n = Math.max(6, Math.round(ms / 25)), a = []; for (let i = 1; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); a.push('mousemove', Math.round(sx + (tx - sx) * e), Math.round(sy + (ty - sy) * e), 'sleep', '0.02'); } xd(...a); cur = [tx, ty]; };
const mark = () => ev.push({ t: Date.now(), click: [...cur] });
const at = async (x, y, ms) => { const p = await toScreen(x, y); await glide(p[0], p[1], ms); };
const press = async () => { mark(); xd('mousedown', 1); await sleep(260); xd('mouseup', 1); };
const mid = async sel => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const clickSel = async (sel, hover = 350) => { await at(...await mid(sel)); await sleep(hover); await press(); };

async function write() {
  const st = () => page.evaluate(() => { const el = document.querySelector('.ql-editor p'), L = {}; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; for (let i = 0; i < n.length; i++) { if (n.data[i] === ' ') continue; const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(), k = Math.round(b.top); L[k] = L[k] || [1e9, 0]; L[k][0] = Math.min(L[k][0], b.left); L[k][1] = Math.max(L[k][1], b.right); } } return { cls: el.className, align: getComputedStyle(el).textAlign, lines: Object.values(L).map(a => a.map(Math.round)) }; });
  const spread = (s, k) => { const v = s.lines.slice(0, -1).map(l => l[k]); return Math.max(...v) - Math.min(...v); };
  const describe = s => s.align === 'justify' && spread(s, 1) <= 2 ? 'the lines are stretched to both margins (full justification)' : s.align === 'left' && spread(s, 0) <= 2 && spread(s, 1) > 20 ? 'the paragraph is back on the left, with normal word spacing' : `text-align is ${s.align}`;
  cap('Open Write'); await sleep(2500);
  cap('Replace the welcome text with a long paragraph');
  const eb = await page.locator('.ql-editor').boundingBox(); await at(eb.x + 700, eb.y + 60); await sleep(300); await press(); await sleep(400);
  xd('key', 'ctrl+a'); await sleep(500); xd('key', 'BackSpace'); await sleep(500);
  xd('type', '--delay', '14', 'Yesterday afternoon the schoolchildren collected extraordinary butterflies near the riverside, photographed them carefully, and wrote enthusiastic descriptions for their classmates. ' + 'Yesterday afternoon the schoolchildren collected extraordinary butterflies near the riverside, photographed them carefully, and wrote enthusiastic descriptions for their classmates. '.repeat(2).trim());
  await sleep(700); let s = await st(); log('typed', s);
  cap('A new paragraph is left aligned: the right edge is uneven'); await sleep(3500);
  cap('Open the paragraph palette, click "Justify Center"');
  await clickSel('#paragraph'); await sleep(900); await clickSel('[id="13"]', 1500); await sleep(500); s = await st(); log('center', s);
  if (s.align !== 'center') throw new Error('SETUP: not centered');
  await at(640, 420); cap('The paragraph is centered'); await sleep(2500);
  cap('Open the palette again, click "Justify Left"');
  await clickSel('#paragraph'); await sleep(900); await clickSel('[id="11"]', 1800); await sleep(500); s = await st(); log('left', s);
  await at(640, 420); cap(`After "Justify Left": ${describe(s)}\nMeasured in the page: text-align = ${s.align}`); await sleep(6500);
  log('RESULT', s.align);
}

async function xmas() {
  const N = { 3: 'red', 64: 'yellow', 94: 'green', 124: 'blue' };
  const icons = z => page.evaluate(z => { const zb = document.getElementById(z).getBoundingClientRect(); return [...document.querySelectorAll(`#${z} .padded-icon`)].map(e => { const b = e.getBoundingClientRect(); return { id: e.id, c: +(e.querySelector('svg').getAttribute('class') || '').replace('xo-color', ''), x: b.x + b.width / 2, y: b.y + b.height / 2, dir: b.y + b.height / 2 < zb.top + 15 ? 4 : b.y + b.height / 2 > Math.min(zb.bottom, innerHeight) - 18 ? 5 : 0 }; }); }, z);
  const pat = () => icons('drop-colors-zone'); const order = async () => (await pat()).map(i => N[i.c] || i.c).join(', ');
  const drag = async (a, b) => { await at(a.x, a.y, 600); await sleep(200); mark(); xd('mousedown', 1); await sleep(120); await at(b.x, b.y, 900); await sleep(150); mark(); xd('mouseup', 1); await sleep(350); };
  cap('Open Xmas Lights'); await sleep(3000);
  cap('Click the settings button to open the pattern editor'); await clickSel('#settings-button', 600); await sleep(1500);
  cap('Clear the color pattern'); await clickSel('#delete-colors-button', 500); await sleep(900);
  cap('Drag 4 colors into the pattern: red, yellow, green, blue');
  const z = await page.locator('#drop-colors-zone').boundingBox(), free = { x: z.x + z.width * 0.6, y: z.y + z.height * 0.65 };
  for (const c of [3, 64, 94, 124]) {
    const find = async () => (await icons('drag-colors-zone')).find(q => q.c === c);
    let i = await find();
    if (i.dir) { const d = await page.locator('#drag-colors-zone').boundingBox(); await at(d.x + d.width / 2, d.y + d.height / 2, 500); }
    for (let k = 0; i.dir && k < 12; k++) { xd('click', i.dir); await sleep(500); i = await find(); }
    if (i.dir) throw new Error('SETUP: color not visible ' + c);
    await drag(i, free);
  }
  const o0 = await order(); log('built', o0); if (o0 !== 'red, yellow, green, blue') throw new Error('SETUP: pattern is ' + o0);
  await at(free.x, free.y, 400); cap(`Pattern order: ${o0}`); await sleep(3500);
  let prev = o0; const seen = [o0];
  for (const n of [1, 2]) {
    const i = (await pat())[0]; await at(i.x, i.y, 900); cap(`${n === 1 ? 'Click' : 'Click again on'} the first light (${N[i.c]}). No drag, the mouse does not move`); await sleep(1800); await press(); await sleep(500);
    const o = await order(); log(`click ${n} on ${N[i.c]}:`, prev, '>', o); seen.push(o); await sleep(700);
    cap(`${o === prev ? 'The order did not change' : 'The light moved. New order'}: ${o}\nBefore the click: ${prev}`); await sleep(4000); prev = o;
  }
  { const p = await pat(); cap(`For comparison, a real drag: ${N[p[0].c]} onto ${N[p[2].c]}`); await sleep(1200); await drag(p[0], p[2]); const o = await order(); log('drag:', prev, '>', o); await at(free.x, free.y, 500); cap(`${o === prev ? 'Dragging did not change the order' : 'Dragging changes the order'}: ${o}\nBefore the drag: ${prev}`); await sleep(4500); }
  log('RESULT', seen[1] === seen[0] ? 'click keeps order' : 'click changes order');
}

(async () => {
  const act = C === 'write' ? { id: 'org.sugarlabs.Write', name: 'Write', directory: 'activities/Write.activity' } : { id: 'org.olpcfrance.XmasLights', name: 'Xmas Lights', directory: 'activities/XmasLights.activity' };
  const o = { headless: false, viewport: null, env: { ...process.env } };
  const ctx = await pw[B].launchPersistentContext('/tmp/p' + Date.now(), B === 'chromium' ? { ...o, channel: 'chrome', chromiumSandbox: true, ignoreDefaultArgs: ['--enable-automation'], args: ['--window-size=1280,720', '--window-position=0,0'] } : { ...o, args: ['-width', '1280', '-height', '720'] });
  const ver = ctx.browser() ? ctx.browser().version() : ''; page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', e => log('pageerror', e.message));
  await page.goto(O + '/icons/');
  await page.evaluate(a => localStorage.setItem('sugar_settings', JSON.stringify({ name: 'Tester', color: 22, colorvalue: { stroke: '#FF2B34', fill: '#005FE4' }, language: 'en', activities: [a] })), act);
  const ua = await page.evaluate(() => navigator.userAgent); log(ua, ver);
  const url = `${O}/${act.directory}/index.html?aid=check-1&a=${act.id}&n=${encodeURIComponent(act.name)}`;
  await page.goto(url); await sleep(6000); xd('mousemove', ...cur);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'info', '-nostats', '-f', 'x11grab', '-draw_mouse', '1', '-framerate', '25', '-video_size', '1280x720', '-i', process.env.DISPLAY, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', OUT + '-raw.mkv'], { stdio: ['pipe', 'inherit', 'pipe'] });
  let fflog = ''; ff.stderr.on('data', d => { fflog += d; });
  await sleep(1500); let err;
  try { await (C === 'write' ? write() : xmas()); } catch (e) { err = e; console.error(e); }
  const end = Date.now(); await new Promise(r => { ff.on('close', r); ff.stdin.write('q'); });
  await ctx.close();
  const dur = +execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 ${OUT}-raw.mkv`).toString(); // x11grab stamps frames with the wall clock and prints the first stamp, so rings and captions line up exactly
  const sm = fflog.match(/Input #0, x11grab[\s\S]*?start: ([\d.]+)/); if (!sm) throw new Error('no start time\n' + fflog);
  const t0 = +sm[1] * 1000; log('capture start vs old estimate, ms:', Math.round(t0 - (end - dur * 1000)));
  // ---- captions + click rings as ASS, drawn on an 80px band under the window
  const ts = ms => { ms = Math.max(0, ms); const cs = Math.round(ms / 10), p = n => String(n).padStart(2, '0'); return `${Math.floor(cs / 360000)}:${p(Math.floor(cs / 6000) % 60)}:${p(Math.floor(cs / 100) % 60)}.${p(cs % 100)}`; };
  const m = ua.match(/(Chrome|Firefox)\/(\d+)/), foot = `Sugarizer ${REFNAME}  |  ${m[1]} ${m[2]}`;
  const caps = ev.filter(e => e.cap); const lines = [];
  caps.forEach((c, i) => { const a = i ? c.t - t0 : 0, b = i + 1 < caps.length ? caps[i + 1].t - t0 : dur * 1000; const [h, sub] = c.cap.split('\n'); lines.push(`Dialogue: 0,${ts(a)},${ts(b)},Cap,,0,0,0,,{\\pos(20,744)}${h}`); if (sub) lines.push(`Dialogue: 0,${ts(a)},${ts(b)},Sub,,0,0,0,,{\\pos(20,780)}${sub}`); });
  lines.push(`Dialogue: 0,${ts(0)},${ts(dur * 1000)},Foot,,0,0,0,,{\\pos(1262,782)}${foot}`);
  const ring = r => { const k = Math.round(r * .5523); return `m 0 ${-r} b ${k} ${-r} ${r} ${-k} ${r} 0 b ${r} ${k} ${k} ${r} 0 ${r} b ${-k} ${r} ${-r} ${k} ${-r} 0 b ${-r} ${-k} ${-k} ${-r} 0 ${-r}`; };
  ev.filter(e => e.click).forEach(e => { const a = e.t - t0; lines.push(`Dialogue: 1,${ts(a)},${ts(a + 600)},Ring,,0,0,0,,{\\an7\\pos(${e.click[0]},${e.click[1]})\\fad(0,250)\\p1}${ring(26)}`); });
  fs.writeFileSync(OUT + '.ass', `[Script Info]\nScriptType: v4.00+\nPlayResX: 1280\nPlayResY: 800\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Cap,DejaVu Sans,27,&H00FFFFFF,&H0,&H0,&H0,-1,0,0,0,100,100,0,0,1,0,0,4,0,0,0,1\nStyle: Sub,DejaVu Sans,20,&H0066E0FF,&H0,&H0,&H0,0,0,0,0,100,100,0,0,1,0,0,4,0,0,0,1\nStyle: Foot,DejaVu Sans,15,&H00B0B0B0,&H0,&H0,&H0,0,0,0,0,100,100,0,0,1,0,0,6,0,0,0,1\nStyle: Ring,DejaVu Sans,20,&HFF000000,&H0,&H000090FF,&H0,0,0,0,0,100,100,0,0,1,5,0,7,0,0,0,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${lines.join('\n')}\n`);
  execSync(`ffmpeg -y -loglevel error -i ${OUT}-raw.mkv -vf "pad=1280:800:0:0:color=0x202020,ass=${OUT}.ass,format=yuv420p" -c:v libx264 -profile:v high -level 4.0 -preset slow -crf 20 -movflags +faststart -an ${OUT}.mp4`, { stdio: 'inherit' });
  // stills from the final mp4, one near the end of each caption
  caps.forEach((c, i) => { const b = (i + 1 < caps.length ? caps[i + 1].t - t0 : dur * 1000) / 1000 - 0.25; execSync(`ffmpeg -y -loglevel error -ss ${b.toFixed(2)} -i ${OUT}.mp4 -frames:v 1 ${OUT}-f${String(i).padStart(2, '0')}.png`); });
  ev.filter(e => e.click).forEach((e, i) => [-0.1, 0.12, 0.6].forEach((d, k) => { const t = (e.t - t0) / 1000 + d; execSync(`ffmpeg -y -loglevel error -ss ${t.toFixed(2)} -i ${OUT}.mp4 -frames:v 1 -vf scale=640:-2 ${OUT}-click${String(i).padStart(2, '0')}-${k}.png`); }));
  fs.unlinkSync(OUT + '-raw.mkv');
  log(execSync(`ffprobe -v error -show_entries stream=codec_name,pix_fmt,width,height:format=duration,size -of compact ${OUT}.mp4`).toString());
  if (err) process.exit(2);
})().catch(e => { console.error(e); process.exit(3); });
