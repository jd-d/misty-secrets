import { flavourTags, ingredients, mixProfiles } from './data.js?v=872e9a5';
import { StrengthEngine } from './strength-engine.js?v=872e9a5';
import { calculate } from './calculator.js?v=872e9a5';

export function balanceRole(p, ingList = ingredients) {
  const i = ingList[p.id];
  if (i.type === 'Additive') return 'Cooling / hit: no automatic increase';
  if (i.soft) return 'Strong accent: no automatic increase';
  return /Aroma/.test(i.type) ? 'Character concentrate' : 'Main fruit body';
}

export function tasteCeiling(p, selected, balancePrefs, ingList = ingredients) {
  const custom = balancePrefs.ceilings?.[p.id];
  if (Number.isFinite(custom)) return Math.min(ingList[p.id].max, Math.max(0, custom));
  const i = ingList[p.id];
  const reference = selected.parts.find((q) => q.id === p.id)?.pct ?? p.pct;
  return Math.min(
    i.max,
    i.soft || (/Aroma/.test(i.type) ? Math.max(reference, Math.min(i.default, reference * 1.25)) : Math.max(reference, reference * 1.8))
  );
}

export function proposeBalance(ps, selected, target, volume, settings, balancePrefs, ingList = ingredients) {
  const out = structuredClone(ps);
  const originalTotal = selected.parts.reduce((a, p) => a + p.pct, 0);
  const total = ps.reduce((a, p) => a + p.pct, 0);
  const gap = Math.max(0, originalTotal - total);
  if (!calculate(ps, target, volume, settings, ingList).valid) {
    return { parts: out, gap, filled: 0, changes: [], invalid: true };
  }

  const missing = selected.parts
    .filter((p) => p.pct > (ps.find((q) => q.id === p.id)?.pct ?? 0))
    .flatMap((p) => flavourTags(p.id));
  const strength = [0.35, 0.65, 1][Number(balancePrefs.strength)] ?? 0.65;
  const candidates = out
    .filter((p) => !p.locked && p.pct > 0 && ingList[p.id].type !== 'Additive' && !ingList[p.id].soft)
    .map((p) => {
      const i = ingList[p.id];
      const concentrate = /Aroma/.test(i.type);
      const overlap = flavourTags(p.id).filter((t) => missing.includes(t)).length;
      const ceiling = tasteCeiling(p, selected, balancePrefs, ingList);
      const room = Math.max(0, (ceiling - p.pct) * strength);
      return {
        p,
        room,
        weight: (overlap ? 1 + overlap : 0) * (concentrate ? 0.18 : 1),
        reason: concentrate ? 'Small character adjustment' : 'Compatible fruit body'
      };
    })
    .filter((c) => c.room > 0 && c.weight > 0);

  let left = gap;
  for (let pass = 0; pass < 20 && left > 1e-6; pass++) {
    const active = candidates.filter((c) => c.room > 1e-6);
    const sum = active.reduce((a, c) => a + c.weight, 0);
    if (!sum) break;
    let added = 0;
    for (const c of active) {
      const request = Math.min(c.room, (left * c.weight) / sum);
      const old = c.p.pct;
      let lo = 0;
      let hi = request;
      for (let k = 0; k < 35; k++) {
        const mid = (lo + hi) / 2;
        c.p.pct = old + mid;
        if (calculate(out, target, volume, settings, ingList).valid) lo = mid;
        else hi = mid;
      }
      c.p.pct = old + lo;
      c.room -= lo;
      added += lo;
      if (lo < request - 1e-6) c.room = 0;
    }
    left -= added;
    if (added < 1e-6) break;
  }

  // Round increases down so rounding never crosses a feasibility or ceiling boundary.
  for (const p of out) {
    const old = ps.find((q) => q.id === p.id).pct;
    p.pct = old + Math.floor(Math.max(0, p.pct - old) * 1000) / 1000;
  }

  const changes = out
    .filter((p) => p.pct > (ps.find((q) => q.id === p.id)?.pct ?? 0) + 1e-6)
    .map((p) => ({
      id: p.id,
      before: ps.find((q) => q.id === p.id).pct,
      after: p.pct,
      reason: candidates.find((c) => c.p.id === p.id)?.reason
    }));

  return {
    parts: out,
    gap,
    filled: changes.reduce((a, c) => a + c.after - c.before, 0),
    changes,
    invalid: !calculate(out, target, volume, settings, ingList).valid
  };
}

export function rebalanceWithoutBooster(ps, target, volume, settings, selected, balancePrefs, ingList = ingredients) {
  const off = { ...settings, nicotineLocked: true, boosterAvailable: false, boosterPct: 0 };
  const next = ps.map(({ balanceBasePct, ...p }) => ({ ...p }));
  const original = calculate(next, target, volume, off, ingList);
  if (original.valid) return next;
  let gap = (target - original.min) * 100;
  let room = 100 - next.reduce((sum, p) => sum + p.pct, 0);
  if (room <= 0) return null;

  const candidates = next
    .filter((p) => !p.locked)
    .map((p) => ({ p, effect: StrengthEngine.effective(p, ingList).nic - off.baseNic }))
    .filter(({ effect }) => effect * gap > 0)
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));

  for (const { p, effect } of candidates) {
    const ceiling = tasteCeiling(p, selected, balancePrefs, ingList);
    const added = Math.max(0, Math.min(gap / effect, room, ceiling - p.pct));
    p.pct += added;
    if (added > 0) {
      p.locked = true;
      p.desiredPct = p.pct;
    }
    room -= added;
    gap -= added * effect;
    if (calculate(next, target, volume, off, ingList).valid) return next;
  }
  return null;
}

export function mixSuggestions(ps, selected, target, volume, settings, balancePrefs, ingList = ingredients) {
  const seen = new Set();
  const suggestions = [];
  const nicotineFree = settings.nicotineLocked && target === 0;

  for (const profile of mixProfiles) {
    const ranked = ps
      .filter((p) => !p.locked && (!nicotineFree || StrengthEngine.effective(p, ingList).nic === 0))
      .map((p) => {
        const tags = flavourTags(p.id);
        const match = profile.tags.reduce((sum, tag, n) => sum + (tags.includes(tag) ? profile.tags.length - n : 0), 0);
        return { p, match, score: match + (p.pct === 0 ? 1 : 0) };
      })
      .filter((p) => p.match > 0)
      .sort((a, b) => b.score - a.score);

    if (!ranked.length) continue;

    // Give a matching unused ingredient a chance alongside the main flavour.
    const picked = ranked.slice(0, 3);
    const unused = ranked.find(({ p }) => p.pct === 0);
    if (unused && !picked.includes(unused)) picked[picked.length - 1] = unused;

    const proposed = ps.map(({ balanceBasePct, ...p }) => {
      if (p.locked) return p;
      const i = ingList[p.id];
      const n = picked.findIndex((x) => x.p.id === p.id);
      const ceiling =
        balancePrefs.ceilings?.[p.id] ??
        Math.min(i.max, i.soft ?? Math.max(i.default, p.pct, tasteCeiling(p, selected, balancePrefs, ingList)));
      const pct = n < 0 ? 0 : Math.max(0, Math.min(ceiling, i.default * [0.85, 0.55, 0.35][n] * (i.type === 'Additive' ? 0.25 : 1)));
      return { ...p, pct, desiredPct: pct };
    });

    const blendAt = (fraction) =>
      proposed.map((p, n) => {
        if (p.locked) return p;
        const pct = ps[n].pct + (p.pct - ps[n].pct) * fraction;
        return { ...p, pct, desiredPct: pct };
      });

    let result = proposed;
    if (!calculate(result, target, volume, settings, ingList).valid) {
      if (!calculate(ps, target, volume, settings, ingList).valid) continue;
      let lo = 0;
      let hi = 1;
      for (let n = 0; n < 40; n++) {
        const mid = (lo + hi) / 2;
        if (calculate(blendAt(mid), target, volume, settings, ingList).valid) lo = mid;
        else hi = mid;
      }
      result = blendAt(Math.max(0, lo - 1e-7));
    }

    const changed = result.filter((p, n) => Math.abs(p.pct - ps[n].pct) >= 0.001);
    const signature = result.map((p) => p.pct.toFixed(3)).join(',');
    if (!changed.length || !calculate(result, target, volume, settings, ingList).valid || seen.has(signature)) continue;
    seen.add(signature);

    const display =
      balancePrefs.mode === 'flavour'
        ? proposeBalance(result, selected, target, volume, settings, balancePrefs, ingList).parts
        : result;
    suggestions.push({ ...profile, parts: result, display });
  }

  return suggestions;
}
