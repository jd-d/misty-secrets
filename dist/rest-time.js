// Resting time, worked out from a recipe's ingredients rather than typed per recipe: ready liquids,
// shortfills and additives are already matured (0 days); each aroma concentrate carries a
// maturationTime such as "3–7 days". A recipe is ready when its slowest ingredient is.
import { ingredients } from './data.js';

function maturationRange(text) {
  const match = String(text ?? '').match(/(\d+)\s*[–-]\s*(\d+)/);
  return match ? [+match[1], +match[2]] : null;
}

/** { min, max } days of resting before the recipe tastes as intended. */
export function restDays(parts, ingList = ingredients) {
  let min = 0;
  let max = 0;
  for (const p of parts) {
    const range = maturationRange(ingList[p.id]?.maturationTime);
    if (!range || !(p.pct > 0)) continue;
    min = Math.max(min, range[0]);
    max = Math.max(max, range[1]);
  }
  return { min, max };
}

export function restLabel(parts, ingList = ingredients) {
  const { min, max } = restDays(parts, ingList);
  if (max === 0) return 'Shake and vape';
  return min === 0 ? `Ready now, better after up to ${max} days` : `Rest ${min}–${max} days`;
}

/** Filter chips in the Recipes tab: a recipe qualifies when its longest resting time fits. */
export const restTiers = [
  { id: 'any', label: 'Any resting time', maxDays: Infinity },
  { id: 'none', label: 'Shake & vape', maxDays: 0 },
  { id: '5', label: 'Up to 5 days', maxDays: 5 },
  { id: '7', label: 'Up to a week', maxDays: 7 }
];

export function fitsRestTier(recipe, tierId, ingList = ingredients) {
  const tier = restTiers.find((t) => t.id === tierId) ?? restTiers[0];
  return restDays(recipe.parts, ingList).max <= tier.maxDays;
}
