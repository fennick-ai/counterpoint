/* Counterpoint engine: Fux-style species 1-4, two voices.
   Pitches are diatonic step numbers d (C4 = 0, D4 = 1 ... C5 = 7). Accidentals only appear
   as "musica ficta": the note a whole step below the final, when it approaches the final, is raised. */
(function (root) {
'use strict';
const WH = [0, 2, 4, 5, 7, 9, 11];
const mod = (a, n) => ((a % n) + n) % n;
const semiNat = d => 60 + 12 * Math.floor(d / 7) + WH[mod(d, 7)];
const NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const noteName = d => NAMES[mod(d, 7)] + (4 + Math.floor(d / 7));

const MODES = {
  dorian:     { name: 'Dorian',     final: 1, ficta: true },
  phrygian:   { name: 'Phrygian',   final: 2, ficta: false, aboveOnly: true },
  mixolydian: { name: 'Mixolydian', final: 4, ficta: true },
  aeolian:    { name: 'Aeolian',    final: 5, ficta: true },
  ionian:     { name: 'Ionian',     final: 0, ficta: false },
};

const RULES = {
  start:   ['Open on a perfect consonance', 'Above the cantus you may begin on a unison, fifth or octave; below it, only on a unison or octave. The ear wants the piece to start firmly.'],
  end:     ['Close on the unison or octave', 'The last interval is the point of rest. Nothing but a unison or octave will do.'],
  penult:  ['Imperfect consonance before the close', 'The interval just before the final one must be an imperfect consonance (a 3rd or 6th), so the cadence has somewhere to go. Usually a major 6th above or a minor 3rd below.'],
  cadstep: ['Approach the final by step', 'The last note should be reached by step, usually from the leading tone (a half step below, raised if needed) so the cadence pulls home. (A lower voice may instead leap up from the dominant.)'],
  cross:   ['Do not cross the voices', 'Your line stays on its own side of the cantus firmus, always.'],
  unison:  ['Unisons only at the ends', 'A unison in the middle of the piece makes the two voices merge. Reserve it for the first and last notes (on weak beats of the faster species it is tolerated).'],
  far:     ['Keep the voices together', 'More than a tenth between the voices thins the sound. Keep within a tenth where you can.'],
  diss1:   ['Consonances only', 'In first species every interval against the cantus firmus must be a consonance: unison, 3rd, 5th, 6th, octave. In two voices the fourth counts as a dissonance.'],
  dissstrong: ['Strong beats must be consonant', 'A dissonance is only allowed on a weak beat, as a passing note. The strong beat of every bar must be consonant (in third species, beats 1 and 3).'],
  disspass: ['A weak-beat dissonance must pass', 'A dissonant note on a weak beat has to be a passing tone: reached by step and left by step in the same direction (in third species also a neighbour note, or a cambiata).'],
  diss4weak: ['Prepare on the weak beat', 'In fourth species the note that will be tied over the barline must be a consonance when it is first sounded, then it is held as the cantus changes beneath it.'],
  suspres: ['A suspension resolves down by step', 'A dissonant tied note must fall by a step onto the weak beat.'],
  suspimp: ['Resolve onto an imperfect consonance', 'The resolution of a suspension is a 3rd or 6th (a 9–8 above the cantus is the one exception). 7–6, 4–3 above; 2–3 below.'],
  par:     ['No consecutive perfect intervals', 'Two fifths or two octaves in a row (including unison to octave) destroy the independence of the voices. This holds even when the voices move in opposite directions.'],
  parbeat: ['No parallels on the beat', 'Two perfect fifths or octaves on successive downbeats are heard as parallel even when other notes sit between them.'],
  direct:  ['No direct fifths or octaves', 'Do not arrive at a perfect interval by similar motion when the upper voice leaps. Step into it, or approach by contrary or oblique motion.'],
  thirds:  ['No more than three thirds or sixths in a row', 'Long chains of identical imperfect intervals sound like one voice dragging another. Break them up.'],
  repeat:  ['No repeated notes', 'Each note must move on to a different pitch; a melody needs to go somewhere.'],
  leapsize:['No leap bigger than an octave', 'Leaps are limited to a 3rd, 4th, 5th, a rising minor 6th, or an octave.'],
  sixth:   ['Sixths only rising and minor', 'A leap of a sixth is allowed only upward and only when it is a minor sixth. A seventh is never allowed.'],
  tritone: ['No tritones or augmented steps', 'Melodic intervals of the tritone (F–B) or the augmented second are forbidden.'],
  recover: ['Recover a leap by step', 'After a leap larger than a third, turn around and move by step in the opposite direction.'],
  leaps:   ['Avoid leaps in the same direction', 'Two leaps one after the other in the same direction (other than arpeggiating thirds) make the line angular.'],
  climax:  ['One high point', 'A good line has a single highest note, not at the beginning and not repeated.'],
  range:   ['Keep a singable range', 'A line should stay within about a tenth.'],
  steppy:  ['Mostly stepwise', 'Mix leaps into a mostly stepwise line, as a voice would sing it.'],
  variety: ['Vary the rhythm','Florid counterpoint is the mixing of the four species. Use whole, half and quarter note bars; build to a climax; end calmly.'],
  sequence:['Do not repeat a figure','Two bars in a row with the same melodic shape sound mechanical. Vary the line.'],
  nosusp:  ['Use your suspensions', 'Fourth species is about the tie and its resolution. Prefer a real suspension whenever one fits.'],
};

// ---------- slots / events ----------
const PATTERNS = [[4], [2, 2], [2, 1, 1], [1, 1, 2], [1, 1, 1, 1]];
function slotCount(sp, n, rh) {
  if (sp === 5) return eventTemplate(5, n, rh).filter(e => e.att).length;
  if (sp === 1) return n;
  if (sp === 2) return 2 * (n - 1) + 1;
  if (sp === 3) return 4 * (n - 1) + 1;
  return n;
}
const slotCache = {};
function eventTemplate(sp, n, rh) {
  const key = sp + ':' + n + (sp === 5 ? ':' + (rh || []).join('') : '');
  if (slotCache[key]) return slotCache[key];
  const ev = [];
  const E = (t, dur, slot, att) => ev.push({ t, dur, slot, att, bar: Math.floor(t / 4) });
  if (sp === 1) for (let i = 0; i < n; i++) E(4 * i, 4, i, true);
  else if (sp === 2) { let s = 0; for (let i = 0; i < n - 1; i++) { E(4 * i, 2, s++, true); E(4 * i + 2, 2, s++, true); } E(4 * (n - 1), 4, s++, true); }
  else if (sp === 3) { let s = 0; for (let i = 0; i < n - 1; i++) for (let q = 0; q < 4; q++) E(4 * i + q, 1, s++, true); E(4 * (n - 1), 4, s++, true); }
  else if (sp === 5) {
    let s = 0;
    for (let i = 0; i < n - 1; i++) { const pat = PATTERNS[(rh && rh[i] !== undefined) ? rh[i] : 0]; let t = 4 * i; for (const dur of pat) { E(t, dur, s++, true); t += dur; } }
    E(4 * (n - 1), 4, s++, true);
  }
  else { // 4
    E(2, 2, 0, true);
    for (let i = 1; i <= n - 2; i++) { E(4 * i, 2, i - 1, false); E(4 * i + 2, 2, i, true); }
    E(4 * (n - 1), 4, n - 1, true);
  }
  slotCache[key] = ev;
  return ev;
}

function build(sp, cf, cp, above, modeKey, rh) {
  const n = cf.length, tpl = eventTemplate(sp, n, rh), M = MODES[modeKey];
  const evs = tpl.map((t, i) => {
    const d = cp[t.slot];
    const has = d !== undefined && d !== null;
    return { i, t: t.t, dur: t.dur, slot: t.slot, att: t.att, bar: t.bar, d: has ? d : null, st: has ? semiNat(d) : null };
  });
  const cfe = cf.map((d, i) => ({ i, t: 4 * i, dur: 4, d, st: semiNat(d), bar: i }));
  // ficta: approach to final
  const fin = M.final;
  if (M.ficta) {
    const fix = list => {
      const att = list.filter(e => e.att !== false);
      if (att.length < 2) return;
      const ap = att[att.length - 2];
      if (ap.d !== null && mod(ap.d, 7) === mod(fin - 1, 7)) { ap.st += 1; ap.ficta = true; }
    };
    fix(evs); fix(cfe);
  }
  return { evs, cfe };
}

const CONS = new Set([0, 3, 4, 7, 8, 9]);
const IMPERF = new Set([3, 4, 8, 9]);

function intervalNumber(a, b) { return Math.abs(a - b) + 1; }

// ---------- the checker ----------
function check(o) {
  const { sp, cf, cp, above, mode, rh } = o;
  const n = cf.length, total = slotCount(sp, n, rh);
  const { evs, cfe } = build(sp, cf, cp, above, mode, rh);
  const issues = [];
  const bar = e => e.bar + 1;
  const where = e => sp === 1 ? 'bar ' + bar(e) : 'bar ' + bar(e) + ', beat ' + ((e.t % 4) + 1);
  const add = (id, sev, at, msg) => issues.push({ id, sev, at, msg });
  let complete = sp !== 5 || (rh && rh.length >= n - 1);
  for (let s = 0; s < total; s++) if (cp[s] === undefined || cp[s] === null) { complete = false; break; }

  // samples
  const S = new Array(evs.length);
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    if (e.d === null) { S[i] = null; continue; }
    const c = cfe[e.bar];
    const v = above ? e.st - c.st : c.st - e.st;
    const ic = mod(v, 12);
    S[i] = { e, c, v, ic, cons: CONS.has(ic), perf: ic === 0 || ic === 7, strong: e.t % 4 === 0, num: intervalNumber(e.d, c.d) };
  }
  const last = evs.length - 1;

  // start / end
  const s0 = S[0];
  if (s0) {
    const ok = above ? (s0.ic === 0 || s0.ic === 7) && s0.v >= 0 : (s0.ic === 0 && s0.v >= 0);
    if (!ok) add('start', 'error', [0], 'The opening interval (' + s0.num + ') should be ' + (above ? 'a unison, fifth or octave' : 'a unison or octave') + '.');
  }
  const sl = S[last];
  if (sl && (sl.ic !== 0)) add('end', 'error', [last], 'The last interval (' + sl.num + ') must be a unison or octave.');
  if (S[last] && S[last - 1]) {
    const p = S[last - 1];
    if (!IMPERF.has(p.ic)) add('penult', 'error', [last - 1], 'The interval before the close (' + p.num + ') should be a 3rd or 6th.');
    // find final approach by attack
    const att = evs.filter(e => e.att && e.d !== null);
    if (att.length >= 2 && att[att.length - 1].i === last) {
      const a = att[att.length - 2], b = att[att.length - 1];
      const cds = Math.abs(b.d - a.d);
      if (cds !== 1 && !(!above && (cds === 3 || cds === 4))) add('cadstep', 'error', [a.i, b.i], 'The final note is not approached by step.');
    }
  }

  // melodic: attacks
  const A = evs.filter(e => e.att);
  const mel = (a, b) => ({ ds: Math.abs(b.d - a.d), dir: Math.sign(b.d - a.d), ss: Math.abs(b.st - a.st) });
  for (let k = 0; k + 1 < A.length; k++) {
    const a = A[k], b = A[k + 1];
    if (a.d === null || b.d === null) continue;
    const m = mel(a, b);
    const at = [a.i, b.i];
    if (m.ds === 0) add('repeat', 'error', at, 'Repeated note at ' + where(b) + '.');
    else if (m.ds >= 8) add('leapsize', 'error', at, 'Leap larger than an octave at ' + where(b) + '.');
    else if (m.ds === 6) add('sixth', 'error', at, 'A seventh at ' + where(b) + ' is never allowed.');
    else if (m.ds === 5 && !(m.dir > 0 && m.ss === 8)) add('sixth', 'error', at, 'Sixth leap at ' + where(b) + ' must be a rising minor sixth.');
    if ((m.ds === 3 || m.ds === 4) && m.ss === 6) add('tritone', 'error', at, 'Tritone leap at ' + where(b) + '.');
    else if ((m.ds === 3 && m.ss !== 5) || (m.ds === 4 && m.ss !== 7) || (m.ds === 2 && (m.ss < 3 || m.ss > 4)) || (m.ds === 7 && m.ss !== 12)) add('tritone', 'error', at, 'Diminished or augmented leap at ' + where(b) + '.');
    if (m.ds === 1 && m.ss === 3) add('tritone', 'error', at, 'Augmented second at ' + where(b) + '.');
    if (k + 2 < A.length) {
      const c = A[k + 2];
      if (c.d !== null) {
        const m2 = mel(b, c);
        if (m.ds >= 3 && m.ds <= 7) {
          const stepBack = m2.ds === 1 && m2.dir === -m.dir;
          const arpeggio = (sp === 3 || sp === 5) && m2.ds === 2 && m2.dir === -m.dir;   // 4th/5th up then a 3rd down: outlines a triad
          if (!stepBack && !arpeggio) add('recover', (m.ds === 3 && (sp === 3 || sp === 5)) ? 'warn' : 'error', [a.i, b.i, c.i], 'After the leap into ' + where(b) + ' the line should step back the other way.');
        } else if (m.ds === 2 && m2.ds >= 2 && m2.dir === m.dir && !(m2.ds === 2)) {
          add('leaps', 'warn', [a.i, b.i, c.i], 'Two leaps in the same direction at ' + where(b) + '.');
        }
      }
    }
  }
  if (complete) {
    const sts = A.map(e => e.st);
    const mx = Math.max(...sts), mn = Math.min(...sts);
    const hi = A.filter(e => e.st === mx);
    if (hi.length > 1) add('climax', 'warn', hi.map(e => e.i), 'The highest note appears ' + hi.length + ' times.');
    else if (hi[0].i === A[0].i) add('climax', 'warn', [hi[0].i], 'The line starts on its highest note.');
    else if (hi[0].i === A[A.length - 1].i) add('climax', 'warn', [hi[0].i], 'The line ends on its highest note.');
    if (mx - mn > 16) add('range', 'warn', [A.find(e => e.st === mx).i], 'The line spans more than a tenth.');
    let steps = 0, tot = 0;
    for (let k = 0; k + 1 < A.length; k++) { tot++; if (Math.abs(A[k + 1].d - A[k].d) === 1) steps++; }
    if (steps / tot < (sp === 3 ? 0.6 : sp === 5 ? 0.55 : 0.5)) add('steppy', 'warn', [], 'Only ' + Math.round(100 * steps / tot) + '% of the moves are steps.');
  }

  if (sp === 2 || sp === 3) {
    const per = sp === 2 ? 2 : 4, bars = [];
    for (let b = 0; b < n - 1; b++) { const g = evs.filter(e => e.bar === b); bars.push(g.length === per && g.every(e => e.d !== null) ? g : null); }
    for (let b = 0; b + 1 < bars.length; b++) {
      const x = bars[b], y = bars[b + 1]; if (!x || !y) continue;
      if (x.every((e, j) => e.d - x[0].d === y[j].d - y[0].d)) add('sequence', 'warn', x.concat(y).map(e => e.i), 'Bars ' + (b + 1) + ' and ' + (b + 2) + ' have the same shape.');
    }
  }
  // vertical
  for (let i = 0; i <= last; i++) {
    const s = S[i]; if (!s) continue;
    const e = s.e;
    if (s.v < 0) { add('cross', 'error', [i], 'The voices cross at ' + where(e) + '.'); continue; }
    if (s.v > 16) add('far', 'warn', [i], 'The voices are more than a tenth apart at ' + where(e) + '.');
    if (s.v === 0 && i !== 0 && i !== last && (sp === 1 || s.strong)) add('unison', 'error', [i], 'A unison in the middle of the piece at ' + where(e) + '.');
    if (s.cons) continue;
    // dissonant
    const prev = evs[i - 1], next = evs[i + 1], next2 = evs[i + 2];
    if (sp === 1) { add('diss1', 'error', [i], 'Dissonance (' + s.num + ') at ' + where(e) + '.'); continue; }
    if (i === last) { continue; } // flagged by 'end'
    if (sp === 2 || sp === 3 || sp === 5) {
      const q = e.t % 4;
      const treat = sp === 2 ? (s.strong ? 'strong' : 'half') : sp === 3 ? ((q === 0 || q === 2) ? 'strong' : 'quarter') : (q === 0 ? 'strong' : q === 2 ? (e.dur >= 2 ? 'half' : 'strong') : 'quarter');
      if (treat === 'strong') { add('dissstrong', 'error', [i], 'Dissonant ' + s.num + ' on ' + (sp === 2 ? 'the downbeat of bar ' + bar(e) : 'beat ' + (q + 1) + ' of bar ' + bar(e)) + '.'); continue; }
      if (!prev || !next || prev.d === null || next.d === null) continue;
      const u = e.d - prev.d, w = next.d - e.d;
      const passing = Math.abs(u) === 1 && Math.abs(w) === 1 && Math.sign(u) === Math.sign(w);
      if (treat === 'half') { if (!passing) add('disspass', 'error', [prev.i, i, next.i], 'The dissonance at ' + where(e) + ' is not a passing note.'); continue; }
      const neighbour = Math.abs(u) === 1 && w === -u;
      let camb = false;
      if (q === 1 && u === -1 && w === -2) {
        if (!next2 || next2.d === null) { if (!complete) continue; }
        else camb = next2.d - next.d === 1;
      }
      if (!(passing || neighbour || camb)) add('disspass', 'error', [prev.i, i, next.i], 'The dissonance at ' + where(e) + ' is not a passing note, neighbour or cambiata.');
    } else { // 4
      if (!s.strong) { add('diss4weak', 'error', [i], 'Dissonant ' + s.num + ' on the weak beat of bar ' + bar(e) + '; the prepared note must be consonant.'); continue; }
      // suspension: must be a held note
      if (!next || next.d === null) continue;
      const resOK = next.d === e.d - 1;
      if (!resOK) { add('suspres', 'error', [i, next.i], 'The suspension at bar ' + bar(e) + ' does not step down to its resolution.'); continue; }
      const r = S[i + 1];
      const ninth = above && s.v >= 13 && r.ic === 0;
      if (!(IMPERF.has(r.ic) || ninth)) add('suspimp', 'error', [i, next.i], 'The ' + s.num + ' at bar ' + bar(e) + ' resolves to a ' + r.num + ', which is not an imperfect consonance.');
    }
  }

  // motion between neighbouring samples
  for (let i = 0; i < last; i++) {
    const a = S[i], b = S[i + 1];
    if (!a || !b) continue;
    const cpm = b.e.d !== a.e.d, cfm = b.c.d !== a.c.d;
    if (!cpm || !cfm) continue;
    const cdir = Math.sign(b.e.d - a.e.d), fdir = Math.sign(b.c.d - a.c.d);
    if (a.perf && b.perf && a.ic === b.ic) {
      add('par', 'error', [i, i + 1], (a.ic === 7 ? 'Consecutive fifths' : 'Consecutive octaves/unisons') + ' at ' + where(b.e) + '.');
    } else if (b.perf && cdir === fdir) {
      const up = above ? b.e : b.c, upa = above ? a.e : a.c;
      if (Math.abs(up.d - upa.d) >= 2) add('direct', 'error', [i, i + 1], 'Direct ' + (b.ic === 7 ? 'fifth' : 'octave') + ' at ' + where(b.e) + ' (the upper voice leaps).');
    }
  }
  if (sp >= 2) {
    // downbeat parallels
    let prevS = null;
    for (let i = 0; i <= last; i++) {
      const s = S[i];
      if (!s || !s.strong) continue;
      if (prevS && s.e.bar === prevS.e.bar + 1 && i - prevS.e.i > 1) {
        if (prevS.perf && s.perf && prevS.ic === s.ic && prevS.e.d !== s.e.d && prevS.c.d !== s.c.d)
          add('parbeat', 'error', [prevS.e.i, i], (s.ic === 7 ? 'Fifths' : 'Octaves') + ' on successive downbeats (bars ' + bar(prevS.e) + ' and ' + bar(s.e) + ').');
      }
      prevS = s;
    }
  }
  // runs of thirds / sixths
  {
    const seq = sp === 1 ? S.filter(Boolean) : S.filter(s => s && s.strong);
    const cls = s => (s.ic === 3 || s.ic === 4) ? 'T' : (s.ic === 8 || s.ic === 9) ? 'S' : '';
    let run = 0, c0 = '';
    for (let k = 0; k < seq.length; k++) {
      const c = cls(seq[k]);
      if (c && c === c0 && seq[k].e.bar === seq[k - 1].e.bar + 1) run++; else run = c ? 1 : 0;
      c0 = c;
      if (run === 4) add('thirds', sp === 1 ? 'error' : 'warn', [seq[k].e.i], 'Four ' + (c === 'T' ? 'thirds' : 'sixths') + ' in a row ending at bar ' + bar(seq[k].e) + '.');
    }
  }
  if (sp === 5 && complete) {
    const kinds = new Set(rh.slice(0, n - 1));
    if (kinds.size < 3) add('variety', 'warn', [], 'Only ' + kinds.size + ' kind' + (kinds.size === 1 ? '' : 's') + ' of bar rhythm; florid counterpoint mixes at least three.');
    if (!rh.slice(0, n - 1).includes(4)) add('variety', 'warn', [], 'No bar of running quarter notes.');
  }
  // suspension usage (sp4 style)
  let susp = 0;
  if (sp === 4) {
    for (let i = 0; i <= last; i++) { const s = S[i]; if (s && s.strong && !s.e.att && !s.cons) susp++; }
    if (complete && susp < Math.floor((n - 3) / 2)) add('nosusp', 'warn', [], 'Only ' + susp + ' suspension' + (susp === 1 ? '' : 's') + '; aim for more.');
  }

  const errors = issues.filter(x => x.sev === 'error').length, warns = issues.length - errors;
  let style = null, stars = 0, motion = null;
  if (complete) {
    // contrary-motion fraction on attack samples
    let con = 0, mv = 0;
    for (let i = 0; i < last; i++) {
      const a = S[i], b = S[i + 1];
      if (!a || !b) continue;
      const cpm = b.e.d !== a.e.d, cfm = b.c.d !== a.c.d;
      if (cpm && cfm) { mv++; if (Math.sign(b.e.d - a.e.d) !== Math.sign(b.c.d - a.c.d)) con++; }
    }
    motion = mv ? con / mv : 0.5;
    let steps = 0, tot = 0;
    for (let k = 0; k + 1 < A.length; k++) { tot++; if (Math.abs(A[k + 1].d - A[k].d) === 1) steps++; }
    const stepF = tot ? steps / tot : 1;
    style = 55 + 22 * Math.min(1, motion / 0.4) + 23 * Math.min(1, stepF / 0.6) - 9 * warns;
    if (sp === 4) style += 0;
    style = Math.max(0, Math.min(100, Math.round(style)));
    stars = errors > 0 ? 0 : (style >= 85 && warns === 0) ? 3 : style >= 70 ? 2 : 1;
  }
  return { issues, errors, warns, complete, style, stars, motion, susp, evs, cfe, S, total };
}

// ---------- seeded random ----------
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------- cantus firmus ----------
function cfProblems(cf, modeKey) {
  const M = MODES[modeKey], n = cf.length, p = [];
  if (cf[0] !== M.final || cf[n - 1] !== M.final) p.push('ends');
  const pen = modeKey === 'phrygian' ? M.final - 1 : M.final + 1;
  if (cf[n - 2] !== pen) p.push('penult');
  const mx = Math.max(...cf), mn = Math.min(...cf);
  if (mx - mn > 9) p.push('range');
  const hi = cf.filter(d => d === mx).length;
  if (hi > 1 || cf[0] === mx || cf[n - 1] === mx) p.push('climax');
  return p;
}
function genCF(modeKey, n, seed) {
  const M = MODES[modeKey], R = rng(seed);
  const fin = M.final, pen = modeKey === 'phrygian' ? fin - 1 : fin + 1;
  const lo = fin - 5, hi = fin + 7;
  const seq = [fin];
  let nodes = 0;
  const cnt = d => seq.filter(x => x === d).length;
  function ok(next, k) { // adding seq[k]=next
    const prev = seq[k - 1], d = Math.abs(next - prev);
    if (d === 0) return false;
    if (d === 1) { /* ok */ }
    else if (d === 2 || d === 3 || d === 4 || d === 7) { /* leap */ }
    else if (d === 5 && next > prev && semiNat(next) - semiNat(prev) === 8) { /* m6 */ }
    else return false;
    const ss = Math.abs(semiNat(next) - semiNat(prev));
    if ((d === 3 || d === 4) && ss === 6) return false;
    if (k >= 2) {
      const pd = seq[k - 1] - seq[k - 2];
      if (Math.abs(pd) >= 3) { if (!(Math.abs(next - prev) === 1 && Math.sign(next - prev) === -Math.sign(pd))) return false; }
      if (Math.abs(pd) >= 2 && d >= 2) return false;               // no consecutive leaps
      if (Math.abs(pd) === 1 && Math.sign(pd) === Math.sign(next - prev) && k >= 4) { // runs
        if (Math.sign(seq[k - 2] - seq[k - 3]) === Math.sign(pd) && Math.sign(seq[k - 3] - seq[k - 4]) === Math.sign(pd)) return false;
      }
      if (k >= 3 && next === seq[k - 2] && prev === seq[k - 3]) return false; // ABAB
    }
    const all = seq.concat([next]);
    if (Math.max(...all) - Math.min(...all) > 9) return false;
    if (next !== fin && cnt(next) >= 3) return false;
    if (next === fin && k < n - 1 && k > 0 && cnt(fin) >= 2) return false;
    return true;
  }
  function dfs(k) {
    if (++nodes > 20000) return false;
    if (k === n) {
      if (cfProblems(seq, modeKey).length) return false;
      let leaps = 0; for (let i = 1; i < n; i++) if (Math.abs(seq[i] - seq[i - 1]) > 1) leaps++;
      return leaps <= Math.ceil(n / 3) + 1 && leaps >= 2;
    }
    const cands = [];
    for (let d = lo; d <= hi; d++) {
      if (k === n - 2 && d !== pen) continue;
      if (k === n - 1 && d !== fin) continue;
      cands.push(d);
    }
    const w = cands.map(d => [Math.abs(d - seq[k - 1]) > 1 ? R() * 2.2 + 0.6 : R() * 1.6, d]).sort((a, b) => a[0] - b[0]);
    for (const [, d] of w) {
      if (!ok(d, k)) continue;
      seq.push(d);
      if (dfs(k + 1)) return true;
      seq.pop();
    }
    return false;
  }
  if (dfs(1)) return seq.slice();
  return null;
}
// Fux's first cantus firmus, in D Dorian
const FUX_D = [1, 3, 2, 1, 4, 3, 5, 4, 3, 2, 1];

// place a cantus (diatonic, near final) into a comfortable octave
function placeCF(cf, above) {
  const mean = cf.reduce((a, b) => a + b, 0) / cf.length;
  const target = above ? -3 : 5;
  const k = Math.round((target - mean) / 7);
  return cf.map(d => d + 7 * k);
}

// ---------- the solver ----------
function slotBar(sp, n, rh) { const t = eventTemplate(sp, n, rh); const m = []; for (const e of t) if (e.att) m[e.slot] = e; return m; }

function candidateRange(cfD, above) { return above ? [cfD, cfD + 9] : [cfD - 9, cfD]; }

function legalAt(o, slot) {
  // pitches legal at slot given the filled cp (no errors in whole check)
  const sb = slotBar(o.sp, o.cf.length, o.rh)[slot];
  const [lo, hi] = candidateRange(o.cf[sb.bar], o.above);
  const out = [];
  const cp = o.cp.slice();
  for (let d = lo; d <= hi; d++) {
    cp[slot] = d;
    const r = check({ ...o, cp });
    if (r.errors === 0) out.push(d);
  }
  return out;
}

function solve5(o, opts = {}) {
  const { cf, above, mode } = o, sp = 5, n = cf.length;
  const R = rng(opts.seed || 1), maxNodes = opts.maxNodes || 40000;
  const fixed = !opts.freeRhythm && o.rh && o.rh.length >= n - 1;
  const rh = [], cp = (o.cp || []).slice();
  let nodes = 0, prefixLeft = cp.length;
  function noteDfs(b, pat, k, slot, done) {
    if (++nodes > maxNodes) return false;
    if (k === pat.length) return done();
    const [lo, hi] = candidateRange(cf[b], above);
    const c = [];
    for (let d = lo; d <= hi; d++) {
      const prev = slot ? cp[slot - 1] : null;
      c.push([(prev === null ? 0 : Math.abs(d - prev) > 1 ? 1.2 : 0) + R() * 1.4 + Math.abs(d - (above ? cf[b] + 5 : cf[b] - 5)) * 0.05, d]);
    }
    c.sort((a, b2) => a[0] - b2[0]);
    const pre = slot < prefixLeft;
    for (const [, d] of (pre ? [[0, cp[slot]]] : c)) {
      cp[slot] = d;
      if (check({ sp, cf, above, mode, cp, rh }).errors === 0 && noteDfs(b, pat, k + 1, slot + 1, done)) return true;
    }
    if (!pre) cp.length = slot;
    return false;
  }
  function bar(b, slot) {
    if (b === n - 1) {
      return noteDfs(b, [4], 0, slot, () => { const r = check({ sp, cf, above, mode, cp, rh }); return r.errors === 0; });
    }
    let order = fixed ? [o.rh[b]] : [0, 1, 2, 3, 4].map(p => [R() * (p === 0 ? 1.2 : 1) , p]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    for (const p of order) {
      rh[b] = p; rh.length = b + 1;
      if (noteDfs(b, PATTERNS[p], 0, slot, () => bar(b + 1, slot + PATTERNS[p].length))) return true;
    }
    rh.length = b;
    return false;
  }
  if (bar(0, 0)) return { cp: cp.slice(), rh: rh.slice() };
  return null;
}

function solve(o, opts = {}) {
  if (o.sp === 5) { const r = solve5(o, opts); return r ? r.cp : null; }
  const { sp, cf, above, mode } = o;
  const n = cf.length, total = slotCount(sp, n), sb = slotBar(sp, n);
  const R = rng(opts.seed || 1);
  const maxNodes = opts.maxNodes || 60000;
  const cp = (o.cp || []).slice(0, total);
  // find first empty
  let start = 0; while (start < total && cp[start] !== undefined && cp[start] !== null) start++;
  cp.length = start;
  let nodes = 0;
  function dfs(k) {
    if (++nodes > maxNodes) return false;
    if (k === total) { const r = check({ sp, cf, above, mode, cp }); return r.errors === 0; }
    const [lo, hi] = candidateRange(cf[sb[k].bar], above);
    const c = [];
    for (let d = lo; d <= hi; d++) {
      const prev = k ? cp[k - 1] : null;
      const sc = (prev === null ? Math.abs(d - (above ? cf[0] + 4 : cf[0])) * 0.1 : Math.abs(d - prev) > 1 ? 1.2 : 0) + R() * 1.4 + (Math.abs(d - (above ? cf[sb[k].bar] + 5 : cf[sb[k].bar] - 5)) * 0.05);
      c.push([sc, d]);
    }
    c.sort((a, b) => a[0] - b[0]);
    for (const [, d] of c) {
      cp[k] = d;
      if (check({ sp, cf, above, mode, cp }).errors === 0 && dfs(k + 1)) return true;
    }
    cp.length = k;
    return false;
  }
  if (dfs(start)) return cp.slice();
  return null;
}
function solveBest(o, tries, seed0) {
  let best = null, bs = -1;
  for (let t = 0; t < tries; t++) {
    const s = solve(o, { seed: (seed0 || 1) * 977 + t * 131 + 7 });
    if (!s) continue;
    const r = check({ ...o, cp: s });
    const sc = r.style - 100 * r.errors;
    if (sc > bs) { bs = sc; best = s; }
  }
  return best;
}

const api = { PATTERNS, solve5, WH, MODES, RULES, NAMES, mod, semiNat, noteName, slotCount, eventTemplate, build, check, rng, genCF, cfProblems, FUX_D, placeCF, solve, solveBest, legalAt, slotBar, CONS, IMPERF, intervalNumber };
if (typeof module !== 'undefined') module.exports = api; else root.CP = api;
})(typeof self !== 'undefined' ? self : this);
