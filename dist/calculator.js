import { ingredients } from './data.js';
import { StrengthEngine } from './strength-engine.js';

export function defaultMixSettings() {
  return { nicotineLocked: true, baseNic: 6, boosterAvailable: true, boosterPct: 0 };
}

export function validBatchVolume(value) {
  return Number.isFinite(value) && value > 0;
}

export function recipeBatchVolume(recipe) {
  const stored = recipe.mixSettings?.batchVolume;
  return validBatchVolume(stored) ? stored : recipe.volume;
}

export function formatNicotine(value) {
  return value == null ? '—' : String(+value.toFixed(3));
}

export function benchNumber(n) {
  return String(+n.toFixed(3));
}

export function tasteReference(ingredient) {
  return ingredient.soft ?? (ingredient.max < 100 ? ingredient.max : null);
}

export function scaleReading(grams, precision = 3) {
  const factor = 10 ** precision;
  if (grams > 0 && grams * factor < 1 - 1e-9) return null;
  return Math.round(grams * factor + 1e-9) / factor;
}

export function belowScaleText(precision = 3) {
  return `Below your ${(10 ** -precision).toFixed(precision)} g scale increment`;
}

export function estimatedGrams(grams) {
  if (grams >= 0.0005) return grams.toFixed(3);
  return grams >= 0.0000005 ? grams.toFixed(6) : grams.toExponential(2);
}

export function weightTargetInfo(row, mixingUnit = 'g', weightPrecision = 3) {
  const amount = mixingUnit === 'ml' ? row.ml : row.g;
  if (mixingUnit === 'ml') {
    return { primary: amount.toFixed(3), unit: 'ml', note: null };
  }
  const reading = scaleReading(amount, weightPrecision);
  if (reading === null) {
    return { primary: estimatedGrams(amount), unit: 'g', note: belowScaleText(weightPrecision) };
  }
  const recipeGrams = estimatedGrams(amount);
  const note = Math.abs(reading - Number(recipeGrams)) > 1e-9 ? `${recipeGrams} g in recipe` : null;
  return { primary: reading.toFixed(weightPrecision), unit: 'g', note };
}

export function calculate(ps, target, volume, settings = defaultMixSettings(), ingList = ingredients) {
  const rows = ps.map((p) => ({
    ...p,
    ingredient: StrengthEngine.effective(p, ingList),
    ml: (volume * p.pct) / 100
  }));
  const used = rows.reduce((a, r) => a + r.ml, 0);
  const nicotine = rows.reduce((a, r) => a + r.ml * r.ingredient.nic, 0);
  const remaining = volume - used;
  const { nicotineLocked, baseNic, boosterAvailable, boosterPct } = settings;
  const boosterNic = ingList[1].nic;
  const min = (nicotine + remaining * baseNic) / volume;
  const max = boosterAvailable ? (nicotine + remaining * boosterNic) / volume : min;
  const requested = boosterAvailable
    ? nicotineLocked
      ? ((target - min) * volume) / (boosterNic - baseNic)
      : (volume * boosterPct) / 100
    : 0;
  const tolerance = volume * 1e-9;
  const valid =
    remaining >= -tolerance &&
    (nicotineLocked ? target >= min - 1e-8 && target <= max + 1e-8 : requested <= remaining + tolerance);
  const booster = Math.max(0, Math.min(remaining, requested));
  const base = Math.max(0, remaining - booster);
  const result = rows
    .filter((r) => r.ml > 1e-9)
    .map(({ ingredient: i, ...r }) => ({
      id: r.id,
      name: i.name,
      pct: r.pct,
      ml: r.ml,
      g: r.ml * i.density,
      nic: i.nic,
      role: r.role,
      hypothetical: !!r.hypothetical
    }));

  let carrierMix = null;
  if (valid) {
    const baseName = baseNic === ingList[0].nic ? ingList[0].name : 'Neutral base 0 mg/ml';
    if (base > 1e-8) {
      result.push({
        id: 0,
        name: baseName,
        pct: (base / volume) * 100,
        ml: base,
        g: base * ingList[0].density,
        nic: baseNic,
        role: 'Auto-balanced base'
      });
    }
    if (booster > 1e-8) {
      result.push({
        id: 1,
        name: ingList[1].name,
        pct: (booster / volume) * 100,
        ml: booster,
        g: booster * ingList[1].density,
        nic: boosterNic,
        role: nicotineLocked ? 'Auto-balanced booster' : 'Manual booster'
      });
    }
    let pgMl = 0;
    let vgMl = 0;
    let vegetolMl = 0;
    for (const r of result) {
      const ing = ingList[r.id];
      if (!ing || r.ml <= 0) continue;
      const pg = Number.isFinite(ing.pg) ? ing.pg : Number.isFinite(ing.vg) || Number.isFinite(ing.vegetol) ? 0 : 100;
      const vg = Number.isFinite(ing.vg) ? ing.vg : 0;
      const vegetol = Number.isFinite(ing.vegetol) ? ing.vegetol : 0;
      const sum = pg + vg + vegetol;
      if (sum > 0) {
        pgMl += r.ml * (pg / sum);
        vgMl += r.ml * (vg / sum);
        vegetolMl += r.ml * (vegetol / sum);
      }
    }
    const totalCarrier = pgMl + vgMl + vegetolMl;
    if (totalCarrier > 1e-9) {
      carrierMix = {
        pgPct: (pgMl / totalCarrier) * 100,
        vgPct: (vgMl / totalCarrier) * 100,
        vegetolPct: (vegetolMl / totalCarrier) * 100
      };
    }
  }

  return {
    valid,
    rows: result,
    base,
    booster,
    used,
    min,
    max,
    carrierMix,
    totalG: result.reduce((a, r) => a + r.g, 0),
    actual: valid ? Math.max(0, (nicotine + base * baseNic + booster * boosterNic) / volume) : null
  };
}

export function balanceInputs(ps) {
  return ps.map(({ balanceBasePct, ...p }) => ({
    ...p,
    pct: Number.isFinite(balanceBasePct) ? balanceBasePct : p.pct
  }));
}

export function autoScaleParts(ps, index, newPct) {
  const clean = balanceInputs(ps);
  const targetPct = Math.max(0, Math.min(100, newPct));
  const oldTotal = clean.reduce((sum, p) => sum + p.pct, 0);
  const lockedOther = clean.reduce((sum, p, n) => (n !== index && p.locked ? sum + p.pct : sum), 0);
  const clampedPct = Math.min(targetPct, Math.max(0, 100 - lockedOther));
  const freeOther = clean.reduce((sum, p, n) => (n !== index && !p.locked ? sum + p.pct : sum), 0);
  const desiredRemaining = Math.max(0, Math.min(100, oldTotal) - clampedPct - lockedOther);
  const scale =
    freeOther > 1e-9
      ? Math.min((100 - clampedPct - lockedOther) / freeOther, desiredRemaining / freeOther)
      : 0;
  return clean.map((p, n) => {
    if (n === index) return { ...p, pct: clampedPct, desiredPct: clampedPct, locked: true };
    if (p.locked || freeOther <= 1e-9) return p;
    const pct = Math.max(0, p.pct * scale);
    return { ...p, pct, desiredPct: pct };
  });
}

/** True when fitting would scale every unlocked flavour part to (near) zero, i.e. empty the recipe. */
export function fitEmptiesRecipe(before, after) {
  const hadFlavour = before.some((p) => !p.locked && p.pct > 1e-9);
  return hadFlavour && after.every((p) => p.locked || p.pct < 1e-6);
}

export function fitParts(ps, target, volume, settings, strengthMode = false, ingList = ingredients) {
  if (strengthMode && settings.nicotineLocked) return { changed: false, parts: ps };
  const original = balanceInputs(ps);
  if (calculate(original, target, volume, settings, ingList).valid) {
    return { changed: false, parts: original };
  }

  const atScale = (scale) =>
    original.map((p) => ({
      ...p,
      pct: p.locked ? p.pct : p.pct * scale,
      desiredPct: p.desiredPct ?? p.pct
    }));

  const zero = calculate(atScale(0), target, volume, settings, ingList);
  const full = calculate(atScale(1), target, volume, settings, ingList);
  const constraints = [[zero.used - volume, full.used - volume]];
  if (settings.nicotineLocked) {
    constraints.push([zero.min - target, full.min - target], [target - zero.max, target - full.max]);
  } else if (settings.boosterAvailable) {
    const booster = (volume * settings.boosterPct) / 100;
    constraints.push([zero.used + booster - volume, full.used + booster - volume]);
  }

  let lo = 0;
  let hi = 1;
  for (const [start, end] of constraints) {
    const change = end - start;
    if (Math.abs(change) < 1e-12) {
      if (start > 1e-9) return { changed: false, parts: original };
    } else if (change > 0) {
      hi = Math.min(hi, -start / change);
    } else {
      lo = Math.max(lo, -start / change);
    }
  }

  if (hi < lo - 1e-10) return { changed: false, parts: original };
  const fitted = atScale(Math.max(lo, hi - 1e-8));
  if (!calculate(fitted, target, volume, settings, ingList).valid) {
    return { changed: false, parts: original };
  }
  return { changed: true, parts: fitted };
}

export function mixConflict(result, volume, settings) {
  if (result.used > volume + 1e-8) return 'The flavour amounts exceed the bottle volume.';
  if (!settings.nicotineLocked) return 'Reduce the booster or flavour amounts to fit the bottle.';
  if (Math.abs(result.min - result.max) < 1e-8) {
    return 'With the current ingredients and no booster, this blend is ' + formatNicotine(result.min) + ' mg/ml.';
  }
  return (
    'With these amounts and this base, the achievable range is ' +
    formatNicotine(result.min) +
    '–' +
    formatNicotine(result.max) +
    ' mg/ml.'
  );
}

export function eligibleStrength(id, ingList = ingredients) {
  return ['Ready e-liquid', 'Nicotine salt e-liquid'].includes(ingList[id]?.type);
}

export function validVariants(v, ingList = ingredients) {
  return (
    v === undefined ||
    (v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Object.entries(v).every(
        ([id, rows]) =>
          eligibleStrength(+id, ingList) &&
          Array.isArray(rows) &&
          rows.length <= 24 &&
          new Set(rows.map((x) => x.key)).size === rows.length &&
          rows.every(
            (x) =>
              typeof x.key === 'string' &&
              x.key.length < 100 &&
              Number.isFinite(x.nic) &&
              x.nic >= 0 &&
              x.nic <= 20 &&
              Number.isFinite(x.density) &&
              x.density >= 1 &&
              x.density <= 1.3 &&
              typeof x.owned === 'boolean'
          )
      ))
  );
}

export function validMixSettings(s) {
  return (
    s === undefined ||
    (s &&
      typeof s.nicotineLocked === 'boolean' &&
      [0, 6].includes(s.baseNic) &&
      typeof s.boosterAvailable === 'boolean' &&
      Number.isFinite(s.boosterPct) &&
      s.boosterPct >= 0 &&
      s.boosterPct <= 100 &&
      Number.isFinite(s.target) &&
      s.target >= 0 &&
      s.target <= 20 &&
      (s.batchVolume === undefined || validBatchVolume(s.batchVolume)) &&
      (s.flexibleVolume === undefined || typeof s.flexibleVolume === 'boolean') &&
      (s.exactAmounts === undefined || typeof s.exactAmounts === 'boolean'))
  );
}

export function validParts(ps, ingList = ingredients) {
  return (
    Array.isArray(ps) &&
    ps.length <= Math.max(16, ingList.length - 2) &&
    new Set(ps.map((p) => p.id)).size === ps.length &&
    ps.every(
      (p) =>
        Number.isInteger(p.id) &&
        p.id >= 2 &&
        p.id < ingList.length &&
        Number.isFinite(p.pct) &&
        p.pct >= 0 &&
        p.pct <= 100 &&
        typeof p.role === 'string' &&
        (p.strength === undefined || (Number.isFinite(p.strength) && p.strength >= 0 && p.strength <= 20)) &&
        (p.variantDensity === undefined ||
          (Number.isFinite(p.variantDensity) && p.variantDensity >= 1 && p.variantDensity <= 1.3)) &&
        (p.hypothetical === undefined || typeof p.hypothetical === 'boolean')
    )
  );
}

export function validateBackup(a, ingList = ingredients) {
  return !!(
    a &&
    a.format === 'misty-secrets-v1' &&
    validVariants(a.notebook?.variants, ingList) &&
    a.notebook &&
    ['custom', 'journal', 'favs'].every((k) => Array.isArray(a.notebook[k])) &&
    a.notebook.custom.every(
      (r) =>
        typeof r.id === 'string' &&
        r.id.startsWith('custom-') &&
        typeof r.name === 'string' &&
        typeof r.profile === 'string' &&
        Number.isFinite(r.complexity) &&
        validParts(r.parts, ingList) &&
        validMixSettings(r.mixSettings)
    ) &&
    a.notebook.journal.every(
      (j) =>
        typeof j.id === 'string' &&
        typeof j.name === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(j.date) &&
        validBatchVolume(j.volume) &&
        Number.isFinite(j.target) &&
        j.target >= 0 &&
        j.target <= 20 &&
        validMixSettings(j.mixSettings) &&
        Number.isInteger(j.rating) &&
        j.rating >= 0 &&
        j.rating <= 5 &&
        typeof j.notes === 'string' &&
        validParts(j.parts, ingList)
    ) &&
    a.notebook.favs.every((f) => typeof f === 'string')
  );
}

export function recipeNameKey(name) {
  return name.trim().normalize('NFC').toLowerCase();
}

export function variationName(name) {
  const suffix = ' · my variation';
  return name.trim().slice(0, 100 - suffix.length).trimEnd() + suffix;
}
