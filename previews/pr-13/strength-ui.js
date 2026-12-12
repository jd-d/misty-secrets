import { ingredients } from './data.js?v=43ace5e';
import { StrengthEngine } from './strength-engine.js?v=43ace5e';
import { eligibleStrength, formatNicotine } from './calculator.js?v=43ace5e';
import { tasteCeiling } from './balance-engine.js?v=43ace5e';
import { $, $$, currentCalculation, esc, hooks, openModal, persist, state, toast, uid } from './state.js?v=43ace5e';

export function siblingIngredients(id) {
  const base = ingredients[id];
  if (!base?.productGroup) return base ? [base] : [];
  return ingredients.filter((item) => item.productGroup === base.productGroup);
}

export function ownVariants(id) {
  const i = ingredients[id];
  const siblings = siblingIngredients(id);
  const siblingNics = new Set(siblings.map((s) => s.nic));
  const stored = [];
  for (const s of siblings) {
    for (const v of state.saved.variants?.[s.id] || []) {
      if (!stored.some((x) => Math.abs(x.nic - v.nic) < 0.0001)) stored.push(v);
    }
  }
  const listed = siblings.flatMap((s) => s.listedStrengths || []);
  const strengths = [...new Set([...siblings.map((s) => s.nic), ...listed, ...stored.map((v) => v.nic)])].sort((a, b) => a - b);
  return strengths.map((nic) => {
    const existing = stored.find((v) => Math.abs(v.nic - nic) < 0.0001);
    const isDefault = Math.abs(nic - i.nic) < 0.0001;
    const siblingMatch = siblings.find((s) => s.id !== id && Math.abs(s.nic - nic) < 0.0001);
    return {
      ...existing,
      key: existing?.key && existing.key !== 'default' ? existing.key : isDefault ? 'default' : 'listed-' + nic,
      nic,
      density: existing?.density ?? siblingMatch?.density ?? i.density,
      owned: existing ? existing.owned : siblings.length > 1 && siblingNics.has(nic),
      catalogue: listed.includes(nic) || siblingNics.has(nic),
      siblingName: siblingMatch?.name || null
    };
  });
}

function saveGroupVariants(id, list) {
  state.saved.variants ??= {};
  for (const s of siblingIngredients(id)) {
    state.saved.variants[s.id] = list.map((v) => {
      const isOwnDefault = Math.abs(v.nic - s.nic) < 0.0001;
      const baseKey = v.key === 'default' ? 'listed-' + v.nic : v.key;
      return {
        key: isOwnDefault ? 'default' : baseKey,
        nic: v.nic,
        density: v.density,
        pg: v.pg,
        owned: v.owned
      };
    });
  }
}

export function strengthListingMarkup(i) {
  const strengths = i.listedStrengths;
  const optionsText =
    strengths === null
      ? 'Nicotine options: N/A (concentrate or additive).'
      : strengths?.length
        ? 'Listed strengths: ' + strengths.join(', ') + ' mg/ml.'
        : 'Alternative strengths not individually verified.';
  return `<p class="micro strength-listing">${optionsText} ${esc(i.strengthListingStatus || '')} · supplied ${esc(i.strengthListingDate || '')}${strengths?.length ? ' · live stock not verified' : ''}${i.id === 0 ? ' · Select the base you have on the mixing bench.' : ''}</p>`;
}

export function strengthOptions(p) {
  if (!state.strengthMode || !eligibleStrength(p.id)) return '';
  const siblings = siblingIngredients(p.id);
  const linkedNote =
    siblings.length > 1
      ? `<p class="micro">Linked cabinet bottles: ${siblings.map((s) => s.nic + ' mg/ml').join(', ')}.</p>`
      : '';
  return `<div class="strength-options">
    <div class="strength-item-tip" data-strength-tip="${p.id}"></div>
    <details>
      <summary>Strengths &amp; inventory</summary>
      ${strengthListingMarkup(ingredients[p.id])}
      ${linkedNote}
      <p class="micro">One variant per ingredient. Enter known alternatives in mg/ml; Mine means available to you. Equivalent flavour concentration is assumed.</p>
      ${ownVariants(p.id)
        .map(
          (v) =>
            `<div class="variant-line"><span>${v.nic} mg/ml ${v.key === 'default' ? '· this bottle' : v.siblingName ? '· in your cabinet' : ''}</span><label><input type="checkbox" data-own-id="${p.id}" data-own-key="${esc(v.key)}" ${v.owned ? 'checked' : ''}> Mine</label>${v.catalogue ? '' : `<button class="text-button" data-delete-variant="${p.id}" data-key="${esc(v.key)}" aria-label="Remove ${v.nic} mg/ml alternative">Remove</button>`}</div>`
        )
        .join('')}
      <button class="text-button" data-new-variant="${p.id}">＋ Enter an alternative strength</button>
    </details>
  </div>`;
}

export function bindStrengthOptions() {
  $$('[data-own-id]').forEach((el) => {
    el.onchange = () => {
      const id = +el.dataset.ownId;
      const key = el.dataset.ownKey;
      const list = ownVariants(id);
      list.find((v) => v.key === key).owned = el.checked;
      saveGroupVariants(id, list);
      persist();
      state.strengthUndo = null;
      renderStrengthSummary();
    };
  });

  $$('[data-delete-variant]').forEach((el) => {
    el.onclick = () => {
      const id = +el.dataset.deleteVariant;
      saveGroupVariants(id, ownVariants(id).filter((v) => v.key !== el.dataset.key));
      persist();
      state.strengthUndo = null;
      hooks.renderParts();
      renderStrengthSummary();
    };
  });

  $$('[data-new-variant]').forEach((el) => {
    el.onclick = () => {
      const id = +el.dataset.newVariant;
      const i = ingredients[id];
      if (ownVariants(id).length >= 24) {
        toast('Up to 24 strengths per ingredient.');
        return;
      }
      openModal(`<h2>Alternative strength</h2>
        <p>${esc(i.name)}</p>
        <form id="variantForm">
          <label>Nicotine (mg/ml)<input id="variantNic" type="number" min="0" max="20" step="0.01" required class="text-input"></label>
          <label><input id="variantOwned" type="checkbox"> Mine: I have this variant</label>
          <label><input id="variantCarrier" type="checkbox"> This variant has a different PG/VG ratio</label>
          <label id="variantPgWrap" hidden>PG percentage<input id="variantPg" type="number" min="0" max="100" step="1" value="${i.pg}" class="text-input"></label>
          <p class="micro">Otherwise the current bottle’s carrier and density estimate are retained.</p>
          <button type="submit" class="primary">Save alternative</button>
          <p id="variantError" role="alert"></p>
        </form>`);
      $('#variantCarrier').onchange = (e) => {
        $('#variantPgWrap').hidden = !e.target.checked;
      };
      $('#variantForm').onsubmit = (ev) => {
        ev.preventDefault();
        const nic = +$('#variantNic').value;
        const pg = +$('#variantPg').value;
        const different = $('#variantCarrier').checked;
        const list = ownVariants(id);
        if (list.some((v) => Math.abs(v.nic - nic) < 0.001)) {
          $('#variantError').textContent = 'That strength is already listed.';
          return;
        }
        const density = different ? (pg * 1.036 + (100 - pg) * 1.262) / 100 : i.density;
        list.push({ key: uid(), nic, density, pg: different ? pg : i.pg, owned: $('#variantOwned').checked });
        saveGroupVariants(id, list);
        persist();
        state.strengthUndo = null;
        $('#modal').close();
        hooks.renderParts();
        renderStrengthSummary();
      };
    };
  });
}

export function strengthProposal() {
  return StrengthEngine.solve({
    parts: state.parts,
    ingredients,
    variants: Object.fromEntries(ingredients.filter((i) => eligibleStrength(i.id)).map((i) => [i.id, ownVariants(i.id)])),
    scope: state.strengthScope,
    target: state.target,
    baseNic: state.mixSettings.baseNic,
    boosterAvailable: state.mixSettings.boosterAvailable,
    ceilings: Object.fromEntries(
      state.parts.map((p) => [p.id, Math.max(p.pct, tasteCeiling(p, state.selected, state.balancePrefs))])
    )
  });
}

export function renderStrengthSummary() {
  const el = $('#strengthSummary');
  if (!el) return;
  el.hidden = !state.strengthMode;
  if (!state.strengthMode) return;
  if (!state.mixSettings.nicotineLocked) {
    el.textContent = 'Lock the nicotine target to preview alternative strengths.';
    $$('[data-strength-tip]').forEach((node) => {
      node.textContent = '';
    });
    return;
  }

  const plan = strengthProposal();
  const current = currentCalculation();
  const currentFlavour = state.parts.reduce((a, p) => a + p.pct, 0);
  const changes = plan.valid ? StrengthEngine.changes(state.parts, plan.parts, ingredients) : [];
  const hypotheticalChanges = changes.filter((p) => p.hypothetical).length;

  el.innerHTML = `<div class="eyebrow">Strength explorer · preview</div>
    <label>Calculation scope
      <select id="strengthScope" class="select">
        <option value="mine">My strengths only</option>
        <option value="all">All entered strengths</option>
      </select>
    </label>
    <p>${
      !plan.valid
        ? esc(plan.reason)
        : !changes.length
          ? 'No recipe change proposed. Current strengths and amounts already preserve the most flavour within these settings.'
          : `${current.valid ? 'Flavoured liquid: ' + ((currentFlavour * state.volume) / 100).toFixed(2) + ' → ' : 'Feasible proposal: '}${((plan.retention * state.volume) / 100).toFixed(2)} ml at ${formatNicotine(state.target)} mg/ml. ${hypotheticalChanges ? 'Includes ' + hypotheticalChanges + ' hypothetical change(s).' : 'No hypothetical changes.'}`
    }</p>
    ${plan.valid && plan.scale < 0.999 ? '<p>Some unlocked amounts still need dilution. Locked amounts stay fixed.</p>' : ''}
    ${plan.valid && !plan.searchedAll ? '<p>Large combination set: this is the best proposal within the bounded search.</p>' : ''}
    ${changes
      .map(
        (p) =>
          `<p>${esc(ingredients[p.id].name)}: ${StrengthEngine.effective(state.parts.find((q) => q.id === p.id), ingredients).nic} → <strong>${p.strength} mg/ml</strong>; ${((state.parts.find((q) => q.id === p.id).pct * state.volume) / 100).toFixed(3)} → ${((p.pct * state.volume) / 100).toFixed(3)} ml${p.hypothetical ? ' · HYPOTHETICAL' : ''}</p>`
      )
      .join('')}
    <div class="actions">
      <button id="applyStrength" class="primary" ${!plan.valid || !changes.length ? 'disabled' : ''}>Apply proposal</button>
      ${state.strengthUndo ? '<button id="undoStrength" class="secondary">Undo</button>' : ''}
    </div>`;

  $('#strengthScope').value = state.strengthScope;
  $('#strengthScope').onchange = (e) => {
    state.strengthScope = e.target.value;
    state.strengthUndo = null;
    renderStrengthSummary();
  };
  $('#applyStrength').onclick = () => {
    state.strengthUndo = structuredClone(state.parts);
    state.parts = plan.parts.map((p, n) => (changes.includes(p) ? p : { ...state.parts[n], desiredPct: p.desiredPct }));
    state.parts = state.parts.map(({ balanceBasePct, ...p }) => p);
    state.edited = true;
    hooks.renderParts();
    hooks.renderWeights();
  };
  $('#undoStrength')?.addEventListener('click', () => {
    state.parts = state.strengthUndo;
    state.strengthUndo = null;
    hooks.renderParts();
    hooks.renderWeights();
  });

  $$('[data-strength-tip]').forEach((node) => {
    const p = plan.valid && changes.find((item) => item.id === +node.dataset.strengthTip);
    node.textContent = p
      ? `Preview: ${p.strength} mg/ml · ${((p.pct * state.volume) / 100).toFixed(3)} ml${p.hypothetical ? ' · hypothetical' : ''}`
      : '';
  });
}
