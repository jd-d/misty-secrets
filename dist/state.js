import { ingredients, recipeArtwork, SEED, weightPrecisions } from './data.js';
import { calculate, defaultMixSettings, recipeBatchVolume, validBatchVolume } from './calculator.js';

export const $ = (selector) => document.querySelector(selector);
export const $$ = (selector) => [...document.querySelectorAll(selector)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const uid = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);

function loadNotebook() {
  try {
    const a = JSON.parse(localStorage.getItem('misty-notebook-v1'));
    if (a && Array.isArray(a.custom) && Array.isArray(a.journal) && Array.isArray(a.favs)) return a;
  } catch {}
  return { custom: [], journal: [], favs: [] };
}

function loadMixingUnit() {
  try {
    if (localStorage.getItem('ms-mixing-unit') === 'ml') return 'ml';
  } catch {}
  return 'g';
}

function loadWeightPrecision() {
  try {
    const stored = Number(localStorage.getItem('ms-weight-precision'));
    if (weightPrecisions.includes(stored)) return stored;
  } catch {}
  return 3;
}

function loadStockArtMode() {
  try {
    const saved = localStorage.getItem('ms-stock-art-mode');
    if (saved === 'flavour' || saved === 'studio') return saved;
  } catch {}
  return 'photo';
}

const saved = loadNotebook();
const balancePrefs =
  saved.balance && typeof saved.balance === 'object' ? saved.balance : { mode: 'classic', strength: 1, ceilings: {} };
if (!balancePrefs.ceilings || typeof balancePrefs.ceilings !== 'object') balancePrefs.ceilings = {};

const defaultSelected = SEED.recipes.find((r) => r.name === 'Deep Cassis Astaire') ?? SEED.recipes[0];

export const state = {
  saved,
  balancePrefs,
  lastBalance: null,
  view: 'lab',
  selected: defaultSelected,
  parts: structuredClone(defaultSelected.parts),
  target: 6,
  volume: 10,
  edited: false,
  autoScale: false,
  stockFilter: 'all',
  stockArtMode: loadStockArtMode(),
  stockArtOverrides: new Map(),
  query: '',
  filter: 'all',
  rest: 'any',
  sort: 'match',
  mixingUnit: loadMixingUnit(),
  weightPrecision: loadWeightPrecision(),
  mixSettings: defaultMixSettings(),
  strengthMode: false,
  strengthScope: 'mine',
  strengthUndo: null,
  flexibleVolume: false,
  benchEditing: false,
  benchDrawerOpen: false,
  benchSession: null,
  autoUnlockedTarget: null,
  benchNotices: {},
  profilePins: new Set(),
  profileDraft: null,
  profileExpanded: false
};

export const hooks = {
  renderLab: () => {},
  renderParts: () => {},
  renderWeights: () => {},
  renderBenchCards: () => {},
  renderFlavourProfile: () => {},
  renderStrengthSummary: () => {},
  setView: () => {}
};

let toastTimer = null;

// Toasts stay long enough to read (about 70 ms per character, 5-15 s), pause while hovered,
// and close early on click or the × button.
export function toast(text) {
  const el = $('#toast');
  if (!el) return;
  const hide = () => {
    clearTimeout(toastTimer);
    el.classList.remove('show');
  };
  const duration = Math.min(15000, Math.max(5000, String(text).length * 70));
  el.innerHTML = `<span class="toast-text">${esc(text)}</span><button type="button" class="toast-close" aria-label="Dismiss message">×</button>`;
  el.classList.add('show');
  el.onclick = hide;
  el.onmouseenter = () => clearTimeout(toastTimer);
  el.onmouseleave = () => {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hide, 2500);
  };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, duration);
}

export function persist() {
  try {
    localStorage.setItem('misty-notebook-v1', JSON.stringify(state.saved));
    return true;
  } catch {
    toast('Could not save in this browser. Export a backup to keep your work.');
    return false;
  }
}

export function openModal(content) {
  const modal = $('#modal');
  modal.innerHTML = '<button class="close" aria-label="Close dialog">×</button>' + content;
  $('#modal .close').onclick = () => modal.close();
  if (!modal.open) modal.showModal();
}

export function allRecipes() {
  return [...SEED.recipes, ...state.saved.custom];
}

export function isOwnRecipe(recipe) {
  return state.saved.custom.some((r) => r.id === recipe.id);
}

export function recipeArt(r) {
  return recipeArtwork[r.id] || r.artKey || '';
}

export function artTag(flavour, cls, alt) {
  return typeof flavour === 'string' && /^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(flavour)
    ? `<img class="${cls}" src="art/${flavour}.webp" alt="${esc(alt)}" loading="lazy" width="768" height="768">`
    : '';
}

export function ingredientLink(id, label) {
  const i = ingredients[id];
  const text = label ?? i?.name ?? '';
  const nameMarkup = `<span>${esc(text)}</span>`;
  if (i?.productUrl && !(id === 0 && label === 'Neutral base 0 mg/ml')) {
    return `${nameMarkup}<a class="ext-link" href="${esc(i.productUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(i.linkNote)} · Le Petit Vapoteur · opens in a new tab" aria-label="View ${esc(text)} on Le Petit Vapoteur">↗</a>${id < 2 ? ' <small>(comparable)</small>' : ''}`;
  }
  return nameMarkup;
}

export function dateOnly() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function currentCalculation(ps = state.parts, t = state.target, v = state.volume, settings = state.mixSettings) {
  return calculate(ps, t, v, settings);
}

export function mixSnapshot(c = currentCalculation()) {
  return {
    ...state.mixSettings,
    flexibleVolume: state.flexibleVolume,
    batchVolume: state.volume,
    target: state.mixSettings.nicotineLocked ? state.target : c.actual
  };
}

export function resetBenchDraft() {
  state.benchSession = null;
  state.benchEditing = false;
}

export function resetFlavourProfile() {
  state.profilePins.clear();
  state.profileDraft = null;
}

export function restoreMix(recipe) {
  const { batchVolume, flexibleVolume: savedFlexible, ...settings } = recipe.mixSettings ?? {};
  state.mixSettings = { ...defaultMixSettings(), ...settings };
  state.flexibleVolume = savedFlexible === true;
  const storedVolume = recipeBatchVolume(recipe);
  if (validBatchVolume(storedVolume)) state.volume = storedVolume;
  resetBenchDraft();
  state.target = recipe.mixSettings?.target ?? recipe.target ?? state.target;
}

export function benchSignature() {
  return JSON.stringify([state.selected.id, state.volume, state.mixSettings, state.target, state.parts]);
}
