// Browser checks for Mixing Lab behaviour that needs the real page: flavour-twin swap maths on every
// preset (fixed, flexible and unlocked-nicotine bottles), Reset recipe, contributor-chip focus,
// Ingredients art flip labels and toast dismissal. Expected swap amounts are recomputed here from the
// ingredient data, independently of dist/flavour-twin.js.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ingredients as I, SEED } from './dist/data.js';

const DIST = path.resolve('dist');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json' };
const server = http.createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname.replace(/^\/$/, '/index.html'));
    const file = path.resolve(DIST, '.' + rel);
    if (!file.startsWith(DIST + path.sep)) return res.writeHead(403).end();
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(await fs.readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

async function launch() {
  for (const opts of [{ channel: 'chrome' }, { channel: 'msedge' }, {}]) {
    try {
      return await chromium.launch({ headless: true, ...opts });
    } catch {}
  }
  throw new Error('No Chromium browser available');
}

const isConcentrate = (i) => /concentrate/i.test(i.type);
const twinsOf = (id) =>
  I[id].flavourTwin ? I.filter((t) => t.id !== id && t.flavourTwin === I[id].flavourTwin && isConcentrate(t) !== isConcentrate(I[id])) : [];
const expectedPct = (fromId, toId, pct) => {
  const conc = isConcentrate(I[fromId]) ? I[fromId] : I[toId];
  const d = conc.advisedDosagePct;
  return Math.min(100, isConcentrate(I[fromId]) ? (pct * 100) / d : (pct * d) / 100);
};
const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

const browser = await launch();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(baseUrl + '/#lab', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.Misty);

  const snap = () =>
    page.evaluate(() => {
      const c = Misty.calculate();
      return {
        parts: Misty.parts.map((p) => ({ id: p.id, pct: p.pct })),
        target: Misty.target,
        volume: Misty.volume,
        locked: Misty.mixSettings.nicotineLocked,
        valid: c.valid,
        actual: c.actual,
        flexible: document.querySelector('#volume')?.value === 'flexible',
        toast: document.querySelector('#toast.show .toast-text')?.textContent || ''
      };
    });
  const choose = async (id) => {
    await page.evaluate((rid) => Misty.choose(rid), id);
    await page.waitForSelector('#ingredientRows .ingredient-row');
  };
  const dismissToast = () => page.evaluate(() => document.querySelector('#toast')?.classList.remove('show'));
  const swap = async (index, toId) => {
    await dismissToast();
    await page.locator(`[data-twin-swap="${index}"][data-twin-to="${toId}"]`).click();
    await page.waitForTimeout(50);
  };

  // Checks one swap from state `before` and returns the state after it.
  async function checkSwap(before, index, toId, label) {
    const fromId = before.parts[index].id;
    await swap(index, toId);
    const after = await snap();
    const same = after.parts.length === before.parts.length && after.parts.every((p, n) => p.id === before.parts[n].id && close(p.pct, before.parts[n].pct));
    if (same) {
      assert.match(after.toast, /nicotine/i, label + ': a refused swap must say why');
      return { after, refused: true };
    }
    const wanted = expectedPct(fromId, toId, before.parts[index].pct);
    const sw = after.parts.find((p) => p.id === toId);
    assert(sw, label + ': twin row missing');
    assert(!after.parts.some((p) => p.id === fromId), label + ': original row should be gone');
    assert(sw.pct <= wanted + 1e-9, `${label}: ${sw.pct} exceeds converted ${wanted}`);
    for (const p of after.parts.filter((q) => q.id !== toId)) {
      const was = before.parts.find((q) => q.id === p.id);
      assert(close(p.pct, was.pct), `${label}: ${I[p.id].name} moved ${was.pct} -> ${p.pct}`);
    }
    assert.equal(after.volume, before.volume, label + ': bottle size changed');
    assert.equal(after.flexible, before.flexible, label + ': volume mode changed');
    assert(after.valid, label + ': mix invalid after swap');
    if (after.locked) assert(close(after.actual, after.target), `${label}: nicotine ${after.actual} != target ${after.target}`);
    else if (Math.abs(after.actual - before.actual) > 0.01) assert.match(after.toast, /nicotine now/, label + ': nicotine change not reported');
    if (sw.pct < wanted - 1e-6) {
      // Shrunk only because the bottle is full: a little more of the twin must not fit.
      const more = await page.evaluate(
        ({ toId, pct }) => Misty.calculate(Misty.parts.map((p) => (p.id === toId ? { ...p, pct } : p))).valid,
        { toId, pct: sw.pct + 0.05 }
      );
      assert.equal(more, false, label + ': twin was shrunk although more fits');
      assert.match(after.toast, /only that much fits/, label + ': shrink not reported');
    } else {
      assert.match(after.toast, /^Swapped to /, label + ': toast');
    }
    // The row's % field shows the new amount.
    const shown = await page.locator(`#ingredientRows .ingredient-row[data-part-id="${toId}"] input[data-pct]`).inputValue();
    assert(Math.abs(parseFloat(shown.replace(',', '.')) - sw.pct) < 0.01, `${label}: field shows ${shown}, state ${sw.pct}`);
    return { after, refused: false };
  }

  // 1. Every twin row in every preset, fixed 10 ml bottle, nicotine locked at the recipe default.
  let swaps = 0;
  let refused = 0;
  let trips = 0;
  for (const recipe of SEED.recipes) {
    for (const [index, part] of recipe.parts.entries()) {
      for (const twin of twinsOf(part.id)) {
        await choose(recipe.id);
        const before = await snap();
        if (!before.valid) continue;
        const idx = before.parts.findIndex((p) => p.id === part.id);
        const label = `${recipe.name}: ${I[part.id].name} -> ${twin.name}`;
        const { after, refused: r } = await checkSwap(before, idx, twin.id, label);
        swaps++;
        if (r) {
          refused++;
          continue;
        }
        // Round trip with untouched amounts restores the mix exactly.
        await swap(after.parts.findIndex((p) => p.id === twin.id), part.id);
        const back = await snap();
        assert.deepEqual(
          back.parts.map((p) => [p.id, +p.pct.toFixed(9)]),
          before.parts.map((p) => [p.id, +p.pct.toFixed(9)]),
          label + ': round trip'
        );
        trips++;
      }
    }
  }
  assert(swaps >= 10, 'too few preset swaps exercised: ' + swaps);

  // 2. Flexible volume: the swap keeps the bottle size and mode.
  const cassis = SEED.recipes.find((r) => r.name === 'Deep Cassis Astaire');
  await choose(cassis.id);
  await page.selectOption('#volume', 'flexible');
  let before = await snap();
  assert.equal(before.flexible, true);
  await checkSwap(before, before.parts.findIndex((p) => p.id === 16), 24, 'Flexible: Cassis Frais -> Fresh Blackcurrant');

  // 3. Nicotine unlocked: the swap stays valid and reports any nicotine change.
  await choose(cassis.id);
  await page.locator('#nicotineLock').uncheck();
  before = await snap();
  assert.equal(before.locked, false);
  await checkSwap(before, before.parts.findIndex((p) => p.id === 11), 6, 'Unlocked: Citron Givre -> aroma');

  // 4. Reset recipe returns the full recipe: after an unreachable target, and after unlocking with a booster.
  const recipeParts = cassis.parts.map((p) => [p.id, p.pct]);
  await choose(cassis.id);
  await page.locator('#nicotineLock').check(); // choosing a recipe keeps the unlock from step 3
  await page.fill('#targetNum', '12');
  await page.press('#targetNum', 'Enter');
  assert.notDeepEqual((await snap()).parts.map((p) => [p.id, p.pct]), recipeParts, 'setup: 12 mg should reduce flavours');
  await dismissToast();
  await page.locator('#reset').click();
  let s = await snap();
  assert.deepEqual(s.parts.map((p) => [p.id, p.pct]), recipeParts, 'reset after 12 mg target');
  assert(s.valid && s.locked && s.target < 12, 'reset should lock nicotine at a reachable target');
  assert.match(s.toast, /Nicotine set to/);
  await page.fill('#targetNum', '12');
  await page.press('#targetNum', 'Enter');
  await page.locator('#nicotineLock').uncheck();
  await page.locator('#reset').click();
  s = await snap();
  assert.deepEqual(s.parts.map((p) => [p.id, p.pct]), recipeParts, 'reset after unlocking');
  assert(s.valid && s.locked, 'reset should relock nicotine');

  // 4b. A target below the base's own strength stops at the floor (with a notice), and Reset stays valid.
  await page.fill('#targetNum', '3');
  await page.press('#targetNum', 'Enter');
  s = await snap();
  assert(s.valid && s.locked && s.target > 3, 'target below the floor should stop at the floor');
  assert.deepEqual(s.parts.map((p) => [p.id, p.pct]), recipeParts, 'floor clamp keeps full flavours');
  assert.match(await page.locator('#benchNotice').textContent(), /Nicotine stopped at/);
  await page.locator('#reset').click();
  s = await snap();
  assert(s.valid, 'reset after a floor clamp should be valid');
  assert.deepEqual(s.parts.map((p) => [p.id, p.pct]), recipeParts, 'reset after a floor clamp');

  // 5. Contributor chip: the clicked bench row stays marked after the scroll.
  await choose(cassis.id);
  await page.evaluate(() => (document.querySelector('#flavourProfile').open = true));
  const chip = page.locator('.contributor-chip').first();
  const chipId = await chip.getAttribute('data-highlight-id');
  await chip.click();
  await page.mouse.move(5, 5); // the pointer leaving the attribute used to clear the highlight
  await page.waitForTimeout(400);
  const focused = page.locator(`#ingredientRows .ingredient-row.profile-focus[data-part-id="${chipId}"]`);
  assert.equal(await focused.count(), 1, 'chip click should mark its bench row');
  assert.equal(await focused.isVisible(), true);
  assert(await focused.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'focused row should be in view');

  // 6. Toast closes on click.
  await page.evaluate(() => document.querySelector('#toast').classList.add('show'));
  await page.locator('#toast').click();
  assert.equal(await page.locator('#toast.show').count(), 0, 'toast should close on click');

  // 7. Ingredients art flip button names the art currently shown.
  await page.goto(baseUrl + '/#stock', { waitUntil: 'networkidle' });
  await page.locator('[data-stock-art-mode="studio"]').click();
  const labels = { studio: 'Studio', composite: 'Flavour', photo: 'Bottle' };
  const media = page.locator('.stock-media:has([data-stock-art-flip])').first();
  const id = await media.getAttribute('data-stock-media');
  for (let k = 0; k < 3; k++) {
    const m = page.locator(`[data-stock-media="${id}"]`);
    assert.equal((await m.locator('[data-stock-art-flip]').textContent()).trim(), labels[await m.getAttribute('data-art-kind')]);
    await m.locator('[data-stock-art-flip]').click();
  }

  assert.deepEqual(errors, [], 'page errors: ' + errors.join('; '));
  console.log(`Lab browser checks passed: ${swaps} preset swaps (${refused} refused by the nicotine floor, ${trips} exact round trips), flexible + unlocked swaps, reset, chip focus, toast and art flip labels.`);
} finally {
  await browser.close();
  server.close();
}
