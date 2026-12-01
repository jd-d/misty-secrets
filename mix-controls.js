import { flavourArt, ingredients } from './data.js?v=872e9a5';
import { StrengthEngine } from './strength-engine.js?v=872e9a5';
import { calculate, fitParts, formatNicotine } from './calculator.js?v=872e9a5';
import { mixSuggestions, rebalanceWithoutBooster } from './balance-engine.js?v=872e9a5';
import { $, $$, artTag, currentCalculation, esc, hooks, ingredientLink, openModal, state, toast } from './state.js?v=872e9a5';
import { previewBenchSuggestion } from './mixing-bench.js?v=872e9a5';

export function bindNicotineControls() {
  $('#target').oninput = (e) => {
    state.strengthUndo = null;
    state.target = +e.target.value;
    const fitted = fitParts(state.parts, state.target, state.volume, state.mixSettings, state.strengthMode);
    if (fitted.changed) {
      state.parts = fitted.parts;
      state.edited = true;
      hooks.renderParts();
      toast('Unlocked flavour amounts adjusted to keep your nicotine target.');
    }
    hooks.renderWeights();
  };

  $('#nicotineLock').onchange = (e) => {
    const current = currentCalculation();
    if (!e.target.checked && state.mixSettings.boosterAvailable && current.valid) {
      state.mixSettings.boosterPct = (current.booster / state.volume) * 100;
    }
    if (e.target.checked && current.valid) state.target = current.actual;
    state.mixSettings.nicotineLocked = e.target.checked;
    state.strengthUndo = null;
    hooks.renderWeights({ preserveBenchDraft: true });
  };

  $('#baseNic').onchange = (e) => {
    state.mixSettings.baseNic = +e.target.value;
    state.strengthUndo = null;
    hooks.renderWeights();
  };
}

export function renderNicotineControls(result) {
  const { nicotineLocked, boosterAvailable, baseNic } = state.mixSettings;
  const input = $('#target');
  input.disabled = !nicotineLocked;
  input.max = Math.max(8, Math.ceil(nicotineLocked ? state.target : (result.actual ?? 0)));
  const displayed = nicotineLocked ? state.target : (result.actual ?? 0);
  input.step = Math.abs(displayed * 2 - Math.round(displayed * 2)) > 1e-8 ? 'any' : '0.5';
  input.value = displayed;
  $('#targetText').textContent = formatNicotine(nicotineLocked ? state.target : result.actual);
  $('#nicotineLock').checked = nicotineLocked;
  $('#baseNic').value = baseNic;

  const slot = $('#boosterSlot');
  if (!boosterAvailable) {
    if (slot.dataset.mode !== 'off') {
      slot.dataset.mode = 'off';
      slot.innerHTML = '<button id="restoreBooster" class="mini-button">＋ Add booster back</button>';
      $('#restoreBooster').onclick = () => {
        state.mixSettings.boosterAvailable = true;
        state.mixSettings.boosterPct = 0;
        state.strengthUndo = null;
        hooks.renderWeights();
      };
    }
    return;
  }

  const mode = nicotineLocked ? 'auto' : 'manual';
  if (slot.dataset.mode !== mode) {
    slot.dataset.mode = mode;
    slot.innerHTML = `<div class="ingredient-row">
      <div>
        ${artTag(flavourArt[1], 'mini-art', 'Booster illustration')}
        <h3>${ingredientLink(1)}</h3>
        <small id="boosterDetail"></small>
      </div>
      <label class="percent">
        <input id="boosterPct" class="number" type="number" min="0" step="any" aria-label="Booster percentage" ${nicotineLocked ? 'readonly' : ''}> %
      </label>
      <button id="removeBooster" class="remove" aria-label="Remove booster">×</button>
      <div class="slider-wrap" ${nicotineLocked ? 'hidden' : ''}>
        <input id="boosterRange" type="range" min="0" step="any" aria-label="Booster amount">
      </div>
    </div>`;
    $('#removeBooster').onclick = removeBooster;
    const change = (e) => {
      const pct = Number(e.target.value);
      if (!Number.isFinite(pct)) return;
      state.mixSettings.boosterPct = Math.max(0, Math.min(+e.target.max, pct));
      hooks.renderWeights();
    };
    $('#boosterPct').onchange = change;
    $('#boosterRange').oninput = change;
  }

  const pct = nicotineLocked ? (result.valid ? (result.booster / state.volume) * 100 : null) : state.mixSettings.boosterPct;
  const max = Math.max(0, 100 - (result.used / state.volume) * 100);
  $('#boosterPct').max = max;
  $('#boosterPct').value = pct == null ? '' : +pct.toFixed(3);
  $('#boosterRange').max = max;
  $('#boosterRange').value = pct ?? 0;
  $('#boosterDetail').textContent = nicotineLocked
    ? result.valid
      ? 'Automatically balanced · ' + result.booster.toFixed(3) + ' ml'
      : 'Automatic amount unavailable'
    : 'Manual amount · ' + ((state.volume * pct) / 100).toFixed(3) + ' ml';
}

export function removeBooster() {
  const off = { ...state.mixSettings, boosterAvailable: false, boosterPct: 0 };
  const current = state.parts.map(({ balanceBasePct, ...p }) => p);
  const commit = (settings, newParts = current) => {
    state.mixSettings = settings;
    state.parts = newParts;
    state.strengthUndo = null;
    state.edited = true;
    if ($('#modal').open) $('#modal').close();
    hooks.renderParts();
    hooks.renderWeights();
  };

  if (!off.nicotineLocked || calculate(current, state.target, state.volume, off).valid) {
    commit(off);
    return;
  }

  const plan = rebalanceWithoutBooster(
    state.parts,
    state.target,
    state.volume,
    state.mixSettings,
    state.selected,
    state.balancePrefs
  );
  const unlocked = { ...off, nicotineLocked: false };
  const result = calculate(current, state.target, state.volume, unlocked);
  const changes = plan?.filter((p, n) => p.pct > current[n].pct + 1e-8) || [];

  openModal(`<h2>Remove the booster?</h2>
    <p>With the current flavour amounts, removing booster unlocks nicotine${result.valid ? ' and brings the mix to ' + formatNicotine(result.actual) + ' mg/ml' : ''}.</p>
    ${changes.length ? `<p>To keep ${formatNicotine(state.target)} mg/ml, increase ${changes.map((p) => esc(StrengthEngine.effective(p, ingredients).name) + ' to ' + p.pct.toFixed(2) + '%').join(', ')}. This changes the flavour.</p>` : ''}
    <div class="actions">
      <button id="keepBooster" class="secondary">Cancel</button>
      ${changes.length ? '<button id="rebalanceNicotine" class="secondary">Remove and keep target</button>' : ''}
      <button id="unlockAndRemove" class="primary">Remove and unlock</button>
    </div>`);

  $('#keepBooster').onclick = () => $('#modal').close();
  $('#unlockAndRemove').onclick = () => commit(unlocked);
  if (changes.length) $('#rebalanceNicotine').onclick = () => commit(off, plan);
}

export function chooseSuggestion(surprise = false) {
  const suggestions = mixSuggestions(
    state.parts,
    state.selected,
    state.target,
    state.volume,
    state.mixSettings,
    state.balancePrefs
  );
  if (!suggestions.length) {
    toast('Add or unlock a flavour that can change within the current mix settings.');
    return;
  }
  const apply = (suggestion) => previewBenchSuggestion(suggestion);
  const random = () => apply(suggestions[Math.floor(Math.random() * suggestions.length)]);
  if (surprise) {
    random();
    return;
  }
  openModal(`<h2>Choose a flavour profile</h2>
    ${suggestions
      .map(
        (s, n) =>
          `<button class="choice" data-suggestion="${n}"><span>${s.name}<br><small>${s.display
            .filter((p) => p.pct >= 0.001)
            .map((p) => esc(StrengthEngine.effective(p, ingredients).name) + ' ' + p.pct.toFixed(2) + '%')
            .join(' · ')}</small></span><span>↗</span></button>`
      )
      .join('')}
    <div class="actions"><button id="surpriseChoice" class="secondary">Surprise me</button></div>`);
  $$('[data-suggestion]').forEach((b) => {
    b.onclick = () => apply(suggestions[+b.dataset.suggestion]);
  });
  $('#surpriseChoice').onclick = random;
}
