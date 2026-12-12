// Bench notice: a highlighted panel under the recipe header that says when the bench is NOT mixing
// the recipe as written (or as the person set it), why, and what they can do about it.
import { ingredients } from './data.js';
import { StrengthEngine } from './strength-engine.js';
import { balanceInputs, calculate, formatNicotine, mixConflict } from './calculator.js';
import { $, esc, hooks, state } from './state.js';

const mg = (n) => formatNicotine(n) + ' mg/ml';
const pct = (n) => +n.toFixed(2) + '%';
const effective = (p) => StrengthEngine.effective(p, ingredients);

/** Remember the flavour amounts before the app (not the person) scaled them; keeps the earliest snapshot. */
export function noteAutoScale(before) {
  if (!state.benchNotices.scaled) state.benchNotices.scaled = { before: structuredClone(balanceInputs(before)) };
}

export function clearBenchNotices() {
  state.benchNotices = {};
}

/** The nicotine liquids that hold the floor above the base strength, e.g. "Pulp Cerise Glacée 10mg (30%)". */
function floorLiquids(parts) {
  const base = state.mixSettings.baseNic;
  const list = parts.filter((p) => effective(p).nic > base + 1e-9).map((p) => `${esc(effective(p).name)} (${pct(p.pct)})`);
  return list.length ? list.join(', ') : 'its nicotine liquids';
}

const baseTip = () =>
  state.mixSettings.baseNic > 0 ? 'To go lower, set Neutral base on hand to 0 mg/ml if you have it.' : '';

function floorNotice(c) {
  const wanted = state.autoUnlockedTarget;
  if (wanted == null) return null;
  return {
    title: `This recipe can’t go down to ${mg(wanted)}`,
    body: `It calls for ${floorLiquids(state.parts)}. With your ${mg(state.mixSettings.baseNic)} base and no booster, the lowest it can reach is ${mg(c.min)}. To keep every flavour at its full amount, the nicotine lock has been switched off, so it mixes at ${c.valid ? mg(c.actual) : mg(c.min)}.`,
    tip: baseTip()
  };
}

function clampNotice() {
  const clamp = state.benchNotices.clamp;
  if (!clamp) return null;
  return {
    title: `Nicotine stopped at ${mg(clamp.floor)}`,
    body: `You asked for ${mg(clamp.wanted)}, but with ${floorLiquids(state.parts)} and your ${mg(state.mixSettings.baseNic)} base, this recipe can’t go lower without reducing its flavours.`,
    tip: baseTip()
  };
}

function scaledNotice() {
  const scaled = state.benchNotices.scaled;
  if (!scaled) return null;
  const nowPct = (id) => {
    const p = state.parts.find((q) => q.id === id);
    return p ? (Number.isFinite(p.balanceBasePct) ? p.balanceBasePct : p.pct) : 0;
  };
  const rows = scaled.before.filter((b) => b.pct - nowPct(b.id) > 0.005);
  if (!rows.length) return null;

  const { target, volume, mixSettings } = state;
  const ref = calculate(scaled.before, target, volume, mixSettings);
  const isOriginal =
    scaled.before.length === state.selected.parts.length &&
    scaled.before.every((b, n) => b.id === state.selected.parts[n].id && Math.abs(b.pct - state.selected.parts[n].pct) < 1e-6);
  let reason = 'The bench reduced the flavours to fit an earlier nicotine or bottle setting. They stay reduced until you restore them.';
  let restoreTarget = null;
  if (ref.used > volume + 1e-8) {
    reason = `Together these come to ${pct((ref.used / volume) * 100)} of the bottle, more than fits, so the bench scaled them down.`;
  } else if (mixSettings.nicotineLocked && target > ref.max + 1e-8) {
    restoreTarget = Math.floor(ref.max * 100) / 100;
    reason = `At full amounts this recipe tops out at ${mg(restoreTarget)}${mixSettings.boosterAvailable ? ', even with the bottle topped up with booster' : ' without a booster'}. To reach ${mg(target)}, the bench reduced the flavours to make room for more nicotine.`;
  } else if (mixSettings.nicotineLocked && target < ref.min - 1e-8) {
    restoreTarget = Math.ceil(ref.min * 100) / 100;
    reason = `At full amounts, ${floorLiquids(scaled.before)} keep this recipe at ${mg(restoreTarget)} or above. To reach ${mg(target)}, the bench diluted the flavours with base.`;
  }
  return {
    title: 'You’re not mixing the full recipe',
    body: reason,
    rows: rows.map((b) => ({ name: effective(b).name, from: b.pct, to: nowPct(b.id) })),
    rowsLabel: isOriginal ? 'Recipe calls for → bench mixes' : 'Your mix had → bench mixes',
    actions: [
      ...(restoreTarget != null ? [{ id: 'restore', label: `Mix the full amounts at ${mg(restoreTarget)}`, primary: true }] : []),
      { id: 'reset', label: '↺ Reset recipe' }
    ],
    restore: () => {
      state.parts = structuredClone(scaled.before);
      state.target = restoreTarget;
      if (isOriginal) state.edited = false;
      clearBenchNotices();
      hooks.renderLab();
    }
  };
}

function limitNotice() {
  const limit = state.benchNotices.limit;
  if (!limit) return null;
  const part = state.parts.find((p) => p.id === limit.id) ?? { id: limit.id };
  const name = esc(effective(part).name);
  const { target, volume, mixSettings } = state;
  const asked = calculate(limit.wantedParts, target, volume, mixSettings);
  const head = `You asked for ${pct(limit.wanted)} ${name}, but the bench stopped at ${pct(limit.got)}.`;
  if (asked.used > volume + 1e-8 || !mixSettings.nicotineLocked) {
    return {
      title: `${name} stopped at ${pct(limit.got)}`,
      body: `${head} At ${pct(limit.wanted)} the ingredients would no longer fit in the bottle.`,
      tip: 'Reduce another ingredient or the booster to make room.'
    };
  }
  const why =
    target < asked.min - 1e-8
      ? `the lowest strength this mix can reach would rise to ${mg(asked.min)}`
      : `the highest strength this mix can reach would fall to ${mg(asked.max)}`;
  return {
    title: `${name} stopped at ${pct(limit.got)}`,
    body: `${head} With the nicotine lock at ${mg(target)}, going further is impossible: ${why}.`,
    actions: [{ id: 'unlock', label: `Switch off the nicotine lock and use ${pct(limit.wanted)}`, primary: true }],
    unlock: () => {
      const now = calculate(state.parts, target, volume, mixSettings);
      let settings = { ...mixSettings, nicotineLocked: false, boosterPct: now.valid ? (now.booster / volume) * 100 : 0 };
      if (!calculate(limit.wantedParts, target, volume, settings).valid) settings = { ...settings, boosterPct: 0 };
      if (!calculate(limit.wantedParts, target, volume, settings).valid) return;
      state.mixSettings = settings;
      state.parts = structuredClone(limit.wantedParts);
      state.autoUnlockedTarget = null;
      state.edited = true;
      delete state.benchNotices.limit;
      hooks.renderParts();
      hooks.renderWeights();
    }
  };
}

function invalidNotice(c) {
  if (c.valid) return null;
  return {
    title: 'This mix can’t be made as set',
    body: esc(mixConflict(c, state.volume, state.mixSettings)),
    actions: state.flexibleVolume ? [] : [{ id: 'fit', label: 'Rebalance the flavours →' }]
  };
}

function noticeHtml(n, index) {
  const rows = n.rows?.length
    ? `<p class="bench-notice-rows-label">${n.rowsLabel}</p><ul class="bench-notice-rows">${n.rows
        .map((r) => `<li><span>${esc(r.name)}</span><span>${pct(r.from)} → ${pct(r.to)}</span></li>`)
        .join('')}</ul>`
    : '';
  const actions = n.actions?.length
    ? `<div class="bench-notice-actions">${n.actions
        .map((a) => `<button type="button" class="${a.primary ? 'primary-action' : ''}" data-notice="${index}:${a.id}">${a.label}</button>`)
        .join('')}</div>`
    : '';
  return `<div class="bench-notice"><span class="bench-notice-icon" aria-hidden="true">!</span><div>
    <strong>${n.title}</strong><p>${n.body}</p>${rows}${n.tip ? `<p class="bench-notice-tip">${n.tip}</p>` : ''}${actions}</div></div>`;
}

export function renderBenchNotice(c) {
  const slot = $('#benchNotice');
  if (!slot) return;
  const notices = [floorNotice(c), clampNotice(), limitNotice(), scaledNotice(), invalidNotice(c)].filter(Boolean);
  const html = notices.map(noticeHtml).join('');
  slot.hidden = !notices.length;
  if (slot.dataset.html === html) return; // keep focus and avoid flicker while sliders move
  slot.dataset.html = html;
  slot.innerHTML = html;
  slot.querySelectorAll('[data-notice]').forEach((button) => {
    button.onclick = () => {
      const [index, action] = button.dataset.notice.split(':');
      if (action === 'reset') $('#reset')?.click();
      else if (action === 'fit') $('#fit')?.click();
      else if (action === 'restore') notices[+index].restore();
      else if (action === 'unlock') notices[+index].unlock();
    };
  });
}
