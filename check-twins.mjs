import assert from 'node:assert/strict';
import { ingredients as I, SEED } from './dist/data.js';
import { calculate, defaultMixSettings } from './dist/calculator.js';
import { fitSwap, flavourTwins, isConcentrate, swapTwin, twinPct } from './dist/flavour-twin.js';

// Every twin group pairs exactly one concentrate (with a dosage) with at least one premix.
const groups = Object.groupBy(I.filter((i) => i.flavourTwin), (i) => i.flavourTwin);
assert.deepEqual(Object.keys(groups).sort(), ['cirkus-cassis-frais', 'lpv-citron-givre', 'tjuice-red-astaire']);
for (const [key, members] of Object.entries(groups)) {
  const concentrates = members.filter(isConcentrate);
  assert.equal(concentrates.length, 1, key + ' needs one concentrate');
  assert(concentrates[0].advisedDosagePct > 0, key + ' concentrate needs a dosage');
  assert(members.some((m) => !isConcentrate(m)), key + ' needs a premix');
  for (const m of members) assert(flavourTwins(m.id).length >= 1);
}
assert.deepEqual(flavourTwins(2), []);
assert.deepEqual(flavourTwins(4).map((t) => t.id), [27]);

// Conversion uses the concentrate dosage and round-trips.
assert.equal(twinPct(27, 4, 50), 7.5);
assert.equal(twinPct(4, 27, 7.5), 50);
assert.equal(twinPct(4, 27, 30), 100);

// Swap replaces in place and drops strength-variant fields.
const parts = [
  { id: 16, pct: 40, role: 'x', locked: true, strength: 12, variantDensity: 1.2, hypothetical: true, balanceBasePct: 30 },
  { id: 2, pct: 20 }
];
const s = swapTwin(parts, 0, 24);
assert.equal(s.length, 2);
assert.equal(s[0].id, 24);
assert.equal(s[0].pct, 6);
assert.equal(s[0].locked, true);
for (const k of ['strength', 'variantDensity', 'hypothetical', 'balanceBasePct']) assert(!(k in s[0]), k);
assert.equal(swapTwin(parts, 1, 24), null, 'no twin for id 2');
assert.equal(swapTwin(parts, 0, 4), null, 'wrong twin');

// Twin already present: amounts merge, no duplicate row.
const merged = swapTwin([{ id: 11, pct: 20 }, { id: 6, pct: 3 }], 0, 6);
assert.deepEqual(merged.map((p) => [p.id, p.pct]), [[6, 6]]);

// Every preset containing a twin still mixes after the swap, hitting the locked nicotine target.
let checked = 0;
let blocked = 0;
for (const recipe of SEED.recipes) {
  recipe.parts.forEach((p, index) => {
    for (const twin of flavourTwins(p.id)) {
      for (const target of [3, 6]) {
        const settings = defaultMixSettings();
        if (!calculate(recipe.parts, target, 10, settings).valid) continue;
        const swap = fitSwap(structuredClone(recipe.parts), index, twin.id, target, 10, settings);
        const c = calculate(swap.parts, target, 10, settings);
        const label = `${recipe.name}: ${I[p.id].name} -> ${twin.name} @ ${target}`;
        if (!c.valid) {
          // Only legitimate refusal: the nicotine-bearing fill replacing a 0 mg premix overshoots the target.
          assert(c.min > target, label + ' refused for an unexpected reason');
          blocked++;
          continue;
        }
        assert(Math.abs(c.actual - target) < 1e-6, label);
        assert(swap.pct <= swap.wantedPct + 1e-9 && swap.pct > 0, label);
        // Only the swapped row may move; every other row keeps its amount and lock state.
        for (const q of swap.parts.filter((q) => q.id !== twin.id)) {
          const orig = recipe.parts.find((r) => r.id === q.id);
          assert(Math.abs(q.pct - orig.pct) < 1e-9, label + ' moved ' + I[q.id].name);
          assert.equal(!!q.locked, !!orig.locked, label);
        }
        checked++;
      }
    }
  });
}
assert(checked > 0, 'no preset exercised a twin swap');

// Round trip (A -> twin -> A) with untouched amounts restores the original mix exactly.
let roundTrips = 0;
for (const recipe of SEED.recipes) {
  const settings = defaultMixSettings();
  if (!calculate(recipe.parts, 6, 10, settings).valid) continue;
  recipe.parts.forEach((p, index) => {
    for (const twin of flavourTwins(p.id)) {
      const there = fitSwap(structuredClone(recipe.parts), index, twin.id, 6, 10, settings);
      if (!calculate(there.parts, 6, 10, settings).valid) continue;
      const back = fitSwap(there.parts, there.parts.findIndex((q) => q.id === twin.id), p.id, 6, 10, settings);
      const key = (ps) => ps.map((q) => [q.id, q.pct, q.role, !!q.locked]);
      assert.deepEqual(key(back.parts), key(recipe.parts), recipe.name + ' round trip via ' + twin.name);
      roundTrips++;
    }
  });
}
assert(roundTrips > 0);
console.log(`${roundTrips} lossless round trips`);
// An edited amount converts afresh instead of restoring.
const edited = swapTwin([{ id: 6, pct: 4, swappedFrom: { part: { id: 11, pct: 20 }, toPct: 3 } }], 0, 11);
assert.equal(edited[0].pct, 4 * 100 / 15);
console.log(`flavour twin checks passed (${checked} preset swaps, ${blocked} refused by the nicotine floor)`);
