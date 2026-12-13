import { batchSizes, ingredients, palette } from './data.js';
import { StrengthEngine } from './strength-engine.js';
import { balanceInputs, benchNumber, fitParts, formatNicotine, tasteReference } from './calculator.js';
import { benchEpsilon, captureBenchState, compareBench, flexibleBenchTotal, flexibleIngredientMl } from './bench-engine.js';
import { $, $$, benchSignature, currentCalculation, esc, hooks, resetBenchDraft, state, toast } from './state.js';
import { keepCharacterBottle } from './flavour-profile.js';
import { noteAutoScale } from './bench-notice.js';

export function captureBench(result = currentCalculation()) {
  return captureBenchState(state.parts, state.target, state.volume, state.mixSettings, result);
}

export function getBenchSession(result, preserveDraft = false) {
  const signature = benchSignature();
  if (state.benchSession?.signature !== signature) {
    if (preserveDraft && state.benchSession && (state.benchEditing || state.benchSession.changed)) {
      // A lock change leaves the original comparison reference and draft intact.
      state.benchSession.signature = signature;
    } else {
      const original = captureBench(result);
      state.benchSession = original && {
        original,
        amounts: original.amounts.map((p) => ({ ...p })),
        signature,
        changed: false
      };
    }
  }
  return state.benchSession;
}

export function syncBatchSelect() {
  const select = $('#volume');
  select.querySelector('[data-current-volume]')?.remove();
  if (!batchSizes.includes(state.volume)) {
    const option = new Option(benchNumber(state.volume) + ' ml · current batch', 'current');
    option.dataset.currentVolume = '';
    select.add(option, select.options[0]);
  }
  select.value = state.flexibleVolume ? 'flexible' : batchSizes.includes(state.volume) ? String(state.volume) : 'current';
}

export function changeBatch(value) {
  if (value === 'flexible' && !currentCalculation().valid) {
    toast('Resolve the current mix before switching to Flexible volume.');
    syncBatchSelect();
    return;
  }
  state.flexibleVolume = value === 'flexible';
  if (!state.flexibleVolume && value !== 'current') state.volume = Number(value);
  state.benchEditing = false;
  state.benchSession = null;
  hooks.renderParts();
  hooks.renderWeights();
}

export function syncBenchDrawer() {
  const drawer = $('#benchDrawer');
  if (drawer) drawer.open = state.benchEditing || state.benchDrawerOpen;
}

export function bindMixBench() {
  $('#volume').onchange = (e) => changeBatch(e.target.value);
  syncBenchDrawer();
  $('#benchDrawer').ontoggle = (e) => {
    state.benchDrawerOpen = e.target.open;
  };
}

export function scaleCurrentMixTo(targetVolume) {
  if (!Number.isFinite(targetVolume) || targetVolume <= 0) return;
  const current = captureBench();
  if (!current) {
    toast('Resolve the current mix before scaling.');
    return;
  }
  const activeTotal = benchUsesMl() ? flexibleBenchTotal(state.benchSession, state.volume) : current.volume;
  if (!(activeTotal > benchEpsilon)) return;
  if (benchUsesMl() && state.benchSession) {
    const ratio = targetVolume / activeTotal;
    state.parts = state.parts.map((p) => {
      const staged = state.benchSession.amounts.find((a) => a.id === p.id);
      const ml = staged ? staged.ml : (p.pct * state.volume) / 100;
      const pct = Math.min(100, ((ml * ratio) / targetVolume) * 100);
      return { ...p, pct, desiredPct: pct, locked: staged ? staged.locked : p.locked };
    });
    state.mixSettings.boosterPct = ((state.benchSession.original.booster * ratio) / targetVolume) * 100;
  }
  state.volume = targetVolume;
  state.edited = true;
  resetBenchDraft();
  hooks.renderParts();
  hooks.renderWeights();
  toast(`Scaled mix to ${benchNumber(targetVolume)} ml.`);
}

export function benchUsesMl() {
  return state.flexibleVolume || state.benchEditing;
}

function benchRowValues(p) {
  const amount = benchUsesMl() && state.benchSession?.amounts.find((a) => a.id === p.id);
  const ml = amount ? amount.ml : (p.pct * state.volume) / 100;
  const reference = state.benchSession?.original.volume ?? state.volume;
  const ingredient = ingredients[p.id];
  const marker = tasteReference(ingredient);
  const sliderMax = marker === null ? 100 : Math.min(100, Math.max(marker * 3, 1));
  const range = Math.max(ml, (reference * sliderMax) / 100);
  const step = marker !== null && marker <= 2 ? 0.001 : 0.01;
  return { amount, ml, range, step, sliderMax, marker };
}

function syncTasteReference(row, ingredient, marker, share, position, sliderMax) {
  const dot = row.querySelector('[data-taste-marker]');
  const note = row.querySelector('[data-part-reference]');
  dot.hidden = marker === null || position === null || position > sliderMax;
  note.hidden = marker === null;
  if (marker === null) return;
  if (!dot.hidden) dot.style.left = (position / sliderMax) * 100 + '%';
  const above = share - marker;
  note.classList.toggle('taste-note', above > 0.0005);
  const distance = benchNumber(above);
  const excess = above > 0.0005 ? ' · ' + distance + ' percentage point' + (distance === '1' ? '' : 's') + ' above' : '';
  const flavour = ingredient.soft && above > 0.0005 ? ' · This accent can quickly take over.' : '';
  note.textContent = 'App taste reference ' + benchNumber(marker) + '%' + excess + flavour;
}

export function partEditMl(index, value, unit) {
  const p = state.parts[index];
  const { amount, ml } = benchRowValues(p);
  if (unit === 'g') return value / StrengthEngine.effective(amount || p, ingredients).density;
  if (unit === 'ml') return value;
  return flexibleIngredientMl(value, flexibleBenchTotal(state.benchSession, state.volume) - ml, ml);
}

export function syncBenchAmounts() {
  const useMl = benchUsesMl();
  const displayedVolume = useMl ? flexibleBenchTotal(state.benchSession, state.volume) : state.volume;
  $$('#ingredientRows .ingredient-amounts').forEach((group) => {
    const percent = group.querySelector('[data-pct]');
    if (!percent) return;
    const absolute = group.querySelector('[data-absolute]');
    const row = group.closest('.ingredient-row');
    const p = state.parts[+percent.dataset.pct];
    const { amount, ml, step, range, sliderMax, marker } = benchRowValues(p);
    const ingredient = StrengthEngine.effective(amount || p, ingredients);
    const share = useMl && displayedVolume > benchEpsilon ? (ml / displayedVolume) * 100 : p.pct;
    row.querySelector('[data-lock]').checked = !!(amount || p).locked;
    percent.max = 100;
    percent.value = benchNumber(share);
    percent.dataset.unit = '%';
    absolute.dataset.unit = state.mixingUnit;
    absolute.value = benchNumber(state.mixingUnit === 'g' ? ml * ingredient.density : ml);
    absolute.setAttribute('aria-label', ingredient.name + (state.mixingUnit === 'g' ? ' grams' : ' millilitres'));
    group.querySelector('[data-part-unit]').textContent = state.mixingUnit;

    const slider = row.querySelector('[data-range]');
    slider.dataset.unit = useMl ? 'ml' : '%';
    slider.setAttribute('aria-label', ingredient.name + (useMl ? ' amount in millilitres' : ' amount in percent'));
    const max = useMl ? range : Math.max(p.pct, sliderMax);
    slider.max = max;
    slider.step = useMl ? step : marker !== null && marker <= 2 ? 0.01 : 0.1;
    slider.value = useMl ? ml : p.pct;
    const markerPosition = useMl && marker !== null ? flexibleIngredientMl(marker, displayedVolume - ml, ml) : marker;
    syncTasteReference(row, ingredient, marker, share, markerPosition, max);
  });
}

export function installBenchResult(option) {
  state.parts = structuredClone(option.parts);
  state.volume = option.size;
  state.mixSettings = { ...option.settings };
  state.target = option.settings.nicotineLocked ? option.target : option.result.actual;
  state.flexibleVolume = option.flexible ?? option.mode === 'flexible';
  state.strengthUndo = null;
  state.edited = true;
}

export function applyBenchOption(option) {
  installBenchResult(option);
  state.benchEditing = false;
  state.benchSession = null;
  hooks.renderParts();
  hooks.renderWeights();
  $('#compareTitle')?.focus();
  toast(option.name + ' applied. Save as my recipe to keep it.');
}

function updateBenchChanges(session) {
  session.changed = session.amounts.some((p) => {
    const original = session.original.amounts.find((a) => a.id === p.id);
    return Math.abs(p.ml - (original?.ml ?? 0)) > benchEpsilon || !!p.locked !== !!original?.locked;
  });
}

export function setBenchIngredientLock(index, locked) {
  const p = state.parts[index];
  const staged = state.benchSession?.amounts.find((a) => a.id === p.id);
  if (state.benchEditing && staged) {
    staged.locked = locked;
    updateBenchChanges(state.benchSession);
    renderBenchCards();
    return;
  }
  p.locked = locked;
  if (locked) delete p.balanceBasePct;
  if (state.flexibleVolume && staged) {
    staged.locked = locked;
    state.benchSession.original.amounts.find((a) => a.id === p.id).locked = locked;
  }
  hooks.renderWeights({ preserveBenchDraft: state.flexibleVolume });
}

export function editBenchPart(index, value) {
  const session = getBenchSession();
  if (!session || !Number.isFinite(value)) {
    syncBenchAmounts();
    if (!session) toast('Resolve the current mix before comparing.');
    return;
  }
  const p = session.amounts.find((item) => item.id === state.parts[index].id);
  if (!p) return;
  p.ml = Math.max(0, value);
  const orig = session.original.amounts.find((a) => a.id === p.id);
  p.locked = Math.abs(p.ml - (orig?.ml ?? 0)) > benchEpsilon || !!orig?.locked;
  updateBenchChanges(session);
  if (state.flexibleVolume && !state.benchEditing) {
    const option = compareBench(session.original, session.amounts)[0];
    if (option.result) {
      installBenchResult(option);
      session.signature = benchSignature();
      hooks.renderWeights();
      return;
    }
  }
  syncBenchAmounts();
  renderBenchCards();
}

export function previewBenchSuggestion(suggestion) {
  const session = getBenchSession();
  if (!session) {
    toast('Resolve the current mix before comparing suggestions.');
    return;
  }
  state.benchEditing = true;
  state.benchDrawerOpen = true;
  state.benchSession = {
    ...session,
    original: captureBench(),
    amounts: suggestion.display.map(({ balanceBasePct, ...p }) => ({ ...p, ml: (p.pct * state.volume) / 100 })),
    changed: true,
    name: suggestion.name
  };
  if ($('#modal').open) $('#modal').close();
  $('#benchDrawer').open = true;
  syncBenchAmounts();
  renderBenchCards();
  $('#compareTitle').scrollIntoView({ block: 'nearest' });
  $('#compareTitle').focus({ preventScroll: true });
}

export function benchIngredientColour(id) {
  return id === 0 ? '#a8a29e' : id === 1 ? '#5b696e' : palette[(id - 2) % palette.length];
}

function bottleMarkup(result, scale) {
  return `<div class="bench-bottle" aria-hidden="true"><div class="bench-liquid">${result.rows
    .map((r) => `<span style="height:${(r.ml / scale) * 100}%;background:${benchIngredientColour(r.id)}"></span>`)
    .join('')}</div></div>`;
}

export function benchDiff(rows, original) {
  const all = new Map([...original, ...rows].map((r) => [r.id, r.name]));
  const changes = [];
  for (const [id, name] of all) {
    const before = original.find((r) => r.id === id);
    const after = rows.find((r) => r.id === id);
    const beforeMl = before?.ml ?? 0;
    const afterMl = after?.ml ?? 0;
    if (Math.abs(beforeMl - afterMl) < 0.0005 && Math.abs((before?.pct ?? 0) - (after?.pct ?? 0)) < 0.005) continue;
    const text =
      Math.abs(beforeMl - afterMl) < 0.0005
        ? `${benchNumber(before?.pct ?? 0)}% → ${benchNumber(after?.pct ?? 0)}% · same ml`
        : `${benchNumber(beforeMl)} → ${benchNumber(afterMl)} ml · ${benchNumber(after?.pct ?? 0)}%`;
    changes.push(
      `<li><span class="bench-swatch" style="background:${benchIngredientColour(id)}"></span><span>${esc(name)}<small>${text}</small></span></li>`
    );
  }
  return changes.length ? `<ul class="bench-diff">${changes.join('')}</ul>` : '<p class="micro">Same as original.</p>';
}

export function renderBenchCards() {
  const session = state.benchSession;
  const root = $('#benchCards');
  if (!root) return;
  const focusKey = root.contains(document.activeElement) ? document.activeElement.dataset.benchApply : null;
  const help = $('#benchHelp');
  $('#benchEdit').textContent = state.benchEditing ? 'Discard preview' : state.flexibleVolume ? 'New comparison' : 'Edit & compare';
  $('#benchEdit').disabled = !session;
  if (!session) {
    help.textContent = '';
    $('#benchReference').textContent = 'Resolve the current mix to compare bottles.';
    root.innerHTML = '';
    return;
  }
  const { original, amounts } = session;
  const options = [...compareBench(original, amounts), keepCharacterBottle(original, amounts)];
  const scale = Math.max(original.volume, ...options.filter((o) => o.result).map((o) => o.size));
  $('#benchReference').textContent =
    `Original · ${benchNumber(original.volume)} ml · ${formatNicotine(original.nicotine)} mg/ml` +
    (session.name ? ' · ' + session.name + ' suggestion' : '');
  help.textContent = state.benchEditing
    ? 'Percentages beside the sliders describe the flexible bottle. Apply a bottle to update the recipe.'
    : state.flexibleVolume
      ? 'Edit the percentage or amount. Other ingredients keep their amounts.'
      : 'Choose Edit & compare to try the same ingredient changes across all four bottles.';
  root.innerHTML = options
    .map(
      ({ mode, name, size, result, reason, profileNote }) => `<article class="bench-card">
      <h3>${name}</h3>
      <p class="bench-metrics">${result ? `${benchNumber(size)} ml <span>· ${formatNicotine(result.actual)} mg/ml</span>` : 'Unavailable'}</p>
      ${result ? bottleMarkup(result, scale) + benchDiff(result.rows, original.rows) : `<p class="micro bench-unavailable">${esc(reason)}</p>`}
      ${profileNote ? `<p class="micro character-drift">${esc(profileNote)}</p>` : ''}
      <button class="secondary" type="button" data-bench-apply="${mode}" ${!result || !session.changed ? 'disabled' : ''}>Apply this mix</button>
    </article>`
    )
    .join('');
  $$('[data-bench-apply]').forEach((button, index) => {
    button.onclick = () => applyBenchOption(options[index]);
  });
  if (focusKey) root.querySelector(`[data-bench-apply="${focusKey}"]`)?.focus();
}

export function renderMixBench(result, preserveDraft) {
  if (!getBenchSession(result, preserveDraft) && !state.flexibleVolume) state.benchEditing = false;
  syncBatchSelect();
  syncBenchAmounts();
  renderBenchCards();
  syncBenchDrawer();
  $('#benchEdit').onclick = () => {
    state.benchEditing = state.flexibleVolume ? false : !state.benchEditing;
    state.benchDrawerOpen = state.benchEditing;
    state.benchSession = null;
    renderMixBench(currentCalculation());
  };
}

export function addBenchIngredient(ingredient) {
  resetBenchDraft();
  state.parts.push({ id: ingredient.id, pct: state.flexibleVolume ? 0 : ingredient.default, role: ingredient.type });
  state.edited = true;
  if (!state.flexibleVolume) {
    const fitted = fitParts(state.parts, state.target, state.volume, state.mixSettings, state.strengthMode);
    if (fitted.changed) {
      noteAutoScale(state.parts);
      state.parts = fitted.parts;
    }
  }
}

export function removeBenchIngredient(index) {
  resetBenchDraft();
  if (state.flexibleVolume) {
    const original = captureBench();
    if (!original) {
      toast('Resolve the current mix before removing an ingredient.');
      return;
    }
    const remaining = original.amounts.filter((_, n) => n !== index);
    const option = compareBench(original, remaining)[0];
    if (!option.result) {
      toast(option.reason);
      return;
    }
    installBenchResult(option);
  } else {
    state.mixSettings.exactAmounts = false;
    state.parts = balanceInputs(state.parts);
    state.parts.splice(index, 1);
    state.edited = true;
    const fitted = fitParts(state.parts, state.target, state.volume, state.mixSettings, state.strengthMode);
    if (fitted.changed) {
      noteAutoScale(state.parts);
      state.parts = fitted.parts;
    }
  }
  hooks.renderParts();
  hooks.renderWeights();
}
