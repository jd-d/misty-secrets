import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const DIST = path.resolve('dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8'
};

function startStaticServer() {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      const filePath = path.resolve(DIST, '.' + rel);
      if (!filePath.startsWith(DIST + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function launchBrowser() {
  const candidates = [{ channel: 'chrome' }, { channel: 'msedge' }, {}];
  let lastError;
  for (const opts of candidates) {
    try {
      return await chromium.launch({ headless: true, ...opts });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

const { server, baseUrl } = await startStaticServer();
let browser;

try {
  browser = await launchBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const httpErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.url().startsWith(baseUrl) && res.status() >= 400) {
      httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. Desktop initial load & ES module health
  await page.goto(baseUrl + '/', { waitUntil: 'networkidle' });
  const mistyReady = await page.evaluate(() => typeof window.Misty?.calculate === 'function' && window.Misty.parts.length > 0);
  assert.equal(mistyReady, true, 'window.Misty should be initialized');

  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(desktopOverflow, false, 'desktop page should not overflow horizontally');

  // Verify numeric inputs are wide enough and not clipping
  const inputWidths = await page.evaluate(() =>
    [...document.querySelectorAll('.ingredient-amounts input[type="number"]')].map((el) => el.getBoundingClientRect().width)
  );
  assert.ok(inputWidths.length >= 2 && inputWidths.every((w) => w >= 80), `expected numeric inputs >= 80px, got ${inputWidths}`);

  // Verify no redundant "g in recipe" note at default 0.001 g precision
  const redundantNotes = await page.locator('#weighing .scale-note').count();
  assert.equal(redundantNotes, 0, 'no redundant scale-note should appear at 0.001 g precision');

  // 2. Weight explainer stays open when nudging a slider
  await page.locator('.weight-explainer summary').click();
  assert.equal(await page.locator('.weight-explainer').evaluate((el) => el.open), true);
  await page.locator('[data-range="0"]').fill('48');
  await page.locator('[data-range="0"]').dispatchEvent('input');
  assert.equal(
    await page.locator('.weight-explainer').evaluate((el) => el.open),
    true,
    'weight-explainer should stay open after slider update'
  );

  // 3. Flavour Profile pin + target summary + apply
  await page.locator('#profileSummary').click();
  await page.locator('[data-profile-pin="cassis"]').check();
  await page.locator('#profile-sweet').fill('75');
  await page.locator('#profile-sweet').dispatchEvent('input');
  await page.waitForSelector('#applyProfile');
  const planSummary = await page.locator('#profilePlan .micro').first().textContent();
  assert.ok(/Sweetness \d+ → \d+/.test(planSummary), `unexpected Flavour Profile summary: ${planSummary}`);
  await page.locator('#applyProfile').click();

  // 4. Compare mixes 4 bottles
  await page.locator('#benchEdit').click();
  assert.equal(await page.locator('#benchCards .bench-card').count(), 4, 'Compare mixes should render 4 bottles');
  await page.locator('#benchEdit').click(); // discard preview

  // 5. Round to my scale modal: no fake identical X -> X g rows
  await page.locator('#roundToScale').click();
  await page.waitForSelector('[data-round-apply="0"]');
  const roundReadouts = await page.locator('.round-plan li strong').allTextContents();
  assert.ok(roundReadouts.length > 0);
  for (const text of roundReadouts) {
    const match = text.match(/^([\d.]+)\s*→\s*([\d.]+)\s*g$/);
    if (match) assert.notEqual(match[1], match[2], `identical arrow readout found: ${text}`);
  }
  await page.locator('#cancelRound').click();

  // 6. Guided mixing modal
  await page.locator('#mixMode').click();
  await page.waitForSelector('#nextStep');
  await page.locator('#nextStep').click();
  await page.locator('#modal .close').click();

  // 6b. Flavour twin swap: Red Astaire concentrate (4) <-> shortfill (27), then restore the recipe
  const twinRow = page.locator('.ingredient-row[data-part-id="4"]');
  await twinRow.locator('[data-twin-to="27"]').click();
  await page.waitForSelector('.ingredient-row[data-part-id="27"]');
  assert.equal(await page.locator('.ingredient-row[data-part-id="4"]').count(), 0, 'concentrate row should be replaced');
  await page.locator('.ingredient-row[data-part-id="27"] [data-twin-to="4"]').click();
  await page.waitForSelector('.ingredient-row[data-part-id="4"]');
  await page.locator('#reset').click();

  // 7. Save custom recipe and verify localStorage persistence across reload
  await page.locator('#saveRecipe').click();
  await page.waitForSelector('#recipeName');
  await page.locator('#recipeName').fill('Smoke Test Blend');
  await page.locator('#saveForm button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal')?.open);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.primary-nav [data-view="collection"]').click();
  assert.equal(new URL(page.url()).hash, '#collection', 'clicking Recipes should update hash to #collection');

  // Search focus retention on Recipes tab
  const recipeSearch = page.locator('#recipeSearch');
  await recipeSearch.click();
  await page.keyboard.type('Smoke Test');
  assert.equal(await recipeSearch.evaluate((el) => el === document.activeElement), true, '#recipeSearch should keep focus');
  assert.equal(await page.locator('#collectionGrid .recipe-card').count(), 1, 'saved recipe should persist after reload');

  // 8. Hash navigation & browser back/forward + Ingredients tab search focus
  await page.locator('.primary-nav [data-view="stock"]').click();
  assert.equal(new URL(page.url()).hash, '#stock');
  const stockSearch = page.locator('#stockSearch');
  await stockSearch.click();
  await page.keyboard.type('cassis');
  assert.equal(await stockSearch.evaluate((el) => el === document.activeElement), true, '#stockSearch should keep focus');
  assert.equal(await page.locator('#stockGrid .stock-card').count(), 1);

  await page.locator('.primary-nav [data-view="journal"]').click();
  assert.equal(new URL(page.url()).hash, '#journal');

  // Skip link focuses #main without replacing the active route hash or breaking Back navigation
  await page.locator('.skip-link').dispatchEvent('click');
  assert.equal(new URL(page.url()).hash, '#journal', 'skip link should preserve route hash');
  assert.equal(
    await page.evaluate(() => document.activeElement === document.querySelector('#main')),
    true,
    'skip link should focus #main'
  );

  await page.goBack();
  assert.equal(new URL(page.url()).hash, '#stock', 'browser Back should return to #stock in one step');

  // 8a. Resting-time chips: "Shake & vape" lists only recipes made of ready liquids.
  await page.goto(baseUrl + '/#collection', { waitUntil: 'networkidle' });
  await page.locator('#recipeSearch').fill('');
  await page.locator('#recipeSearch').dispatchEvent('input');
  await page.locator('#recipeFilter').selectOption('all');
  await page.locator('[data-rest="none"]').click();
  const shakeCards = await page.locator('#collectionGrid .recipe-card h3').allTextContents();
  assert.ok(shakeCards.includes('Strawberry Raspberry Cherry Ice') && shakeCards.includes('Cassis Lemonade Ice'), `shake-and-vape list: ${shakeCards}`);
  assert.ok(!shakeCards.includes('Banana Ice'), 'Banana Ice needs a week or more');
  assert.equal(await page.locator('[data-rest="none"] span').textContent(), String(shakeCards.length), 'chip count matches the cards');
  await page.locator('[data-rest="any"]').click();

  // 8b. Nicotine floor: a recipe whose salts sit above the 6 mg target opens whole with the lock off,
  // and a locked target below its floor stops at the floor instead of emptying the recipe.
  await page.goto(baseUrl + '/#collection', { waitUntil: 'networkidle' });
  await page.locator('#recipeSearch').fill('');
  await page.locator('#recipeSearch').dispatchEvent('input');
  await page.locator('[data-load="preset-13"]').click();
  await page.waitForSelector('#nicotineLock');
  const floorOpen = await page.evaluate(() => ({
    parts: window.Misty.parts.map((p) => p.pct),
    locked: document.querySelector('#nicotineLock').checked,
    notice: document.querySelector('#benchNotice:not([hidden])')?.textContent ?? ''
  }));
  assert.ok(floorOpen.parts.length === 3 && floorOpen.parts.every((pct) => pct > 1), `preset-13 should open whole, got ${floorOpen.parts}`);
  assert.equal(floorOpen.locked, false, 'nicotine lock should be off when the recipe cannot reach the target');
  assert.ok(/can’t go down to 6 mg\/ml/.test(floorOpen.notice) && /lock has been switched off/.test(floorOpen.notice), `expected a bench notice, got: ${floorOpen.notice}`);
  await page.locator('#nicotineLock').check();
  await page.locator('#targetNum').fill('6');
  await page.locator('#targetNum').dispatchEvent('change');
  const floorClamp = await page.evaluate(() => ({ parts: window.Misty.parts.map((p) => p.pct), target: window.Misty.target }));
  assert.ok(floorClamp.parts.every((pct) => pct > 1), `locked recipe must not empty, got ${floorClamp.parts}`);
  assert.ok(floorClamp.target > 6, `target should stop at the recipe floor, got ${floorClamp.target}`);
  assert.ok(/Nicotine stopped at/.test(await page.locator('#benchNotice').textContent()), 'clamped target should explain itself');
  // A recipe that fits 6 mg opens locked again after an automatic unlock.
  await page.goto(baseUrl + '/#collection', { waitUntil: 'networkidle' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('[data-load="preset-13"]').click();
  await page.waitForFunction(() => !document.querySelector('#nicotineLock').checked);
  await page.locator('.primary-nav [data-view="collection"]').click();
  await page.locator('[data-load="preset-26"]').click();
  await page.waitForSelector('#nicotineLock');
  const relocked = await page.evaluate(() => ({ locked: document.querySelector('#nicotineLock').checked, target: window.Misty.target }));
  assert.deepEqual(relocked, { locked: true, target: 6 }, 'the next recipe should reopen locked at the original target');
  assert.equal(await page.locator('#benchNotice').isHidden(), true, 'a recipe mixed as written shows no bench notice');

  // 8c. Raising the target past a recipe's maximum scales its flavours: the notice lists them and can restore them.
  await page.locator('.primary-nav [data-view="collection"]').click();
  await page.locator('[data-load="preset-24"]').click();
  await page.waitForSelector('#nicotineLock');
  await page.locator('#nicotineLock').check();
  await page.locator('#targetNum').fill('10');
  await page.locator('#targetNum').dispatchEvent('change');
  await page.waitForSelector('#benchNotice:not([hidden]) .bench-notice-rows li');
  assert.equal(await page.locator('#benchNotice .bench-notice-rows li').count(), 4, 'all four scaled flavours should be listed');
  assert.ok(/not mixing the full recipe/.test(await page.locator('#benchNotice').textContent()));
  await page.locator('#benchNotice .primary-action').click();
  const restored = await page.evaluate(() => ({ parts: window.Misty.parts.map((p) => p.pct), target: window.Misty.target }));
  assert.deepEqual(restored.parts, [45, 30, 20, 3], 'restore should put the recipe amounts back');
  assert.ok(restored.target > 7 && restored.target <= 7.3, `restore should pick the recipe's top strength, got ${restored.target}`);
  assert.equal(await page.locator('#benchNotice').isHidden(), true, 'notice should clear once the recipe is whole');

  // 8d. A slider edit stopped by the nicotine lock explains itself and can unlock to apply the full change.
  await page.locator('.primary-nav [data-view="collection"]').click();
  await page.locator('[data-load="preset-25"]').click();
  await page.waitForSelector('#nicotineLock');
  await page.locator('#nicotineLock').check();
  await page.locator('#targetNum').fill('7');
  await page.locator('#targetNum').dispatchEvent('change');
  await page.locator('.ingredient-row[data-part-id="22"] input[data-pct]').fill('6');
  await page.locator('.ingredient-row[data-part-id="22"] input[data-pct]').dispatchEvent('change');
  await page.waitForSelector('#benchNotice:not([hidden])');
  const stopped = await page.evaluate(() => window.Misty.parts.find((p) => p.id === 22).pct);
  assert.ok(stopped > 15 && stopped < 16.5, `watermelon should stop near 15.7% at 7 mg, got ${stopped}`);
  assert.ok(/stopped at/.test(await page.locator('#benchNotice').textContent()), 'slider stop should explain itself');
  await page.locator('#benchNotice .primary-action').click();
  const unlockedEdit = await page.evaluate(() => ({
    pct: window.Misty.parts.find((p) => p.id === 22).pct,
    locked: document.querySelector('#nicotineLock').checked
  }));
  assert.deepEqual(unlockedEdit, { pct: 6, locked: false }, 'unlock should apply the requested 6%');

  // 9. Mobile viewport overflow & stacked controls check
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [hash, selector] of [
    ['#lab', '#bench'],
    ['#collection', '#collectionGrid'],
    ['#journal', '.stats-row'],
    ['#stock', '#stockGrid']
  ]) {
    await page.goto(baseUrl + '/' + hash, { waitUntil: 'networkidle' });
    await page.waitForSelector(selector);
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(mobileOverflow, false, `mobile overflow detected on ${hash}`);
  }
  await page.goto(baseUrl + '/#lab', { waitUntil: 'networkidle' });
  await page.waitForSelector('.nicotine-controls');
  const controlBoxes = await page.evaluate(() => {
    const nic = document.querySelector('.nicotine-controls').getBoundingClientRect();
    const batch = document.querySelector('.batch-controls').getBoundingClientRect();
    return { nicBottom: nic.bottom, batchTop: batch.top };
  });
  assert.ok(controlBoxes.batchTop >= controlBoxes.nicBottom - 1, 'mobile controls should stack in a single column');

  assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  assert.deepEqual(httpErrors, [], `HTTP errors: ${httpErrors.join('; ')}`);

  console.log('Browser smoke tests passed across desktop (1440x900) and mobile (390x844).');
} finally {
  if (browser) await browser.close();
  server.close();
}
