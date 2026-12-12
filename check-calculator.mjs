import assert from 'node:assert/strict';
import fs from 'node:fs';
import { flavourArt, ingredientIllustration, ingredients, recipeArtwork, SEED } from './dist/data.js';
import { canComposeIngredient, INGREDIENT_MOTIFS, MOTIFS, renderIngredientCompositeSVG } from './dist/recipe-compositor.js';
import {
  autoScaleParts,
  calculate,
  defaultMixSettings,
  fitEmptiesRecipe,
  fitParts,
  recipeBatchVolume,
  recipeNameKey,
  scaleReading,
  tasteReference,
  validateBackup,
  variationName,
  weightTargetInfo
} from './dist/calculator.js';
import { captureBenchState, compareBench, flexibleIngredientMl } from './dist/bench-engine.js';
import {
  formatScaleRoundReadout,
  scaleRoundSearch,
  scaleTicks
} from './dist/scale-rounding-engine.js';
import {
  axisContributors,
  estimateFlavour,
  flavourProfileGoals,
  profileTargetSummary,
  tuneFlavour
} from './dist/flavour-profile-engine.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} vs ${b}`);

let checks = 0;
for (let recipe = 0; recipe < SEED.recipes.length; recipe++) {
  for (const target of [6, 6.5, 7, 7.5, 8]) {
    for (const volume of [10, 20, 30, 50, 100]) {
      const settings = defaultMixSettings();
      const { parts } = fitParts(structuredClone(SEED.recipes[recipe].parts), target, volume, settings, false);
      const r = calculate(parts, target, volume, settings);
      assert.ok(r.valid, `recipe ${recipe}, ${target}, ${volume}`);
      assert.ok(Math.abs(r.rows.reduce((a, b) => a + b.ml, 0) - volume) < 1e-6);
      assert.ok(Math.abs(r.actual - target) < 1e-6);
      assert.ok(r.rows.every((row) => row.g >= 0));
      checks++;
    }
  }
}

const cassis = SEED.recipes.find((r) => r.name === 'Deep Cassis Astaire');
const ref = calculate(structuredClone(cassis.parts), 6, 10, defaultMixSettings());
assert.ok(Math.abs(ref.booster - 0.3142857142857143) < 1e-10);
assert.ok(Math.abs(ref.totalG - 11.306) < 0.001);
assert.equal(calculate([{ id: 2, pct: 75, role: 'test' }], 6, 10, defaultMixSettings()).valid, false);
assert.equal(calculate([], 8, 10, defaultMixSettings()).actual, 8);
console.log(`${checks} recipe/strength/batch combinations verified; reference weights and infeasible mix checks passed.`);

// Resting time comes from the ingredients: ready liquids, shortfills and additives need none.
{
  const { restDays, restLabel, fitsRestTier } = await import('./dist/rest-time.js');
  const byId = (id) => SEED.recipes.find((r) => r.id === id);
  assert.equal(restLabel(byId('preset-21').parts), 'Shake and vape');
  assert.deepEqual(restDays(byId('preset-28').parts), { min: 7, max: 15 }, 'MacDiyer banana sets Banana Ice');
  assert.equal(restLabel(byId('preset-24').parts), 'Ready now, better after up to 5 days');
  assert.equal(fitsRestTier(byId('preset-28'), '7'), false);
  assert.equal(fitsRestTier(byId('preset-28'), 'any'), true);
  const shakeAndVape = SEED.recipes.filter((r) => fitsRestTier(r, 'none'));
  for (const r of shakeAndVape) {
    assert.ok(r.parts.every((p) => !ingredients[p.id].maturationTime), `${r.name} has no aroma that needs resting`);
  }
  for (const r of SEED.recipes.filter((x) => x.research && x.researchNote)) {
    const m = r.researchNote.match(/Rest(?: it)? (\d+)–(\d+) days/);
    if (m) assert.deepEqual([+m[1], +m[2]], Object.values(restDays(r.parts)), `${r.name}: note's resting time matches its ingredients`);
  }
  console.log(`Resting time: ${shakeAndVape.length} shake-and-vape recipes; research notes agree with their ingredients.`);
}

// Nicotine floor: a locked target below a recipe's floor must never silently empty the recipe.
{
  const settings = defaultMixSettings();
  const heisenbergIce = SEED.recipes.find((r) => r.name === 'Heisenberg Blackcurrant Ice');
  const at = (r, t) => fitParts(structuredClone(r.parts), t, 10, settings, false).parts;
  assert.equal(fitEmptiesRecipe(heisenbergIce.parts, at(heisenbergIce, 6)), true, 'preset-13 cannot reach 6 mg with a 6 mg base');
  assert.equal(fitEmptiesRecipe(heisenbergIce.parts, at(heisenbergIce, 8)), false);
  assert.equal(fitEmptiesRecipe(cassis.parts, at(cassis, 6)), false);
  const unlocked = { ...settings, nicotineLocked: false, boosterPct: 0 };
  const whole = calculate(structuredClone(heisenbergIce.parts), 6, 10, unlocked);
  assert.ok(whole.valid && whole.actual > 6, 'unlocked, the recipe mixes whole at its own strength');
  let floorCases = 0;
  for (const r of SEED.recipes) {
    for (const volume of [10, 30, 100]) {
      const fitted = fitParts(structuredClone(r.parts), 6, volume, settings, false).parts;
      if (!fitEmptiesRecipe(r.parts, fitted)) continue;
      floorCases++;
      const c = calculate(structuredClone(r.parts), 6, volume, unlocked);
      assert.ok(c.valid && c.rows.some((row) => row.id !== 0 && row.pct > 0), `${r.name} must mix whole when unlocked`);
    }
  }
  console.log(`Nicotine floor: ${floorCases} preset/batch cases above 6 mg fall back to an unlocked whole recipe.`);
}

// Zero and sub-6 targets, manual booster, live nicotine and no-booster checks
let parts = [{ id: 16, pct: 50, role: 'berry' }];
let settings = { ...defaultMixSettings(), baseNic: 0 };
assert.equal(calculate(parts, 3, 10, settings).actual, 3);
assert.equal(calculate(parts, 3, 10, settings).booster, 0);
assert.equal(calculate(parts, 3, 10, settings).rows.find((row) => row.id === 0).name, 'Neutral base 0 mg/ml');

const zeroFit = fitParts(parts, 0, 10, settings, false);
assert.ok(calculate(zeroFit.parts, 0, 10, settings).valid);
assert.ok(calculate(zeroFit.parts, 0, 10, settings).actual < 1e-8);
assert.equal(
  calculate([], 0, 10, { ...defaultMixSettings(), baseNic: 6 }).valid,
  false,
  'a 6 mg/ml base cannot stand in for a nicotine-free base'
);

settings = { nicotineLocked: false, boosterAvailable: true, boosterPct: 10, baseNic: 0 };
parts = [{ id: 16, pct: 50, role: 'berry' }];
assert.equal(calculate(parts, 0, 10, settings).actual, 5);
parts = [{ id: 16, pct: 25, role: 'berry' }];
assert.equal(calculate(parts, 0, 10, settings).actual, 3.5);
assert.equal(calculate(parts, 0, 10, settings).booster, 1);

settings.boosterAvailable = false;
assert.equal(calculate(parts, 0, 10, settings).actual, 1.5);
assert.equal(calculate(parts, 0, 10, settings).booster, 0);

settings.nicotineLocked = true;
assert.equal(calculate(parts, 2, 10, settings).valid, false);
assert.equal(calculate(parts, 1.5, 10, settings).actual, 1.5);
console.log('Zero and sub-6 targets, manual booster, live nicotine and no-booster calculations passed.');

// All three bottles must evaluate the same ml changes against one original.
const benchParts = [
  { id: 16, pct: 30, role: 'berry' },
  { id: 17, pct: 5, role: 'candy' },
  { id: 3, pct: 0, role: 'cooling' }
];
const original = captureBenchState(benchParts, 6, 10, defaultMixSettings());
const trial = original.amounts.map((p) => ({ ...p, ml: p.ml + (p.id === 3 ? 0.1 : p.id === 17 ? 2 : 0) }));
const [flexible, fixed, locked] = compareBench(original, trial);
near(flexible.size, 12.1);
near(fixed.size, 10);
near(locked.size, 10);

const ml = (b, id) => b.result.rows.find((r) => r.id === id)?.ml ?? 0;
for (const bottle of [flexible, fixed, locked]) {
  near(ml(bottle, 16), 3);
  near(ml(bottle, 17), 2.5);
  near(ml(bottle, 3), 0.1);
  near(bottle.result.rows.reduce((sum, r) => sum + r.ml, 0), bottle.size);
  assert(bottle.result.rows.every((r) => r.ml >= 0));
}
near(flexible.result.base, original.base);
near(flexible.result.booster, original.booster);
near(fixed.result.base, original.base - 2.1);
near(fixed.result.booster, original.booster);
near(locked.result.actual, original.nicotine);
assert.notEqual(flexible.result.actual, locked.result.actual);
assert.notEqual(fixed.result.actual, locked.result.actual);

const fullComparison = compareBench(
  original,
  trial.map((p) => (p.id === 17 ? { ...p, ml: 20 } : p))
);
assert(fullComparison[0].result.valid);
assert(!fullComparison[1].result && !fullComparison[2].result);

// Single-ingredient overflow must not silently clamp to 100% of a fixed bottle.
const singleOverflowOriginal = captureBenchState(
  [{ id: 16, pct: 50, role: 'berry' }],
  6,
  10,
  defaultMixSettings()
);
const singleOverflow = compareBench(singleOverflowOriginal, [{ id: 16, pct: 50, role: 'berry', ml: 20 }]);
assert(singleOverflow[0].result.valid);
assert(!singleOverflow[1].result && !singleOverflow[2].result, 'single-ingredient excess ml must not clamp into fixed bottles');

const noBooster = captureBenchState(
  [
    { id: 16, pct: 50, role: 'berry' },
    { id: 17, pct: 0, role: 'candy' }
  ],
  3,
  10,
  { ...defaultMixSettings(), baseNic: 0, boosterAvailable: false }
);
const impossible = compareBench(
  noBooster,
  noBooster.amounts.map((p) => (p.id === 16 ? { ...p, ml: 7 } : p))
);
assert(impossible[1].result.valid);
assert(!impossible[2].result);
near(impossible[1].result.actual, 4.2);
console.log('Bench volume, nicotine and ingredient locks, no-booster limits, and infeasible fixed bottles verified.');

// Scale increments, flexible-bottle percentage conversions, and display formatting
assert.equal(scaleReading(0.18, 1), 0.2);
assert.equal(scaleReading(0.15, 1), 0.2);
assert.equal(scaleReading(0.1, 1), 0.1);
assert.equal(scaleReading(0.04, 1), null);
assert.equal(scaleReading(0.09, 1), null);
assert.equal(scaleReading(0.04, 2), 0.04);
assert.equal(scaleReading(0.001, 3), 0.001);
assert.equal(scaleReading(0.0004, 3), null);
near(flexibleIngredientMl(2, 9.8, 0.1), 0.2);
near(flexibleIngredientMl(20, 12, 3), 3);
assert.equal(flexibleIngredientMl(100, 12, 3), null);
assert.equal(flexibleIngredientMl(100, 0, 3), 3);
assert.equal(flexibleIngredientMl(0, 12, 3), 0);

// Non-redundant recipe-grams & scale-rounding readouts
assert.equal(weightTargetInfo({ g: 1.2432, ml: 1.2 }, 'g', 3).note, null);
assert.equal(weightTargetInfo({ g: 1.2432, ml: 1.2 }, 'g', 2).note, '1.243 g in recipe');
assert.equal(weightTargetInfo({ g: 1.2, ml: 1.0 }, 'g', 1).note, null);
assert.equal(formatScaleRoundReadout(5.745, 5.745, 3), '5.745 g');
assert.equal(formatScaleRoundReadout(1.2432, 1.243, 3), '1.2432 → 1.243 g');
assert.equal(formatScaleRoundReadout(1.2432, 1.2, 1), '1.243 → 1.2 g');
console.log('Scale increments, flexible-bottle conversions, and display formatting verified.');

// Nearby scale-rounding plans
function completeScaleSearch(...args) {
  const search = scaleRoundSearch(...args);
  let step;
  do {
    step = search.next();
  } while (!step.done);
  return step.value;
}

assert.deepEqual(Array.from(scaleTicks(0.18, 10)), [1, 2]);
assert.deepEqual(Array.from(scaleTicks(0.2, 10)), [2]);

const roundOriginal = captureBenchState(
  [
    { id: 16, pct: 30, role: 'berry' },
    { id: 17, pct: 5, role: 'candy' },
    { id: 12, pct: 0.24, role: 'cooling', locked: true }
  ],
  6,
  10,
  defaultMixSettings()
);
const coarsePlans = completeScaleSearch(roundOriginal, 1, true, true);
assert(coarsePlans.length >= 1);
for (const plan of coarsePlans) {
  assert(plan.size > 0 && Math.abs(plan.size - roundOriginal.volume) < 0.6);
  assert(plan.baseGrams >= 0 && plan.boosterGrams >= 0);
  near(plan.baseGrams * 10, Math.round(plan.baseGrams * 10));
  near(plan.boosterGrams * 10, Math.round(plan.boosterGrams * 10));
  assert(plan.ticks.every(Number.isInteger));
  assert(plan.ticks[2] === 0, 'the small additive cannot round up past the ingredient cap');
  if (plan.label.startsWith('Keep volume')) assert.equal(plan.size.toFixed(3), roundOriginal.volume.toFixed(3));
  if (plan.label.includes('Keep nicotine')) assert.equal(plan.actual.toFixed(3), roundOriginal.nicotine.toFixed(3));
}

const exactOriginal = captureBenchState(
  [],
  6,
  5 / ingredients[0].density,
  { ...defaultMixSettings(), boosterAvailable: false }
);
const exactlyMeasurable = completeScaleSearch(exactOriginal, 1, true, true);
assert.equal(exactlyMeasurable.length, 1);
assert.equal(exactlyMeasurable[0].label, 'Keep volume and nicotine');
near(exactlyMeasurable[0].baseGrams, 5);
assert.equal(exactlyMeasurable[0].boosterGrams, 0);
console.log('Nearby scale plans preserve attainable targets, respect ingredient caps, and handle no-booster recipes.');

const fullBatch = captureBenchState(
  ingredients.slice(2, 18).map((i) => ({ id: i.id, pct: Math.min(i.max, 0.9) * 0.81, role: 'flavour' })),
  6,
  20,
  defaultMixSettings()
);
const fullSearch = scaleRoundSearch(fullBatch, 1, true, true);
assert.equal(fullBatch.amounts.length, 16);
assert.equal(fullSearch.next().done, false, 'large batches yield control before completion');
assert(completeScaleSearch(fullBatch, 1, true, true).length > 0);
assert.equal(recipeBatchVolume({ volume: 10, mixSettings: { batchVolume: 9.96 } }), 9.96);
assert.equal(recipeBatchVolume({ volume: 10 }), 10);
assert.equal(recipeBatchVolume({ volume: 10, mixSettings: { batchVolume: -1 } }), 10);
console.log('16-flavour search yields control and saved batch volumes use the current recipe settings.');

// Flavour profile solver, pinned character, and taste references
const originalProfile = captureBenchState(
  [
    { id: 16, pct: 30, role: 'berry' },
    { id: 17, pct: 15, role: 'candy' },
    { id: 3, pct: 1, role: 'cool', locked: true }
  ],
  6,
  10,
  defaultMixSettings()
);
const oldProfile = estimateFlavour(originalProfile.amounts, 10);
const lessSweet = tuneFlavour(
  originalProfile,
  originalProfile.amounts,
  { sweet: { value: oldProfile.sweet - 10, weight: 3 } },
  { flexible: false, nicotine: true },
  new Set([3]),
  { 16: 50, 17: 35, 3: 2 }
);
const trialAmounts = originalProfile.amounts.map((p) => ({ ...p, ml: p.ml + (p.id === 17 ? 0.6 : 0) }));
const character = tuneFlavour(
  originalProfile,
  trialAmounts,
  { cassis: { value: oldProfile.cassis, weight: 4 } },
  { flexible: true, nicotine: true },
  new Set([17, 3]),
  { 16: 50, 17: 35, 3: 2 }
);
assert(lessSweet.bottle.result.valid);
assert(lessSweet.score.sweet < oldProfile.sweet - 3);
near(lessSweet.bottle.result.actual, 6);
near(lessSweet.bottle.result.rows.find((r) => r.id === 3).ml, 0.1);
assert(character.bottle.result.valid);
near(character.bottle.result.actual, 6);
near(character.bottle.result.rows.find((r) => r.id === 17).ml, 2.1);
assert(Math.abs(character.score.cassis - oldProfile.cassis) < Math.abs(estimateFlavour(trialAmounts, 10.6).cassis - oldProfile.cassis));
assert(character.bottle.parts.find((p) => p.id === 16).pct <= 50);
assert(compareBench(originalProfile, originalProfile.amounts.map((p) => (p.id === 3 ? { ...p, ml: 0.3 } : p)))[0].result.rows.find((r) => r.id === 3).pct > 2);
assert.equal(tasteReference(ingredients[3]), 2);
assert(flavourProfileGoals(oldProfile, { intensity: oldProfile.intensity / 2 }, ['cool']).cassis.value < oldProfile.cassis);
assert.equal(profileTargetSummary('sweet', 50, 77, 52, false), 'Sweetness 50 → 52 (target 77)');
assert.equal(profileTargetSummary('sweet', 50, 40, 40, false), 'Sweetness 50 → 40');
assert.equal(profileTargetSummary('cassis', 46, 46, 48, true), 'Cassis up 2');
console.log('Flavour proposals respect nicotine and ingredient locks, retain pinned character, and allow manual taste overrides.');

// Backup schema validation and recipe naming helpers
assert.equal(recipeNameKey('  Café  '), recipeNameKey('Cafe\u0301'));
assert.ok(variationName('A'.repeat(120)).length <= 100);
assert.equal(
  validateBackup({
    format: 'misty-secrets-v1',
    notebook: {
      custom: [
        {
          id: 'custom-1',
          name: 'Test',
          profile: 'Berry',
          complexity: 2,
          parts: [{ id: 16, pct: 50, role: 'Base' }],
          mixSettings: { ...defaultMixSettings(), target: 6, batchVolume: 10 }
        }
      ],
      journal: [
        {
          id: 'batch-1',
          name: 'Test',
          date: '2026-11-30',
          volume: 10,
          target: 6,
          rating: 4,
          notes: 'Nice',
          parts: [{ id: 16, pct: 50, role: 'Base' }]
        }
      ],
      favs: ['preset-9']
    }
  }),
  true
);
assert.equal(validateBackup({ format: 'wrong', notebook: { custom: [], journal: [], favs: [] } }), false);
assert.equal(
  validateBackup({
    format: 'misty-secrets-v1',
    notebook: {
      custom: [{ id: 'not-custom', name: 'Bad', profile: '', complexity: 1, parts: [] }],
      journal: [],
      favs: []
    }
  }),
  false
);
console.log('Backup schema validation and recipe naming checks passed.');

SEED.ingredients.forEach((item, idx) => {
  assert.equal(item.id, idx, `ingredient at index ${idx} has mismatched id ${item.id}`);
  assert.ok(item.density >= 1.0 && item.density <= 1.3, `ingredient ${item.id} density out of range: ${item.density}`);
  assert.ok(
    item.advisedDosagePct === null || (Number.isFinite(item.advisedDosagePct) && item.advisedDosagePct > 0),
    `ingredient ${item.id} has invalid advisedDosagePct: ${item.advisedDosagePct}`
  );
  if (item.type === 'Aroma concentrate' || item.type === 'Additive') {
    assert.ok(
      Number.isFinite(item.advisedDosagePct) && item.advisedDosagePct > 0,
      `concentrate/additive ${item.id} missing advisedDosagePct`
    );
    assert.ok(
      typeof item.advisedDosageNote === 'string' && item.advisedDosageNote.length > 0,
      `concentrate/additive ${item.id} missing advisedDosageNote`
    );
  }
  const artKey = flavourArt[item.id];
  assert.ok(artKey, `missing flavourArt key for ingredient ${item.id}`);
  const artPath = new URL(`./dist/art/${artKey}.webp`, import.meta.url);
  assert.equal(fs.existsSync(artPath), true, `missing art file for ingredient ${item.id}: ${artPath.pathname}`);
});
console.log(`${SEED.ingredients.length} ingredient invariants and art files verified.`);

for (const [id, artKey] of Object.entries(ingredientIllustration)) {
  const artPath = new URL(`./dist/art/${artKey}.webp`, import.meta.url);
  assert.equal(fs.existsSync(artPath), true, `missing flavour illustration for ingredient ${id}: ${artPath.pathname}`);
}
for (const item of SEED.ingredients) {
  const flavoured = item.id > 1;
  assert.equal(canComposeIngredient(item.id), flavoured, `ingredient ${item.id} composability should be ${flavoured}`);
  if (flavoured) {
    assert.ok(renderIngredientCompositeSVG(item.id).includes('<svg'), `ingredient ${item.id} should render a composed SVG`);
  }
}
for (const [id, map] of Object.entries(INGREDIENT_MOTIFS)) {
  for (const motifId of Object.keys(map)) assert.ok(MOTIFS[motifId], `ingredient ${id} maps unknown motif ${motifId}`);
}
for (const m of Object.values(MOTIFS)) {
  assert.equal(fs.existsSync(new URL(`./dist/${m.src}`, import.meta.url)), true, `missing motif sprite ${m.src}`);
}
const composedSample = renderIngredientCompositeSVG(27);
assert.ok(composedSample.includes('<svg') && composedSample.includes('viewBox="0 0 640 420"'), 'ingredient 27 SVG should use stock viewBox');
console.log('Ingredient flavour illustrations and single-ingredient compositor checks passed.');

// Carrier PG/VG mix ratio, autoScaleParts, and axisContributors
near(ref.carrierMix.pgPct + ref.carrierMix.vgPct + ref.carrierMix.vegetolPct, 100);
assert.ok(ref.carrierMix.pgPct > 55 && ref.carrierMix.vgPct < 45, 'Deep Cassis Astaire should be PG-leaning');
const shortfillMix = calculate([{ id: 2, pct: 80, role: 'base' }], 3, 10, { ...defaultMixSettings(), baseNic: 0 });
assert.ok(shortfillMix.valid && shortfillMix.carrierMix.vgPct > 55, '80% 40/60 shortfill should report >55% VG');

const scaled = autoScaleParts(
  [
    { id: 16, pct: 30, locked: false },
    { id: 7, pct: 20, locked: false },
    { id: 10, pct: 10, locked: true }
  ],
  0,
  40
);
near(scaled[0].pct, 40);
near(scaled[1].pct, 10);
near(scaled[2].pct, 10);
assert.equal(scaled[0].locked, true);

const contrib = axisContributors(originalProfile.amounts, 10);
assert.equal(contrib.cassis[0].id, 16);
assert.equal(contrib.cassis[0].sharePct, 100);
assert.ok(contrib.cool.some((c) => c.id === 3) && contrib.cool.some((c) => c.id === 16));
console.log('Carrier PG/VG mix, auto-scale parts, and flavour contributor attribution verified.');

// Original hand-made art is protected: it must never be deleted or unmapped silently, even once the
// compositor draws every recipe. Removing an entry here is a deliberate, owner-approved decision.
const PROTECTED_ORIGINAL_ART = [
  'recipe-preset-0-tropical-citrus-cooler',
  'recipe-preset-1-tutti-frutti-lemonade',
  'recipe-preset-2-blackcurrant-violet-candy',
  'recipe-preset-3-banana-caramel-candy',
  'recipe-preset-4-red-berry-ice',
  'recipe-preset-5-bubblegum-banana-ice',
  'recipe-preset-6-layered-tropical-orchard',
  'recipe-preset-7-double-banana-bubblegum',
  'recipe-preset-8-deep-red-berry-layers',
  'recipe-preset-9-deep-cassis-astaire',
  'recipe-preset-10-blackcurrant-bubblegum-fizz',
  'flavour/ingredient-00-neutral-base',
  'flavour/ingredient-01-nicotine-booster',
  'flavour/ingredient-02-tropi-cool',
  'flavour/ingredient-03-solubarome-menthol',
  'flavour/ingredient-04-red-astaire',
  'flavour/ingredient-05-aromea-piment',
  'flavour/ingredient-06-citron-givre-concentrate',
  'flavour/ingredient-07-pinkman',
  'flavour/ingredient-08-banana-concentrate',
  'flavour/ingredient-09-caramel',
  'flavour/ingredient-10-bonbon-violette',
  'flavour/ingredient-11-citron-givre-liquid',
  'flavour/ingredient-12-aromea-cristaux-menthe',
  'flavour/ingredient-13-citron-limette',
  'flavour/ingredient-14-fraise-glacee',
  'flavour/ingredient-15-bonbon-banane-liquid',
  'flavour/ingredient-16-cassis-frais',
  'flavour/ingredient-17-fogz-bubblegum',
];
const mappedOriginalArt = new Set([...Object.values(recipeArtwork), ...Object.values(ingredientIllustration)]);
for (const key of PROTECTED_ORIGINAL_ART) {
  assert.equal(fs.existsSync(new URL(`./dist/art/${key}.webp`, import.meta.url)), true, `protected original art deleted: dist/art/${key}.webp`);
  assert.ok(mappedOriginalArt.has(key), `protected original art is no longer mapped in dist/data.js: ${key}`);
}
console.log(`${PROTECTED_ORIGINAL_ART.length} protected original art files present and mapped.`);
