import {
  batchSizes,
  DEFAULT_HERO_ART,
  flavourArt,
  ingredientIllustration,
  ingredients,
  palette,
  SEED,
  weightPrecisions
} from './data.js';
import { StrengthEngine } from './strength-engine.js';
import { clearBenchNotices, noteAutoScale, renderBenchNotice } from './bench-notice.js';
import { fitsRestTier, restDays, restLabel, restTiers } from './rest-time.js';
import {
  autoScaleParts,
  balanceInputs,
  belowScaleText,
  benchNumber,
  calculate,
  defaultMixSettings,
  estimatedGrams,
  fitEmptiesRecipe,
  fitParts,
  formatNicotine,
  mixConflict,
  recipeBatchVolume,
  recipeNameKey,
  scaleReading,
  validBatchVolume,
  validateBackup,
  variationName,
  weightTargetInfo
} from './calculator.js';
import { balanceRole, proposeBalance, tasteCeiling } from './balance-engine.js';
import {
  $,
  $$,
  allRecipes,
  artTag,
  currentCalculation,
  dateOnly,
  esc,
  hooks,
  ingredientLink,
  isOwnRecipe,
  mixSnapshot,
  openModal,
  persist,
  recipeArt,
  resetBenchDraft,
  resetFlavourProfile,
  restoreMix,
  state,
  toast,
  uid
} from './state.js';
import {
  bindStrengthOptions,
  renderStrengthSummary,
  strengthListingMarkup,
  strengthOptions,
  strengthProposal
} from './strength-ui.js';
import { bindNicotineControls, chooseSuggestion, renderNicotineControls } from './mix-controls.js';
import {
  addBenchIngredient,
  benchUsesMl,
  bindMixBench,
  editBenchPart,
  partEditMl,
  removeBenchIngredient,
  renderBenchCards,
  renderMixBench,
  scaleCurrentMixTo,
  setBenchIngredientLock,
  syncBenchAmounts
} from './mixing-bench.js';
import { roundToScale } from './scale-rounding.js';
import { renderFlavourProfile } from './flavour-profile.js';
import { fitSwap, flavourTwins, isConcentrate, twinSwapLabel } from './flavour-twin.js';
import { canComposeIngredient, canComposeRecipe, renderCompositeSVG, renderIngredientCompositeSVG } from './recipe-compositor.js';

function fit() {
  if (state.autoUnlockedTarget != null) {
    // The lock was only switched off for the previous recipe: restore the person's own target.
    state.mixSettings = { ...state.mixSettings, nicotineLocked: true };
    state.target = state.autoUnlockedTarget;
    state.autoUnlockedTarget = null;
  }
  const result = fitParts(state.parts, state.target, state.volume, state.mixSettings, state.strengthMode);
  if (state.mixSettings.nicotineLocked && fitEmptiesRecipe(state.parts, result.parts)) {
    // Locking would scale every flavour away (the recipe's nicotine floor is above the target).
    // Unlock instead: the recipe mixes whole at its own strength, and relocking adopts that strength.
    const wanted = state.target;
    state.autoUnlockedTarget = wanted;
    state.mixSettings = { ...state.mixSettings, nicotineLocked: false, boosterPct: 0 };
    const c = calculate(state.parts, state.target, state.volume, state.mixSettings);
    if (c.valid) state.target = c.actual;
    return false; // the bench notice explains the unlock
  }
  if (result.changed) noteAutoScale(state.parts);
  state.parts = result.parts;
  if (result.changed) state.edited = true;
  return result.changed;
}

function scalePrecisionControl() {
  if (state.mixingUnit !== 'g') return '';
  const options = weightPrecisions.map((n) => {
    const increment = (10 ** -n).toFixed(n);
    return `<option value="${n}" ${state.weightPrecision === n ? 'selected' : ''}>${increment} g</option>`;
  });
  return `<label class="scale-precision">Scale precision <select id="weightPrecision" class="select">${options.join('')}</select></label>`;
}

function unitSwitch() {
  return `<fieldset class="unit-switch">
    <legend>Mix by</legend>
    <label><input type="radio" name="mixing-unit" value="g" ${state.mixingUnit === 'g' ? 'checked' : ''}><span>Weight (g)</span></label>
    <label><input type="radio" name="mixing-unit" value="ml" ${state.mixingUnit === 'ml' ? 'checked' : ''}><span>Volume (ml)</span></label>
  </fieldset>`;
}

function weightTargetMarkup(row) {
  const { primary, unit, note } = weightTargetInfo(row, state.mixingUnit, state.weightPrecision);
  return `${primary} <small>${unit}</small>${note ? `<small class="scale-note">${note}</small>` : ''}`;
}

function bindMixPreferences() {
  $$('[name="mixing-unit"]').forEach((input) => {
    input.onchange = () => {
      state.mixingUnit = input.value;
      try {
        localStorage.setItem('ms-mixing-unit', state.mixingUnit);
      } catch {}
      renderWeights();
      $(`[name="mixing-unit"][value="${state.mixingUnit}"]`)?.focus({ preventScroll: true });
    };
  });

  const precision = $('#weightPrecision');
  if (!precision) return;
  precision.onchange = () => {
    const next = Number(precision.value);
    if (!weightPrecisions.includes(next)) return;
    state.weightPrecision = next;
    try {
      localStorage.setItem('ms-weight-precision', String(state.weightPrecision));
    } catch {}
    renderWeights();
    $('#weightPrecision')?.focus({ preventScroll: true });
  };
}

function choose(id) {
  state.strengthUndo = null;
  resetFlavourProfile();
  const r = allRecipes().find((recipe) => recipe.id === id);
  if (!r) return;
  state.selected = r;
  clearBenchNotices();
  if (r.mixSettings || validBatchVolume(r.volume)) {
    restoreMix(r);
  } else {
    state.flexibleVolume = false;
    resetBenchDraft();
  }
  state.parts = structuredClone(r.parts);
  state.edited = false;
  fit();
  setView('lab');
}

function bars(n) {
  return (
    '<span class="bars" aria-label="Complexity ' +
    n +
    ' of 5">' +
    [1, 2, 3, 4, 5].map((x) => '<i class="' + (x <= n ? 'on' : '') + '"></i>').join('') +
    '</span>'
  );
}

function emoji(r) {
  if (/Banana/.test(r.name)) return '🍌';
  if (/Tropical/.test(r.name)) return '🍋';
  if (/Tutti|Bubblegum/.test(r.name)) return '◉';
  return '♧';
}

function favorite(id) {
  state.saved.favs = state.saved.favs.includes(id)
    ? state.saved.favs.filter((x) => x !== id)
    : [...state.saved.favs, id];
  persist();
  if (state.view === 'collection') renderCollectionGrid();
  else renderLab();
}

function recipeVisual(r) {
  if (canComposeRecipe(r)) {
    return renderCompositeSVG(r, {
      surface: 'card',
      className: 'recipe-art composed-card-art',
      ariaLabel: r.profile
    });
  }
  const art = recipeArt(r);
  if (art) return artTag(art, 'recipe-art', r.profile);
  const bottles = r.parts
    .filter((p) => flavourArt[p.id])
    .slice(0, 3)
    .map((p) => artTag(flavourArt[p.id], 'collage-bottle', ingredients[p.id]?.name || 'Bottle'));
  if (!bottles.length) {
    return `<div class="recipe-collage empty-collage" aria-hidden="true"><span>✦</span><small>Custom blend</small></div>`;
  }
  return `<div class="recipe-collage" aria-hidden="true">${bottles.join('')}</div>`;
}

function card(r, compact = false) {
  const isFav = state.saved.favs.includes(r.id);
  const isSelected = r.id === state.selected.id;
  return `<article class="recipe-card ${isSelected ? 'selected' : ''}">
    ${recipeVisual(r)}
    <div class="card-top">
      <button class="fav ${isFav ? 'on' : ''}" data-fav="${esc(r.id)}" aria-label="${isFav ? 'Unfavourite' : 'Favourite'} ${esc(r.name)}">${isFav ? '♥' : '♡'}</button>
    </div>
    <h3>${esc(r.name)}</h3>
    ${r.parts.some((p) => p.hypothetical) ? '<span class="pill">Hypothetical variants</span>' : ''}
    <span class="pill rest-pill${restDays(r.parts).max === 0 ? ' rest-now' : ''}">${esc(restLabel(r.parts))}</span>
    <p>${esc(r.profile)}</p>
    <div class="card-bottom">
      <span class="match">${r.match != null ? r.match + '% profile match' : 'Your creation'}</span>
      <span>${bars(r.complexity)} ${r.complexity}/5</span>
      <span>${r.parts.length} layers</span>
    </div>
    <div class="card-action">
      <button class="${compact ? 'text-button' : 'secondary'}" data-load="${esc(r.id)}">${isSelected ? 'Currently on the bench' : 'Mix this recipe'} ↗</button>
      ${!compact && r.id.startsWith('custom-') ? `<button class="text-button" data-delete="${esc(r.id)}">Delete</button>` : ''}
    </div>
  </article>`;
}

function bindCards() {
  $$('[data-load]').forEach((b) => {
    b.onclick = () => choose(b.dataset.load);
  });
  $$('[data-fav]').forEach((b) => {
    b.onclick = () => favorite(b.dataset.fav);
  });
  $$('[data-delete]').forEach((b) => {
    b.onclick = () => confirmDeleteRecipe(b.dataset.delete);
  });
}

const VIEWS = new Set(['lab', 'collection', 'journal', 'stock']);

function scrollBehavior() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function syncNavState(v) {
  $$('[data-view]').forEach((b) => {
    const active = b.dataset.view === v;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}

function setView(v, { pushHash = true } = {}) {
  if (!VIEWS.has(v)) v = 'lab';
  state.view = v;
  state.query = '';
  state.filter = 'all';
  syncNavState(v);
  if (pushHash && location.hash !== '#' + v) {
    try {
      history.pushState(null, '', '#' + v);
    } catch {}
  }
  render();
  document.dispatchEvent(new CustomEvent('misty:view', { detail: v }));
}

function applyHashRoute() {
  const raw = location.hash.slice(1);
  if (!raw) {
    if (state.view !== 'lab') setView('lab', { pushHash: false });
    return;
  }
  if (VIEWS.has(raw)) {
    if (state.view !== raw) setView(raw, { pushHash: false });
    return;
  }
  if ((raw === 'bench' || raw === 'weighing') && state.view !== 'lab') {
    setView('lab', { pushHash: false });
    $('#' + raw)?.scrollIntoView({ behavior: scrollBehavior() });
  }
}

function render() {
  ({
    lab: renderLab,
    collection: renderCollection,
    journal: renderJournal,
    stock: renderStock
  })[state.view]();
}

function quickPickRecipes() {
  const pool = allRecipes();
  const favs = pool.filter((r) => state.saved.favs.includes(r.id));
  const picks = [
    state.selected,
    ...favs,
    ...['preset-11', 'preset-13', 'preset-16', 'preset-19', 'preset-9', 'preset-4']
      .map((id) => pool.find((r) => r.id === id))
      .filter(Boolean)
  ];
  const seen = new Set();
  return picks.filter((r) => r && r.id !== 'blank' && !seen.has(r.id) && seen.add(r.id)).slice(0, 6);
}

function labHeaderMedia(recipe) {
  if (canComposeRecipe(recipe)) {
    return renderCompositeSVG(recipe, {
      surface: 'banner',
      className: 'panel-banner-art',
      ariaLabel: recipe.profile
    });
  }
  return artTag(recipeArt(recipe), 'blend-art', recipe.profile);
}

function labSceneKey(recipe) {
  return `${recipe.id || 'custom'}:${(recipe.parts || [])
    .filter((p) => p.id > 1 && p.pct > 0)
    .map((p) => `${p.id}=${Number(p.pct).toFixed(2)}`)
    .join(',')}`;
}

function refreshLabBanner() {
  const header = $('#bench .panel-header');
  if (!header) return;
  const liveRecipe = { ...state.selected, parts: state.parts };
  const key = labSceneKey(liveRecipe);
  if (header.dataset.sceneKey === key) return;
  header.dataset.sceneKey = key;

  const hasBanner = canComposeRecipe(liveRecipe);
  header.classList.toggle('has-banner', hasBanner);
  header.querySelector('.panel-banner-art')?.remove();
  header.querySelector('.blend-art')?.remove();
  const markup = labHeaderMedia(liveRecipe);
  if (markup) header.insertAdjacentHTML('beforeend', markup);
}

function researchNoteHtml() {
  const note = state.selected.researchNote;
  if (!note) return '';
  const label = state.edited ? 'Research note · for the original recipe' : 'Research note';
  return `<aside class="research-note" aria-label="Research note"><span class="field-label">${label}</span><p>${esc(note)}</p></aside>`;
}

function renderLab() {
  const quick = quickPickRecipes();
  const liveRecipe = { ...state.selected, parts: state.parts };
  const hasBanner = canComposeRecipe(liveRecipe);
  const sceneKey = labSceneKey(liveRecipe);

  $('#main').innerHTML = `<section class="quick-recipes" aria-label="Quick recipe switcher">
      <div class="quick-recipes-head">
        <span class="eyebrow"><span class="eyebrow-rule"></span>Mixing lab · quick switch</span>
        <button id="browse" class="text-button">Browse all ${allRecipes().length} recipes ↗</button>
      </div>
      <div class="quick-pills">${quick
        .map(
          (r) =>
            `<button type="button" class="quick-pill ${r.id === state.selected.id ? 'active' : ''}" data-load="${esc(r.id)}">${esc(r.name)}</button>`
        )
        .join('')}</div>
    </section>

    <section class="builder" id="bench">
      <div class="panel">
        <div class="panel-header${hasBanner ? ' has-banner' : ''}" data-scene-key="${esc(sceneKey)}">
          <div class="flex">
            <span class="eyebrow">On the mixing bench</span>
            <button id="reset" class="mini-button">↺ Reset recipe</button>
          </div>
          <h2>${esc(state.selected.name)}${state.edited ? ' <span class="muted" style="font:11px var(--sans)">· your variation</span>' : ''}</h2>
          <p>${esc(state.selected.profile)}</p>
          ${labHeaderMedia(liveRecipe)}
        </div>
        <div id="benchNotice" class="bench-notices" aria-live="polite" hidden></div>
        ${researchNoteHtml()}

        <div class="controls">
          <div class="nicotine-controls">
            <div class="target-row">
              <label for="target">
                <span class="field-label">Nicotine</span>
                <strong id="targetText"></strong> <small>mg/ml</small>
              </label>
              <input id="targetNum" class="number" type="number" min="0" max="20" step="0.5" aria-label="Target nicotine mg/ml" value="${state.target}">
            </div>
            <input id="target" aria-label="Target nicotine strength" type="range" min="0" max="16" step="0.5" value="${state.target}">
            <label class="check-row"><input id="nicotineLock" type="checkbox"> Lock nicotine target</label>
          </div>
          <div class="batch-controls">
            <label>
              <span class="field-label">Bottle size</span>
              <select id="volume" class="select" aria-label="Batch volume">
                <option value="10">10 ml · test batch</option>
                <option value="20">20 ml</option>
                <option value="30">30 ml</option>
                <option value="50">50 ml</option>
                <option value="100">100 ml</option>
                <option value="flexible">Flexible volume</option>
              </select>
            </label>
            <label>
              <span class="field-label">Neutral base on hand</span>
              <select id="baseNic" class="select">
                <option value="6">6 mg/ml</option>
                <option value="0">0 mg/ml</option>
              </select>
            </label>
            <div id="batchScaleSlot"></div>
          </div>
        </div>

        <div class="strength-toggle">
          <label><input id="strengthMode" type="checkbox" ${state.strengthMode ? 'checked' : ''}> Strength explorer <small>Optional</small></label>
        </div>
        <div id="strengthSummary" class="strength-summary" ${state.strengthMode ? '' : 'hidden'}></div>

        <section class="mix-compare" aria-labelledby="compareTitle">
          <div class="bench-heading">
            <h3 id="compareTitle" tabindex="-1">Compare mixes</h3>
            <button id="benchEdit" class="mini-button" type="button">Edit &amp; compare</button>
          </div>
          <p id="benchReference" class="bench-reference"></p>
          <p id="benchHelp" class="micro"></p>
          <details id="benchDrawer">
            <summary>Compare 4 bottle strategies</summary>
            <div id="benchCards" class="bench-cards"></div>
          </details>
        </section>

        <details id="flavourProfile" class="flavour-profile"></details>
        <div id="ingredientRows"></div>
        <div id="balancePanel" class="balance-panel"></div>

        <div class="panel-actions">
          <button id="addIngredient" class="secondary">+ Add an ingredient</button>
          <button id="suggestMix" class="secondary">Suggest a mix</button>
          <button id="surpriseMix" class="secondary">Surprise me</button>
          <button id="saveRecipe" class="primary">${isOwnRecipe(state.selected) ? 'Save recipe' : 'Save as my recipe'} ↗</button>
        </div>

        <div class="blend-notes">
          <div class="eyebrow">Behind the blend</div>
          <p>${esc(state.selected.why || 'A little of what you love, blended your way.')}</p>
          <p><strong>Flavour watch:</strong> ${esc(state.selected.weakness || 'Let your tasting notes tell the story.')}</p>
          <span class="pill">${restDays(state.parts).max === 0 ? 'Shake and vape: no resting needed' : esc(restLabel(state.parts)) + ' before tasting'}</span>
          <button id="record" class="text-button">Start a tasting note ↗</button>
        </div>
      </div>

      <aside id="weighing" class="weigh panel"></aside>
    </section>`;

  bindCards();
  $('#browse').onclick = () => setView('collection');
  bindMixBench();
  bindNicotineControls();
  $('#suggestMix').onclick = () => chooseSuggestion();
  $('#surpriseMix').onclick = () => chooseSuggestion(true);
  $('#reset').onclick = () => {
    state.strengthUndo = null;
    resetBenchDraft();
    resetFlavourProfile();
    clearBenchNotices();
    resetToFullRecipe();
    renderLab();
  };
  $('#addIngredient').onclick = addIngredient;
  $('#saveRecipe').onclick = saveRecipe;
  $('#record').onclick = () => journalForm();
  $('#strengthMode').onchange = (e) => {
    state.strengthMode = e.target.checked;
    state.strengthUndo = null;
    renderLab();
  };

  renderParts();
  renderWeights();
}

// Reset = the recipe as written, at full amounts. Mix settings return to the recipe's own (or the
// defaults: nicotine locked, no manual booster) while inventory facts (base strength, booster on hand)
// stay. A nicotine target the full recipe cannot reach moves to the closest reachable value instead
// of shrinking the flavours again.
function resetToFullRecipe() {
  const { baseNic, boosterAvailable } = state.mixSettings;
  const r = state.selected;
  if (r.mixSettings || validBatchVolume(r.volume)) {
    restoreMix(r);
  } else {
    state.mixSettings = defaultMixSettings();
    state.flexibleVolume = false;
    resetBenchDraft();
  }
  state.mixSettings = { ...state.mixSettings, baseNic, boosterAvailable };
  if (state.autoUnlockedTarget != null) {
    // Start from the person's own target (or the recipe's stored one), not the strength an earlier
    // floor auto-unlock adopted.
    if (!r.mixSettings?.target) state.target = state.autoUnlockedTarget;
    state.autoUnlockedTarget = null;
  }
  state.parts = structuredClone(r.parts);
  state.edited = false;
  const c = currentCalculation();
  // Only a target above what the full recipe reaches moves here; a floor above the target is
  // handled by fit()'s auto-unlock and explained in the bench notice.
  if (!c.valid && state.mixSettings.nicotineLocked && c.used <= state.volume + 1e-8 && state.target > c.max + 1e-8) {
    const reach = Math.floor(c.max * 100) / 100;
    if (calculate(state.parts, reach, state.volume, state.mixSettings).valid) {
      toast(`Reset to the full recipe. Nicotine set to ${formatNicotine(reach)} mg/ml, the closest it gets at full amounts.`);
      state.target = reach;
    }
  }
  fit();
  const after = currentCalculation();
  if (!after.valid && state.mixSettings.nicotineLocked && state.target < after.min - 1e-8) {
    // Below even the base's own strength, which the auto-unlock does not catch: stop at the floor.
    state.benchNotices.clamp = { wanted: state.target, floor: after.min };
    state.target = after.min;
  }
}

function ingredientRow(p, index) {
  const i = StrengthEngine.effective(p, ingredients);
  const ceiling = tasteCeiling(p, state.selected, state.balancePrefs);
  const showBalanceMeta = state.balancePrefs.mode === 'flavour';
  return `<div class="ingredient-row" data-part-id="${p.id}">
    <div>
      ${artTag(flavourArt[i.id], i.photoArt ? 'mini-art bottle-art' : 'mini-art', i.photoArt ? 'Product photo of ' + i.name : 'Flavour illustration')}
      <h3>${ingredientLink(i.id, i.name)}</h3>
      <small>${esc(p.role || i.type)} · ${i.nic} mg/ml${i.advisedDosagePct != null ? ' · advised ' + i.advisedDosagePct + '% (50/50)' : ''}${p.hypothetical ? ' · hypothetical' : ''}</small>
      ${twinSwapButtons(p, index)}
    </div>
    <div class="ingredient-amounts">
      <label class="percent"><input class="number" type="number" data-pct="${index}" min="0" step="any" aria-label="${esc(i.name)} percentage"> %</label>
      <label class="percent"><input class="number" type="number" data-absolute="${index}" min="0" step="any"><span data-part-unit></span></label>
    </div>
    <button class="remove" data-remove="${index}" aria-label="Remove ${esc(i.name)}">×</button>
    <div class="slider-wrap">
      <input type="range" data-range="${index}" aria-label="${esc(i.name)} amount" min="0" max="${Math.max(i.max, p.pct)}" step="${i.max <= 2 ? '.01' : '.1'}" value="${p.pct}">
      <span class="taste-marker" data-taste-marker aria-hidden="true" hidden></span>
    </div>
    <div class="balance-settings">
      <label><input type="checkbox" data-lock="${index}" ${p.locked ? 'checked' : ''}> Lock amount</label>
      ${
        showBalanceMeta
          ? `<label>Auto taste ceiling <input class="number" type="number" min="0" max="${i.max}" step="0.1" data-ceiling="${p.id}" value="${ceiling}"> %</label>
             <small>${esc(balanceRole(p))}</small>`
          : ''
      }
    </div>
    <div class="taste-reference micro" data-part-reference hidden></div>
    ${strengthOptions(p)}
  </div>`;
}

function twinSwapButtons(p, index) {
  return flavourTwins(p.id)
    .map(
      (t) =>
        `<button type="button" class="twin-swap" data-twin-swap="${index}" data-twin-to="${t.id}" title="Switch to ${esc(t.name)} (same brand, same flavour)">⇄ ${twinSwapLabel(p.id, t.id)}</button>`
    )
    .join('');
}

function swapFlavourTwin(index, toId) {
  // Works in flexible volume too: the swap keeps the current bottle size (state.volume).
  const before = state.parts;
  const swap = fitSwap(balanceInputs(before), index, toId, state.target, state.volume, state.mixSettings);
  if (!swap) return;
  const beforeNic = currentCalculation().actual;
  state.parts = swap.parts;
  const c = currentCalculation();
  if (!c.valid) {
    state.parts = before;
    toast(
      c.min > state.target
        ? `That swap would push nicotine to at least ${formatNicotine(c.min)} mg/ml: the base filling in for the premix carries nicotine. Raise the target or lower other nicotine liquids first.`
        : 'That swap does not fit this bottle and nicotine target.'
    );
    return;
  }
  resetBenchDraft();
  state.strengthUndo = null;
  state.mixSettings.exactAmounts = false;
  state.edited = true;
  const to = ingredients[toId];
  const { pct, wantedPct } = swap;
  const notes = [`Swapped to ${to.name} at ${+pct.toFixed(2)}%`];
  if (isConcentrate(to)) notes.push('neutral base fills the rest' + (to.maturationTime ? `; steep ${to.maturationTime}` : ''));
  if (swap.scaled && wantedPct > 0)
    notes.push(`only that much fits (about ${Math.round((pct / wantedPct) * 100)}% of the original flavour strength)`);
  if (!state.mixSettings.nicotineLocked && beforeNic != null && Math.abs(c.actual - beforeNic) > 0.01)
    notes.push(`nicotine now ${formatNicotine(c.actual)} mg/ml`);
  toast(notes.join(' · ') + '.');
  renderParts();
  renderWeights();
}

function renderParts() {
  const container = $('#ingredientRows');
  if (!container) return;
  container.innerHTML = state.parts.map(ingredientRow).join('') + '<div id="boosterSlot"></div>';
  syncBenchAmounts();
  bindParts();
}

function changePart(index, val, source) {
  if (!Number.isFinite(val)) return;
  if (benchUsesMl()) {
    const ml = partEditMl(index, val, source.dataset.unit);
    if (ml === null) {
      toast('That percentage needs a different batch composition.');
      syncBenchAmounts();
      return;
    }
    editBenchPart(index, ml);
    return;
  }

  if (source.dataset.unit !== '%') val = (partEditMl(index, val, source.dataset.unit) / state.volume) * 100;
  state.mixSettings.exactAmounts = false;
  const previousParts = balanceInputs(state.parts);
  state.strengthUndo = null;
  if (!Number.isFinite(val)) return;
  val = Math.max(0, Math.min(100, val));
  const old = previousParts[index].pct;
  // A blur re-fires "change" with the amount already applied; that must not dismiss the stop notice.
  if (Math.abs(val - old) > 5e-4) delete state.benchNotices.limit; // fields show 3 decimals
  const applyVal = (nextVal) =>
    state.autoScale
      ? autoScaleParts(previousParts, index, nextVal)
      : previousParts.map((p, n) => (n === index ? { ...p, pct: nextVal, desiredPct: nextVal, locked: true } : p));

  state.parts = applyVal(val);

  if ((!state.strengthMode || !state.mixSettings.nicotineLocked) && !currentCalculation().valid && currentCalculation(previousParts).valid) {
    let low = 0;
    let high = 1;
    for (let k = 0; k < 45; k++) {
      const mid = (low + high) / 2;
      state.parts = applyVal(old + (val - old) * mid);
      if (currentCalculation().valid) low = mid;
      else high = mid;
    }
    state.parts = applyVal(old + (val - old) * Math.max(0, low - 1e-7));
    // The bench notice says what was asked for, where it stopped and why (and can unlock nicotine).
    state.benchNotices.limit = {
      id: previousParts[index].id,
      wanted: val,
      got: state.parts[index].pct,
      wantedParts: applyVal(val)
    };
  }

  state.edited = true;
  const row = source.closest('.ingredient-row');
  row.querySelector('[data-lock]').checked = true;
  renderWeights();
}

function bindParts() {
  bindStrengthOptions();
  $$('[data-lock]').forEach((el) => {
    el.onchange = () => setBenchIngredientLock(+el.dataset.lock, el.checked);
  });
  $$('[data-ceiling]').forEach((el) => {
    el.onchange = () => {
      const id = +el.dataset.ceiling;
      if (!Number.isFinite(+el.value)) return;
      state.balancePrefs.ceilings[id] = Math.max(0, Math.min(ingredients[id].max, +el.value));
      state.saved.balance = state.balancePrefs;
      persist();
      renderWeights();
    };
  });
  $$('input[data-pct],input[data-absolute]').forEach((el) => {
    el.onchange = () => {
      const index = +(el.dataset.pct ?? el.dataset.absolute);
      if (el.value === '') syncBenchAmounts();
      else changePart(index, el.valueAsNumber, el);
    };
  });
  $$('[data-range]').forEach((el) => {
    el.oninput = () => changePart(+el.dataset.range, +el.value, el);
  });
  $$('[data-remove]').forEach((el) => {
    el.onclick = () => removeBenchIngredient(+el.dataset.remove);
  });
  $$('[data-twin-swap]').forEach((el) => {
    el.onclick = () => swapFlavourTwin(+el.dataset.twinSwap, +el.dataset.twinTo);
  });
}

function applyAutomaticBalance() {
  const input = balanceInputs(state.parts);
  state.lastBalance = null;
  if (state.balancePrefs.mode !== 'flavour' || state.mixSettings.exactAmounts) {
    state.parts = input;
    return;
  }
  const result = proposeBalance(input, state.selected, state.target, state.volume, state.mixSettings, state.balancePrefs);
  state.lastBalance = result;
  state.parts = result.invalid
    ? input
    : result.parts.map((p, n) => (p.pct > input[n].pct + 0.000001 ? { ...p, balanceBasePct: input[n].pct } : p));
  if (result.changes.length) state.edited = true;
}

function renderBalance() {
  const el = $('#balancePanel');
  if (!el) return;
  const wasOpen = el.querySelector('#balanceDrawer')?.open;
  const proposal =
    state.lastBalance ||
    proposeBalance(state.parts, state.selected, state.target, state.volume, state.mixSettings, state.balancePrefs);
  const c = currentCalculation();
  const activeMode = state.mixSettings.exactAmounts ? 'classic' : state.balancePrefs.mode;
  const missing = state.selected.parts.filter((p) => p.pct - (state.parts.find((q) => q.id === p.id)?.pct ?? 0) > 5);

  el.innerHTML = `<details id="balanceDrawer" class="balance-drawer" ${wasOpen || activeMode === 'flavour' ? 'open' : ''}>
    <summary><span>Fill mode: <strong>${activeMode === 'flavour' ? 'Flavour balance' : 'Classic neutral fill'}</strong></span><small>${c.valid ? ((c.base / state.volume) * 100).toFixed(1) + '% neutral fill' : 'unavailable'}</small></summary>
    <div class="balance-body">
      <label>Fill mode
        <select id="balanceMode" class="select">
          <option value="classic">Classic fill</option>
          <option value="flavour">Flavour balance</option>
        </select>
      </label>
      <p class="micro">${
        state.mixSettings.exactAmounts
          ? 'Bottle amounts are kept as applied. Choose Flavour balance to resume automatic flavour adjustments.'
          : 'Neutral base fills remaining bottle space by default. Flavour balance automatically boosts compatible unlocked flavours if you lower an ingredient.'
      }</p>
      <div class="balance-metrics">Neutral fill: ${c.valid ? ((c.base / state.volume) * 100).toFixed(1) + '%' : 'unavailable'}</div>
      ${
        activeMode === 'flavour'
          ? `<label>Balance strength
              <select id="balanceStrength" class="select">
                <option value="0">Gentle</option>
                <option value="1">Balanced</option>
                <option value="2">Adventurous</option>
              </select>
            </label>
            <p>${
              proposal.invalid
                ? 'Resolve the volume or nicotine conflict first.'
                : proposal.gap < 0.001
                  ? 'No missing flavour volume to replace.'
                  : proposal.changes.length
                    ? 'Automatic additions:'
                    : 'No compatible room within the current locks and taste ceilings.'
            }</p>
            ${proposal.changes
              .map(
                (x) =>
                  `<div class="balance-change"><strong>${ingredientLink(x.id)}</strong><span>${((x.before * state.volume) / 100).toFixed(3)} → ${((x.after * state.volume) / 100).toFixed(3)} ml</span><small>${x.reason}</small></div>`
              )
              .join('')}
            <p class="micro">${((proposal.filled * state.volume) / 100).toFixed(3)} ml automatically restored of ${((proposal.gap * state.volume) / 100).toFixed(3)} ml missing. ${((Math.max(0, proposal.gap - proposal.filled) * state.volume) / 100).toFixed(3)} ml left for classic fill.</p>
            ${missing.length ? '<p class="taste-note">Less ' + missing.map((p) => esc(ingredients[p.id].name)).join(', ') + ' character. Added fruit can change the blend; it cannot recreate the missing ingredient.</p>' : ''}`
          : ''
      }
    </div>
  </details>`;

  $('#balanceMode').value = activeMode;
  $('#balanceMode').onchange = (e) => {
    state.mixSettings.exactAmounts = false;
    state.balancePrefs.mode = e.target.value;
    state.saved.balance = state.balancePrefs;
    persist();
    renderParts();
    renderWeights();
  };
  if ($('#balanceStrength')) {
    $('#balanceStrength').value = state.balancePrefs.strength;
    $('#balanceStrength').onchange = (e) => {
      state.balancePrefs.strength = +e.target.value;
      state.saved.balance = state.balancePrefs;
      persist();
      renderWeights();
    };
  }
}

function renderBatchScaleSlot() {
  const slot = $('#batchScaleSlot');
  if (!slot) return;
  const showScalePills = benchUsesMl() || !batchSizes.includes(state.volume);
  slot.innerHTML = `${
    !benchUsesMl()
      ? `<label class="check-row"><input id="autoScale" type="checkbox" ${state.autoScale ? 'checked' : ''}> Auto-scale other flavours</label>`
      : ''
  }${
    showScalePills
      ? `<div class="scale-quick-bar"><span>Scale mix to</span>${batchSizes
          .map((sz) => `<button type="button" class="mini-button" data-scale-to="${sz}">${sz} ml</button>`)
          .join('')}</div>`
      : ''
  }`;

  const auto = $('#autoScale');
  if (auto) {
    auto.onchange = (e) => {
      state.autoScale = e.target.checked;
    };
  }
  $$('[data-scale-to]').forEach((btn) => {
    btn.onclick = () => scaleCurrentMixTo(Number(btn.dataset.scaleTo));
  });
}

function renderWeights({ preserveBenchDraft = false } = {}) {
  refreshLabBanner();
  applyAutomaticBalance();
  renderStrengthSummary();
  renderBalance();
  const c = currentCalculation();
  renderNicotineControls(c);
  renderMixBench(c, preserveBenchDraft);
  renderBenchNotice(c);
  renderBatchScaleSlot();
  renderFlavourProfile(c);

  const weighing = $('#weighing');
  if (!weighing) return;
  const explainerOpen = weighing.querySelector('.weight-explainer')?.open ?? false;
  const prevScroll = weighing.querySelector('.weigh-list')?.scrollTop ?? 0;
  const hasBelowScale = state.mixingUnit === 'g' && c.rows.some((r) => scaleReading(r.g, state.weightPrecision) === null);
  const ratioLabel = c.carrierMix
    ? `${Math.round(c.carrierMix.pgPct)}/${Math.round(c.carrierMix.vgPct)} ${c.carrierMix.vegetolPct > 0.5 ? 'PG·Vég/VG' : 'PG/VG'}`
    : null;
  const highVg = c.carrierMix && c.carrierMix.vgPct > 50.5;

  weighing.innerHTML = `<div class="weigh-head">
      <div class="eyebrow">Your recipe, balanced</div>
      <h2>Mix this recipe.</h2>
      <div class="weigh-controls-row">
        ${unitSwitch()}
        ${
          c.valid && state.mixingUnit === 'g'
            ? `<button id="roundToScale" class="mini-button round-inline-btn ${hasBelowScale ? 'alert' : ''}">Round to my scale</button>`
            : ''
        }
      </div>
      ${scalePrecisionControl()}
      <details class="weight-explainer" ${explainerOpen ? 'open' : ''}>
        <summary>How weights are calculated</summary>
        <p>Millilitres are converted to grams using each ingredient’s estimated density, based on its PG/VG composition. Both neutral base options use the same 50/50 PG/VG density estimate. Vegetable glycerine (VG) is heavier per millilitre than propylene glycol (PG), so 1 ml isn’t necessarily 1 g. Weights are approximate.</p>
      </details>
      <div class="weigh-meta">
        <span>${benchNumber(state.volume)} ml total</span>
        <span>${c.valid ? formatNicotine(c.actual) + ' mg/ml' : 'Target unavailable'}</span>
        ${ratioLabel ? `<span class="${highVg ? 'pgvg-warn' : ''}">${ratioLabel}${highVg ? ' · >50% VG' : ''}</span>` : ''}
        <span>${state.parts.filter((p) => p.pct > 0).length} flavour layers</span>
      </div>
    </div>
    <div class="composition" aria-hidden="true">${c.rows
      .map((r, j) => `<span style="width:${Math.max(0, r.pct)}%;background:${palette[j % palette.length]}"></span>`)
      .join('')}</div>
    <div class="weigh-list">
      ${c.rows.some((r) => r.hypothetical) ? '<p class="hypothetical-label">Hypothetical recipe: includes variants not marked Mine.</p>' : ''}
      ${
        c.valid
          ? c.rows
              .map(
                (r) => `<div class="weigh-row">
                  <div class="name">
                    ${ingredientLink(r.id, r.name)}
                    <small>${r.id < 2 ? '↳ ' + r.role : r.pct.toFixed(2) + '% of your blend'} · ${state.mixingUnit === 'g' ? r.ml.toFixed(3) + ' ml' : r.g.toFixed(3) + ' g'}</small>
                  </div>
                  <div class="grams">${weightTargetMarkup(r)}</div>
                </div>`
              )
              .join('')
          : `<div class="status-error">${mixConflict(c, state.volume, state.mixSettings)}<br><button class="text-button" id="fit">Rebalance the flavours →</button></div>`
      }
    </div>
    ${
      c.valid
        ? `<div class="weigh-footer">
            <div class="total flex"><span>Total blend</span><strong>${(state.mixingUnit === 'ml' ? state.volume : c.totalG).toFixed(3)} <small>${state.mixingUnit}</small></strong></div>
            ${hasBelowScale ? '<p class="micro scale-review">Some ingredients are below the selected scale increment. Use Round to my scale or review amounts before mixing.</p>' : ''}
            <button id="mixMode" class="primary full">Start guided mixing →</button>
            <div class="flex" style="margin-top:12px">
              <button id="copyRecipe" class="text-button">Copy recipe</button>
              <button id="journalFromWeights" class="text-button">＋ Log this batch</button>
            </div>
            <p class="micro">${state.mixingUnit === 'g' ? 'Scale targets are rounded. The recipe amounts and total retain their calculated values.' : 'Measure each ingredient separately · amounts in millilitres'}</p>
          </div>`
        : ''
    }`;

  const weighList = weighing.querySelector('.weigh-list');
  if (weighList && prevScroll > 0) weighList.scrollTop = prevScroll;

  bindMixPreferences();
  if (c.valid) {
    $('#mixMode').onclick = () => mixMode();
    $('#copyRecipe').onclick = copyRecipe;
    if ($('#roundToScale')) $('#roundToScale').onclick = roundToScale;
    $('#journalFromWeights').onclick = () => journalForm();
  } else {
    $('#fit').onclick = () => {
      fit();
      renderParts();
      renderWeights();
    };
  }
}

function addIngredient() {
  const available = ingredients.slice(2).filter((i) => !state.parts.some((p) => p.id === i.id));
  const groups = [
    ['Aroma concentrates', (i) => i.type === 'Aroma concentrate'],
    ['Ready e-liquids & nicotine salts', (i) => i.type === 'Ready e-liquid' || i.type === 'Nicotine salt e-liquid'],
    ['0mg shortfills', (i) => i.type === '0mg shortfill'],
    ['Additives', (i) => i.type === 'Additive']
  ];
  const renderChoice = (i) => `<button class="choice" data-add="${i.id}">
    <span class="choice-main">
      ${artTag(flavourArt[i.id], i.photoArt ? 'choice-thumb bottle-art' : 'choice-thumb', i.name)}
      <span>${esc(i.name)}<br><small>${esc(i.brand)} · ${i.nic} mg/ml${i.advisedDosagePct != null ? ' · advised ' + i.advisedDosagePct + '%' : ''}</small></span>
    </span>
    <span>＋</span>
  </button>`;

  openModal(`<h2>A new layer.</h2>
    <input class="search full" id="ingredientSearch" placeholder="Find an ingredient…" aria-label="Find ingredient">
    <div id="choices">${
      available.length
        ? groups
            .map(([label, pred]) => {
              const items = available.filter(pred);
              if (!items.length) return '';
              return `<div class="choice-group"><p class="modal-group-title">${label}</p>${items.map(renderChoice).join('')}</div>`;
            })
            .join('')
        : '<p>All your ingredients are on the bench.</p>'
    }</div>`);

  $('#ingredientSearch').oninput = (e) => {
    const q = e.target.value.toLowerCase();
    $$('.choice-group').forEach((group) => {
      let visible = 0;
      group.querySelectorAll('[data-add]').forEach((b) => {
        const match = b.textContent.toLowerCase().includes(q);
        b.hidden = !match;
        if (match) visible++;
      });
      group.hidden = visible === 0;
    });
  };
  $$('[data-add]').forEach((b) => {
    b.onclick = () => {
      const i = ingredients[+b.dataset.add];
      addBenchIngredient(i);
      $('#modal').close();
      renderParts();
      renderWeights();
    };
  });
}

function savedRecipeDetails(recipe) {
  const size = recipeBatchVolume(recipe);
  const flavours = recipe.parts.filter((p) => p.pct > 0).map((p) => `${ingredients[p.id].name} ${benchNumber(p.pct)}%`);
  return [...(size ? [benchNumber(size) + ' ml'] : []), ...flavours].join(' · ');
}

function saveRecipe() {
  const result = currentCalculation();
  if (!result.valid) {
    toast('Resolve the recipe calculation before saving.');
    return;
  }
  const revision = {
    parts: structuredClone(state.parts).map(({ balanceBasePct, ...p }) => p),
    mixSettings: mixSnapshot(result),
    complexity: Math.min(5, Math.max(1, Math.ceil(state.parts.length * 0.75)))
  };
  const source = state.selected;

  function commit(name, profile, existing) {
    function write() {
      // Read the latest notebook before checking the name and replacing a recipe.
      try {
        const latest = JSON.parse(localStorage.getItem('misty-notebook-v1'));
        if (latest && Array.isArray(latest.custom) && Array.isArray(latest.favs) && Array.isArray(latest.journal)) {
          state.saved = latest;
        }
      } catch {}

      if (existing) {
        const current = state.saved.custom.find((r) => r.id === existing.id);
        if (!current) {
          promptNew(name, profile);
          toast('The original recipe was removed. Save a new copy.');
          return;
        }
        if (JSON.stringify(current) !== JSON.stringify(existing)) {
          confirmOverwrite([current], profile);
          return;
        }
      } else {
        const matches = state.saved.custom.filter((r) => recipeNameKey(r.name) === recipeNameKey(name));
        if (matches.length) {
          confirmOverwrite(matches, profile);
          return;
        }
      }

      const next = existing
        ? { ...existing, ...revision, profile }
        : {
            ...structuredClone(source),
            ...revision,
            id: 'custom-' + uid(),
            name,
            profile,
            artKey: recipeArt(source),
            match: null,
            why: 'Your own variation, made on the mixing bench.',
            weakness: 'Keep an eye on the balance as your blend settles.'
          };
      delete next.volume;

      const previous = state.saved.custom;
      state.saved.custom = existing ? previous.map((r) => (r.id === existing.id ? next : r)) : [...previous, next];
      if (!persist()) {
        state.saved.custom = previous;
        return;
      }
      $('#modal').close();
      state.selected = next;
      state.edited = false;
      toast(existing ? 'Recipe updated.' : 'Your recipe is in the collection.');
      renderLab();
    }

    if (navigator.locks) navigator.locks.request('misty-save-recipe', write).catch(() => toast('Could not save this recipe.'));
    else write();
  }

  function confirmOverwrite(matches, profile) {
    const name = matches[0].name;
    const chooseMarkup =
      matches.length > 1
        ? `<fieldset class="overwrite-choices"><legend>Which saved recipe should be replaced?</legend>${matches
            .map(
              (r, i) =>
                `<label><input type="radio" name="overwriteRecipe" value="${i}"> <span>${esc(r.name)}<small>${esc(savedRecipeDetails(r) || 'No added flavours')}</small></span></label>`
            )
            .join('')}</fieldset>`
        : '';

    openModal(`<h2>Overwrite “${esc(name)}”?</h2>
      <p>Save your changes to the existing recipe or keep them as a new recipe.</p>
      ${chooseMarkup}
      <div class="actions">
        <button id="saveNewRecipe" class="secondary">Save New</button>
        <button id="overwriteRecipe" class="primary" ${chooseMarkup ? 'disabled' : ''}>Overwrite</button>
      </div>`);

    $$('[name="overwriteRecipe"]').forEach((option) => {
      option.onchange = () => {
        $('#overwriteRecipe').disabled = false;
      };
    });
    $('#overwriteRecipe').onclick = () => {
      const index = chooseMarkup ? Number($('[name="overwriteRecipe"]:checked').value) : 0;
      commit(matches[index].name, profile, matches[index]);
    };
    $('#saveNewRecipe').onclick = () => promptNew(variationName(name), profile);
    $('#saveNewRecipe').focus();
  }

  function promptNew(name, profile) {
    openModal(`<h2>Save a new recipe</h2>
      <form id="saveForm">
        <label for="recipeName">Recipe name</label>
        <input id="recipeName" class="text-input" maxlength="100" required value="${esc(name)}">
        <label for="recipeDescription">Flavour notes</label>
        <textarea id="recipeDescription">${esc(profile)}</textarea>
        <div class="actions"><button class="primary" type="submit">Save recipe</button></div>
      </form>`);
    $('#recipeName').focus();
    $('#saveForm').onsubmit = (e) => {
      e.preventDefault();
      const proposed = $('#recipeName').value.trim();
      const notes = $('#recipeDescription').value.trim();
      if (!proposed) {
        $('#recipeName').focus();
        return;
      }
      commit(proposed, notes);
    };
  }

  if (isOwnRecipe(source)) confirmOverwrite([source], source.profile);
  else promptNew(variationName(source.name), source.profile);
}

function filteredRecipes() {
  return recipesBeforeRest().filter((r) => fitsRestTier(r, state.rest));
}

/** Search and the type filter, before the resting-time chips (the chips show counts from this list). */
function recipesBeforeRest() {
  const q = state.query.toLowerCase();
  return allRecipes()
    .filter((r) => (r.name + ' ' + r.profile).toLowerCase().includes(q))
    .filter(
      (r) =>
        state.filter === 'all' ||
        (state.filter === 'favs' && state.saved.favs.includes(r.id)) ||
        (state.filter === 'custom' && r.id.startsWith('custom-')) ||
        (state.filter === 'simple' && r.style === 'Simple') ||
        (state.filter === 'layered' && r.style === 'Layered') ||
        (state.filter === 'research' && r.research)
    )
    .sort((a, b) =>
      state.sort === 'name'
        ? a.name.localeCompare(b.name)
        : state.sort === 'complexity'
          ? a.complexity - b.complexity
          : (b.match ?? 0) - (a.match ?? 0)
    );
}

function renderCollectionGrid() {
  const grid = $('#collectionGrid');
  if (!grid) return;
  renderRestChips();
  const list = filteredRecipes();
  grid.innerHTML = list.map((r) => card(r)).join('') || '<p class="no-results">No recipes here yet. Try another filter.</p>';
  bindCards();
}

function renderRestChips() {
  const slot = $('#restChips');
  if (!slot) return;
  const base = recipesBeforeRest();
  slot.innerHTML =
    '<span class="field-label">Resting time</span>' +
    restTiers
      .map((t) => {
        const count = base.filter((r) => fitsRestTier(r, t.id)).length;
        return `<button type="button" class="rest-chip" data-rest="${t.id}" aria-pressed="${state.rest === t.id}">${t.label} <span>${count}</span></button>`;
      })
      .join('');
  slot.querySelectorAll('[data-rest]').forEach((b) => {
    b.onclick = () => {
      state.rest = b.dataset.rest;
      renderCollectionGrid();
    };
  });
}

function renderCollection() {
  $('#main').innerHTML = `<div class="page-head">
      <div class="eyebrow"><span class="eyebrow-rule"></span>The recipe collection</div>
      <h1>Find your next favourite.</h1>
      <p>Old favourites, new curiosities, and the recipes you make your own.</p>
    </div>
    <div class="toolbar">
      <input id="recipeSearch" class="search" type="search" placeholder="Search flavours or recipes…" aria-label="Search recipes" value="${esc(state.query)}">
      <select id="recipeFilter" class="select" aria-label="Filter recipes">
        <option value="all">All recipes</option>
        <option value="favs">My favourites</option>
        <option value="simple">Simple blends</option>
        <option value="layered">Layered blends</option>
        <option value="research">Research blends</option>
        <option value="custom">My creations</option>
      </select>
      <select id="recipeSort" class="select" aria-label="Sort recipes">
        <option value="match">Best profile match</option>
        <option value="complexity">Simplest first</option>
        <option value="name">Name A to Z</option>
      </select>
      <button id="newBlend" class="primary">＋ A blank canvas</button>
    </div>
    <div id="restChips" class="rest-chips" role="group" aria-label="Filter by resting time"></div>
    <div id="collectionGrid" class="collection-grid"></div>
    <p class="micro" style="margin-top:25px">Profile match is a playful score for the collection’s berry, cooling and candy flavour theme. Complexity describes the blend, not its quality.</p>`;

  $('#recipeFilter').value = state.filter;
  $('#recipeSort').value = state.sort;
  $('#recipeSearch').oninput = (e) => {
    state.query = e.target.value;
    renderCollectionGrid();
  };
  $('#recipeFilter').onchange = (e) => {
    state.filter = e.target.value;
    renderCollectionGrid();
  };
  $('#recipeSort').onchange = (e) => {
    state.sort = e.target.value;
    renderCollectionGrid();
  };
  $('#newBlend').onclick = () => {
    state.selected = {
      id: 'blank',
      name: 'An untold secret',
      profile: 'Your blank canvas. Pick a flavour and follow your curiosity.',
      parts: [],
      settle: '1-3 days'
    };
    state.parts = [];
    state.flexibleVolume = false;
    state.mixSettings.exactAmounts = false;
    resetBenchDraft();
    resetFlavourProfile();
    state.edited = false;
    setView('lab');
  };

  renderCollectionGrid();
}

function confirmDeleteRecipe(id) {
  const r = state.saved.custom.find((recipe) => recipe.id === id);
  openModal(`<h2>Delete this recipe?</h2>
    <p>${esc(r.name)}</p>
    <p class="muted">Your journal entries will stay in your notebook.</p>
    <div class="actions">
      <button id="cancelDelete" class="secondary">Keep it</button>
      <button id="doDelete" class="primary">Delete recipe</button>
    </div>`);
  $('#cancelDelete').onclick = () => $('#modal').close();
  $('#doDelete').onclick = () => {
    state.saved.custom = state.saved.custom.filter((recipe) => recipe.id !== id);
    state.saved.favs = state.saved.favs.filter((x) => x !== id);
    persist();
    $('#modal').close();
    renderCollectionGrid();
  };
}

function recipeText() {
  const c = currentCalculation();
  const scale = state.mixingUnit === 'g' ? ` · scale ${(10 ** -state.weightPrecision).toFixed(state.weightPrecision)} g` : '';
  const lines = c.rows.map((r) => {
    const exact = `${state.mixingUnit === 'g' ? estimatedGrams(r.g) : r.ml.toFixed(3)} ${state.mixingUnit} (${(state.mixingUnit === 'g' ? r.ml : r.g).toFixed(3)} ${state.mixingUnit === 'g' ? 'ml' : 'g'})`;
    if (state.mixingUnit === 'ml') return `${r.name}: ${exact}`;
    const reading = scaleReading(r.g, state.weightPrecision);
    const guide = reading === null ? belowScaleText(state.weightPrecision) : `scale target ${reading.toFixed(state.weightPrecision)} g`;
    return `${r.name}: ${exact} · ${guide}`;
  });
  return `${state.selected.name}\n${benchNumber(state.volume)} ml · ${formatNicotine(c.actual)} mg/ml\nMix by ${state.mixingUnit === 'g' ? 'weight' : 'volume'}${scale}\n\n${lines.join('\n')}\n\nRecipe total: ${(state.mixingUnit === 'ml' ? state.volume : c.totalG).toFixed(3)} ${state.mixingUnit}\nMisty Secrets`;
}

async function copyRecipe() {
  try {
    await navigator.clipboard.writeText(recipeText());
    toast('Recipe copied.');
  } catch {
    openModal('<h2>Your recipe</h2><textarea class="full" style="min-height:320px" readonly>' + esc(recipeText()) + '</textarea>');
  }
}

function mixMode() {
  const snapshot = currentCalculation();
  if (!snapshot.valid || !snapshot.rows.length) return;
  const byWeight = state.mixingUnit === 'g';
  const readings = byWeight ? snapshot.rows.map((r) => scaleReading(r.g, state.weightPrecision)) : [];
  const canUseCumulative = byWeight && readings.every((reading) => reading !== null);
  let index = 0;
  let cumulative = false;

  function draw() {
    const r = snapshot.rows[index];
    const belowIncrement = byWeight && readings[index] === null;
    const scaleTarget = cumulative ? readings.slice(0, index + 1).reduce((sum, reading) => sum + reading, 0) : readings[index];
    const amount = !byWeight
      ? r.ml.toFixed(3)
      : belowIncrement
        ? estimatedGrams(r.g)
        : scaleTarget.toFixed(state.weightPrecision);
    const prompt = belowIncrement
      ? 'This ingredient is below the selected scale increment.'
      : !byWeight
        ? 'Measure and add this ingredient:'
        : cumulative
          ? 'Keep the scale running. Add until it reads:'
          : 'Tare your scale, then add:';
    const last = index === snapshot.rows.length - 1;

    openModal(`<span class="eyebrow">Guided mixing · ${index + 1} of ${snapshot.rows.length}</span>
      <div class="progress-dots">${snapshot.rows.map((_, j) => `<span class="${j <= index ? 'done' : ''}"></span>`).join('')}</div>
      <div class="mix-step">
        <p>${prompt}</p>
        <div class="weight-big">${amount} <span style="font-size:24px">${state.mixingUnit}</span></div>
        <h3>${ingredientLink(r.id, r.name)}</h3>
        <p style="margin-top:12px">${byWeight && !belowIncrement ? estimatedGrams(r.g) + ' g in recipe · ' : ''}${r.ml.toFixed(3)} ml · ${r.pct.toFixed(2)}% of your bottle</p>
        ${belowIncrement ? `<p class="micro">${belowScaleText(state.weightPrecision)}. Review your batch size or use a finer scale before continuing.</p>` : ''}
      </div>
      ${canUseCumulative ? `<button id="weighMode" class="text-button full">Use ${cumulative ? 'tare between ingredients' : 'cumulative weights'} instead</button>` : ''}
      <div class="actions">
        <button id="previousStep" class="secondary" ${index === 0 ? 'disabled' : ''}>Back</button>
        <button id="nextStep" class="primary">${belowIncrement ? 'Back to recipe' : last ? 'Finish batch ✓' : 'Added. Next ingredient →'}</button>
      </div>`);

    $('#previousStep').onclick = () => {
      index--;
      draw();
    };
    if ($('#weighMode')) {
      $('#weighMode').onclick = () => {
        cumulative = !cumulative;
        draw();
      };
    }
    $('#nextStep').onclick = () => {
      if (belowIncrement) {
        $('#modal').close();
        $('#weightPrecision')?.focus();
        return;
      }
      if (!last) {
        index++;
        draw();
        return;
      }
      openModal(`<div class="mix-step">
          <span class="flavour-icon" style="margin:auto">✧</span>
          <h2 style="margin-top:20px">A secret, bottled.</h2>
          <p>${benchNumber(state.volume)} ml of ${esc(state.selected.name)}.<br>Your next chapter starts with a tasting note.</p>
        </div>
        <div class="actions">
          <button id="finishMix" class="secondary">All done</button>
          <button id="logMix" class="primary">Log this batch ↗</button>
        </div>`);
      $('#finishMix').onclick = () => $('#modal').close();
      $('#logMix').onclick = () => journalForm();
    };
  }

  draw();
}

function journalForm(entry = null) {
  if (!entry && !currentCalculation().valid) {
    toast('Resolve the recipe calculation before logging a batch.');
    return;
  }
  const initial = entry || {
    name: state.selected.name,
    date: dateOnly(),
    rating: 0,
    notes: '',
    volume: state.volume,
    target: currentCalculation().actual,
    mixSettings: mixSnapshot(),
    parts: structuredClone(state.parts).map(({ balanceBasePct, ...p }) => p)
  };

  openModal(`<h2>${entry ? 'Revisit this secret.' : 'A note to your future self.'}</h2>
    ${initial.parts.some((p) => p.hypothetical) ? '<p class="hypothetical-label">Hypothetical recipe: includes variants not marked Mine.</p>' : ''}
    <form id="journalForm">
      <label for="batchName">Batch name</label>
      <input id="batchName" class="text-input" required maxlength="100" value="${esc(initial.name)}">
      <div class="flex">
        <div style="flex:1">
          <label for="mixDate">Mixed on</label>
          <input id="mixDate" class="text-input" type="date" required value="${esc(initial.date)}">
        </div>
        <div style="flex:1">
          <label for="rating">Your rating</label>
          <select id="rating" class="select">
            <option value="0">Not tasted yet</option>
            ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">${'★'.repeat(n)} ${n}/5</option>`).join('')}
          </select>
        </div>
      </div>
      <label for="tastingNotes">Tasting notes</label>
      <textarea id="tastingNotes" placeholder="Berry depth? Too much violet? What would you change?">${esc(initial.notes)}</textarea>
      <p class="micro">${initial.volume} ml · ${formatNicotine(initial.target)} mg/ml · recipe saved with this entry</p>
      <div class="actions"><button type="submit" class="primary">Save to my journal</button></div>
    </form>`);

  $('#rating').value = initial.rating;
  $('#journalForm').onsubmit = (e) => {
    e.preventDefault();
    const record = {
      ...initial,
      id: initial.id || 'batch-' + uid(),
      name: $('#batchName').value.trim(),
      date: $('#mixDate').value,
      rating: +$('#rating').value,
      notes: $('#tastingNotes').value
    };
    if (!record.name) return;
    if (entry) state.saved.journal = state.saved.journal.map((j) => (j.id === entry.id ? record : j));
    else state.saved.journal.unshift(record);
    if (persist()) {
      $('#modal').close();
      toast('A new page in your flavour story.');
      if (state.view === 'journal') renderJournal();
    }
  };
}

function renderJournal() {
  const list = [...state.saved.journal].sort((a, b) => b.date.localeCompare(a.date));
  const rated = list.filter((j) => j.rating);
  const avg = rated.length ? (rated.reduce((a, j) => a + j.rating, 0) / rated.length).toFixed(1) : '·';

  $('#main').innerHTML = `<div class="page-head">
      <div class="eyebrow"><span class="eyebrow-rule"></span>Your tasting journal</div>
      <h1>Every bottle tells a story.</h1>
      <p>Keep the hits. Learn from the almosts. Make the next one even better.</p>
      <div class="stats-row">
        <div><strong>${list.length}</strong><span>batches bottled</span></div>
        <div><strong>${list.filter((j) => j.rating >= 4).length}</strong><span>personal favourites</span></div>
        <div><strong>${avg}</strong><span>average rating / 5</span></div>
      </div>
    </div>
    <div class="section-title">
      <h2>The notebook</h2>
      <button id="newJournal" class="primary">＋ Log the current blend</button>
    </div>
    ${
      list.length
        ? list
            .map((j) => {
              const age = Math.max(0, Math.floor((new Date(dateOnly() + 'T12:00:00') - new Date(j.date + 'T12:00:00')) / 86400000));
              return `<article class="journal-card">
                <div class="journal-top">
                  <div class="journal-head">
                    ${canComposeRecipe(j) ? `<span class="journal-icon">${renderCompositeSVG(j, { surface: 'icon' })}</span>` : ''}
                    <div>
                      <span class="journal-date">${esc(j.date)} · ${j.volume} ml · ${formatNicotine(j.target)} mg/ml</span>
                      <h3>${esc(j.name)}</h3>
                      ${j.parts.some((p) => p.hypothetical) ? '<span class="pill">Hypothetical variants</span>' : ''}
                    </div>
                  </div>
                  <span class="stars">${j.rating ? '★'.repeat(j.rating) + '☆'.repeat(5 - j.rating) : 'Untasted'}</span>
                </div>
                <p>${esc(j.notes || 'A fresh page. Add your first impressions when you are ready.')}</p>
                ${
                  j.parts?.length
                    ? `<div class="tiny-pills journal-parts">${j.parts
                        .filter((p) => p.pct > 0)
                        .map((p) => `<span>${esc(ingredients[p.id]?.name || 'Ingredient')} · ${benchNumber(p.pct)}%</span>`)
                        .join('')}</div>`
                    : ''
                }
                <div class="settle-track">${[1, 3, 7]
                  .map(
                    (d) =>
                      `<span class="${age >= d ? 'ready' : ''}">${age >= d ? '✓' : '◷'} Day ${d} · ${age >= d ? 'ready to revisit' : 'in ' + (d - age) + ' days'}</span>`
                  )
                  .join('')}</div>
                <div class="flex">
                  <button class="text-button" data-revisit="${esc(j.id)}">Update tasting notes ↗</button>
                  <button class="text-button" data-remix="${esc(j.id)}">Remix this batch</button>
                  <button class="text-button" data-deletebatch="${esc(j.id)}">Delete</button>
                </div>
              </article>`;
            })
            .join('')
        : `<div class="empty">
            <span style="font-size:35px">✧</span>
            <h2>Your flavour story starts here.</h2>
            <p>Log a batch from the mixing bench, then come back as it settles.</p>
            <button id="emptyLab" class="primary">Head to the lab →</button>
          </div>`
    }
    <p class="micro">Your notebook is saved in this browser. Export a backup to take it to another device.</p>`;

  $('#newJournal').onclick = () => journalForm();
  $('#emptyLab')?.addEventListener('click', () => setView('lab'));
  $$('[data-revisit]').forEach((b) => {
    b.onclick = () => journalForm(state.saved.journal.find((j) => j.id === b.dataset.revisit));
  });
  $$('[data-remix]').forEach((b) => {
    b.onclick = () => {
      const j = state.saved.journal.find((item) => item.id === b.dataset.remix);
      state.selected = {
        id: 'remix',
        name: j.name,
        profile: 'A blend from your tasting journal.',
        parts: j.parts,
        mixSettings: j.mixSettings ?? { ...defaultMixSettings(), target: j.target },
        settle: '1-3 days'
      };
      state.parts = structuredClone(j.parts);
      state.volume = j.volume;
      restoreMix({ ...state.selected, mixSettings: { ...state.selected.mixSettings, batchVolume: j.volume } });
      resetFlavourProfile();
      state.edited = false;
      setView('lab');
    };
  });
  $$('[data-deletebatch]').forEach((b) => {
    b.onclick = () => {
      openModal(`<h2>Remove this journal entry?</h2>
        <div class="actions">
          <button class="secondary" id="keepBatch">Keep it</button>
          <button class="primary" id="removeBatch">Delete entry</button>
        </div>`);
      $('#keepBatch').onclick = () => $('#modal').close();
      $('#removeBatch').onclick = () => {
        state.saved.journal = state.saved.journal.filter((j) => j.id !== b.dataset.deletebatch);
        persist();
        $('#modal').close();
        renderJournal();
      };
    };
  });
}

function ingredientListText() {
  const csvCell = (value) => {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  return ingredients.map((i) => [i.name, i.productUrl || ''].map(csvCell).join(',')).join('\r\n') + '\r\n';
}

function downloadIngredientList() {
  const blob = new Blob([ingredientListText()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'misty-secrets-ingredients.txt';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STOCK_FILTERS = [
  ['all', 'All', () => true],
  ['concentrate', 'Concentrates', (i) => i.type === 'Aroma concentrate'],
  ['ready', 'Ready e-liquids', (i) => i.type === 'Ready e-liquid'],
  ['salt', 'Nic salts', (i) => i.type === 'Nicotine salt e-liquid'],
  ['shortfill', '0mg shortfills', (i) => i.type === '0mg shortfill'],
  ['additive', 'Additives', (i) => i.type === 'Additive'],
  ['base', 'Base & booster', (i) => i.id < 2]
];

const STOCK_ART_LABELS = { studio: 'Studio', composite: 'Flavour', photo: 'Bottle' };

// Art kinds a card can show, in flip order: studio illustration, composed motif art, product photo.
function stockArtKinds(id) {
  const kinds = [];
  if (ingredientIllustration[id]) kinds.push('studio');
  if (canComposeIngredient(id)) kinds.push('composite');
  kinds.push('photo');
  return kinds;
}

// Mode defaults: Studio art = studio > composed > photo; Flavour art = composed > photo.
function stockModeArtKind(id) {
  const kinds = stockArtKinds(id);
  if (state.stockArtMode === 'studio') return kinds[0];
  if (state.stockArtMode === 'flavour') return kinds.includes('composite') ? 'composite' : 'photo';
  return 'photo';
}

function stockShownArtKind(id) {
  const override = state.stockArtOverrides.get(id);
  return override && stockArtKinds(id).includes(override) ? override : stockModeArtKind(id);
}

function stockMediaMarkup(i) {
  const kinds = stockArtKinds(i.id);
  const shown = stockShownArtKind(i.id);
  let art = '';
  let badge = '';
  let toggle = '';

  if (shown === 'studio') {
    art = artTag(ingredientIllustration[i.id], 'stock-art flavour-art', 'Studio flavour illustration for ' + i.name);
  } else if (shown === 'composite') {
    art = renderIngredientCompositeSVG(i.id, {
      className: 'stock-art composed-stock-art',
      ariaLabel: 'Composed flavour artwork for ' + i.name
    });
    // The flip button already names the shown art; the badge only marks single-kind cards.
    if (kinds.length === 1) badge = '<span class="stock-art-tag">Composed</span>';
  } else {
    art = artTag(flavourArt[i.id], i.photoArt ? 'stock-art bottle-art' : 'stock-art', 'Product photo of ' + i.name);
    if (state.stockArtMode !== 'photo' && kinds.length === 1) badge = '<span class="stock-art-note">Photo only</span>';
  }
  if (kinds.length > 1) {
    const next = kinds[(kinds.indexOf(shown) + 1) % kinds.length];
    const nextText = { studio: 'studio illustration', composite: 'composed flavour artwork', photo: 'product photo' }[next];
    toggle = `<button type="button" class="stock-art-toggle" data-stock-art-flip="${i.id}" data-next-kind="${next}" title="Showing ${STOCK_ART_LABELS[shown].toLowerCase()} art · click for ${nextText}" aria-label="Showing ${STOCK_ART_LABELS[shown].toLowerCase()} art for ${esc(i.name)}; show ${nextText}">${STOCK_ART_LABELS[shown]}</button>`;
  }
  return `<div class="stock-media" data-stock-media="${i.id}" data-art-kind="${shown}">${art}${badge}${toggle}</div>`;
}

function bindStockArtFlip(root) {
  root.querySelectorAll('[data-stock-art-flip]').forEach((btn) => {
    btn.onclick = () => {
      const id = Number(btn.dataset.stockArtFlip);
      const item = ingredients[id];
      if (!item) return;
      const next = btn.dataset.nextKind;
      if (!stockArtKinds(id).includes(next) || next === stockModeArtKind(id)) {
        state.stockArtOverrides.delete(id);
      } else {
        state.stockArtOverrides.set(id, next);
      }
      const media = document.querySelector(`[data-stock-media="${id}"]`);
      if (media) {
        media.outerHTML = stockMediaMarkup(item);
        const nextMedia = document.querySelector(`[data-stock-media="${id}"]`);
        if (nextMedia) {
          bindStockArtFlip(nextMedia);
          nextMedia.querySelector('[data-stock-art-flip]')?.focus({ preventScroll: true });
        }
      }
    };
  });
}

function renderStockGrid() {
  const grid = $('#stockGrid');
  if (!grid) return;
  const q = state.query.toLowerCase();
  const activeFilter = STOCK_FILTERS.find(([key]) => key === state.stockFilter) || STOCK_FILTERS[0];
  const list = ingredients
    .filter((i) => activeFilter[2](i))
    .filter((i) => (i.name + ' ' + i.brand + ' ' + i.type).toLowerCase().includes(q));
  grid.innerHTML =
    list
      .map(
        (i) => `<article class="stock-card">
          ${stockMediaMarkup(i)}
          <span class="pill">${esc(i.type)}</span>${i.favorite ? ' <span class="pill">A known favourite</span>' : ''}
          <h3>${ingredientLink(i.id, i.name)}</h3>
          <p>${esc(i.brand)}${i.role ? ' · ' + esc(i.role) : ''}</p>
          ${state.strengthMode ? strengthListingMarkup(i) : ''}
          <div class="stock-stats">
            <span>${i.nic} mg/ml<small>Nicotine</small></span>
            <span>${i.carrier === 'Végétol/VG' ? '40 / 60' : i.pg !== '' ? i.pg + ' / ' + i.vg : 'Unspecified'}<small>${i.carrier === 'Végétol/VG' ? 'Végétol / VG' : 'PG / VG'}</small></span>
            <span>${i.density.toFixed(3)}<small>Est. g/ml</small></span>
          </div>
          ${i.advisedDosageNote ? `<p class="micro dosage-note"><strong>Advised dosage (50/50):</strong> ${esc(i.advisedDosageNote)}${i.maturationTime ? ' · Steep ' + esc(i.maturationTime) : ''}</p>` : ''}
          ${i.id < 2 ? '<p class="micro">Comparable LPV product; your bottle brand is not recorded.</p>' : ''}
          ${i.soft ? '<p style="margin-top:15px;color:var(--purple)">A little goes a long way. Start with a small accent.</p>' : ''}
          ${i.id > 1 ? `<button class="text-button" style="margin-top:15px" data-stockadd="${i.id}">Add to the current blend ＋</button>` : ''}
        </article>`
      )
      .join('') || '<p class="no-results">No matching ingredients.</p>';

  bindStockArtFlip(grid);

  $$('[data-stockadd]').forEach((b) => {
    b.onclick = () => {
      const i = ingredients[+b.dataset.stockadd];
      if (state.parts.some((p) => p.id === i.id)) {
        toast('That ingredient is already on the bench.');
      } else {
        addBenchIngredient(i);
      }
      setView('lab');
      $('#bench')?.scrollIntoView({ behavior: scrollBehavior() });
    };
  });
}

function renderStock() {
  const flavourArtCount = ingredients.filter((i) => canComposeIngredient(i.id)).length;
  const studioArtCount = ingredients.filter((i) => stockArtKinds(i.id).length > 1).length;
  $('#main').innerHTML = `<div class="page-head">
      <div class="eyebrow"><span class="eyebrow-rule"></span>Your flavour cabinet</div>
      <h1>A collection of possibilities.</h1>
      <p>${ingredients.length} bottles. Plenty of personality. All the ingredients behind your next blend.</p>
    </div>
    <div class="toolbar">
      <input id="stockSearch" type="search" class="search" placeholder="Search your ingredients…" aria-label="Search ingredients" value="${esc(state.query)}">
      <button id="downloadIngredientList" class="secondary">Download list (.txt) ↓</button>
    </div>
    <div class="stock-bar">
      <div class="stock-filters" role="group" aria-label="Filter ingredients by type">${STOCK_FILTERS.map(([key, label, pred]) => {
        const count = ingredients.filter(pred).length;
        return `<button type="button" class="mini-button ${state.stockFilter === key ? 'active' : ''}" data-stock-filter="${key}">${label} <span>${count}</span></button>`;
      }).join('')}</div>
      <div class="stock-art-switch" role="group" aria-label="Ingredient artwork view">
        <button type="button" class="${state.stockArtMode === 'photo' ? 'active' : ''}" data-stock-art-mode="photo" aria-pressed="${state.stockArtMode === 'photo'}">Product photos</button>
        <button type="button" class="${state.stockArtMode === 'flavour' ? 'active' : ''}" data-stock-art-mode="flavour" aria-pressed="${state.stockArtMode === 'flavour'}">Flavour art <span>${flavourArtCount}/${ingredients.length}</span></button>
        <button type="button" class="${state.stockArtMode === 'studio' ? 'active' : ''}" data-stock-art-mode="studio" aria-pressed="${state.stockArtMode === 'studio'}" title="Studio illustrations, falling back to composed art, then product photos">Studio art <span>${studioArtCount}/${ingredients.length}</span></button>
      </div>
    </div>
    <div id="stockGrid" class="stock-grid"></div>
    <p class="micro" style="margin-top:25px">Recipe variations, favourites and journal entries are stored only in this browser.</p>`;

  $('#downloadIngredientList').onclick = downloadIngredientList;
  $('#stockSearch').oninput = (e) => {
    state.query = e.target.value;
    renderStockGrid();
  };
  $$('[data-stock-filter]').forEach((btn) => {
    btn.onclick = () => {
      state.stockFilter = btn.dataset.stockFilter;
      $$('[data-stock-filter]').forEach((other) => other.classList.toggle('active', other === btn));
      renderStockGrid();
    };
  });
  $$('[data-stock-art-mode]').forEach((btn) => {
    btn.onclick = () => {
      state.stockArtMode = ['flavour', 'studio'].includes(btn.dataset.stockArtMode) ? btn.dataset.stockArtMode : 'photo';
      state.stockArtOverrides.clear();
      try {
        localStorage.setItem('ms-stock-art-mode', state.stockArtMode);
      } catch {}
      $$('[data-stock-art-mode]').forEach((other) => {
        const active = other === btn;
        other.classList.toggle('active', active);
        other.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderStockGrid();
    };
  });
  renderStockGrid();
}

// Wire shared hooks for UI sub-modules
hooks.renderLab = renderLab;
hooks.renderParts = renderParts;
hooks.renderWeights = renderWeights;
hooks.renderBenchCards = renderBenchCards;
hooks.renderFlavourProfile = renderFlavourProfile;
hooks.renderStrengthSummary = renderStrengthSummary;
hooks.setView = setView;

// Shell navigation, skip link, theme switching, and backup/restore
$('.skip-link')?.addEventListener('click', (e) => {
  e.preventDefault();
  $('#main')?.focus();
});
$$('nav button').forEach((b) => {
  b.onclick = () => setView(b.dataset.view);
});
$('.brand').onclick = (e) => {
  e.preventDefault();
  setView('lab');
};

function syncTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('#theme').textContent = dark ? '☀' : '☾';
  $('#theme').setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}

$('#theme').onclick = () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('ms-theme', document.documentElement.dataset.theme);
  } catch {}
  syncTheme();
};
syncTheme();

$('#backup').onclick = () => {
  const blob = new Blob(
    [JSON.stringify({ format: 'misty-secrets-v1', exportedAt: new Date().toISOString(), notebook: state.saved }, null, 2)],
    { type: 'application/json' }
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'misty-secrets-notebook-' + dateOnly() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Your notebook backup is ready.');
};

$('#restore').onclick = () => $('#importFile').click();

$('#importFile').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    if (f.size > 2000000) throw Error();
    const data = JSON.parse(await f.text());
    if (!validateBackup(data)) throw Error();
    openModal(`<h2>Bring your notebook back.</h2>
      <p>Recipes and tasting notes from this backup will be merged into your notebook. Entries with the same ID will use the backup version.</p>
      <div class="actions">
        <button id="cancelImport" class="secondary">Cancel</button>
        <button id="confirmImport" class="primary">Import notebook</button>
      </div>`);
    $('#cancelImport').onclick = () => $('#modal').close();
    $('#confirmImport').onclick = () => {
      for (const key of ['custom', 'journal']) {
        state.saved[key] = [...new Map([...state.saved[key], ...data.notebook[key]].map((r) => [r.id, r])).values()];
      }
      state.saved.favs = [...new Set([...state.saved.favs, ...data.notebook.favs])];
      if (data.notebook.variants) state.saved.variants = { ...state.saved.variants, ...data.notebook.variants };
      persist();
      $('#modal').close();
      render();
      toast('Your notebook is back on the shelf.');
    };
  } catch {
    toast('That file is not a valid Misty Secrets notebook.');
  } finally {
    e.target.value = '';
  }
};

window.addEventListener('hashchange', applyHashRoute);
window.addEventListener('popstate', applyHashRoute);

const initialHash = location.hash.slice(1);
if (VIEWS.has(initialHash)) state.view = initialHash;
syncNavState(state.view);
render();

window.Misty = {
  StrengthEngine,
  strengthProposal,
  calculate: (ps = state.parts, t = state.target, v = state.volume, settings = state.mixSettings) =>
    calculate(ps, t, v, settings),
  fit,
  proposeBalance: (ps = state.parts) =>
    proposeBalance(ps, state.selected, state.target, state.volume, state.mixSettings, state.balancePrefs),
  tasteCeiling: (p) => tasteCeiling(p, state.selected, state.balancePrefs),
  get parts() {
    return state.parts;
  },
  get target() {
    return state.target;
  },
  get volume() {
    return state.volume;
  },
  get mixSettings() {
    return state.mixSettings;
  },
  choose,
  validateBackup
};
