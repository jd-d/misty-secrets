import { ingredients } from './data.js?v=b04e541';
import { estimateFlavour } from './flavour-profile-engine.js?v=b04e541';

export const MOTIFS = {
  blackcurrant: {
    id: 'blackcurrant',
    label: 'Blackcurrant cluster',
    file: 'blackcurrant-cluster.webp',
    src: 'art/motifs/blackcurrant-cluster.webp',
    width: 470,
    height: 560,
    role: 'cluster',
    scale: 1.04,
    physicalScale: 1.04,
    color: '#46264e',
    accent: '#7a4b88'
  },
  raspberry: {
    id: 'raspberry',
    label: 'Raspberry',
    file: 'raspberry.webp',
    src: 'art/motifs/raspberry.webp',
    width: 509,
    height: 560,
    role: 'fruit',
    scale: 0.56,
    physicalScale: 0.56,
    color: '#d81b42',
    accent: '#ff5d78'
  },
  strawberry: {
    id: 'strawberry',
    label: 'Strawberry',
    file: 'strawberry.webp',
    src: 'art/motifs/strawberry.webp',
    width: 483,
    height: 560,
    role: 'hero',
    scale: 1.0,
    physicalScale: 1.0,
    color: '#cf1c2c',
    accent: '#ff6054'
  },
  blueberry: {
    id: 'blueberry',
    label: 'Blueberries',
    file: 'blueberry-pair.webp',
    src: 'art/motifs/blueberry-pair.webp',
    width: 560,
    height: 539,
    role: 'fruit',
    scale: 0.66,
    physicalScale: 0.66,
    color: '#344c7a',
    accent: '#6f8ec4'
  },
  mint: {
    id: 'mint',
    label: 'Mint leaves',
    file: 'mint-leaves.webp',
    src: 'art/motifs/mint-leaves.webp',
    width: 560,
    height: 512,
    role: 'foliage',
    scale: 1.02,
    physicalScale: 1.02,
    color: '#3f8a29',
    accent: '#7dc953'
  },
  'star-anise': {
    id: 'star-anise',
    label: 'Star anise',
    file: 'star-anise.webp',
    src: 'art/motifs/star-anise.webp',
    width: 531,
    height: 560,
    role: 'spice',
    scale: 0.58,
    physicalScale: 0.58,
    color: '#8f441f',
    accent: '#d67e3d'
  },
  ice: {
    id: 'ice',
    label: 'Glacial ice',
    file: 'ice-shard.webp',
    src: 'art/motifs/ice-shard.webp',
    width: 507,
    height: 560,
    role: 'ice',
    scale: 1.12,
    physicalScale: 1.12,
    color: '#91c2dc',
    accent: '#d7f1ff'
  },
  lemon: {
    id: 'lemon',
    label: 'Lemon halves',
    file: 'lemon-half.webp',
    src: 'art/motifs/lemon-half.webp',
    width: 560,
    height: 453,
    role: 'fruit',
    scale: 1.15,
    physicalScale: 1.15,
    color: '#e8c21a',
    accent: '#ffe466'
  },
  lime: {
    id: 'lime',
    label: 'Lime slice',
    file: 'lime-slice.webp',
    src: 'art/motifs/lime-slice.webp',
    width: 517,
    height: 560,
    role: 'fruit',
    scale: 1.0,
    physicalScale: 1.0,
    color: '#5aa51e',
    accent: '#a6e05a'
  },
  mango: {
    id: 'mango',
    label: 'Mango cheek',
    file: 'mango-cheek.webp',
    src: 'art/motifs/mango-cheek.webp',
    width: 560,
    height: 506,
    role: 'hero',
    scale: 1.02,
    physicalScale: 1.02,
    color: '#f0a020',
    accent: '#ffc857'
  },
  pineapple: {
    id: 'pineapple',
    label: 'Pineapple wedge',
    file: 'pineapple-wedge.webp',
    src: 'art/motifs/pineapple-wedge.webp',
    width: 560,
    height: 501,
    role: 'hero',
    scale: 1.0,
    physicalScale: 1.0,
    color: '#e9b923',
    accent: '#ffe07a'
  },
  watermelon: {
    id: 'watermelon',
    label: 'Watermelon wedge',
    file: 'watermelon-wedge.webp',
    src: 'art/motifs/watermelon-wedge.webp',
    width: 545,
    height: 560,
    role: 'hero',
    scale: 1.05,
    physicalScale: 1.05,
    color: '#e2333f',
    accent: '#ff7a84'
  },
  peach: {
    id: 'peach',
    label: 'Peach halves',
    file: 'peach-half.webp',
    src: 'art/motifs/peach-half.webp',
    width: 560,
    height: 521,
    role: 'hero',
    scale: 1.05,
    physicalScale: 1.05,
    color: '#f08a3c',
    accent: '#ffb27a'
  },
  cherry: {
    id: 'cherry',
    label: 'Cherry pair',
    file: 'cherry-pair.webp',
    src: 'art/motifs/cherry-pair.webp',
    width: 467,
    height: 560,
    role: 'fruit',
    scale: 0.85,
    physicalScale: 0.85,
    color: '#8e1020',
    accent: '#d8344a'
  },
  'banana-candy': {
    id: 'banana-candy',
    label: 'Banana candies',
    file: 'banana-candies.webp',
    src: 'art/motifs/banana-candies.webp',
    width: 560,
    height: 466,
    role: 'candy',
    scale: 0.95,
    physicalScale: 0.95,
    color: '#f2d02a',
    accent: '#fff07a'
  },
  'banana-flambe': {
    id: 'banana-flambe',
    label: 'Caramelised banana',
    file: 'banana-flambe.webp',
    src: 'art/motifs/banana-flambe.webp',
    width: 560,
    height: 538,
    role: 'dessert',
    scale: 1.08,
    physicalScale: 1.08,
    color: '#c9792a',
    accent: '#f0b35a'
  },
  caramel: {
    id: 'caramel',
    label: 'Caramel cubes',
    file: 'caramel-cubes.webp',
    src: 'art/motifs/caramel-cubes.webp',
    width: 560,
    height: 555,
    role: 'candy',
    scale: 0.95,
    physicalScale: 0.95,
    color: '#b86a1e',
    accent: '#e8a04a'
  },
  bubblegum: {
    id: 'bubblegum',
    label: 'Bubblegum balls',
    file: 'bubblegum-balls.webp',
    src: 'art/motifs/bubblegum-balls.webp',
    width: 560,
    height: 552,
    role: 'candy',
    scale: 0.9,
    physicalScale: 0.9,
    color: '#f2588f',
    accent: '#7cc8ef'
  },
  'candy-floss': {
    id: 'candy-floss',
    label: 'Candy floss',
    file: 'candy-floss.webp',
    src: 'art/motifs/candy-floss.webp',
    width: 546,
    height: 560,
    role: 'candy',
    scale: 1.18,
    physicalScale: 1.18,
    color: '#f27fb8',
    accent: '#c79af0'
  },
  violet: {
    id: 'violet',
    label: 'Violet blossoms',
    file: 'violet-blossoms.webp',
    src: 'art/motifs/violet-blossoms.webp',
    width: 479,
    height: 560,
    role: 'floral',
    scale: 1.0,
    physicalScale: 1.0,
    color: '#6a2bb0',
    accent: '#a77ae0'
  },
  chilli: {
    id: 'chilli',
    label: 'Red chilli',
    file: 'red-chilli.webp',
    src: 'art/motifs/red-chilli.webp',
    width: 560,
    height: 501,
    role: 'spice',
    scale: 1.08,
    physicalScale: 1.08,
    color: '#c8161e',
    accent: '#f2513b'
  },
  tobacco: {
    id: 'tobacco',
    label: 'Blond tobacco leaf',
    file: 'tobacco-leaf.webp',
    src: 'art/motifs/tobacco-leaf.webp',
    width: 542,
    height: 560,
    role: 'leaf',
    scale: 1.05,
    physicalScale: 1.05,
    color: '#c08a2a',
    accent: '#e8bd5c'
  }
};

export const INGREDIENT_MOTIFS = {
  3: { mint: 0.55, ice: 1.0 },
  2: { mango: 1.0, pineapple: 0.85, lemon: 0.45, ice: 0.6, mint: 0.2 },
  4: { blackcurrant: 0.85, raspberry: 0.9, strawberry: 0.7, 'star-anise': 0.85, mint: 0.55, ice: 0.35 },
  5: { chilli: 1.0 },
  6: { lemon: 1.0, ice: 0.8, mint: 0.35 },
  7: { raspberry: 0.85, strawberry: 0.75, lemon: 0.55, blueberry: 0.45 },
  8: { 'banana-candy': 1.0 },
  9: { caramel: 1.0 },
  10: { violet: 1.0 },
  11: { lemon: 1.0, ice: 0.75, mint: 0.35 },
  12: { mint: 0.55, ice: 1.0 },
  13: { lime: 1.0, lemon: 0.9 },
  14: { strawberry: 1.0, ice: 0.7, mint: 0.25 },
  15: { 'banana-candy': 1.0 },
  16: { blackcurrant: 1.0, ice: 0.55, mint: 0.35 },
  17: { bubblegum: 1.0, watermelon: 0.4, pineapple: 0.35 },
  18: { 'banana-flambe': 1.0 },
  19: { 'candy-floss': 1.0 },
  20: { blueberry: 1.0, 'star-anise': 0.75, mint: 0.65, ice: 0.9 },
  21: { lemon: 1.0, ice: 0.75, mint: 0.3 },
  22: { watermelon: 1.0, ice: 0.6, mint: 0.3 },
  23: { tobacco: 1.0, caramel: 0.6 },
  24: { blackcurrant: 1.0, ice: 0.55, mint: 0.35 },
  25: { 'banana-candy': 1.0 },
  26: { strawberry: 1.0, mint: 0.2 },
  27: { blackcurrant: 0.85, raspberry: 0.9, strawberry: 0.7, 'star-anise': 0.85, mint: 0.55, ice: 0.35 },
  28: { mango: 1.0, ice: 0.85, mint: 0.3 },
  29: { cherry: 1.0, ice: 0.8, mint: 0.25 },
  30: { mango: 1.0, raspberry: 0.85 },
  31: { peach: 1.0, ice: 0.75, mint: 0.25 }
};

export const SURFACE_SPECS = {
  banner: { width: 1040, height: 280, preserveAspectRatio: 'xMaxYMid slice' },
  card: { width: 480, height: 560, preserveAspectRatio: 'xMidYMid slice' },
  square: { width: 640, height: 640, preserveAspectRatio: 'xMidYMid meet' },
  stock: { width: 640, height: 420, preserveAspectRatio: 'xMidYMid slice' },
  icon: { width: 128, height: 128, preserveAspectRatio: 'xMidYMid meet' }
};

export const COMPOSABLE_INGREDIENTS = new Set([
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31
]);

export function canComposeIngredient(id) {
  const numId = Number(id);
  return COMPOSABLE_INGREDIENTS.has(numId) && Boolean(INGREDIENT_MOTIFS[numId]);
}

let svgUid = 0;

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(a, b, t) {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  return rgbToHex([
    ra[0] + (rb[0] - ra[0]) * t,
    ra[1] + (rb[1] - ra[1]) * t,
    ra[2] + (rb[2] - ra[2]) * t
  ]);
}

function partLoad(part, ingList) {
  const ing = ingList[part.id];
  if (!ing || !(part.pct > 0)) return 0;
  const ref =
    ing.type === 'Additive' || ing.type === 'Aroma concentrate'
      ? (ing.default || 10)
      : (ing.soft ?? 45);
  return (part.pct / Math.max(1, ref)) * 0.55;
}

function activeFlavourParts(recipe, ingList) {
  return (recipe?.parts || []).filter((p) => p && p.id > 1 && p.pct > 0 && ingList[p.id]);
}

export function canComposeRecipe(recipe, ingList = ingredients) {
  const parts = activeFlavourParts(recipe, ingList);
  if (!parts.length) return false;
  let totalLoad = 0;
  let coveredLoad = 0;
  for (const p of parts) {
    const load = partLoad(p, ingList);
    totalLoad += load;
    if (INGREDIENT_MOTIFS[p.id]) coveredLoad += load;
  }
  return totalLoad > 0 && coveredLoad / totalLoad >= 0.92;
}

const ACTIVE_EPS = 0.015;
const FRUIT_IDS = [
  'strawberry',
  'raspberry',
  'blackcurrant',
  'blueberry',
  'lemon',
  'lime',
  'mango',
  'pineapple',
  'watermelon',
  'peach',
  'cherry',
  'banana-candy',
  'banana-flambe',
  'caramel',
  'bubblegum',
  'candy-floss',
  'violet',
  'chilli',
  'tobacco'
];

// Body slots for the extended motif kit: [motifId, key, minWeight, dxU, dyU, rot, opts].
// The settle pass compacts whichever bodies are active, so these are starting positions.
const EXTENDED_BODY_SLOTS = [
  ['watermelon', 'melon-0', ACTIVE_EPS, 0.0, 0.0, -8, { z: 32 }],
  ['mango', 'mango-0', ACTIVE_EPS, -0.3, 0.02, -10, { z: 34 }],
  ['pineapple', 'pine-0', ACTIVE_EPS, 0.55, -0.04, 12, { z: 30, flipX: true }],
  ['peach', 'peach-0', ACTIVE_EPS, 0.1, 0.0, -6, { z: 36 }],
  ['tobacco', 'tob-0', ACTIVE_EPS, -0.45, -0.1, -18, { z: 26, upBias: -0.2 }],
  ['candy-floss', 'floss-0', ACTIVE_EPS, -0.2, -0.06, 0, { z: 30 }],
  ['lemon', 'lemon-0', ACTIVE_EPS, -0.5, 0.06, -6, { z: 38 }],
  ['lime', 'lime-0', ACTIVE_EPS, 0.5, 0.04, 10, { z: 40 }],
  ['lime', 'lime-1', 0.75, 0.86, 0.14, -14, { mult: 0.82, z: 44, flipX: true }],
  ['banana-flambe', 'flambe-0', ACTIVE_EPS, -0.1, 0.04, -4, { z: 36 }],
  ['violet', 'violet-0', ACTIVE_EPS, 0.3, -0.08, 8, { z: 34, upBias: -0.15 }],
  ['chilli', 'chilli-0', ACTIVE_EPS, 0.2, 0.16, -20, { z: 46 }],
  ['caramel', 'caramel-0', ACTIVE_EPS, 0.45, 0.08, 6, { z: 42 }],
  ['banana-candy', 'bcandy-0', ACTIVE_EPS, -0.4, 0.08, -8, { z: 40 }],
  ['bubblegum', 'gum-0', ACTIVE_EPS, -0.6, 0.06, 0, { z: 40 }],
  ['bubblegum', 'gum-1', 0.72, 0.62, 0.16, 18, { mult: 0.8, z: 46, flipX: true }],
  ['cherry', 'cherry-0', ACTIVE_EPS, 0.6, 0.06, 8, { z: 44 }],
  ['cherry', 'cherry-1', 0.72, -0.62, 0.12, -14, { mult: 0.86, z: 46, flipX: true }]
];

// Composition budget: one hero body, at most two supporting bodies, and garnish that thins out
// as the scene fills, so many-ingredient recipes read as a composed still life, not a pile.
const MAX_SUPPORT_BODIES = 2;
const SUPPORT_MIN_RATIO = 0.4;

export function curateComposition(weights) {
  const w = { ...weights };
  const bodies = FRUIT_IDS.filter((id) => (w[id] || 0) > ACTIVE_EPS).sort((a, b) => w[b] - w[a]);
  const hero = bodies[0] || null;
  const support = [];
  for (const id of bodies.slice(1)) {
    if (support.length < MAX_SUPPORT_BODIES && w[id] >= w[hero] * SUPPORT_MIN_RATIO) support.push(id);
    else w[id] = 0;
  }
  const bodyCount = (hero ? 1 : 0) + support.length;
  if (bodyCount >= 3) {
    w.mint = 0;
    w.ice = Math.min(w.ice || 0, 0.6);
    w['star-anise'] = (w['star-anise'] || 0) >= 0.35 ? Math.min(w['star-anise'], 0.8) : 0;
  } else if (bodyCount === 2) {
    if ((w.mint || 0) < 0.45) w.mint = 0;
    w.ice = Math.min(w.ice || 0, 0.66);
  }
  return { weights: w, hero, support };
}

function slotRand(seedBase, slotKey) {
  return mulberry32(hashString(`${seedBase}:${slotKey}`))();
}

function slotJitter(seedBase, slotKey, amp) {
  return (slotRand(seedBase, slotKey) - 0.5) * amp;
}

export function extractMotifProfile(recipe, ingList = ingredients) {
  if (recipe?.motifWeights) {
    const weights = {};
    const rawWeights = {};
    for (const id of Object.keys(MOTIFS)) {
      const v = Math.max(0, Math.min(1, Number(recipe.motifWeights[id]) || 0));
      weights[id] = v;
      rawWeights[id] = v;
    }
    const cool = Math.round((weights.ice || 0) * 100);
    return { weights, rawWeights, cool, parts: activeFlavourParts(recipe, ingList) };
  }

  const parts = activeFlavourParts(recipe, ingList);
  const rawWeights = {};
  for (const id of Object.keys(MOTIFS)) rawWeights[id] = 0;

  for (const p of parts) {
    const map = INGREDIENT_MOTIFS[p.id];
    if (!map) continue;
    const load = partLoad(p, ingList);
    for (const [motifId, factor] of Object.entries(map)) {
      if (rawWeights[motifId] != null) rawWeights[motifId] += load * factor;
    }
  }

  const amounts = parts.map((p) => ({ id: p.id, ml: p.pct }));
  const scores = amounts.length ? estimateFlavour(amounts, 100, ingList) : { cool: 0 };
  const cool = Math.max(0, Math.min(100, scores.cool || 0));

  if (cool > 12 && rawWeights.ice > 0) {
    rawWeights.ice = Math.max(rawWeights.ice, (cool / 100) * 0.68);
  }

  const maxW = Math.max(0.65, ...Object.values(rawWeights));
  const weights = {};
  for (const [k, v] of Object.entries(rawWeights)) {
    weights[k] = Math.max(0, Math.min(1, v / maxW));
  }
  return { weights, rawWeights, cool, parts };
}

function buildAtmosphere(weights, cool) {
  const activeAll = Object.keys(MOTIFS)
    .map((id) => ({ id, w: weights[id] || 0 }))
    .filter((x) => x.w > ACTIVE_EPS)
    .sort((a, b) => b.w - a.w);

  const fruits = activeAll.filter((x) => FRUIT_IDS.includes(x.id));
  const primary = fruits[0]?.id || activeAll[0]?.id || 'blackcurrant';
  const secondary = fruits[1]?.id || activeAll[1]?.id || primary;

  const glowA = mixHex(MOTIFS[primary].accent, '#f2e8f5', activeAll.length ? 0.25 : 0.65);
  const glowB = mixHex(MOTIFS[secondary].color, MOTIFS.mint.accent, (weights.mint || 0) > 0.2 ? 0.22 : 0.05);
  const hasCool = (weights.ice || 0) > ACTIVE_EPS || cool > 15;
  const coolGlow = hasCool ? '#bfe7fb' : glowA;
  return { glowA, glowB, coolGlow, hasCool, hasAny: activeAll.length > 0 };
}

function resolveRoles(weights) {
  const fruitOrder = FRUIT_IDS
    .filter((id) => (weights[id] || 0) > ACTIVE_EPS)
    .sort((a, b) => weights[b] - weights[a]);

  const iceW = weights.ice || 0;
  const mintW = weights.mint || 0;
  const aniseW = weights['star-anise'] || 0;

  return {
    fruitOrder,
    primary: fruitOrder[0] || null,
    secondary: fruitOrder[1] || null,
    fruitCount: fruitOrder.length,
    hasMint: mintW > ACTIVE_EPS,
    hasIce: iceW > ACTIVE_EPS,
    hasAnise: aniseW > ACTIVE_EPS
  };
}

function organicScale(w, mult = 1.0) {
  return mult * (0.9 + 0.16 * Math.max(0, Math.min(1, w)));
}

function createItem(motifId, x, y, boxSize, { rot = 0, flipX = false, opacity = 1, depthBlur = false, z = 0 } = {}) {
  const m = MOTIFS[motifId];
  const aspect = m.width / m.height;
  const w = aspect >= 1 ? boxSize : boxSize * aspect;
  const h = aspect >= 1 ? boxSize / aspect : boxSize;
  return {
    motifId,
    src: m.src,
    x,
    y,
    w,
    h,
    rot,
    flipX,
    opacity,
    depthBlur,
    z
  };
}

function buildDroplets(seedBase, count, cx, cy, rx, ry) {
  if (count <= 0) return [];
  const drops = [];
  for (let i = 0; i < count; i++) {
    const r0 = slotRand(seedBase, `drop-${i}-x`);
    const r1 = slotRand(seedBase, `drop-${i}-y`);
    const r2 = slotRand(seedBase, `drop-${i}-s`);
    const r3 = slotRand(seedBase, `drop-${i}-a`);
    const t = i / Math.max(1, count - 1);
    const spread = (t - 0.5) * 2.1 + (r0 - 0.5) * 0.25;
    const dx = cx + spread * rx * 0.92;
    const dy = cy + (0.2 + r1 * 0.85) * ry;
    const r = 3.0 + r2 * 5.8;
    drops.push({
      x: dx,
      y: dy,
      rx: r * (1.1 + r3 * 0.35),
      ry: r * (0.38 + r2 * 0.14)
    });
  }
  return drops;
}

const SURFACE_CONFIGS = {
  banner: {
    surface: 'banner',
    baseUnit: 164,
    center: { x: 822, y: 166 },
    groundY: 254,
    topPad: 8,
    minLeftX: 500,
    maxRightX: 1055,
    centerRange: [785, 868],
    allowBleed: true,
    kx: 0.055,
    ky: 0.14,
    upBiasScale: 0.45,
    aspectSpreadX: 1.28,
    shadowMaxRx: 290,
    shadowRy: 26,
    shadowOpacity: 0.22,
    dropletMax: 12,
    dropletRy: 14,
    glows: [
      { dx: -40, dy: -8, r: 270, baseOpacity: 0.22 },
      { dx: 120, dy: -28, r: 195, baseOpacity: 0.18, coolOnly: true }
    ]
  },
  card: {
    surface: 'card',
    baseUnit: 218,
    center: { x: 240, y: 206 },
    groundY: 370,
    topPad: 24,
    minLeftX: -12,
    maxRightX: 492,
    centerRange: [236, 244],
    allowBleed: true,
    kx: 0.11,
    ky: 0.075,
    upBiasScale: 1.32,
    aspectSpreadX: 1.06,
    shadowMaxRx: 218,
    shadowRy: 32,
    shadowOpacity: 0.28,
    dropletMax: 9,
    dropletRy: 16,
    glows: [
      { dx: 0, dy: -10, r: 260, baseOpacity: 0.28 },
      { dx: 95, dy: -75, r: 185, baseOpacity: 0.2, coolOnly: true }
    ]
  },
  square: {
    surface: 'square',
    baseUnit: 212,
    center: { x: 320, y: 315 },
    groundY: 472,
    topPad: 78,
    minLeftX: 72,
    maxRightX: 568,
    centerRange: [316, 324],
    allowBleed: false,
    kx: 0.14,
    ky: 0.09,
    upBiasScale: 1.0,
    aspectSpreadX: 0.96,
    shadowMaxRx: 232,
    shadowRy: 34,
    shadowOpacity: 0.26,
    dropletMax: 10,
    dropletRy: 18,
    glows: [
      { dx: 0, dy: -8, r: 275, baseOpacity: 0.26 },
      { dx: 100, dy: -90, r: 195, baseOpacity: 0.18, coolOnly: true }
    ]
  },
  stock: {
    surface: 'stock',
    baseUnit: 268,
    center: { x: 312, y: 222 },
    groundY: 368,
    topPad: -18,
    minLeftX: 14,
    maxRightX: 626,
    centerRange: [298, 324],
    allowBleed: true,
    heroScaleFloor: 0.92,
    // Landscape card: let clusters spread sideways instead of stacking off the top edge.
    kx: 0.08,
    ky: 0.1,
    upBiasScale: 0.5,
    aspectSpreadX: 1.45,
    shadowMaxRx: 290,
    shadowRy: 38,
    shadowOpacity: 0.36,
    dropletMax: 10,
    dropletRy: 16,
    studioBackdrop: true,
    glows: [
      { dx: 0, dy: -6, r: 290, baseOpacity: 0.22 },
      { dx: 110, dy: -55, r: 215, baseOpacity: 0.16, coolOnly: true }
    ]
  }
};

function spawnFruitBodies(weights, cfg, seedBase, hero = null) {
  const u = cfg.baseUnit;
  const cx = cfg.center.x;
  const gy = cfg.groundY;
  const sx = cfg.aspectSpreadX;
  const items = [];

  let heroBoost = 1;
  if (cfg.heroScaleFloor) {
    const activeFruits = FRUIT_IDS.filter((id) => (weights[id] || 0) > ACTIVE_EPS);
    if (activeFruits.length) {
      const maxPhys = Math.max(...activeFruits.map((id) => MOTIFS[id].physicalScale));
      if (maxPhys < cfg.heroScaleFloor) {
        heroBoost = cfg.heroScaleFloor / maxPhys;
      }
    }
  }

  const pushBody = (motifId, key, minW, dxU, dyU, rot, { mult = 1, flipX = false, depthBlur = false, z = 34, upBias = 0, jy = 8 } = {}) => {
    const w = weights[motifId] || 0;
    if (w <= minW) return;
    // Only the hero may cluster; supporting bodies appear once. Like a real still life, a support much
    // smaller than the hero sits in front of it at true size; a similar-sized support is set back in depth.
    const isHero = !hero || motifId === hero;
    if (!isHero && !key.endsWith('-0')) return;
    const m = MOTIFS[motifId];
    const smallSupport = !isHero && m.physicalScale < MOTIFS[hero].physicalScale * 0.8;
    const depthMult = isHero || smallSupport ? 1 : 0.86;
    const boxSize = u * m.physicalScale * heroBoost * organicScale(w, mult) * depthMult;
    const zBoost = Math.round(w * 10) + (isHero ? 8 : smallSupport ? 16 : -4);
    const x = cx + dxU * sx * u + slotJitter(seedBase, `${key}-x`, 10);
    const y = gy - 0.52 * u + dyU * cfg.upBiasScale * u + slotJitter(seedBase, `${key}-y`, jy);
    const item = createItem(motifId, x, y, boxSize, {
      rot: rot + slotJitter(seedBase, `${key}-r`, 9),
      flipX,
      depthBlur,
      z: z + zBoost
    });
    item.r = 0.37 * Math.min(item.w, item.h);
    item.upBias = upBias * cfg.upBiasScale * u;
    items.push(item);
  };

  pushBody('blackcurrant', 'cassis-0', ACTIVE_EPS, -0.86, 0.04, 18, { mult: 1.0, z: 30 });
  pushBody('blackcurrant', 'cassis-1', 0.72, 0.9, 0.02, -16, { mult: 0.86, flipX: true, z: 32, upBias: -0.1 });

  pushBody('strawberry', 'straw-0', ACTIVE_EPS, -0.2, -0.02, -14, { mult: 1.0, z: 36 });
  pushBody('strawberry', 'straw-1', 0.68, 0.42, -0.22, 20, { mult: 0.88, flipX: true, z: 28, upBias: -0.35 });

  pushBody('raspberry', 'rasp-0', ACTIVE_EPS, 0.28, 0.1, 12, { mult: 1.0, z: 42 });
  pushBody('raspberry', 'rasp-1', 0.35, -0.04, -0.4, -12, { mult: 0.94, depthBlur: true, z: 22, upBias: -0.52 });
  pushBody('raspberry', 'rasp-2', 0.65, 0.82, 0.12, 24, { mult: 0.96, flipX: true, z: 44 });
  pushBody('raspberry', 'rasp-3', 0.85, -0.5, 0.18, -18, { mult: 0.9, z: 46 });

  pushBody('blueberry', 'blue-0', ACTIVE_EPS, 0.64, 0.02, 10, { mult: 1.0, z: 38 });
  pushBody('blueberry', 'blue-1', 0.45, 0.32, -0.3, -16, { mult: 0.9, flipX: true, depthBlur: true, z: 24, upBias: -0.38 });
  pushBody('blueberry', 'blue-2', 0.8, 0.76, 0.22, 22, { mult: 0.88, z: 45 });

  for (const [motifId, key, minW, dxU, dyU, rot, opts] of EXTENDED_BODY_SLOTS) {
    pushBody(motifId, key, minW, dxU, dyU, rot, opts);
  }

  return items;
}

function settleBodyCluster(items, cfg, seedBase) {
  if (!items.length) return;
  const cx = cfg.center.x;
  const gy = cfg.groundY;

  for (let iter = 0; iter < 48; iter++) {
    // 1. Anisotropic cohesion: banner spreads wider horizontally, card climbs vertically
    for (const it of items) {
      const targetY = gy - it.h * 0.42 + it.upBias;
      it.x += (cx - it.x) * cfg.kx;
      it.y += (targetY - it.y) * cfg.ky;
    }

    // 2. Pairwise controlled overlap repulsion + visibility protection
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 1e-3) {
          const ang = slotRand(seedBase, `tie-${i}-${j}`) * Math.PI * 2;
          dx = Math.cos(ang);
          dy = Math.sin(ang);
          dist = 1;
        }
        const same = a.motifId === b.motifId;
        const baseFactor = same ? 0.86 : 0.9;
        // On wide banner, encourage gentle horizontal spread when two berries sit side by side
        const horizRatio = Math.abs(dx) / dist;
        const target = (a.r + b.r) * baseFactor * (1 + (cfg.aspectSpreadX - 1) * 0.35 * horizRatio);
        if (dist < target) {
          const push = (target - dist) * 0.42;
          const ux = dx / dist;
          const uy = dy / dist;
          const totalR = a.r + b.r || 1;
          const wa = b.r / totalR;
          const wb = a.r / totalR;
          a.x -= ux * push * wa;
          a.y -= uy * push * wa;
          b.x += ux * push * wb;
          b.y += uy * push * wb;
        }

        // Keep smaller lower-z fruit recognizable when tucked behind a larger one
        const big = a.r >= b.r ? a : b;
        const small = big === a ? b : a;
        if (small.z <= big.z && big.r > small.r * 1.15) {
          const minVis = 0.84 * big.r + 0.18 * small.r;
          const d2 = Math.hypot(small.x - big.x, small.y - big.y);
          if (d2 < minVis && d2 > 1e-3) {
            const nudge = (minVis - d2) * 0.42;
            const sx = small.x >= big.x ? 1 : -1;
            small.x += ((small.x - big.x) / d2 || sx) * nudge;
            small.y += ((small.y - big.y) / d2) * nudge * 0.45;
          }
        }
      }
    }

    // 3. Soft ground & ceiling bounds
    for (const it of items) {
      const minY = cfg.topPad + it.h * (cfg.allowBleed ? 0.34 : 0.48);
      const maxY = gy - it.h * (cfg.allowBleed ? 0.32 : 0.36);
      if (it.y < minY) it.y = minY;
      if (it.y > maxY) it.y = maxY;
    }
  }

  // Normalize settled mound cleanly within the surface's frame
  let minX = Infinity;
  let maxX = -Infinity;
  let maxBot = -Infinity;
  for (const it of items) {
    minX = Math.min(minX, it.x - it.w * 0.46);
    maxX = Math.max(maxX, it.x + it.w * 0.46);
    maxBot = Math.max(maxBot, it.y + it.h * 0.44);
  }
  const bw = maxX - minX;
  const bx = (minX + maxX) / 2;

  let desiredBx = cfg.center.x;
  if (cfg.surface === 'banner') {
    // Anchor multi-fruit wide garlands right-flush (bleeding near right edge), solo items balanced in right half
    desiredBx = items.length >= 3 ? Math.max(820, 1020 - bw * 0.48) : 828;
    if (desiredBx - bw / 2 < cfg.minLeftX) {
      desiredBx = Math.min(cfg.maxRightX - bw / 2, cfg.minLeftX + bw / 2);
    }
  } else if (cfg.centerRange) {
    desiredBx = Math.max(cfg.centerRange[0], Math.min(cfg.centerRange[1], bx));
  }

  const shiftX = desiredBx - bx;
  const shiftY = gy - maxBot;
  for (const it of items) {
    it.x += shiftX;
    it.y = Math.max(cfg.topPad + it.h * (cfg.allowBleed ? 0.34 : 0.48), it.y + shiftY);
    if (!cfg.allowBleed) {
      it.x = Math.max(cfg.minLeftX + it.w * 0.46, Math.min(cfg.maxRightX - it.w * 0.46, it.x));
    }
  }
}

function envelopeOf(items, cfg) {
  if (!items.length) {
    const u = cfg.baseUnit;
    return {
      bMinX: cfg.center.x - 0.45 * u,
      bMaxX: cfg.center.x + 0.45 * u,
      bMinY: cfg.groundY - 0.9 * u,
      bMaxY: cfg.groundY,
      bx: cfg.center.x,
      by: cfg.groundY - 0.45 * u,
      bw: 0.9 * u
    };
  }
  let bMinX = Infinity;
  let bMaxX = -Infinity;
  let bMinY = Infinity;
  let bMaxY = -Infinity;
  for (const it of items) {
    bMinX = Math.min(bMinX, it.x - it.w * 0.46);
    bMaxX = Math.max(bMaxX, it.x + it.w * 0.46);
    bMinY = Math.min(bMinY, it.y - it.h * 0.46);
    bMaxY = Math.max(bMaxY, it.y + it.h * 0.46);
  }
  return {
    bMinX,
    bMaxX,
    bMinY,
    bMaxY,
    bx: (bMinX + bMaxX) / 2,
    by: (bMinY + bMaxY) / 2,
    bw: Math.max(cfg.baseUnit * 0.5, bMaxX - bMinX)
  };
}

function clampItemBounds(it, cfg) {
  if (cfg.allowBleed) return;
  it.x = Math.max(cfg.minLeftX + it.w * 0.46, Math.min(cfg.maxRightX - it.w * 0.46, it.x));
  it.y = Math.max(cfg.topPad + it.h * 0.46, Math.min(cfg.groundY + 12 - it.h * 0.42, it.y));
}

function anchorBackProps(weights, env, cfg, seedBase) {
  const items = [];
  const u = cfg.baseUnit;
  const padY = cfg.allowBleed ? 0.1 * u : 0.2 * u;

  const mw = weights.mint || 0;
  if (mw > ACTIVE_EPS) {
    const mult0 = 0.78 + 0.24 * mw;
    const x0 = Math.max(cfg.minLeftX + 18, env.bMinX + env.bw * 0.22) + slotJitter(seedBase, 'mint-l-x', 10);
    const y0 = Math.max(cfg.topPad + padY, env.bMinY + 0.14 * u) + slotJitter(seedBase, 'mint-l-y', 8);
    const m0 = createItem('mint', x0, y0, u * MOTIFS.mint.physicalScale * organicScale(mw, mult0), {
      rot: -15 + slotJitter(seedBase, 'mint-l-r', 8),
      depthBlur: true,
      opacity: 0.94,
      z: 10
    });
    clampItemBounds(m0, cfg);
    items.push(m0);

    if (mw > 0.48) {
      const x1 = Math.min(cfg.maxRightX - 12, env.bMaxX - env.bw * 0.12) + slotJitter(seedBase, 'mint-r-x', 8);
      const y1 = Math.max(cfg.topPad + padY, env.bMinY + (cfg.surface === 'banner' ? 0.04 : 0.18) * u) + slotJitter(seedBase, 'mint-r-y', 8);
      const m1 = createItem('mint', x1, y1, u * MOTIFS.mint.physicalScale * organicScale(mw, 0.84), {
        rot: 40 + slotJitter(seedBase, 'mint-r-r', 10),
        flipX: true,
        depthBlur: true,
        opacity: 0.88,
        z: 11
      });
      clampItemBounds(m1, cfg);
      items.push(m1);
    }
  }

  const iw = weights.ice || 0;
  if (iw > 0.35) {
    const baseMult = iw > 0.68 ? (cfg.surface === 'card' ? 1.1 : 1.04) : 0.88;
    // Back ice is atmosphere, not a subject: keep it well below hero size.
    const mult = baseMult * (cfg.surface === 'stock' ? 0.7 : 0.75);
    const x = Math.min(cfg.maxRightX - 18, env.bMaxX - env.bw * 0.16) + slotJitter(seedBase, 'ice-b-x', 10);
    const y = Math.max(cfg.topPad + padY, env.bMinY + (cfg.surface === 'card' ? 0.04 : 0.18) * u) + slotJitter(seedBase, 'ice-b-y', 8);
    const ib = createItem('ice', x, y, u * MOTIFS.ice.physicalScale * organicScale(iw, mult), {
      rot: 10 + slotJitter(seedBase, 'ice-b-r', 8),
      depthBlur: true,
      opacity: iw > 0.68 ? 0.93 : 0.82,
      z: 15
    });
    clampItemBounds(ib, cfg);
    items.push(ib);
  }

  return items;
}

function anchorFrontProps(weights, env, body, cfg, seedBase) {
  const items = [];
  const u = cfg.baseUnit;
  const gy = cfg.groundY;

  let leftBody = null;
  let rightBody = null;
  for (const b of body) {
    if (!leftBody || b.x - b.r < leftBody.x - leftBody.r) leftBody = b;
    if (!rightBody || b.x + b.r > rightBody.x + rightBody.r) rightBody = b;
  }

  const aw = weights['star-anise'] || 0;
  if (aw > ACTIVE_EPS) {
    items.push(
      createItem(
        'star-anise',
        env.bx + slotJitter(seedBase, 'anise-0-x', 10),
        gy - 0.12 * u + slotJitter(seedBase, 'anise-0-y', 5),
        u * MOTIFS['star-anise'].physicalScale * organicScale(aw, 1.0),
        { rot: 12 + slotJitter(seedBase, 'anise-0-r', 14), z: 60 }
      )
    );
    if (aw > 0.85) {
      items.push(
        createItem(
          'star-anise',
          env.bx - 0.44 * u + slotJitter(seedBase, 'anise-1-x', 8),
          gy - 0.08 * u + slotJitter(seedBase, 'anise-1-y', 5),
          u * MOTIFS['star-anise'].physicalScale * organicScale(aw, 0.84),
          { rot: -22 + slotJitter(seedBase, 'anise-1-r', 12), flipX: true, z: 61 }
        )
      );
    }
  }

  const iw = weights.ice || 0;
  if (iw > ACTIVE_EPS) {
    const flX = leftBody
      ? Math.max(cfg.minLeftX + 12, leftBody.x - leftBody.r * 0.58)
      : Math.max(cfg.minLeftX + 12, env.bMinX + env.bw * 0.08);
    const flY = leftBody
      ? Math.min(gy - 0.05 * u, Math.max(gy - 0.14 * u, leftBody.y + leftBody.r * 0.48))
      : gy - 0.06 * u;
    items.push(
      createItem(
        'ice',
        flX + slotJitter(seedBase, 'ice-fl-x', 6),
        flY + slotJitter(seedBase, 'ice-fl-y', 4),
        u * MOTIFS.ice.physicalScale * organicScale(iw, 0.34),
        { rot: -36 + slotJitter(seedBase, 'ice-fl-r', 12), flipX: true, opacity: 0.95, z: 65 }
      )
    );
    if (iw > 0.35) {
      const frX = rightBody
        ? Math.min(cfg.maxRightX - 12, rightBody.x + rightBody.r * 0.58)
        : Math.min(cfg.maxRightX - 12, env.bMaxX - env.bw * 0.06);
      const frY = rightBody
        ? Math.min(gy - 0.05 * u, Math.max(gy - 0.14 * u, rightBody.y + rightBody.r * 0.48))
        : gy - 0.06 * u;
      items.push(
        createItem(
          'ice',
          frX + slotJitter(seedBase, 'ice-fr-x', 6),
          frY + slotJitter(seedBase, 'ice-fr-y', 4),
          u * MOTIFS.ice.physicalScale * organicScale(iw, 0.36),
          { rot: 48 + slotJitter(seedBase, 'ice-fr-r', 12), opacity: 0.96, z: 66 }
        )
      );
    }
    if (iw > 0.68) {
      items.push(
        createItem(
          'ice',
          env.bx + 0.24 * u + slotJitter(seedBase, 'ice-fm-x', 8),
          gy - 0.02 * u + slotJitter(seedBase, 'ice-fm-y', 4),
          u * MOTIFS.ice.physicalScale * organicScale(iw, 0.3),
          { rot: -16 + slotJitter(seedBase, 'ice-fm-r', 12), opacity: 0.95, z: 67 }
        )
      );
    }
  }

  // Banner widescreen tabletop sweep: add 1–2 small active accents trailing gracefully leftward
  if (cfg.surface === 'banner' && body.length > 0) {
    const tailPool = ['raspberry', 'blueberry', 'ice', 'star-anise']
      .filter((id) => (weights[id] || 0) > (id === 'star-anise' ? 0.72 : 0.18))
      .sort((a, b) => weights[b] - weights[a]);
    if (tailPool.length) {
      const t0 = tailPool[0];
      const mult0 = t0 === 'ice' ? 0.38 : 0.84;
      const tailX0 = Math.max(cfg.minLeftX - 24, env.bMinX - 0.26 * u) + slotJitter(seedBase, 'tail-0-x', 10);
      items.push(
        createItem(
          t0,
          tailX0,
          gy - 0.07 * u + slotJitter(seedBase, 'tail-0-y', 4),
          u * MOTIFS[t0].physicalScale * organicScale(weights[t0], mult0),
          { rot: -26 + slotJitter(seedBase, 'tail-0-r', 18), flipX: true, z: 63 }
        )
      );
      if (tailPool.length >= 2) {
        const t1 = tailPool[1];
        const mult1 = t1 === 'ice' ? 0.34 : 0.78;
        const tailX1 = Math.max(cfg.minLeftX - 42, tailX0 - 0.48 * u) + slotJitter(seedBase, 'tail-1-x', 8);
        items.push(
          createItem(
            t1,
            tailX1,
            gy - 0.04 * u + slotJitter(seedBase, 'tail-1-y', 4),
            u * MOTIFS[t1].physicalScale * organicScale(weights[t1], mult1),
            { rot: 22 + slotJitter(seedBase, 'tail-1-r', 18), z: 64 }
          )
        );
      }
    }
  }

  // Gentle horizontal non-overlap pass so front star anise, ice chips & banner tail nestle cleanly
  for (let iter = 0; iter < 16; iter++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const minSep = (a.w + b.w) * 0.36;
        const dx = b.x - a.x;
        if (Math.abs(dx) < minSep) {
          const dir = dx >= 0 ? 1 : -1;
          const push = (minSep - Math.abs(dx)) * 0.36;
          a.x -= dir * push;
          b.x += dir * push;
        }
      }
      clampItemBounds(items[i], cfg);
    }
  }

  return items;
}

function buildLayeredScene(surface, weights, atmosphere, seedBase, hero = null) {
  const cfg = SURFACE_CONFIGS[surface];
  const u = cfg.baseUnit;

  // Stage 1 & 2: Spawn physically scaled fruit bodies and settle them per surface grammar
  const body = spawnFruitBodies(weights, cfg, seedBase, hero);
  settleBodyCluster(body, cfg, seedBase);
  const env = envelopeOf(body, cfg);

  // Stage 3: Anchor foliage/back ice and foreground props + surface-specific accents
  const back = anchorBackProps(weights, env, cfg, seedBase);
  const front = anchorFrontProps(weights, env, body, cfg, seedBase);
  const items = [...back, ...body, ...front].sort((a, b) => a.z - b.z);

  let allMinX = env.bMinX;
  let allMaxX = env.bMaxX;
  if (items.length) {
    allMinX = Math.min(...items.map((it) => it.x - it.w * 0.46));
    allMaxX = Math.max(...items.map((it) => it.x + it.w * 0.46));
  }
  const shadowCx = (allMinX + allMaxX) / 2;
  const shadowRx = Math.max(u * 0.55, Math.min(cfg.shadowMaxRx, (allMaxX - allMinX) * 0.52));

  const iw = weights.ice || 0;
  const dropCount = iw <= ACTIVE_EPS ? 0 : iw > 0.68 ? cfg.dropletMax : iw > 0.35 ? 6 : 3;
  const dropCx = cfg.surface === 'banner' ? shadowCx - 34 : shadowCx;
  const dropRx = cfg.surface === 'banner' ? Math.max(shadowRx * 1.12, 180) : shadowRx * 0.95;
  const droplets = buildDroplets(seedBase, dropCount, dropCx, cfg.groundY + 10, dropRx, cfg.dropletRy);

  const glows = cfg.glows
    .filter((g) => !g.coolOnly || atmosphere.hasCool)
    .map((g) => ({
      cx: env.bx + (g.dx || 0),
      cy: env.by + (g.dy || 0),
      r: g.r,
      opacity: g.coolOnly ? g.baseOpacity : (atmosphere.hasAny ? g.baseOpacity : g.baseOpacity * 0.5)
    }));

  const isStock = cfg.surface === 'stock';
  const castShadows = [];
  const contactShadows = [];
  for (const it of items) {
    const bottomY = it.y + it.h * 0.44;
    if (it.motifId === 'mint' && bottomY < cfg.groundY - 0.58 * u) continue;
    if (bottomY < cfg.groundY - 0.58 * u) continue;
    const isIce = it.motifId === 'ice';
    castShadows.push({
      cx: it.x + it.w * (isStock ? 0.24 : 0.18),
      cy: Math.min(cfg.groundY + 18, it.y + it.h * 0.42 + (isStock ? 8 : 5)),
      rx: it.w * (isStock ? 0.52 : 0.44),
      ry: Math.max(9, it.h * (isStock ? 0.14 : 0.11)),
      opacity: isIce ? (isStock ? 0.2 : 0.14) : (isStock ? 0.34 : 0.22)
    });
    contactShadows.push({
      cx: it.x + 5,
      cy: Math.min(cfg.groundY + 6, it.y + it.h * 0.42),
      rx: it.w * (isIce ? 0.28 : 0.36),
      ry: Math.max(5, it.h * 0.068),
      opacity: isIce ? (isStock ? 0.28 : 0.18) : (isStock ? 0.54 : 0.34)
    });
  }

  return {
    items,
    shadow: {
      cx: shadowCx,
      cy: cfg.groundY + 6,
      rx: shadowRx,
      ry: cfg.shadowRy,
      opacity: items.length ? cfg.shadowOpacity : 0
    },
    castShadows,
    contactShadows,
    glows,
    droplets
  };
}

function layoutIcon(roles, weights, atmosphere) {
  const items = [];
  const { primary, secondary, hasMint, hasIce, hasAnise } = roles;
  const baseUnit = 78;
  const iconScale = (id) => Math.max(0.72, MOTIFS[id].physicalScale);

  if (hasMint) {
    const mw = weights.mint || 0;
    items.push(createItem('mint', 34, 38, baseUnit * 0.76 * organicScale(mw, 0.9), { rot: -16, z: 10 }));
  }
  if (hasIce) {
    const iw = weights.ice || 0;
    items.push(createItem('ice', 92, 42, baseUnit * 0.84 * organicScale(iw, 0.92), { rot: 12, opacity: 0.95, z: 15 }));
  }
  if (secondary) {
    const back = (weights.blackcurrant || 0) > 0.2 && primary !== 'blackcurrant' ? 'blackcurrant' : secondary;
    items.push(createItem(back, 38, 74, baseUnit * iconScale(back) * organicScale(weights[back], 0.9), { rot: 14, z: 30 }));
  }
  if (primary) {
    const cx = secondary ? 76 : 64;
    const cy = secondary ? 68 : 64;
    items.push(createItem(primary, cx, cy, baseUnit * iconScale(primary) * organicScale(weights[primary], 0.96), { rot: -8, z: 40 }));
  }

  if (hasAnise) {
    items.push(createItem('star-anise', 66, 98, baseUnit * 0.6 * organicScale(weights['star-anise'], 0.94), { rot: 14, z: 60 }));
  } else if (hasIce && (weights.ice || 0) > 0.45 && !hasMint) {
    items.push(createItem('ice', 88, 94, baseUnit * 0.5 * organicScale(weights.ice, 0.94), { rot: 42, z: 60 }));
  }

  return {
    items: items.sort((a, b) => a.z - b.z),
    shadow: { cx: 64, cy: 110, rx: 50, ry: 9, opacity: items.length ? 0.24 : 0 },
    castShadows: [],
    contactShadows: [],
    glows: [{ cx: 64, cy: 64, r: 60, opacity: atmosphere.hasAny ? 0.24 : 0.1 }],
    droplets: []
  };
}

export function computeRecipeScene(recipe, { surface = 'banner', seed, ingList = ingredients } = {}) {
  const spec = SURFACE_SPECS[surface] || SURFACE_SPECS.banner;
  const { weights: rawWeights, cool } = extractMotifProfile(recipe, ingList);
  const { weights, hero } = curateComposition(rawWeights);
  const roles = resolveRoles(weights);
  const atmosphere = buildAtmosphere(weights, cool);

  // Never include continuous slider percentages in seedBase so dragging never shakes positions
  const seedBase = seed != null ? String(seed) : String(recipe?.id || 'custom');

  const layout =
    surface === 'icon'
      ? layoutIcon(roles, weights, atmosphere)
      : buildLayeredScene(SURFACE_CONFIGS[surface] ? surface : 'banner', weights, atmosphere, seedBase, hero);

  return {
    surface,
    width: spec.width,
    height: spec.height,
    preserveAspectRatio: spec.preserveAspectRatio,
    cool,
    weights,
    atmosphere,
    ...layout
  };
}

function escAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderCompositeSVG(
  recipe,
  { surface = 'banner', className = '', ariaLabel = '', idPrefix, seed, ingList = ingredients } = {}
) {
  const scene = computeRecipeScene(recipe, { surface, seed, ingList });
  const uid = idPrefix || `ms-${++svgUid}`;
  const { width, height, preserveAspectRatio, atmosphere, glows, shadow, castShadows = [], contactShadows = [], items, droplets } = scene;
  const studioBackdrop = Boolean(SURFACE_CONFIGS[surface]?.studioBackdrop);
  const isIcon = surface === 'icon';
  const isStock = surface === 'stock';
  const dofBlur = isIcon ? 0 : isStock ? 1.85 : surface === 'banner' ? 1.05 : 1.35;
  const shDx = isIcon ? 1 : isStock ? 7 : 4;
  const shDy = isIcon ? 2 : isStock ? 9 : 6;
  const shBlur = isIcon ? 1.5 : isStock ? 6 : 4.5;
  const shOp = isIcon ? 0.22 : isStock ? 0.34 : 0.26;

  const glowDefs = glows
    .map(
      (g, idx) => `<radialGradient id="${uid}-g${idx}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${idx === 0 ? atmosphere.glowA : atmosphere.coolGlow}" stop-opacity="${g.opacity}"/>
        <stop offset="55%" stop-color="${atmosphere.glowB}" stop-opacity="${(g.opacity * 0.42).toFixed(3)}"/>
        <stop offset="100%" stop-color="${atmosphere.glowB}" stop-opacity="0"/>
      </radialGradient>`
    )
    .join('');

  const glowEls = glows
    .map((g, idx) => `<circle cx="${g.cx.toFixed(1)}" cy="${g.cy.toFixed(1)}" r="${g.r.toFixed(1)}" fill="url(#${uid}-g${idx})"/>`)
    .join('');

  const castShadowEls = castShadows
    .map(
      (s) =>
        `<ellipse cx="${s.cx.toFixed(1)}" cy="${s.cy.toFixed(1)}" rx="${s.rx.toFixed(1)}" ry="${s.ry.toFixed(1)}" transform="rotate(4 ${s.cx.toFixed(1)} ${s.cy.toFixed(1)})" fill="url(#${uid}-cast)" opacity="${s.opacity.toFixed(2)}"/>`
    )
    .join('');

  const contactShadowEls = contactShadows
    .map(
      (s) =>
        `<ellipse cx="${s.cx.toFixed(1)}" cy="${s.cy.toFixed(1)}" rx="${s.rx.toFixed(1)}" ry="${s.ry.toFixed(1)}" fill="url(#${uid}-ao)" opacity="${s.opacity.toFixed(2)}"/>`
    )
    .join('');

  const itemEls = items
    .map((it) => {
      const tx = it.x.toFixed(1);
      const ty = it.y.toFixed(1);
      const hw = (-it.w / 2).toFixed(1);
      const hh = (-it.h / 2).toFixed(1);
      const transforms = [`translate(${tx} ${ty})`];
      if (Math.abs(it.rot) > 0.05) transforms.push(`rotate(${it.rot.toFixed(1)})`);
      if (it.flipX) transforms.push('scale(-1 1)');
      const filterId = it.depthBlur ? `${uid}-dof` : it.motifId === 'ice' ? `${uid}-ice` : `${uid}-sh`;
      const opacityAttr = it.opacity < 0.99 ? ` opacity="${it.opacity.toFixed(2)}"` : '';
      return `<g transform="${transforms.join(' ')}" filter="url(#${filterId})"${opacityAttr}><image href="${escAttr(it.src)}" x="${hw}" y="${hh}" width="${it.w.toFixed(1)}" height="${it.h.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/></g>`;
    })
    .join('');

  const dropletEls = droplets
    .map((d) => {
      const cx = d.x.toFixed(1);
      const cy = d.y.toFixed(1);
      const rx = d.rx.toFixed(1);
      const ry = d.ry.toFixed(1);
      const hx = (d.x - d.rx * 0.28).toFixed(1);
      const hy = (d.y - d.ry * 0.25).toFixed(1);
      return `<g opacity="0.88">
        <ellipse cx="${(d.x + 1.2).toFixed(1)}" cy="${(d.y + 1.4).toFixed(1)}" rx="${rx}" ry="${ry}" fill="#1b120e" opacity="0.28"/>
        <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${uid}-drop)" stroke="#ffffff" stroke-opacity="0.72" stroke-width="0.65"/>
        <ellipse cx="${hx}" cy="${hy}" rx="${(d.rx * 0.34).toFixed(1)}" ry="${(d.ry * 0.32).toFixed(1)}" fill="#ffffff" opacity="0.9"/>
      </g>`;
    })
    .join('');

  const studioStageDefs = studioBackdrop
    ? `<linearGradient id="${uid}-table" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#261c16" stop-opacity="0"/>
        <stop offset="45%" stop-color="#261c16" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#261c16" stop-opacity="0.13"/>
      </linearGradient>
      <radialGradient id="${uid}-key" cx="22%" cy="14%" r="68%">
        <stop offset="0%" stop-color="#fff7ec" stop-opacity="0.18"/>
        <stop offset="55%" stop-color="#fff7ec" stop-opacity="0.05"/>
        <stop offset="100%" stop-color="#fff7ec" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${uid}-vig" cx="50%" cy="46%" r="72%">
        <stop offset="56%" stop-color="#1e1510" stop-opacity="0"/>
        <stop offset="100%" stop-color="#1e1510" stop-opacity="0.19"/>
      </radialGradient>`
    : '';

  const studioTableEls = studioBackdrop
    ? `<rect x="0" y="${(height * 0.62).toFixed(1)}" width="${width}" height="${(height * 0.38).toFixed(1)}" fill="url(#${uid}-table)"/>
       <ellipse cx="${shadow.cx.toFixed(1)}" cy="${(height * 0.72).toFixed(1)}" rx="${(width * 0.38).toFixed(1)}" ry="${(height * 0.16).toFixed(1)}" fill="#fff8ef" opacity="0.07"/>`
    : '';

  const studioOverlayEls = studioBackdrop
    ? `<rect width="${width}" height="${height}" fill="url(#${uid}-key)" pointer-events="none"/>
       <rect width="${width}" height="${height}" fill="url(#${uid}-vig)" pointer-events="none"/>`
    : '';

  const tonalGrade = isIcon
    ? ''
    : `<feComponentTransfer>
        <feFuncR type="gamma" amplitude="1.05" exponent="1.11" offset="-0.018"/>
        <feFuncG type="gamma" amplitude="1.05" exponent="1.11" offset="-0.018"/>
        <feFuncB type="gamma" amplitude="1.05" exponent="1.11" offset="-0.018"/>
      </feComponentTransfer>
      <feColorMatrix type="saturate" values="1.10"/>`;

  const iceGrade = isIcon
    ? ''
    : `<feComponentTransfer>
        <feFuncR type="gamma" amplitude="1.03" exponent="1.05" offset="-0.01"/>
        <feFuncG type="gamma" amplitude="1.03" exponent="1.05" offset="-0.01"/>
        <feFuncB type="gamma" amplitude="1.03" exponent="1.05" offset="-0.01"/>
      </feComponentTransfer>
      <feColorMatrix type="saturate" values="1.06"/>`;

  const dofBlurFilter = dofBlur > 0 ? `<feGaussianBlur stdDeviation="${dofBlur}"/>` : '';

  const ariaAttrs = ariaLabel
    ? `role="img" aria-label="${escAttr(ariaLabel)}"`
    : 'aria-hidden="true"';
  const clsAttr = className ? ` class="${escAttr(className)}"` : '';

  return `<svg${clsAttr} viewBox="0 0 ${width} ${height}" preserveAspectRatio="${preserveAspectRatio}" ${ariaAttrs}>
    <defs>
      ${glowDefs}
      ${studioStageDefs}
      <radialGradient id="${uid}-ground" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#1d1410" stop-opacity="${shadow.opacity}"/>
        <stop offset="65%" stop-color="#1d1410" stop-opacity="${(shadow.opacity * 0.4).toFixed(3)}"/>
        <stop offset="100%" stop-color="#1d1410" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${uid}-cast" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#241914" stop-opacity="1"/>
        <stop offset="60%" stop-color="#241914" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="#241914" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${uid}-ao" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#170e0a" stop-opacity="1"/>
        <stop offset="55%" stop-color="#170e0a" stop-opacity="0.52"/>
        <stop offset="100%" stop-color="#170e0a" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${uid}-drop" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.24"/>
        <stop offset="65%" stop-color="#d8f0ff" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.72"/>
      </radialGradient>
      <filter id="${uid}-sh" x="-22%" y="-22%" width="150%" height="150%">
        ${tonalGrade}
        <feDropShadow dx="${shDx}" dy="${shDy}" stdDeviation="${shBlur}" flood-color="#1b120e" flood-opacity="${shOp}"/>
      </filter>
      <filter id="${uid}-ice" x="-22%" y="-22%" width="150%" height="150%">
        ${iceGrade}
        <feDropShadow dx="${shDx}" dy="${shDy}" stdDeviation="${shBlur}" flood-color="#1b2230" flood-opacity="${(shOp * 0.58).toFixed(2)}"/>
      </filter>
      <filter id="${uid}-dof" x="-22%" y="-22%" width="150%" height="150%">
        ${dofBlurFilter}
        ${tonalGrade}
        <feDropShadow dx="${Math.max(1, shDx - 2)}" dy="${Math.max(1, shDy - 3)}" stdDeviation="${Math.max(1, shBlur - 1)}" flood-color="#1b120e" flood-opacity="${(shOp * 0.72).toFixed(2)}"/>
      </filter>
    </defs>
    ${studioTableEls}
    ${glowEls}
    ${castShadowEls}
    <ellipse cx="${shadow.cx.toFixed(1)}" cy="${shadow.cy.toFixed(1)}" rx="${shadow.rx.toFixed(1)}" ry="${shadow.ry.toFixed(1)}" fill="url(#${uid}-ground)"/>
    ${contactShadowEls}
    ${dropletEls}
    ${itemEls}
    ${studioOverlayEls}
  </svg>`;
}

/**
 * Renders live single-ingredient flavour artwork onto the landscape stock card surface.
 */
export function renderIngredientCompositeSVG(id, opts = {}) {
  const numId = Number(id);
  const motifWeights = INGREDIENT_MOTIFS[numId];
  if (!canComposeIngredient(numId) || !motifWeights) return '';
  const ingList = opts.ingList || ingredients;
  const ing = ingList[numId];
  const syntheticRecipe = {
    id: `ingredient-${numId}`,
    parts: [{ id: numId, pct: 40 }],
    motifWeights
  };
  return renderCompositeSVG(syntheticRecipe, {
    surface: 'stock',
    className: 'stock-art composed-stock-art',
    ariaLabel: `Composed flavour artwork for ${ing?.name || 'ingredient'}`,
    ...opts
  });
}

const imageCache = new Map();

function loadSprite(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load motif sprite: ${src}`));
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

export async function exportCompositeCanvas(
  recipe,
  {
    surface = 'square',
    width,
    height,
    theme = 'light',
    transparent = false,
    mimeType = 'image/png',
    quality = 0.92,
    seed,
    ingList = ingredients
  } = {}
) {
  const scene = computeRecipeScene(recipe, { surface, seed, ingList });
  const outW = width || scene.width;
  const outH = height || scene.height;

  const uniqueSrcs = [...new Set(scene.items.map((it) => it.src))];
  const loaded = await Promise.all(uniqueSrcs.map((s) => loadSprite(s).then((img) => [s, img])));
  const spriteMap = Object.fromEntries(loaded);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  const sx = outW / scene.width;
  const sy = outH / scene.height;
  ctx.scale(sx, sy);

  if (!transparent) {
    const baseBg = theme === 'dark' ? '#14142a' : '#ebe6e2';
    const edgeBg = theme === 'dark' ? '#0e0e20' : '#dfd8d3';
    const bgGrad = ctx.createLinearGradient(0, 0, scene.width, scene.height);
    bgGrad.addColorStop(0, baseBg);
    bgGrad.addColorStop(1, edgeBg);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, scene.width, scene.height);
  }

  for (let i = 0; i < scene.glows.length; i++) {
    const g = scene.glows[i];
    const color = i === 0 ? scene.atmosphere.glowA : scene.atmosphere.coolGlow;
    const [r, gr, b] = hexToRgb(color);
    const rg = ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.r);
    rg.addColorStop(0, `rgba(${r},${gr},${b},${g.opacity})`);
    rg.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Directional cast & tight contact shadows + broad ground shadow
  const drawShadowLayers = (list, rgbaPrefix, angle) => {
    for (const s of list) {
      ctx.save();
      ctx.translate(s.cx, s.cy);
      if (angle) ctx.rotate(angle);
      ctx.scale(1, s.ry / s.rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.rx);
      g.addColorStop(0, `rgba(${rgbaPrefix},${s.opacity.toFixed(3)})`);
      g.addColorStop(0.58, `rgba(${rgbaPrefix},${(s.opacity * 0.45).toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgbaPrefix},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, s.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };
  drawShadowLayers(scene.castShadows || [], '36,25,20', (4 * Math.PI) / 180);

  ctx.save();
  ctx.translate(scene.shadow.cx, scene.shadow.cy);
  ctx.scale(1, scene.shadow.ry / scene.shadow.rx);
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, scene.shadow.rx);
  sg.addColorStop(0, `rgba(29,20,16,${scene.shadow.opacity})`);
  sg.addColorStop(0.65, `rgba(29,20,16,${(scene.shadow.opacity * 0.4).toFixed(3)})`);
  sg.addColorStop(1, 'rgba(29,20,16,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, scene.shadow.rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawShadowLayers(scene.contactShadows || [], '23,14,10', 0);

  // Droplets on studio surface around base
  for (const d of scene.droplets) {
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = 'rgba(26,22,40,0.16)';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y + 1.2, d.rx, d.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(220,242,255,0.24)';
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(d.x - d.rx * 0.28, d.y - d.ry * 0.25, d.rx * 0.34, d.ry * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sprites
  for (const it of scene.items) {
    const img = spriteMap[it.src];
    ctx.save();
    ctx.translate(it.x, it.y);
    if (Math.abs(it.rot) > 0.05) ctx.rotate((it.rot * Math.PI) / 180);
    if (it.flipX) ctx.scale(-1, 1);
    ctx.globalAlpha = it.opacity;
    ctx.shadowColor = it.depthBlur ? 'rgba(20,15,36,0.16)' : 'rgba(20,15,36,0.24)';
    ctx.shadowBlur = (it.depthBlur ? 6 : 12) * Math.min(sx, sy);
    ctx.shadowOffsetX = 2 * sx;
    ctx.shadowOffsetY = (it.depthBlur ? 4 : 8) * sy;
    if (it.depthBlur && typeof ctx.filter === 'string') {
      ctx.filter = 'blur(0.55px)';
    }
    ctx.drawImage(img, -it.w / 2, -it.h / 2, it.w, it.h);
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL(mimeType, quality);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, mimeType, quality));
  return { canvas, dataUrl, blob };
}
