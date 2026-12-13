import assert from 'node:assert/strict';
import { ingredients, SEED } from './dist/data.js';
import { balanceInputs, calculate, defaultMixSettings, fitParts } from './dist/calculator.js';
import { mixSuggestions, proposeBalance, rebalanceWithoutBooster } from './dist/balance-engine.js';

let n = 0;
let infeasibleStarts = 0;
for (let r = 0; r < SEED.recipes.length; r++) {
  for (const t of [6, 7, 8]) {
    for (const strength of [0, 1, 2]) {
      const selected = SEED.recipes[r];
      const settings = defaultMixSettings();
      const { parts } = fitParts(structuredClone(selected.parts), t, 10, settings, false);
      const balancePrefs = { mode: 'classic', strength, ceilings: {} };
      parts[0].pct *= 0.3;
      parts[0].locked = true;
      const before = structuredClone(parts);
      const result = proposeBalance(parts, selected, t, 10, settings, balancePrefs);
      if (!calculate(before, t, 10, settings).valid) {
        // Cutting a 0 mg ingredient can lift the nicotine floor above the target. The bench's slider
        // refuses that edit, and the balancer must report it as invalid rather than propose a fill.
        assert(result.invalid, `${selected.name} at ${t} mg: an infeasible start must be reported invalid`);
        infeasibleStarts++;
        continue;
      }
      assert(!result.invalid);
      assert.equal(result.parts[0].pct, before[0].pct);
      assert(calculate(result.parts, t, 10, settings).valid);
      assert(result.filled <= result.gap + 1e-6);
      for (const p of result.parts) {
        const old = before.find((q) => q.id === p.id);
        assert(p.pct >= old.pct);
        if (ingredients[p.id].soft || ingredients[p.id].type === 'Additive') assert.equal(p.pct, old.pct);
      }
      n++;
    }
  }
}

const cassis = SEED.recipes.find((r) => r.name === 'Deep Cassis Astaire');
let parts = structuredClone(cassis.parts);
parts[0].pct = 15;
parts[0].locked = true;
let balancePrefs = { mode: 'flavour', strength: 1, ceilings: {} };
const settings = defaultMixSettings();
const example = proposeBalance(parts, cassis, 6, 10, settings, balancePrefs);
assert(example.filled > 0);
console.log(n + ' balancing scenarios passed (' + infeasibleStarts + ' infeasible starts correctly refused). Cassis example:', JSON.stringify(example.changes));

// Automatic mode updates the actual recipe and recomputes from manual inputs.
function applyAutomaticBalance(ps, selected, target, volume, mixSettings, prefs) {
  const input = balanceInputs(ps);
  if (prefs.mode !== 'flavour' || mixSettings.exactAmounts) return input;
  const result = proposeBalance(input, selected, target, volume, mixSettings, prefs);
  return result.invalid
    ? input
    : result.parts.map((p, i) => (p.pct > input[i].pct + 0.000001 ? { ...p, balanceBasePct: input[i].pct } : p));
}

parts = applyAutomaticBalance(parts, cassis, 6, 10, settings, balancePrefs);
const auto = structuredClone(parts);
assert.equal(auto[0].pct, 15);
assert(auto.find((p) => p.id === 7).pct > 15);
assert(calculate(parts, 6, 10, settings).valid);

parts = applyAutomaticBalance(parts, cassis, 6, 10, settings, balancePrefs);
assert.deepEqual(parts, auto, 'repeated rendering must not compound boosts');

balancePrefs.strength = 0;
parts = applyAutomaticBalance(parts, cassis, 6, 10, settings, balancePrefs);
balancePrefs.strength = 1;
parts = applyAutomaticBalance(parts, cassis, 6, 10, settings, balancePrefs);
assert.deepEqual(parts, auto, 'strength changes must recompute from manual amounts');

parts = balanceInputs(parts);
parts[0].pct = 50;
parts = applyAutomaticBalance(parts, cassis, 6, 10, settings, balancePrefs);
assert.equal(parts.find((p) => p.id === 7).pct, 15, 'returning Cassis to original must release compensation');

parts[0].pct = 15;
parts = applyAutomaticBalance(parts, cassis, 6, 10, settings, balancePrefs);
balancePrefs.mode = 'classic';
parts = applyAutomaticBalance(parts, cassis, 6, 10, settings, balancePrefs);
assert.equal(parts.find((p) => p.id === 7).pct, 15);
assert.equal(parts[0].pct, 15);
assert(parts.every((p) => p.balanceBasePct === undefined));
console.log('Automatic compensation, repeat renders, strength changes, slider reversal and classic-mode restoration passed.');

// Booster-free adjustment & flavour suggestions
const noBoostSelected = { parts: [{ id: 14, pct: 25 }] };
const noBoostParts = [{ id: 14, pct: 25 }];
const noBoostSettings = { ...defaultMixSettings(), baseNic: 0 };
const noBoostPrefs = { mode: 'classic', strength: 1, ceilings: { 14: 80 } };
assert.ok(rebalanceWithoutBooster(noBoostParts, 6, 10, noBoostSettings, noBoostSelected, noBoostPrefs)[0].pct >= 60 - 1e-8);
noBoostParts[0].locked = true;
assert.equal(rebalanceWithoutBooster(noBoostParts, 6, 10, noBoostSettings, noBoostSelected, noBoostPrefs), null);

const sugSelected = { parts: [] };
const sugParts = [
  { id: 16, pct: 20, locked: true },
  { id: 7, pct: 0 },
  { id: 8, pct: 0 },
  { id: 13, pct: 0 }
];
const suggestions = mixSuggestions(sugParts, sugSelected, 6, 10, defaultMixSettings(), { mode: 'classic', strength: 1, ceilings: {} });
assert.ok(suggestions.length > 1);
for (const idea of suggestions) {
  assert.equal(idea.parts[0].pct, 20);
  assert.ok(idea.parts.slice(1).some((p) => p.pct > 0), 'activate a compatible ingredient that was at zero');
  assert.ok(idea.parts.every((p) => p.pct <= ingredients[p.id].max));
  assert.ok(calculate(idea.parts, 6, 10, defaultMixSettings()).valid);
}
console.log('Booster-free adjustment respects locks and flavour suggestions activate compatible zero rows.');

const nicotineFreeIdeas = mixSuggestions(
  [
    { id: 2, pct: 0 },
    { id: 17, pct: 0 },
    { id: 16, pct: 0 }
  ],
  sugSelected,
  0,
  10,
  { ...defaultMixSettings(), baseNic: 0 },
  { mode: 'classic', strength: 1, ceilings: {} }
);
assert.ok(nicotineFreeIdeas.length);
assert.ok(nicotineFreeIdeas.every((idea) => idea.parts.find((p) => p.id === 16).pct === 0));
