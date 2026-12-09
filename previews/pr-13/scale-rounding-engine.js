import { ingredients } from './data.js?v=5abf82b';
import { StrengthEngine } from './strength-engine.js?v=5abf82b';
import { calculate, estimatedGrams } from './calculator.js?v=5abf82b';

export const roundEpsilon = 1e-8;

export function scaleTicks(grams, factor) {
  const ticks = grams * factor;
  const nearest = Math.round(ticks);
  if (Math.abs(ticks - nearest) < roundEpsilon) return [nearest];
  return [Math.floor(ticks), Math.ceil(ticks)];
}

export function roundDisplayMatch(a, b) {
  return a.toFixed(3) === b.toFixed(3);
}

export function formatScaleRoundReadout(beforeGrams, afterGrams, precision) {
  const changed = Math.abs(beforeGrams - afterGrams) > 1e-6;
  const afterText = afterGrams.toFixed(precision);
  if (!changed) return `${afterText} g`;
  const beforeText =
    precision >= 3 && estimatedGrams(beforeGrams) === afterText
      ? beforeGrams.toFixed(4)
      : estimatedGrams(beforeGrams);
  return `${beforeText} → ${afterText} g`;
}

export function* scaleRoundSearch(original, precision, keepVolume, keepNicotine, ingList = ingredients) {
  const factor = 10 ** precision;
  const { settings, amounts } = original;
  const formulations = amounts.map((part) => {
    const ingredient = StrengthEngine.effective(part, ingList);
    const old = part.ml * ingredient.density;
    return {
      part,
      ingredient,
      old,
      ceiling: Math.max(ingList[part.id].max, part.pct),
      ticks: scaleTicks(old, factor)
    };
  });

  const baseIngredient = ingList[0];
  const boosterIngredient = ingList[1];
  const baseNic = settings.baseNic;
  const boosterNic = boosterIngredient.nic;
  const baseDensity = baseIngredient.density;
  const boosterDensity = boosterIngredient.density;
  const originalBase = original.base * baseDensity;
  const originalBooster = original.booster * boosterDensity;
  const driftLimit =
    (2 / baseDensity +
      2 / boosterDensity +
      formulations.reduce((sum, row) => sum + (row.ticks.length > 1 ? 1 / row.ingredient.density : 0), 0)) /
    factor;
  const best = { both: null, volume: null, nicotine: null, nearest: null };
  const trial = Array(formulations.length);
  const chosenMl = Array(formulations.length);
  const restricted = formulations.flatMap(({ ceiling }, i) => (ceiling < 100 ? [i] : []));

  function consider(used, nicotine, flavourChange, baseTicks, boosterTicks) {
    if (baseTicks < 0 || boosterTicks < 0 || (!settings.boosterAvailable && boosterTicks)) return;
    const baseGrams = baseTicks / factor;
    const boosterGrams = boosterTicks / factor;
    const base = baseGrams / baseDensity;
    const booster = boosterGrams / boosterDensity;
    const size = used + base + booster;
    if (size <= roundEpsilon || Math.abs(size - original.volume) > driftLimit + roundEpsilon) return;
    for (const i of restricted) {
      if (chosenMl[i] * 100 > formulations[i].ceiling * size + roundEpsilon) return;
    }

    const actual = (nicotine + base * baseNic + booster * boosterNic) / size;
    const sizeDelta = Math.abs(size - original.volume);
    const nicDelta = Math.abs(actual - original.nicotine);
    const volumeMatch = sizeDelta < 0.001 && roundDisplayMatch(size, original.volume);
    const nicotineMatch = nicDelta < 0.001 && roundDisplayMatch(actual, original.nicotine);
    const change = flavourChange + Math.abs(baseGrams - originalBase) + Math.abs(boosterGrams - originalBooster);

    function tryPlan(key, priority) {
      const current = best[key];
      if (
        current &&
        (priority > current.priority + roundEpsilon ||
          (Math.abs(priority - current.priority) <= roundEpsilon && change >= current.change - roundEpsilon))
      ) {
        return;
      }
      best[key] = {
        priority,
        change,
        size,
        actual,
        volumeMatch,
        nicotineMatch,
        base,
        booster,
        baseGrams,
        boosterGrams,
        ticks: trial.slice()
      };
    }

    if (keepVolume && volumeMatch && keepNicotine && nicotineMatch) tryPlan('both', 0);
    if (keepVolume) tryPlan('volume', volumeMatch ? 0 : sizeDelta);
    if (keepNicotine) tryPlan('nicotine', nicotineMatch ? 0 : nicDelta);
    tryPlan('nearest', 0);
  }

  function finish(used, nicotine, flavourChange) {
    const volumeRoom = original.volume - used;
    const nicotineRoom = original.nicotine * used - nicotine;
    const baseEffect = baseNic - original.nicotine;
    const boosterEffect = boosterNic - original.nicotine;

    function around(base, booster) {
      for (const baseTick of scaleTicks(Math.max(0, base), factor)) {
        for (const boosterTick of scaleTicks(Math.max(0, booster), factor)) {
          consider(used, nicotine, flavourChange, baseTick, boosterTick);
        }
      }
    }

    around(originalBase, originalBooster);

    // The continuous solution points us to nearby grid readings for both targets.
    const idealBooster = settings.boosterAvailable
      ? Math.max(0, Math.min(volumeRoom, (nicotineRoom - baseEffect * volumeRoom) / (boosterNic - baseNic)))
      : 0;
    if (keepVolume || keepNicotine) around((volumeRoom - idealBooster) * baseDensity, idealBooster * boosterDensity);

    // Search along each requested constraint at nearby booster readings.
    const boosterTicks = new Set([0, ...scaleTicks(idealBooster * boosterDensity, factor)]);
    if (settings.boosterAvailable) {
      for (const start of [...boosterTicks, ...scaleTicks(originalBooster, factor)]) {
        for (let offset = -2; offset <= 2; offset++) if (start + offset >= 0) boosterTicks.add(start + offset);
      }
    }
    for (const tick of boosterTicks) {
      const ml = tick / factor / boosterDensity;
      if (keepVolume) around((volumeRoom - ml) * baseDensity, tick / factor);
      if (keepNicotine && Math.abs(baseEffect) > roundEpsilon) {
        around(((nicotineRoom - boosterEffect * ml) / baseEffect) * baseDensity, tick / factor);
      }
    }
    if (keepNicotine && settings.boosterAvailable && Math.abs(boosterEffect) > roundEpsilon) {
      for (const base of [0, originalBase, Math.max(0, volumeRoom - idealBooster) * baseDensity]) {
        around(base, ((nicotineRoom - (baseEffect * base) / baseDensity) / boosterEffect) * boosterDensity);
      }
    }
  }

  let combinations = 0;
  function* visit(index, used, nicotine, change) {
    if (index === formulations.length) {
      finish(used, nicotine, change);
      if (++combinations % 32 === 0) yield;
      return;
    }
    const { ingredient, old, ticks } = formulations[index];
    for (const tick of ticks) {
      const grams = tick / factor;
      const ml = grams / ingredient.density;
      trial[index] = tick;
      chosenMl[index] = ml;
      yield* visit(index + 1, used + ml, nicotine + ml * ingredient.nic, change + Math.abs(grams - old));
    }
  }

  yield* visit(0, 0, 0, 0);

  if (best.both) return [{ ...best.both, label: 'Keep volume and nicotine' }];
  const choices = [];
  const add = (plan, label) => {
    if (!plan) return;
    if (
      choices.some(
        (other) =>
          other.baseGrams === plan.baseGrams &&
          other.boosterGrams === plan.boosterGrams &&
          other.ticks.every((tick, i) => tick === plan.ticks[i])
      )
    ) {
      return;
    }
    choices.push({ ...plan, label });
  };
  if (keepVolume) add(best.volume, best.volume?.volumeMatch ? 'Keep volume' : 'Closest to target volume');
  if (keepNicotine) add(best.nicotine, best.nicotine?.nicotineMatch ? 'Keep nicotine' : 'Closest to target nicotine');
  if (!choices.length || (keepVolume !== keepNicotine && !choices.some((p) => (keepVolume ? p.volumeMatch : p.nicotineMatch)))) {
    add(best.nearest, 'Smallest weight changes');
  }
  return choices;
}

export async function scaleRoundPlans(original, precision, keepVolume, keepNicotine, stillOpen) {
  const search = scaleRoundSearch(original, precision, keepVolume, keepNicotine);
  while (stillOpen()) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (!stillOpen()) return null;
    const deadline = performance.now() + 8;
    do {
      const step = search.next();
      if (step.done) return step.value;
    } while (performance.now() < deadline);
  }
  return null;
}

export function buildScaleRoundResult(plan, original, precision, keepVolume, keepNicotine, ingList = ingredients) {
  const factor = 10 ** precision;
  const next = original.amounts.map(({ ml, ...p }, i) => {
    const density = StrengthEngine.effective(p, ingList).density;
    const pct = Math.min(100, (plan.ticks[i] / factor / density / plan.size) * 100);
    return { ...p, pct, desiredPct: pct };
  });
  const settings = {
    ...original.settings,
    exactAmounts: true,
    nicotineLocked: keepNicotine && plan.nicotineMatch,
    boosterPct: (plan.booster / plan.size) * 100
  };
  const rounded = calculate(next, plan.actual, plan.size, settings, ingList);
  if (!rounded.valid || rounded.rows.some((r) => Math.abs(r.g * factor - Math.round(r.g * factor)) > 1e-6)) {
    return null;
  }
  return {
    mode: !keepVolume || !plan.volumeMatch ? 'flexible' : 'size',
    size: plan.size,
    parts: next,
    settings,
    result: rounded,
    target: plan.actual
  };
}
