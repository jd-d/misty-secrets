import { flavourAxes, flavourTraits, ingredients } from './data.js?v=e17c00c';
import { calculate } from './calculator.js?v=e17c00c';
import { benchEpsilon } from './bench-engine.js?v=e17c00c';

export function availableFlavourAxes(amounts) {
  const traits = amounts.flatMap((p) => Object.keys(flavourTraits(p.id)));
  return Object.keys(flavourAxes).filter((key) => key === 'intensity' || traits.includes(key));
}

export function estimateFlavour(amounts, volume, ingList = ingredients) {
  const scores = Object.fromEntries(Object.keys(flavourAxes).map((key) => [key, 0]));
  for (const part of amounts) {
    const ingredient = ingList[part.id];
    const reference =
      ingredient.type === 'Additive' || ingredient.type === 'Aroma concentrate'
        ? ingredient.default
        : (ingredient.soft ?? 45);
    const load = (((part.ml / volume) * 100) / reference) * 0.55;
    scores.intensity += load;
    for (const [key, weight] of Object.entries(flavourTraits(part.id))) {
      scores[key] += load * weight;
    }
  }
  for (const key of Object.keys(scores)) {
    scores[key] = 100 * -Math.expm1(-scores[key]);
  }
  return scores;
}

export function axisContributors(amounts, volume, ingList = ingredients) {
  const buckets = Object.fromEntries(Object.keys(flavourAxes).map((key) => [key, []]));
  if (!volume || volume <= 0) return buckets;
  for (const part of amounts) {
    if (!(part.ml > 0)) continue;
    const ingredient = ingList[part.id];
    if (!ingredient) continue;
    const reference =
      ingredient.type === 'Additive' || ingredient.type === 'Aroma concentrate'
        ? ingredient.default
        : (ingredient.soft ?? 45);
    const load = (((part.ml / volume) * 100) / reference) * 0.55;
    if (load <= 1e-6) continue;
    buckets.intensity.push({ id: part.id, name: ingredient.name, load });
    for (const [key, weight] of Object.entries(flavourTraits(part.id))) {
      if (buckets[key] && weight > 0) {
        buckets[key].push({ id: part.id, name: ingredient.name, load: load * weight });
      }
    }
  }
  return Object.fromEntries(
    Object.entries(buckets).map(([key, items]) => {
      const total = items.reduce((sum, item) => sum + item.load, 0);
      if (total <= 1e-9) return [key, []];
      return [
        key,
        items
          .sort((a, b) => b.load - a.load)
          .map(({ id, name, load }) => ({ id, name, sharePct: Math.round((load / total) * 100) }))
      ];
    })
  );
}

export function flavourBottle(original, amounts, locks, ingList = ingredients) {
  const used = amounts.reduce((sum, p) => sum + p.ml, 0);
  const size = locks.flexible ? used + original.base + original.booster : original.volume;
  if (!Number.isFinite(size) || size <= benchEpsilon) return { size, parts: [], violation: 1 };
  const settings = {
    ...original.settings,
    exactAmounts: true,
    nicotineLocked: locks.nicotine,
    boosterPct: locks.nicotine ? 0 : (original.booster / size) * 100
  };
  const next = amounts.map(({ ml, ...p }) => {
    const pct = ml <= size + benchEpsilon ? Math.min(100, (ml / size) * 100) : (ml / size) * 100;
    return { ...p, pct, desiredPct: pct };
  });
  const target = original.nicotine;
  const result = calculate(next, target, size, settings, ingList);
  const room = size - used;
  const violation = locks.nicotine
    ? Math.max(0, -room, ((result.min - target) * size) / 20, ((target - result.max) * size) / 20)
    : Math.max(0, original.booster - room);
  return {
    mode: locks.flexible ? 'flexible' : locks.nicotine ? 'strength' : 'size',
    name: 'Flavour profile',
    size,
    parts: next,
    settings,
    target,
    result,
    violation
  };
}

export function tuneFlavour(original, requested, goals, locks, fixed, preferences, ingList = ingredients) {
  const amounts = requested.map((p) => ({ ...p }));
  const starting = requested.map((p) => p.ml);
  const referenceSize = locks.flexible
    ? starting.reduce((sum, ml) => sum + ml, original.base + original.booster)
    : original.volume;
  const capped = requested.map((p) => Math.max((p.ml / Math.max(benchEpsilon, referenceSize)) * 100, preferences[p.id] ?? 0));
  const adjustable = amounts.flatMap((p, i) => (!fixed.has(p.id) && p.ml > 0 ? [i] : []));

  function inspect() {
    const bottle = flavourBottle(original, amounts, locks, ingList);
    const score = estimateFlavour(amounts, Math.max(benchEpsilon, bottle.size), ingList);
    const error = Object.entries(goals).reduce((sum, [key, { value, weight }]) => sum + weight * (score[key] - value) ** 2, 0);
    const change = amounts.reduce((sum, p, i) => sum + Math.abs(p.ml - starting[i]), 0);
    const exceeds = adjustable.reduce((sum, i) => sum + Math.max(0, amounts[i].ml - (capped[i] / 100) * bottle.size), 0);
    return { bottle, score, change, rank: [bottle.violation + exceeds, error + (0.15 * 100 * change) / original.volume] };
  }

  let best = inspect();
  for (const step of [0.08, 0.04, 0.02, 0.01, 0.004, 0.0015, 0.0005, 0.00015]) {
    for (let pass = 0; pass < 4; pass++) {
      let improved = false;
      for (const i of adjustable) {
        const value = amounts[i].ml;
        let next = value;
        for (const direction of [-1, 1]) {
          amounts[i].ml = Math.max(0, value + direction * step * original.volume);
          const trial = inspect();
          if (
            trial.rank[0] < best.rank[0] - benchEpsilon ||
            (Math.abs(trial.rank[0] - best.rank[0]) <= benchEpsilon && trial.rank[1] < best.rank[1] - benchEpsilon)
          ) {
            best = trial;
            next = amounts[i].ml;
            improved = true;
          }
        }
        amounts[i].ml = next;
      }
      if (!improved) break;
    }
  }
  return { ...best, bottle: best.bottle.result?.valid && best.rank[0] <= benchEpsilon ? best.bottle : null };
}

export function profileDifference(key, before, after) {
  const delta = Math.round(after) - Math.round(before);
  const label = flavourAxes[key];
  return Math.abs(delta) <= 1 ? label + ' held close' : label + (delta > 0 ? ' up ' : ' down ') + Math.abs(delta);
}

export function profileTargetSummary(key, baseline, target, after, pinned) {
  if (pinned) return profileDifference(key, baseline, after);
  const label = flavourAxes[key];
  const start = Math.round(baseline);
  const end = Math.round(after);
  const goal = Math.round(target);
  if (Math.abs(end - goal) <= 1) return `${label} ${start} → ${end}`;
  return `${label} ${start} → ${end} (target ${goal})`;
}

export function flavourProfileGoals(baseline, targets, pins) {
  const goals = {};
  if (targets.intensity !== undefined && baseline.intensity > 0) {
    // If intensity is the main request, keep the relative flavour contributions close.
    const intensity = Math.min(99.9, targets.intensity);
    const multiplier = Math.log1p(-intensity / 100) / Math.log1p(-baseline.intensity / 100);
    for (const [key, value] of Object.entries(baseline)) {
      if (key === 'intensity' || !value) continue;
      const scaled = 100 * -Math.expm1(multiplier * Math.log1p(-value / 100));
      goals[key] = { value: scaled, weight: 0.35 };
    }
  }
  for (const key of pins) goals[key] = { value: baseline[key], weight: 4 };
  for (const [key, value] of Object.entries(targets)) goals[key] = { value, weight: 2 };
  return goals;
}

export function keepCharacterOption(original, amounts, pins, locks, ceilings, ingList = ingredients) {
  const name = 'Keep the character';
  const available = availableFlavourAxes(amounts);
  const keys = [...pins].filter((key) => available.includes(key));
  if (!keys.length) return { mode: 'character', name, reason: 'Pin a flavour trait on the Flavour Profile card.' };
  const baseline = estimateFlavour(original.amounts, original.volume, ingList);
  const goals = Object.fromEntries(keys.map((key) => [key, { value: baseline[key], weight: 3 }]));
  const fixed = new Set(
    amounts
      .filter((p) => {
        const before = original.amounts.find((a) => a.id === p.id);
        return p.locked || Math.abs(p.ml - (before?.ml ?? 0)) > benchEpsilon;
      })
      .map((p) => p.id)
  );
  const plan = tuneFlavour(original, amounts, goals, locks, fixed, ceilings, ingList);
  if (!plan.bottle) return { mode: 'character', name, reason: 'The direct edits and current locks cannot fit together.' };
  const drift = keys.map((key) => profileDifference(key, baseline[key], plan.score[key]));
  const shifts = available
    .filter((key) => !keys.includes(key))
    .map((key) => ({ key, change: Math.abs(plan.score[key] - baseline[key]) }))
    .sort((a, b) => b.change - a.change);
  if (shifts[0]?.change >= 3) {
    const key = shifts[0].key;
    drift.push(profileDifference(key, baseline[key], plan.score[key]));
  }
  return { ...plan.bottle, name, mode: 'character', flexible: locks.flexible, profileNote: drift.join(' · ') };
}
