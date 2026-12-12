import { flavourAxes } from './data.js?v=43ace5e';
import { benchNumber, formatNicotine } from './calculator.js?v=43ace5e';
import { tasteCeiling } from './balance-engine.js?v=43ace5e';
import { benchEpsilon, captureBenchState } from './bench-engine.js?v=43ace5e';
import {
  availableFlavourAxes,
  axisContributors,
  estimateFlavour,
  flavourProfileGoals,
  keepCharacterOption,
  profileTargetSummary,
  tuneFlavour
} from './flavour-profile-engine.js?v=43ace5e';
import { $, $$, benchSignature, currentCalculation, esc, hooks, state } from './state.js?v=43ace5e';
import { applyBenchOption, benchDiff } from './mixing-bench.js?v=43ace5e';

export function profileConstraints() {
  return { flexible: state.flexibleVolume, nicotine: state.mixSettings.nicotineLocked };
}

function profileConstraintText(locks) {
  return (locks.flexible ? 'Flexible volume' : 'Fixed volume') + ' · ' + (locks.nicotine ? 'Nicotine locked' : 'Nicotine may change');
}

function profileCeilings(amounts) {
  return Object.fromEntries(amounts.map((p) => [p.id, tasteCeiling(p, state.selected, state.balancePrefs)]));
}

function activeProfilePins(amounts) {
  const keys = availableFlavourAxes(amounts);
  return [...state.profilePins].filter((key) => keys.includes(key));
}

export function keepCharacterBottle(original, amounts) {
  return keepCharacterOption(
    original,
    amounts,
    state.profilePins,
    profileConstraints(),
    profileCeilings(original.amounts)
  );
}

function showProfilePlan(original, draft) {
  const container = $('#profilePlan');
  if (!container) return;
  const pins = activeProfilePins(original.amounts);
  const goals = flavourProfileGoals(draft.baseline, draft.targets, pins);
  const planning = Object.keys(draft.targets).length > 0;
  const plan = planning
    ? tuneFlavour(
        original,
        original.amounts,
        goals,
        profileConstraints(),
        new Set(original.amounts.filter((p) => p.locked).map((p) => p.id)),
        profileCeilings(original.amounts)
      )
    : null;

  $$('[data-profile-result]').forEach((label) => {
    const key = label.dataset.profileResult;
    const actual = Math.round(plan?.score[key] ?? draft.baseline[key]);
    label.textContent = planning ? 'Est. ' + actual : '';
  });

  if (!planning) {
    container.innerHTML = '';
    return;
  }
  if (!plan.bottle) {
    container.textContent = 'No proposal fits the current locks.';
    return;
  }

  const { bottle, score } = plan;
  const pinSet = new Set(pins);
  const changes = [...new Set([...Object.keys(draft.targets), ...pins])].map((key) =>
    profileTargetSummary(key, draft.baseline[key], goals[key].value, score[key], pinSet.has(key))
  );
  container.innerHTML = `<p class="micro">${benchNumber(bottle.size)} ml · ${formatNicotine(bottle.result.actual)} mg/ml · ${esc(changes.join(' · '))}</p>
    ${benchDiff(bottle.result.rows, original.rows)}
    <div class="actions">
      <button id="resetProfile" class="secondary">Reset targets</button>
      <button id="applyProfile" class="primary" ${plan.change <= benchEpsilon ? 'disabled' : ''}>Apply flavour proposal</button>
    </div>`;

  $('#resetProfile').onclick = () => {
    state.profileDraft = null;
    renderFlavourProfile(currentCalculation());
  };
  $('#applyProfile').onclick = () => {
    state.profileDraft = null;
    applyBenchOption(bottle);
    $('#profileSummary')?.focus({ preventScroll: true });
  };
}

let pendingPlanFrame = 0;

// Clicking a contributor chip scrolls to its bench row and marks it with its own class, so the
// attribute's hover-out (which fires as the page scrolls away) cannot clear it.
let benchFocusTimer = null;
function focusBenchRow(id) {
  document.querySelectorAll('#ingredientRows .profile-focus').forEach((r) => r.classList.remove('profile-focus'));
  const row = document.querySelector(`#ingredientRows .ingredient-row[data-part-id="${id}"]`);
  if (!row) return;
  void row.offsetWidth; // restart the pulse on repeat clicks
  row.classList.add('profile-focus');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  row.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  clearTimeout(benchFocusTimer);
  benchFocusTimer = setTimeout(() => row.classList.remove('profile-focus'), 6000);
}

export function renderFlavourProfile(result) {
  const panel = $('#flavourProfile');
  if (!panel) return;
  const original = captureBenchState(state.parts, state.target, state.volume, state.mixSettings, result);
  if (!original || !original.amounts.some((p) => p.ml > 0)) {
    panel.innerHTML =
      '<summary id="profileSummary">Flavour Profile</summary><p class="micro">Add a flavour to a valid mix to estimate its profile.</p>';
    return;
  }

  const signature = benchSignature();
  if (state.profileDraft?.signature !== signature) {
    state.profileDraft = { signature, baseline: estimateFlavour(original.amounts, original.volume), targets: {} };
  }
  const draft = state.profileDraft;
  const axes = availableFlavourAxes(original.amounts);
  const contributors = axisContributors(original.amounts, original.volume);
  panel.open = state.profileExpanded;
  panel.ontoggle = () => {
    state.profileExpanded = panel.open;
  };

  const highlightParts = (ids, active) => {
    $$('#ingredientRows .ingredient-row').forEach((row) => {
      row.classList.toggle('profile-highlight', active && ids.includes(+row.dataset.partId));
    });
  };

  panel.innerHTML = `<summary id="profileSummary">Flavour Profile</summary>
    <p class="micro">Estimated from the current recipe. Hover or click an attribute to highlight the bottles driving it, pin traits for Keep the character, or move a slider to preview a new balance.</p>
    <p class="micro">${profileConstraintText(profileConstraints())}</p>
    <div class="profile-axes">${axes
      .map((key) => {
        const drivers = contributors[key] || [];
        return `<div class="profile-axis" data-axis-key="${key}">
        <label for="profile-${key}">${flavourAxes[key]} <output data-profile-target="${key}">${draft.targets[key] ?? Math.round(draft.baseline[key])}</output></label>
        <label class="profile-pin"><input type="checkbox" data-profile-pin="${key}" ${state.profilePins.has(key) ? 'checked' : ''}> Pin <span class="sr-only">${flavourAxes[key]}</span></label>
        <input type="range" id="profile-${key}" data-profile-axis="${key}" min="0" max="100" step="1" value="${draft.targets[key] ?? Math.round(draft.baseline[key])}" ${state.profilePins.has(key) ? 'disabled' : ''}>
        <small data-profile-result="${key}"></small>
        ${
          drivers.length
            ? `<div class="profile-contributors">${drivers
                .slice(0, 3)
                .map(
                  (d) =>
                    `<button type="button" class="contributor-chip" data-highlight-id="${d.id}" title="Highlight ${esc(d.name)} on the bench">${esc(d.name)} <span>${d.sharePct}%</span></button>`
                )
                .join('')}</div>`
            : ''
        }
      </div>`;
      })
      .join('')}</div>
    <div id="profilePlan" aria-live="polite"></div>`;

  $$('[data-axis-key]').forEach((axisEl) => {
    const ids = (contributors[axisEl.dataset.axisKey] || []).map((d) => d.id);
    if (!ids.length) return;
    axisEl.onmouseenter = () => highlightParts(ids, true);
    axisEl.onmouseleave = () => highlightParts(ids, false);
  });

  $$('[data-highlight-id]').forEach((btn) => {
    btn.onclick = () => focusBenchRow(+btn.dataset.highlightId);
  });

  $$('[data-profile-pin]').forEach((input) => {
    input.onchange = () => {
      const key = input.dataset.profilePin;
      if (input.checked) {
        state.profilePins.add(key);
        delete draft.targets[key];
      } else {
        state.profilePins.delete(key);
      }
      const slider = $('#profile-' + key);
      slider.disabled = input.checked;
      slider.value = draft.targets[key] ?? Math.round(draft.baseline[key]);
      $(`[data-profile-target="${key}"]`).textContent = slider.value;
      hooks.renderBenchCards();
      showProfilePlan(original, draft);
    };
  });

  $$('[data-profile-axis]').forEach((slider) => {
    slider.oninput = () => {
      const key = slider.dataset.profileAxis;
      const value = Number(slider.value);
      if (value === Math.round(draft.baseline[key])) delete draft.targets[key];
      else draft.targets[key] = value;
      $(`[data-profile-target="${key}"]`).textContent = slider.value;
      cancelAnimationFrame(pendingPlanFrame);
      pendingPlanFrame = requestAnimationFrame(() => showProfilePlan(original, draft));
    };
  });

  showProfilePlan(original, draft);
}
