importScripts('rules.js');
const C = CP;
function mutate(o, sol, R) {
  // damage one or two notes so that real errors appear
  for (let tries = 0; tries < 60; tries++) {
    const cp = sol.slice(), k = 1 + Math.floor(R() * 2);
    const total = cp.length; const slots = [];
    for (let i = 0; i < k; i++) {
      const s = 1 + Math.floor(R() * (total - 3)); // not first or last two
      const dd = [-3, -2, -1, 1, 2, 3][Math.floor(R() * 6)];
      cp[s] += dd; slots.push(s);
    }
    const r = C.check({ ...o, cp });
    const errs = r.issues.filter(i => i.sev === 'error');
    if (errs.length >= 1 && errs.length <= 3) return { cp, res: r, slots };
  }
  return null;
}
onmessage = e => {
  const m = e.data;
  let out = null;
  try {
    if (m.op === 'gen') {
      for (let t = 0; t < 40; t++) {
        const seed = m.seed + t * 17;
        const cf0 = m.fux ? C.FUX_D.slice() : C.genCF(m.mode, m.n, seed);
        if (!cf0) continue;
        const cf = C.placeCF(cf0, m.above), o = { sp: m.sp, cf, above: m.above, mode: m.mode };
        const sol = C.solve(o, { seed: 3, maxNodes: 5000 });
        if (sol) { out = { cf, seed, sol }; break; }
        if (m.fux) break;
      }
    } else if (m.op === 'solve') {
      // longest solvable prefix of m.cp
      const o = m.o; let prefix = [];
      for (const d of m.cp) { if (d === null || d === undefined) break; prefix.push(d); }
      if (m.free && o.sp === 5) {
        let best = null, bs = -1e9;
        for (let t = 0; t < (m.tries || 4); t++) {
          const r = C.solve5(o, { seed: 100 + t * 37, freeRhythm: true, maxNodes: 40000 });
          if (!r) continue; const ck = C.check({ ...o, cp: r.cp, rh: r.rh }); const sc = ck.style - 100 * ck.errors;
          if (sc > bs) { bs = sc; best = r; }
        }
        out = best ? { sol: best.cp, rh: best.rh, kept: 0, asked: 0 } : null;
      } else
      for (let len = prefix.length; len >= 0; len--) {
        const pre = prefix.slice(0, len);
        const s = C.solveBest({ ...o, cp: pre }, m.tries || 2, 11 + len);
        if (s) { out = { sol: s, kept: len, asked: prefix.length }; break; }
      }
    } else if (m.op === 'proof') {
      const R = C.rng(m.seed * 7919 + 13);
      for (let t = 0; t < 30 && !out; t++) {
        const cf0 = C.genCF(m.mode, m.n, m.seed + t * 31);
        if (!cf0) continue;
        const cf = C.placeCF(cf0, m.above), o = { sp: m.sp, cf, above: m.above, mode: m.mode };
        const sol = C.solve(o, { seed: m.seed + t, maxNodes: 4000 });
        if (!sol) continue;
        const mu = mutate(o, sol, R);
        if (mu) out = { o, cp: mu.cp, sol };
      }
    }
  } catch (err) { out = { error: String(err) }; }
  postMessage({ id: m.id, out });
};
