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
