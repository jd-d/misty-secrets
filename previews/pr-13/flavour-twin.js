// Flavour twins: a brand's premixed liquid and its own aroma concentrate that should taste (roughly) the same.
// Links are curated offline via the `flavourTwin` key in data.js. Pure functions, no DOM.
import { ingredients } from './data.js?v=b04e541';
import { fitParts } from './calculator.js?v=b04e541';

export function isConcentrate(i) {
  return /concentrate/i.test(i?.type || '');
}

// The other-form ingredients sharing this ingredient's twin key (concentrate <-> premix).
export function flavourTwins(id, list = ingredients) {
  const self = list[id];
  if (!self?.flavourTwin) return [];
  return list.filter(
    (i) => i.id !== id && i.flavourTwin === self.flavourTwin && isConcentrate(i) !== isConcentrate(self)
  );
}

// The concentrate's advised dosage is the assumed concentration inside the premix:
// X% premix ~ X * dosage / 100 % concentrate, the remainder coming from neutral fill.
export function twinPct(fromId, toId, pct, list = ingredients) {
  const from = list[fromId];
  const to = list[toId];
  const concentrate = isConcentrate(from) ? from : to;
  const dosage = concentrate.advisedDosagePct;
  if (!Number.isFinite(dosage) || dosage <= 0) return null;
  const next = isConcentrate(from) ? (pct * 100) / dosage : (pct * dosage) / 100;
  return Math.min(100, next);
}

// Returns new parts with parts[index] swapped for its twin, or null if no twin/conversion exists.
// Strength-variant fields are dropped: they belong to the old bottle. If the twin is already in
// the mix, the converted amount is added to that row instead of creating a duplicate.
// The new row remembers the original (`swappedFrom`): swapping straight back with the amount
// untouched restores it exactly, so a premix -> aroma -> premix round trip is lossless.
export function swapTwin(parts, index, toId, list = ingredients) {
  const part = parts[index];
  if (!part || !flavourTwins(part.id, list).some((t) => t.id === toId)) return null;
  const origin = part.swappedFrom;
  if (origin?.part?.id === toId && Math.abs(part.pct - origin.toPct) < 1e-6) {
    return parts.map((p, n) => (n === index ? structuredClone(origin.part) : p));
  }
  const pct = twinPct(part.id, toId, part.pct, list);
  if (pct === null) return null;
  const { balanceBasePct, strength, variantDensity, hypothetical, swappedFrom, ...rest } = part;
  const { balanceBasePct: _b, swappedFrom: _s, ...original } = part;
  const existing = parts.findIndex((p, n) => n !== index && p.id === toId);
  if (existing >= 0) {
    const merged = Math.min(100, parts[existing].pct + pct);
    return parts
      .map((p, n) => (n === existing ? { ...p, pct: merged, desiredPct: merged } : p))
      .filter((_, n) => n !== index);
  }
  return parts.map((p, n) =>
    n === index
      ? { ...rest, id: toId, pct, desiredPct: pct, role: list[toId].type, swappedFrom: { part: original, toPct: pct } }
      : p
  );
}

export function twinSwapLabel(fromId, toId, list = ingredients) {
  return isConcentrate(list[toId]) ? 'Swap for aroma + base' : 'Swap for premix';
}

// Swap, then fit the bottle by shrinking only the swapped row: every other row keeps its amount.
// Returns { parts, pct, wantedPct, scaled } or null when no twin exists.
export function fitSwap(parts, index, toId, target, volume, settings, list = ingredients) {
  const swapped = swapTwin(parts, index, toId, list);
  if (!swapped) return null;
  const at = swapped.findIndex((p) => p.id === toId);
  const pinned = swapped.map((p, n) => ({ ...p, locked: n !== at }));
  const fitted = fitParts(pinned, target, volume, settings, false, list);
  const result = fitted.parts.map(({ locked, ...p }, n) => ('locked' in swapped[n] ? { ...p, locked: swapped[n].locked } : p));
  if (result[at].swappedFrom) result[at].swappedFrom = { ...result[at].swappedFrom, toPct: result[at].pct };
  return { parts: result, pct: result[at].pct, wantedPct: swapped[at].pct, scaled: fitted.changed };
}
