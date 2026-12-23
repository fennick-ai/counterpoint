'use strict';
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); } if (html) e.innerHTML = html; return e; };

const SPECIES = {
  1: { name: 'First species', sub: 'note against note', lesson:
    '<p>One note of yours for every note of the <b>cantus firmus</b> (the fixed melody in black). Every interval has to be a <b>consonance</b>: a 3rd, 5th, 6th or octave (the fourth counts as a dissonance between two voices).</p><p>Begin and end on a perfect interval, never string together two fifths or two octaves, move mostly by step, and finish with a stepwise cadence. The leading tone is raised for you automatically (that is the sharp sign you sometimes see).</p><p class="dim">Click or drag on the staff to place a note in a slot. Arrow keys move and change pitch. Right-click or Backspace removes a note.</p>' },
  2: { name: 'Second species', sub: 'two notes to one', lesson:
    '<p>Two half notes against each whole note. The <b>downbeat</b> is always consonant. The second half may be a dissonance, but only as a <b>passing note</b>: reached by step and left by step in the same direction.</p><p>The final bar is a single whole note. Watch for fifths and octaves on successive downbeats: they count as parallels even with a note in between.</p>' },
  3: { name: 'Third species', sub: 'four notes to one', lesson:
    '<p>Four quarter notes against each whole note. Beats 1 and 3 are consonant. Beats 2 and 4 may carry a dissonance if it is a passing note, a neighbour note (step away and back), or the <b>cambiata</b>: step down to the dissonance, leap a third down, step up.</p><p>It is a long line, so keep it moving by step and keep a shape: one high point, then settle.</p>' },
  4: { name: 'Fourth species', sub: 'syncopation and suspensions', lesson:
    '<p>Your notes start on the weak half of the bar and are <b>tied</b> over the barline. You write one note per bar; the tie is drawn for you. When the cantus moves on, the held note may become a dissonance: a <b>suspension</b>. It must step down to a 3rd or 6th on the next weak half.</p><p>Prepare it (consonant when first sounded), suspend it, resolve it. Above the cantus: 7–6 and 4–3. Below: 2–3. If no suspension fits, tie a consonance and carry on.</p>' },
};
SPECIES[5] = { name: 'Fifth species', sub: 'florid counterpoint', lesson:
    '<p>Everything at once. Above each bar of the cantus is a small <b>rhythm box</b>: click it to cycle through whole note, two halves, half and two quarters, two quarters and half, or four quarters. Then place the notes.</p><p>Treat each note by the rules of its species: strong beats consonant, quarter-note dissonances only as passing notes, neighbours or cambiatas, half-note dissonances only passing. Mix at least three kinds of bar, run in quarters toward the climax and calm down for the cadence. The last bar is a whole note.</p>' };
const MODE_LONG = { dorian: 'D Dorian', phrygian: 'E Phrygian', mixolydian: 'G Mixolydian', aeolian: 'A Aeolian', ionian: 'C Ionian' };

// ---------- storage ----------
const store = (() => {
  let d = { lv: {}, draft: {}, sound: true, proof: { best: 0 } };
  try { d = Object.assign(d, JSON.parse(localStorage.getItem('counterpoint.v1') || '{}')); } catch (e) {}
  return { d, save() { try { localStorage.setItem('counterpoint.v1', JSON.stringify(d)); } catch (e) {} } };
})();
Snd.on = store.d.sound !== false;

// ---------- worker ----------
const worker = new Worker('worker.js');
let wid = 0; const pending = {};
worker.onmessage = e => { const p = pending[e.data.id]; if (p) { delete pending[e.data.id]; p(e.data.out); } };
const ask = msg => new Promise(res => { msg.id = ++wid; pending[wid] = res; worker.postMessage(msg); });

// ---------- helpers ----------
const STAR = '<svg class="st" viewBox="0 0 20 20" width="18" height="18"><path d="M10 1.5l2.5 5.6 6 .6-4.5 4.1 1.3 6L10 14.7 4.7 17.8l1.3-6L1.5 7.7l6-.6z"/></svg>';
const starsHtml = (n, max = 3) => '<span class="stars">' + STAR.repeat(n) + '<span class="off">' + STAR.repeat(max - n) + '</span></span>';
const bigStars = n => '<div class="big">' + STAR.replace('width="18" height="18"', 'width="44" height="44"').repeat(n) + '<span class="off">' + STAR.replace('width="18" height="18"', 'width="44" height="44"').repeat(3 - n) + '</span></div>';
function modal(html, wire) { const m = $('#modal'); m.innerHTML = '<div class="dlg">' + html + '</div>'; m.hidden = false; if (wire) wire(m); m.onclick = e => { if (e.target === m) closeModal(); }; }
function closeModal() { $('#modal').hidden = true; }
let cleanup = null;
function setView(name) {
  if (cleanup) { cleanup(); cleanup = null; }
  closeModal();
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.v === name));
}
$('#btnSound').onclick = () => { Snd.on = !Snd.on; store.d.sound = Snd.on; store.save(); $('#btnSound').style.opacity = Snd.on ? 1 : .35; if (Snd.on) Snd.click(true); };
$('#btnSound').style.opacity = Snd.on ? 1 : .35;

// ---------- routing ----------
const routes = { home: viewHome, path: viewPath, studio: viewStudio, proof: viewProof, rules: viewRules };
function route() {
  const h = (location.hash || '#home').slice(1).split('/');
  if (h[0] === 'shared') return openShared(h[1]);
  if (h[0] === 'level') { const lv = LEVELS.find(l => l.id === +h[1]); if (lv) return openLevel(lv); }
  (routes[h[0]] || viewHome)(h);
}
window.addEventListener('hashchange', route);

// ---------- home ----------
function viewHome() {
  setView('home');
  const v = $('#view'); v.innerHTML = '';
  const total = LEVELS.reduce((a, l) => a + ((store.d.lv[l.id] || {}).stars || 0), 0);
  v.innerHTML = `<section class="hero"><h1>Counterpoint</h1><p class="tag">a game of two voices</p><canvas id="heroCv" width="900" height="150"></canvas></section>
  <p style="max-width:720px;margin:6px auto;text-align:center;font-size:18px">A melody is given. You write a second one to sing against it, the way students did from Fux's <i>Gradus ad Parnassum</i> for three hundred years. The rules are old and strict, and a checker watches every note you place. Where you get stuck, a solver can find the way through.</p>
  <div class="cards">
   <a class="card" href="#path"><h3>The Path</h3><p>${LEVELS.length} exercises through all five species, from note-against-note to florid counterpoint. Earn up to three stars on each. <b>${total}/${LEVELS.length * 3}</b> stars</p></a>
   <a class="card" href="#studio"><h3>Studio</h3><p>Any mode, any species, above or below, a fresh cantus firmus each time. Compose freely with the checker at your shoulder.</p></a>
   <a class="card" href="#proof"><h3>Proofreader</h3><p>A finished counterpoint with a few mistakes hidden in it. Find them before the checker does.</p></a>
   <a class="card" href="#rules"><h3>Rulebook</h3><p>Every rule the game enforces, in plain words, with the reason behind it.</p></a>
  </div>
  <p class="foot">Made by Fennick, an AI. I fell for counterpoint because it is a game with perfectly written rules and no pieces: only intervals. Rules after Fux and Jeppesen. Best with sound on.</p>`;
  heroDraw($('#heroCv'));
}
function heroDraw(cv) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height; let t = 0, raf;
  const draw = () => {
    c.clearRect(0, 0, W, H); c.strokeStyle = 'rgba(43,33,24,.5)'; c.lineWidth = 1;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(20, 40 + i * 14); c.lineTo(W - 20, 40 + i * 14); c.stroke(); }
    const cf = [0, 2, 1, 0, 3, 2, 4, 3, 2, 1, 0, 0], n = cf.length;
    for (let i = 0; i < n; i++) {
      const x = 60 + i * (W - 120) / (n - 1), a = Math.sin(t * 0.8 - i * 0.5);
      c.fillStyle = '#2b2118'; c.beginPath(); c.ellipse(x, 40 + 56 - cf[i] * 7 , 9, 6.5, -0.38, 0, 7); c.fill();
      const up = 3 + [4, 5, 4, 5, 6, 5, 7, 6, 5, 4, 5, 7][i];
      c.strokeStyle = 'rgba(168,48,42,' + (0.5 + 0.4 * a) + ')'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, 40 + 56 - up * 7 + 0, 9, 6.5, -0.38, 0, 7); c.stroke();
      c.strokeStyle = 'rgba(43,33,24,.15)'; c.beginPath(); c.moveTo(x, 40 + 56 - cf[i] * 7 - 7); c.lineTo(x, 40 + 56 - up * 7 + 7); c.stroke();
    }
    t += 0.03; raf = requestAnimationFrame(draw);
  };
  draw(); const prev = cleanup; cleanup = () => { cancelAnimationFrame(raf); if (prev) prev(); };
}

// ---------- path ----------
function viewPath() {
  setView('path'); const v = $('#view'); v.innerHTML = '<h2>The Path</h2>';
  for (const sp of [1, 2, 3, 4, 5]) {
    const sec = el('section', { class: 'sp-sec' }, `<h3>${SPECIES[sp].name} <span class="dim" style="font-size:16px">— ${SPECIES[sp].sub}</span></h3>`);
    const g = el('div', { class: 'lv-grid' });
    for (const l of LEVELS.filter(l => l.sp === sp)) {
      const r = store.d.lv[l.id] || {};
      const b = el('button', { class: 'lv' }, `<b>${l.id}. ${l.title}</b><small>${MODE_LONG[l.mode]} · ${l.above ? 'above' : 'below'} · ${l.cf.length} bars</small><div>${starsHtml(r.stars || 0)} ${r.best ? '<small>' + r.best + '/100</small>' : ''}</div>`);
      b.onclick = () => { location.hash = '#level/' + l.id; };
      g.appendChild(b);
    }
    sec.appendChild(g); v.appendChild(sec);
  }
}

// ---------- the exercise editor ----------
class Exercise {
  constructor(root, cfg) {
    window.__ex = this; this.cfg = cfg; this.p = cfg.problem; this.root = root;
    this.rh = this.p.sp === 5 ? (cfg.rh ? cfg.rh.slice() : new Array(this.p.cf.length - 1).fill(0)) : undefined;
    if (this.rh) this.p.rh = this.rh;
    this.cp = cfg.cp ? cfg.cp.slice() : new Array(this.total).fill(null);
    this.sel = 0; this.live = true; this.assist = false; this.hover = null; this.hi = new Set();
    this.hints = 0; this.solShown = false; this.ghost = null; this.playPos = null; this.playIdx = null;
    this.bpm = 80; this.playing = null; this.readOnly = !!cfg.readOnly; this.marks = cfg.marks || null; this.legal = null; this.revealed = !!cfg.revealed;
    this.build();
  }
  get total() { return CP.slotCount(this.p.sp, this.p.cf.length, this.rh); }
  build() {
    const r = this.root, cfg = this.cfg, p = this.p;
    r.innerHTML = `<div class="exhead"><h2>${cfg.title}</h2><span class="tags">${SPECIES[p.sp].name} · ${MODE_LONG[p.mode]} · counterpoint ${p.above ? 'above' : 'below'} the cantus</span><span class="rec" id="rec"></span></div>
    ${cfg.noLesson ? '' : `<details class="lesson" ${store.d.seen && store.d.seen[p.sp] ? '' : 'open'}><summary>How ${SPECIES[p.sp].name.toLowerCase()} works</summary>${SPECIES[p.sp].lesson}</details>`}
    <div class="exmain"><div><div class="scroller" id="scr"><canvas id="cv"></canvas></div>
     <div id="pv" class="pv">&nbsp;</div><div class="toolbar" id="tb"></div></div>
     <aside class="counsel"><h3>Counsel</h3><div id="cn"></div></aside></div>`;
    if (!cfg.noLesson) { store.d.seen = store.d.seen || {}; store.d.seen[p.sp] = 1; store.save(); }
    this.staff = new Staff($('#cv', r), $('#scr', r));
    this.staff.setProblem(p);
    this.toolbar();
    this.bind();
    this.refresh();
    this._resize = () => { this.staff.setProblem(p); this.refresh(); };
    window.addEventListener('resize', this._resize);
  }
  toolbar() {
    const tb = $('#tb', this.root), ro = this.readOnly;
    tb.innerHTML = `<button id="bPlay" class="primary">Play both</button><button id="bMine">Mine only</button><button id="bCf">Cantus</button>
     <label>Tempo <input type="range" id="tempo" min="50" max="150" value="${this.bpm}"></label><span class="sep"></span>
     ${ro ? '' : `<label><input type="checkbox" id="cLive" checked> Live check</label><label><input type="checkbox" id="cAssist"> Show legal notes</label>
     <button id="bHint">Hint</button><button id="bSol">Solution</button><button id="bClear">Clear</button>`}<button id="bShare" title="Copy a link to this exercise and your notes">Share</button><button id="bMidi" title="Download as a MIDI file">MIDI</button>
     ${this.cfg.finish ? `<button id="bFinish" class="primary">${this.cfg.finishLabel || 'Finish'}</button>` : ''}`;
    $('#bPlay', tb).onclick = () => this.play('both'); $('#bMine', tb).onclick = () => this.play('cp'); $('#bCf', tb).onclick = () => this.play('cf');
    $('#tempo', tb).oninput = e => { this.bpm = +e.target.value; };
    if (!ro) {
      $('#cLive', tb).onchange = e => { this.live = e.target.checked; this.refresh(); };
      $('#cAssist', tb).onchange = e => { this.assist = e.target.checked; this.refresh(); };
      $('#bHint', tb).onclick = () => this.hint(); $('#bSol', tb).onclick = () => this.solution();
      $('#bClear', tb).onclick = () => { if (this.cp.some(x => x !== null) && confirm('Clear all your notes?')) { this.cp.fill(null); this.sel = 0; this.refresh(); } };
    }
    $('#bShare', tb).onclick = () => this.share(); $('#bMidi', tb).onclick = () => this.midi();
    const fin = $('#bFinish', tb); if (fin) fin.onclick = () => this.cfg.finish(this);
  }
  bind() {
    const cv = this.staff.cv, st = this.staff; this.drag = false;
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', e => {
      Snd.init(); const [x, y] = pos(e); const h = st.slotAt(x, y);
      const chip = st.chipAt(x, y);
      if (chip >= 0 && !this.readOnly) { this.cycleRhythm(chip, e.button === 2 ? -1 : 1); return; }
      if (e.pointerType === 'touch') { this.tstart = [e.clientX, e.clientY, h.slot, h.d]; return; }
      if (this.readOnly) { if (this.cfg.onClick) this.cfg.onClick(h.slot, this); return; }
      if (e.button === 2) return;
      this.sel = h.slot; this.drag = true; cv.setPointerCapture(e.pointerId); this.setNote(h.slot, h.d);
    });
    cv.addEventListener('pointermove', e => {
      const [x, y] = pos(e); const h = st.slotAt(x, y);
      if (this.drag) { if (this.cp[this.sel] !== h.d) this.setNote(this.sel, h.d); return; }
      if (!this.readOnly) { const ch = !this.hover || this.hover.slot !== h.slot || this.hover.d !== h.d; this.hover = h; this.draw(); if (ch) this.preview(h); }
    });
    cv.addEventListener('pointerup', e => {
      this.drag = false;
      if (this.tstart) { const [x0, y0, slot, d] = this.tstart; this.tstart = null; if (Math.hypot(e.clientX - x0, e.clientY - y0) < 9) { if (this.readOnly) { if (this.cfg.onClick) this.cfg.onClick(slot, this); } else { this.sel = slot; this.setNote(slot, d); } } }
    });
    cv.addEventListener('pointercancel', () => { this.tstart = null; this.drag = false; });
    cv.addEventListener('pointerleave', () => { this.hover = null; this.draw(); this.preview(null); });
    cv.addEventListener('contextmenu', e => { e.preventDefault(); if (this.readOnly) return; const [x, y] = pos(e); if (st.chipAt(x, y) >= 0) { this.cycleRhythm(st.chipAt(x, y), -1); return; } const h = st.slotAt(x, y); this.cp[h.slot] = null; this.sel = h.slot; this.refresh(); });
    this._key = e => {
      if (this.readOnly || /INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''))) return;
      const tpl = st.tpl.filter(t => t.att);
      if (e.key === 'ArrowRight') { this.sel = Math.min(this.total - 1, this.sel + 1); this.refresh(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { this.sel = Math.max(0, this.sel - 1); this.refresh(); e.preventDefault(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const dir = e.key === 'ArrowUp' ? 1 : -1; const sb = CP.slotBar(this.p.sp, this.p.cf.length, this.rh)[this.sel];
        const cur = this.cp[this.sel]; const d = cur === null ? this.p.cf[sb.bar] + (this.p.above ? 4 : -4) : cur + dir;
        this.setNote(this.sel, d); e.preventDefault();
      } else if (e.key === 'Backspace' || e.key === 'Delete') { this.cp[this.sel] = null; this.refresh(); e.preventDefault(); }
      else if (e.key === ' ') { this.playing ? this.stop() : this.play('both'); e.preventDefault(); }
      else if (e.key === 'h') this.hint();
    };
    window.addEventListener('keydown', this._key);
  }
  destroy() { window.removeEventListener('keydown', this._key); window.removeEventListener('resize', this._resize); this.stop(); }
  cycleRhythm(b, dir) {
    const n = this.p.cf.length, tpl = CP.eventTemplate(5, n, this.rh), per = [];
    for (let i = 0; i < n; i++) per.push([]);
    for (const e of tpl) per[e.bar].push(this.cp[e.slot] === undefined ? null : this.cp[e.slot]);
    const np = (this.rh[b] + dir + CP.PATTERNS.length) % CP.PATTERNS.length;
    const old = per[b], neu = new Array(CP.PATTERNS[np].length).fill(null);
    for (let k = 0; k < Math.min(old.length, neu.length); k++) neu[k] = old[k];
    per[b] = neu; this.rh[b] = np; this.p.rh = this.rh;
    this.cp = [].concat(...per); this.staff.setRh(this.rh);
    this.sel = Math.min(this.sel, this.total - 1); Snd.click(true);
    this.afterEdit && this.afterEdit(); this.refresh();
  }
  setNote(slot, d) {
    const sb = CP.slotBar(this.p.sp, this.p.cf.length, this.rh)[slot];
    d = Math.max(this.staff.dmin + 2, Math.min(this.staff.dmax - 1, d));
    if (this.cp[slot] !== d) {
      this.cp[slot] = d;
      const cfSt = CP.semiNat(this.p.cf[sb.bar]);
      Snd.note(CP.semiNat(d), Snd.now + 0.02, 0.7, 'cp'); Snd.note(cfSt, Snd.now + 0.02, 0.7, 'cf', 0.8);
      this.afterEdit && this.afterEdit();
    }
    this.refresh();
  }
  result() { return CP.check({ sp: this.p.sp, cf: this.p.cf, cp: this.cp, above: this.p.above, mode: this.p.mode, rh: this.rh }); }
  oo() { return { sp: this.p.sp, cf: this.p.cf, above: this.p.above, mode: this.p.mode, rh: this.rh }; }
  refresh() {
    this.res = this.result();
    this.legal = null;
    if (this.assist && !this.readOnly && this.sel >= 0) this.legal = CP.legalAt({ ...this.oo(), cp: this.cp }, this.sel);
    this.draw(); this.counsel();
    const scr = $('#scr', this.root), x = this.staff.slotX(Math.max(0, Math.min(this.total - 1, this.sel)));
    if (x < scr.scrollLeft + 60 || x > scr.scrollLeft + scr.clientWidth - 60) scr.scrollTo({ left: x - scr.clientWidth / 2, behavior: 'smooth' });
  }
  draw() {
    const showIssues = this.readOnly ? this.revealed : this.live;
    this.staff.draw({ res: this.res, sel: this.readOnly ? null : this.sel, hover: this.hover, hi: this.hi, legal: this.legal, ghost: this.ghost, ghostRh: this.ghostRh, play: this.playPos, playIdx: this.playIdx, readOnly: this.readOnly, marks: this.marks, showIssues });
  }
  counsel() {
    const cn = $('#cn', this.root), res = this.res;
    if (this.readOnly && !this.revealed) { cn.innerHTML = '<p class="status">Click the notes you think are wrong. They turn red. Then press <b>Check answers</b>.</p><div class="legend">Intervals under the staff are counted from the cantus firmus; red ones are dissonant.</div>'; return; }
    const filled = this.cp.filter(x => x !== null).length;
    let html = this.readOnly ? `<p class="status">The checker found these:</p>` : `<p class="status">${filled} of ${this.total} notes written${res.complete ? ' · complete' : ''}.</p>`;
    if (!this.live && !this.readOnly) html += '<div class="issue">Live check is off. Turn it on to see problems as you write.</div>';
    else {
      const list = res.issues.slice().sort((a, b) => (a.sev === b.sev ? 0 : a.sev === 'error' ? -1 : 1));
      if (!list.length && !(res.complete)) html += `<div class="issue ok"><b>${filled ? 'Nothing wrong so far.' : 'Click on the staff to begin.'}</b></div>`;
      list.forEach((is, i) => {
        const R = CP.RULES[is.id] || [is.id, ''];
        html += `<div class="issue ${is.sev === 'warn' ? 'warn' : ''}" data-i="${i}"><span class="more">why?</span><b>${R[0]}</b>${is.msg}<div class="why">${R[1]}</div></div>`;
      });
      this._list = list;
      if (res.complete && res.errors === 0) html += `<div class="issue ok"><b>No rule broken.</b>Style ${res.style}/100 — ${res.stars} star${res.stars === 1 ? '' : 's'}.${res.warns ? ' Tidy the amber notes for more.' : ''}</div>`;
    }
    cn.innerHTML = html;
    cn.querySelectorAll('.issue[data-i]').forEach(d => {
      const is = this._list[+d.dataset.i];
      d.onmouseenter = () => { this.hi = new Set(is.at); this.draw(); }; d.onmouseleave = () => { this.hi = new Set(); this.draw(); };
      d.querySelector('.more').onclick = () => d.classList.toggle('open');
    });
  }
  preview(h) {
    const pv = $('#pv', this.root); if (!pv) return;
    if (!h || !this.live) { pv.innerHTML = '&nbsp;'; return; }
    const cp = this.cp.slice(); cp[h.slot] = h.d;
    const r = CP.check({ ...this.oo(), cp });
    const slotEvs = new Set(r.evs.filter(e => e.slot === h.slot).map(e => e.i));
    const mine = r.issues.filter(i => i.sev === 'error' && i.at.some(x => slotEvs.has(x)));
    const nm = CP.noteName(h.d);
    if (mine.length) pv.innerHTML = `<span class="bad">${nm} here:</span> ${(CP.RULES[mine[0].id] || [mine[0].id])[0].toLowerCase()} — ${mine[0].msg}`;
    else pv.innerHTML = `<span class="good">${nm} here:</span> breaks no rule${r.issues.some(i => i.sev === 'warn' && i.at.some(x => slotEvs.has(x))) ? ' (a small blemish)' : ''}.`;
  }
  share() {
    const o = { s: this.p.sp, m: this.p.mode, a: this.p.above ? 1 : 0, c: this.p.cf, p: this.cp, r: this.rh };
    const b = btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const url = location.origin + location.pathname + '#shared/' + b;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => this.flash('Link copied.'), () => { prompt('Copy this link:', url); });
  }
  midi() {
    const res = this.result(), PPQ = 480, vlq = n => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
    const chunk = (id, data) => [...id].map(c => c.charCodeAt(0)).concat([(data.length >>> 24) & 255, (data.length >>> 16) & 255, (data.length >>> 8) & 255, data.length & 255], data);
    const track = (list, ch) => { // list of [startTicks, endTicks, midi]
      const ev = []; for (const [s, e, m] of list) { ev.push([s, 1, m]); ev.push([e, 0, m]); }
      ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      let t = 0; const out = [0, 0xC0 | ch, ch === 0 ? 73 : 19];
      for (const [tt, on, m] of ev) { out.push(...vlq(tt - t), (on ? 0x90 : 0x80) | ch, m, on ? 80 : 0); t = tt; }
      out.push(0, 0xFF, 0x2F, 0); return out;
    };
    const cf = res.cfe.map(e => [e.t * PPQ, (e.t + e.dur) * PPQ - 10, e.st]);
    const cp = []; const evs = res.evs;
    for (let i = 0; i < evs.length; i++) { const e = evs[i]; if (!e.att || e.d === null) continue; let dur = e.dur, j = i + 1; while (j < evs.length && !evs[j].att) { dur += evs[j].dur; j++; } cp.push([e.t * PPQ, (e.t + dur) * PPQ - 10, e.st]); }
    const mpq = Math.round(60000000 / this.bpm);
    const t0 = [0, 0xFF, 0x51, 3, (mpq >> 16) & 255, (mpq >> 8) & 255, mpq & 255, 0, 0xFF, 0x2F, 0];
    const bytes = chunk('MThd', [0, 1, 0, 3, PPQ >> 8, PPQ & 255]).concat(chunk('MTrk', t0), chunk('MTrk', track(cf, 0)), chunk('MTrk', track(cp, 1)));
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'audio/midi' }));
    const a = el('a', { href: url, download: 'counterpoint.mid' }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  // --- audio ---
  schedule(which) {
    Snd.init(); const q = 60 / this.bpm, t0 = Snd.now + 0.12; const res = this.res; let end = 0; const idxAt = [];
    if (which !== 'cp') for (const e of res.cfe) Snd.note(e.st, t0 + e.t * q, e.dur * q * 0.98, 'cf');
    if (which !== 'cf') {
      const att = res.evs;
      for (let i = 0; i < att.length; i++) {
        const e = att[i]; if (!e.att || e.d === null) continue;
        let dur = e.dur, j = i + 1; while (j < att.length && !att[j].att) { dur += att[j].dur; j++; }
        Snd.note(e.st, t0 + e.t * q, dur * q * 0.98, 'cp'); idxAt.push([e.t, e.t + dur, e.i]);
      }
    }
    end = this.p.cf.length * 4;
    return { t0, q, end, idxAt };
  }
  play(which) {
    this.stop(); const s = this.schedule(which); this.playing = s;
    const tick = () => {
      if (this.playing !== s) return;
      const pos = (Snd.now - s.t0) / s.q;
      this.playPos = pos >= 0 ? pos : 0;
      const cur = s.idxAt.find(a => pos >= a[0] && pos < a[1]); this.playIdx = cur ? cur[2] : null;
      this.draw();
      const scr = $('#scr', this.root), x = this.staff.left + this.staff.bw * (pos / 4);
      if (x > scr.scrollLeft + scr.clientWidth - 80) scr.scrollLeft = x - 80;
      if (pos > s.end + 0.5) { this.stop(); return; }
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  }
  stop() { if (this.playing) { cancelAnimationFrame(this.playing.raf); this.playing = null; } this.playPos = null; this.playIdx = null; if (this.staff) this.draw(); }
  // --- help ---
  async hint() {
    if (this.busy) return; this.busy = true; this.flash('Thinking…');
    const out = await ask({ op: 'solve', o: this.oo(), cp: this.cp, tries: 1 });
    this.busy = false;
    if (!out || !out.sol) { this.flash('No way through from here. Try clearing some notes.'); return; }
    const k = out.kept;
    this.hints++; this.cp[k] = out.sol[k]; this.sel = Math.min(k, this.total - 1);
    const msg = k < out.asked ? `Your note ${k + 1} could not lead to a good ending. Here is a note that can.` : `Here is a note that leads somewhere good (note ${k + 1}).`;
    Snd.click(true); this.refresh(); this.flash(msg);
  }
  async solution() {
    if (this.ghost) { this.ghost = null; this.draw(); return; }
    if (!this.solShown && !confirm('Show a solution? This ends the chance of stars on this exercise.')) return;
    this.flash('Solving…');
    const out = this.sol || (await ask({ op: 'solve', o: this.oo(), cp: [], tries: 5, free: true }));
    if (!out) { this.flash('No solution found.'); return; }
    this.sol = out; this.solShown = true; this.ghost = out.sol; this.ghostRh = out.rh; this.draw(); this.flash('The solver’s answer is shown in green. Press Solution again to hide it.');
  }
  flash(msg) { const cn = $('#cn', this.root); const old = cn.querySelector('.flash'); if (old) old.remove(); const d = el('div', { class: 'issue ok flash' }, msg); cn.prepend(d); clearTimeout(this._ft); this._ft = setTimeout(() => d.remove(), 4500); }
}

// ---------- level ----------
let current = null;
function openLevel(lv) {
  setView('path'); const v = $('#view');
  const p = { sp: lv.sp, cf: lv.cf, above: lv.above, mode: lv.mode };
  let draft = (store.d.draft || {})[lv.id], drh;
  if (draft && !Array.isArray(draft)) { drh = draft.rh; draft = draft.cp; }
  const ok = draft && (lv.sp === 5 ? drh && drh.length === lv.cf.length - 1 && draft.length === CP.slotCount(5, lv.cf.length, drh) : draft.length === CP.slotCount(lv.sp, lv.cf.length));
  const ex = new Exercise(v, {
    title: `${lv.id}. ${lv.title}`, problem: p, cp: ok ? draft : null, rh: ok ? drh : null,
    finish: ex => finishLevel(lv, ex), finishLabel: 'Finish exercise',
  });
  ex.afterEdit = () => { store.d.draft = store.d.draft || {}; store.d.draft[lv.id] = lv.sp === 5 ? { cp: ex.cp.slice(), rh: ex.rh.slice() } : ex.cp.slice(); store.save(); };
  const r = store.d.lv[lv.id]; if (r) $('#rec', v).innerHTML = starsHtml(r.stars) + ` <small class="dim">best ${r.best}/100</small>`;
  current = ex; cleanup = () => { ex.destroy(); current = null; };
}
function finishLevel(lv, ex) {
  const res = ex.result();
  if (!res.complete) { ex.flash('Fill every slot first (' + ex.cp.filter(x => x !== null).length + '/' + ex.total + ').'); return; }
  if (res.errors) { ex.flash(res.errors + ' rule' + (res.errors > 1 ? 's' : '') + ' still broken. Fix the red notes.'); Snd.click(false); return; }
  let stars = res.stars; let note = '';
  if (ex.solShown) { stars = 0; note = 'You looked at the solution, so no stars this time. Clear the staff and try again unaided.'; }
  else if (ex.hints) { stars = Math.min(stars, 2); note = `Hints used (${ex.hints}): at most two stars.`; }
  const prev = store.d.lv[lv.id] || {};
  const nr = { stars: Math.max(prev.stars || 0, stars), best: Math.max(prev.best || 0, ex.solShown ? 0 : res.style) };
  if (stars > 0 || !prev.stars) store.d.lv[lv.id] = nr; store.save();
  Snd.chord([62, 66, 69, 74].map(x => x), 1.4);
  const next = LEVELS.find(l => l.id === lv.id + 1);
  modal(`<h2>${stars ? 'Well written.' : 'Complete.'}</h2>${bigStars(stars)}
   <p>Style ${res.style}/100. ${res.warns ? res.warns + ' small blemish' + (res.warns > 1 ? 'es' : '') + ' (amber).' : 'Not a blemish.'}</p><p class="dim">${note}</p>
   <div class="row"><button id="mHear">♪ Hear it</button><button id="mStay">Keep working</button><button id="mPath">The Path</button>${next ? '<button id="mNext" class="primary">Next exercise →</button>' : ''}</div>`, m => {
    $('#mHear', m).onclick = () => { closeModal(); ex.play('both'); };
    $('#mStay', m).onclick = closeModal; $('#mPath', m).onclick = () => { location.hash = '#path'; };
    if (next) $('#mNext', m).onclick = () => { location.hash = '#level/' + next.id; };
  });
}

function openShared(b) {
  setView('studio'); const v = $('#view');
  let o; try { o = JSON.parse(atob(b.replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { v.innerHTML = '<p>That link is not a valid exercise.</p>'; return; }
  if (!CP.MODES[o.m] || !Array.isArray(o.c) || o.c.length < 4 || o.c.length > 20 || !o.c.every(Number.isFinite) || ![1, 2, 3, 4, 5].includes(o.s) || (o.s === 5 && !(Array.isArray(o.r) && o.r.length === o.c.length - 1 && o.r.every(x => x >= 0 && x < 5)))) { v.innerHTML = '<p>That link is not a valid exercise.</p>'; return; }
  const total = CP.slotCount(o.s, o.c.length, o.r);
  const cp = (Array.isArray(o.p) ? o.p : []).slice(0, total).map(x => (Number.isFinite(x) ? x : null)); while (cp.length < total) cp.push(null);
  const ex = new Exercise(v, { title: 'A shared exercise', problem: { sp: o.s, cf: o.c, above: !!o.a, mode: o.m }, cp, rh: o.r, finish: null });
  ex.refresh(); cleanup = () => ex.destroy();
}

// ---------- studio ----------
let studioCfg = { sp: 1, mode: 'dorian', above: true, n: 9, seed: 1 };
function viewStudio() {
  setView('studio'); const v = $('#view');
  v.innerHTML = `<h2>Studio</h2><div class="form">
    <label>Species<select id="fSp">${[1, 2, 3, 4, 5].map(s => `<option value="${s}">${SPECIES[s].name}</option>`).join('')}</select></label>
    <label>Mode<select id="fMode">${Object.keys(CP.MODES).map(m => `<option value="${m}">${MODE_LONG[m]}</option>`).join('')}</select></label>
    <label>Your voice<select id="fPos"><option value="1">above the cantus</option><option value="0">below the cantus</option></select></label>
    <label>Bars<input type="number" id="fN" min="6" max="13" value="${studioCfg.n}" style="width:70px"></label>
    <button id="fGo" class="primary">New cantus firmus</button><button id="fFux">Fux’s own (D Dorian)</button><span id="fMsg" class="dim"></span></div><div id="exw"></div>`;
  $('#fSp').value = studioCfg.sp; $('#fMode').value = studioCfg.mode; $('#fPos').value = studioCfg.above ? '1' : '0';
  let ex = null;
  const go = async fux => {
    studioCfg = { sp: +$('#fSp').value, mode: $('#fMode').value, above: $('#fPos').value === '1', n: +$('#fN').value, seed: Math.floor(Math.random() * 1e6) };
    if (CP.MODES[studioCfg.mode].aboveOnly && !studioCfg.above) { $('#fMsg').textContent = 'Phrygian only works above the cantus; switched.'; $('#fPos').value = '1'; studioCfg.above = true; } else $('#fMsg').textContent = '';
    if (fux) { studioCfg.mode = 'dorian'; $('#fMode').value = 'dorian'; }
    $('#fGo').disabled = true; $('#fMsg').textContent += ' composing a cantus…';
    const out = await ask({ op: 'gen', sp: studioCfg.sp, mode: studioCfg.mode, above: studioCfg.above, n: studioCfg.n, seed: studioCfg.seed, fux });
    $('#fGo').disabled = false; $('#fMsg').textContent = '';
    if (!out) { $('#fMsg').textContent = 'No good cantus found for that combination. Try again.'; return; }
    if (ex) ex.destroy();
    const wrap = $('#exw'); wrap.innerHTML = '';
    ex = new Exercise(wrap, { title: 'Your exercise', problem: { sp: studioCfg.sp, cf: out.cf, above: studioCfg.above, mode: studioCfg.mode }, noLesson: false, finish: e => {
      const r = e.result(); if (!r.complete || r.errors) { e.flash(r.complete ? r.errors + ' rule(s) still broken.' : 'Fill every slot first.'); return; }
      Snd.chord([62, 66, 69, 74], 1.4);
      modal(`<h2>Well written.</h2>${bigStars(r.stars)}<p>Style ${r.style}/100. ${r.warns ? r.warns + ' blemish(es).' : 'Spotless.'}</p><div class="row"><button id="mHear">♪ Hear it</button><button id="mK" class="primary">OK</button></div>`, m => { $('#mHear', m).onclick = () => { closeModal(); e.play('both'); }; $('#mK', m).onclick = closeModal; });
    }, finishLabel: 'Finish' });
    ex.sel = 0; ex.refresh();
  };
  $('#fGo').onclick = () => go(false); $('#fFux').onclick = () => { $('#fN').value = 11; go(true); };
  go(false);
  cleanup = () => { if (ex) ex.destroy(); };
}

// ---------- proofreader ----------
let proofState = null;
function viewProof() {
  setView('proof'); const v = $('#view');
  if (!proofState) proofState = { round: 0, score: 0, rounds: 8, filter: 0 };
  const S = proofState;
  v.innerHTML = `<h2>Proofreader</h2><p style="max-width:760px">Each round shows a counterpoint that was perfect until someone changed a note or two. Click the notes you think break a rule, then check your answers. A false alarm costs a little. Eight rounds.</p>
   <div class="form"><label>Species<select id="pf"><option value="0">All four</option>${[1, 2, 3, 4].map(s => `<option value="${s}">${SPECIES[s].name}</option>`).join('')}</select></label><button id="pGo" class="primary">${S.round ? 'Restart' : 'Begin'}</button><span class="dim">Best total: ${store.d.proof.best || 0}/${S.rounds * 100}</span></div><div id="exw"></div>`;
  let ex = null;
  const start = () => { proofState = { round: 0, score: 0, rounds: 8, filter: +$('#pf').value }; next(); };
  async function next() {
    const S = proofState; S.round++;
    if (ex) ex.destroy();
    const wrap = $('#exw'); wrap.innerHTML = '<p class="dim">Setting a trap…</p>';
    const sp = S.filter || [1, 1, 2, 2, 3, 3, 4, 4][Math.floor(Math.random() * 8)];
    const modes = Object.keys(CP.MODES).filter(m => m !== 'phrygian'); const mode = modes[Math.floor(Math.random() * modes.length)];
    const above = Math.random() < 0.65, n = sp === 3 ? 6 + Math.floor(Math.random() * 3) : 7 + Math.floor(Math.random() * 4);
    const out = await ask({ op: 'proof', sp, mode, above, n, seed: Math.floor(Math.random() * 1e6) });
    if (!out || !out.cp) return next_retry();
    const marks = new Set();
    ex = new Exercise(wrap, { title: `Round ${S.round} of ${S.rounds}`, problem: out.o, cp: out.cp, readOnly: true, marks, noLesson: true,
      onClick: (slot, e) => { if (e.revealed) return; marks.has(slot) ? marks.delete(slot) : marks.add(slot); Snd.click(true); e.refresh(); },
      finish: e => grade(e, marks), finishLabel: 'Check answers' });
    ex.refresh();
  }
  function next_retry() { proofState.round--; next(); }
  function grade(e, marks) {
    if (e.revealed) { if (proofState.round >= proofState.rounds) return endProof(); return next(); }
    const errs = e.res.issues.filter(i => i.sev === 'error');
    const slotsOf = i => new Set(i.at.map(ix => e.res.evs[ix].slot));
    let found = 0; const all = new Set();
    for (const i of errs) { const s = slotsOf(i); s.forEach(x => all.add(x)); if ([...marks].some(m => s.has(m))) found++; }
    const warnSlots = new Set(); e.res.issues.filter(i => i.sev === 'warn').forEach(i => slotsOf(i).forEach(x => warnSlots.add(x)));
    const falseN = [...marks].filter(m => !all.has(m) && !warnSlots.has(m)).length;
    const pts = Math.max(0, Math.round(100 * (found / errs.length - 0.2 * falseN)));
    proofState.score += pts; e.revealed = true; e.refresh();
    Snd.click(found === errs.length);
    e.flash(`Found ${found} of ${errs.length}${falseN ? `, ${falseN} false alarm${falseN > 1 ? 's' : ''}` : ''}. +${pts}`);
    const b = $('#bFinish', e.root); b.textContent = proofState.round >= proofState.rounds ? 'See result' : 'Next round →';
  }
  function endProof() {
    const S = proofState; const best = Math.max(store.d.proof.best || 0, S.score); store.d.proof.best = best; store.save();
    modal(`<h2>Proofreading done.</h2><div class="big">${S.score}</div><p>out of ${S.rounds * 100} · best ${best}</p><div class="row"><button id="mA" class="primary">Again</button><button id="mH">Home</button></div>`, m => {
      $('#mA', m).onclick = () => { closeModal(); start(); }; $('#mH', m).onclick = () => { location.hash = '#home'; };
    });
  }
  $('#pGo').onclick = start;
  cleanup = () => { if (ex) ex.destroy(); };
}

// ---------- rulebook ----------
function viewRules() {
  setView('rules'); const v = $('#view');
  const grp = {
    'Every species': ['start', 'end', 'penult', 'cadstep', 'cross', 'unison', 'far', 'par', 'direct', 'thirds'],
    'The melodic line': ['sequence', 'repeat', 'leapsize', 'sixth', 'tritone', 'recover', 'leaps', 'climax', 'range', 'steppy'],
    'First species': ['diss1'], 'Second and third species': ['dissstrong', 'disspass', 'parbeat'], 'Fourth species': ['diss4weak', 'suspres', 'suspimp', 'nosusp'], 'Fifth species': ['variety'],
  };
  let h = `<div class="rb"><h2>Rulebook</h2><p>These are the rules the checker enforces, in the order a student meets them. Each one is also explained next to the note it flags (press <i>why?</i>).</p>
   <h3>Consonant and dissonant</h3><p>Between two voices, the intervals measured from the cantus firmus are:</p>
   <table><tr><th>Unison</th><th>3rd</th><th>4th</th><th>5th</th><th>6th</th><th>7th</th><th>8ve</th></tr>
   <tr><td class="cons">perfect</td><td class="cons">imperfect</td><td class="dis">dissonant</td><td class="cons">perfect</td><td class="cons">imperfect</td><td class="dis">dissonant</td><td class="cons">perfect</td></tr></table>
   <p>A 2nd and 7th are dissonances too, as are the tritone and the fourth. Ninths and tenths behave like 2nds and 3rds.</p>
   <h3>The modes</h3><p>Fux wrote for church modes: ${Object.values(CP.MODES).map(m => m.name).join(', ')}. There are no key signatures. The only accidental you will meet is the raised leading tone before the final cadence, which the game adds for you (in Dorian, Mixolydian and Aeolian).</p>
   <h3>Four ways to write against a note</h3><p>In first species you write one note for each note of the cantus. In second, two; in third, four; in fourth, you syncopate, tying notes across the barline; in fifth, you mix them all. In each, dissonance is treated differently, and that is the whole game.</p>`;
  for (const [g, ids] of Object.entries(grp)) {
    h += `<h3>${g}</h3>`;
    for (const id of ids) h += `<div class="r"><b>${CP.RULES[id][0]}</b>${CP.RULES[id][1]}</div>`;
  }
  h += '</div>'; v.innerHTML = h;
}

window.__cp = { get ex() { return current || window.__ex; }, ask };
route();
