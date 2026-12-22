// Sign-up and list view the README way (file://), to confirm the manual steps.
const pw = require('playwright'), fs = require('fs'); fs.mkdirSync('out', { recursive: true });
(async () => {
  const ctx = await pw.chromium.launchPersistentContext('/tmp/prof', { channel: 'chrome', viewport: { width: 1280, height: 640 }, args: ['--allow-file-access-from-files'] });
  const p = ctx.pages()[0]; let n = 0; const s = async t => { console.log(n, t); await p.screenshot({ path: `out/manual-${n++}.png` }); };
  const skip = async () => { const b = p.locator('.introjs-skipbutton'); if (await b.count()) { await b.first().click(); await p.waitForTimeout(700); } };
  try {
    await p.goto('file://' + process.env.APP + '/index.html'); await p.waitForTimeout(3000); await skip(); await s('first screen');
    await p.click('#newuser-icon', { timeout: 5000 }); await p.waitForTimeout(800); await skip(); await p.fill('#namebox', 'Tester', { timeout: 5000 }); await s('name');
    await p.click('#next-btn', { timeout: 5000 }); await p.waitForTimeout(1000); await s('next');
    for (let i = 0; i < 3 && await p.locator('#next-btn').count(); i++) { await p.click('#next-btn', { timeout: 5000 }); await p.waitForTimeout(2500); await s('next'); }
    await skip(); await s('home'); await p.click('#view_list_button', { timeout: 5000 }); await p.waitForTimeout(1500); await skip(); await s('list');
    await p.locator('#searchfield input, input#searchfield').first().fill('xmas', { timeout: 5000 }); await p.waitForTimeout(1500); await s('search');
    await p.locator('[id="org.olpcfrance.XmasLights"]').first().click({ timeout: 5000 }); await p.waitForTimeout(6000); await s('activity'); console.log(p.url());
  } catch (e) { console.log('stopped:', e.message.split('\n')[0]); await s('stopped'); }
  await ctx.close();
})();
