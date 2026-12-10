import { ingredients } from './data.js?v=44ede50';
import { StrengthEngine } from './strength-engine.js?v=44ede50';
import { benchNumber, formatNicotine } from './calculator.js?v=44ede50';
import {
  buildScaleRoundResult,
  formatScaleRoundReadout,
  roundEpsilon,
  scaleRoundPlans
} from './scale-rounding-engine.js?v=44ede50';
import { $, $$, esc, hooks, openModal, resetBenchDraft, state, toast } from './state.js?v=44ede50';
import { captureBench, installBenchResult } from './mixing-bench.js?v=44ede50';

export function applyScaleRound(plan, original, precision, keepVolume, keepNicotine) {
  const result = buildScaleRoundResult(plan, original, precision, keepVolume, keepNicotine);
  if (!result) {
    toast('Could not apply this scale plan.');
    return;
  }
  installBenchResult(result);
  resetBenchDraft();
  $('#modal').close();
  hooks.renderParts();
  hooks.renderWeights();
  $('#roundToScale')?.focus({ preventScroll: true });
  toast('Rounded weights applied. Save the recipe to keep them.');
}

export async function roundToScale() {
  if (state.benchEditing && state.benchSession?.changed) {
    toast('Apply or discard the comparison before rounding the recipe.');
    return;
  }
  const original = captureBench();
  if (!original || state.mixingUnit !== 'g') return;
  const precision = state.weightPrecision;
  const keepVolume = !state.flexibleVolume;
  const keepNicotine = state.mixSettings.nicotineLocked;
  const modal = $('#modal');

  openModal(`<h2>Round to my scale</h2>
    <p id="roundSearch" role="status">Finding nearby scale readings…</p>
    <div class="actions"><button id="cancelRound" class="secondary">Cancel</button></div>`);

  const searchStatus = $('#roundSearch');
  const stillOpen = () => modal.open && searchStatus.isConnected;
  $('#cancelRound').onclick = () => modal.close();
  $('#cancelRound').focus();

  const plans = await scaleRoundPlans(original, precision, keepVolume, keepNicotine, stillOpen);
  if (!plans || !stillOpen()) return;

  const factor = 10 ** precision;
  const rows = [
    ...original.amounts.map((p, i) => {
      const ingredient = StrengthEngine.effective(p, ingredients);
      return {
        name: ingredient.name,
        before: p.ml * ingredient.density,
        locked: p.locked,
        grams: (plan) => plan.ticks[i] / factor
      };
    }),
    { name: 'Plain base', before: original.base * ingredients[0].density, grams: (plan) => plan.baseGrams },
    { name: 'Nicotine booster', before: original.booster * ingredients[1].density, grams: (plan) => plan.boosterGrams }
  ];

  const markup = plans
    .map((plan, index) => {
      const changes = rows.filter((row) => row.before > roundEpsilon || row.grams(plan) > 0);
      const released = [
        keepVolume && !plan.volumeMatch ? 'Volume' : null,
        keepNicotine && !plan.nicotineMatch ? 'Nicotine' : null
      ].filter(Boolean);

      return `<section class="round-plan">
        <h3>${plan.label}</h3>
        <p>${benchNumber(plan.size)} ml · ${formatNicotine(plan.actual)} mg/ml</p>
        ${released.length ? `<p class="micro">Unlocks ${released.join(' and ').toLowerCase()} when applied.</p>` : ''}
        <ul>${changes
          .map((row) => {
            const grams = row.grams(plan);
            const changed = Math.abs(row.before - grams) > 1e-6;
            const note = !grams
              ? ' · rounds to zero'
              : row.locked && changed
                ? ' · locked amount changes to fit the scale'
                : '';
            const readout = formatScaleRoundReadout(row.before, grams, precision);
            return `<li><span>${esc(row.name)}${note}</span><strong>${readout}</strong></li>`;
          })
          .join('')}</ul>
        <button class="primary" data-round-apply="${index}">Apply these weights</button>
      </section>`;
    })
    .join('');

  const bothMissed = keepVolume && keepNicotine && !(plans[0]?.volumeMatch && plans[0]?.nicotineMatch);
  openModal(`<h2>Round to my scale</h2>
    <p>${(1 / factor).toFixed(precision)} g increments · Current mix ${benchNumber(original.volume)} ml · ${formatNicotine(original.nicotine)} mg/ml</p>
    ${
      plans.length
        ? `${bothMissed ? '<p>No nearby set of weights keeps both targets at this scale precision.</p>' : ''}<div class="round-plans">${markup}</div>`
        : '<p>No nearby scale readings fit the current ingredient limits.</p>'
    }
    <div class="actions"><button id="cancelRound" class="secondary">Cancel</button></div>`);

  $('#cancelRound').onclick = () => $('#modal').close();
  $('#cancelRound').focus();
  $$('[data-round-apply]').forEach((button) => {
    button.onclick = () => {
      applyScaleRound(plans[+button.dataset.roundApply], original, precision, keepVolume, keepNicotine);
    };
  });
}
