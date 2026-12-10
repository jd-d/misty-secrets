import { ingredients } from './data.js?v=44ede50';
import { calculate } from './calculator.js?v=44ede50';

export const benchEpsilon = 1e-8;

export const benchModes = [
  ['flexible', 'Flexible volume'],
  ['size', 'Keep batch size'],
  ['strength', 'Keep size + nicotine']
];

export function captureBenchState(parts, target, volume, mixSettings, result = calculate(parts, target, volume, mixSettings)) {
  if (!result.valid) return null;
  return {
    volume,
    base: result.base,
    booster: result.booster,
    nicotine: result.actual,
    settings: { ...mixSettings },
    rows: result.rows,
    amounts: parts.map(({ balanceBasePct, ...p }) => ({ ...p, ml: (p.pct * volume) / 100 }))
  };
}

export function compareBench(original, amounts, ingList = ingredients) {
  const used = amounts.reduce((sum, p) => sum + p.ml, 0);
  return benchModes.map(([mode, name]) => {
    const flexible = mode === 'flexible';
    const locked = mode === 'strength';
    const size = flexible ? used + original.base + original.booster : original.volume;
    const unavailable = (reason) => ({ mode, name, size, reason });
    if (!Number.isFinite(size) || size <= benchEpsilon) return unavailable('The blend needs a positive volume.');
    if (used > size + benchEpsilon) return unavailable('The flavours exceed this batch size.');

    const next = amounts.map(({ ml, ...p }) => {
      const pct = Math.min(100, (ml / size) * 100);
      return { ...p, pct, desiredPct: pct };
    });
    const settings = {
      ...original.settings,
      exactAmounts: true,
      nicotineLocked: locked,
      boosterPct: (original.booster / size) * 100
    };
    // The nicotine lock computes a fresh base/booster split from this candidate.
    if (locked) settings.boosterPct = 0;

    const result = calculate(next, original.nicotine, size, settings, ingList);
    if (!result.valid) {
      if (used > size + benchEpsilon) return unavailable('The flavours exceed this batch size.');
      if (locked) return unavailable('The available base and booster cannot hold this nicotine strength.');
      return unavailable('There is too little plain base to make room for this edit.');
    }
    return { mode, name, size, parts: next, settings, result, target: original.nicotine };
  });
}

export function flexibleBenchTotal(session, fallbackVolume) {
  if (!session) return fallbackVolume;
  return session.original.base + session.original.booster + session.amounts.reduce((sum, p) => sum + p.ml, 0);
}

export function flexibleIngredientMl(percent, otherMl, currentMl) {
  if (otherMl <= benchEpsilon) return percent === 100 ? currentMl : percent === 0 ? 0 : null;
  if (percent >= 100) return null;
  return (percent * otherMl) / (100 - percent);
}
