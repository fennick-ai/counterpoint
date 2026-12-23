/* Grand-staff renderer + hit testing. d = diatonic step, C4 = 0. */
class Staff {
  constructor(canvas, scroller) {
    this.cv = canvas; this.scroller = scroller; this.ctx = canvas.getContext('2d');
    this.hs = 7; this.dmax = 18; this.dmin = -16;
    this.top = 30; this.left = 74; this.right = 24; this.fig = 46;
    this.p = null;
  }
  setProblem(p) {
    this.p = p; const n = p.cf.length; this.top = p.sp === 5 ? 50 : 30;
    const mn = Math.min(...p.cf), mx = Math.max(...p.cf);
    this.dmax = Math.max(13, p.above ? mx + 12 : mx + 3); this.dmin = Math.min(-13, p.above ? mn - 3 : mn - 12);
    const minBw = { 1: 70, 2: 92, 3: 132, 4: 92, 5: 132 }[p.sp];
    const avail = (this.scroller ? this.scroller.clientWidth : 900) - this.left - this.right;
    this.bw = Math.max(minBw, Math.floor(avail / n));
    this.W = this.left + n * this.bw + this.right;
    this.H = this.top + (this.dmax - this.dmin) * this.hs + this.fig;
    const dpr = window.devicePixelRatio || 1; this.dpr = dpr;
    this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
    this.cv.style.width = this.W + 'px'; this.cv.style.height = this.H + 'px';
    this.tpl = CP.eventTemplate(p.sp, n, p.rh);
  }
  setRh(rh) { this.p.rh = rh; this.tpl = CP.eventTemplate(this.p.sp, this.p.cf.length, rh); }
  chipAt(px, py) {
    if (this.p.sp !== 5 || py > this.top - 4) return -1;
    const b = Math.floor((px - this.left) / this.bw);
    return b >= 0 && b < this.p.cf.length - 1 ? b : -1;
  }
  y(d) { return this.top + (this.dmax - d) * this.hs; }
  xOf(t, dur) { const bar = Math.floor(t / 4); return this.left + this.bw * (bar + ((t % 4) + dur / 2) / 4); }
  slotX(slot) { const e = this.tpl.find(e => e.slot === slot && e.att); return this.xOf(e.t, e.dur); }
  slotAt(px, py) { // → {slot, d}
    let best = -1, bd = 1e9;
    for (const e of this.tpl) { if (!e.att) continue; const x = this.xOf(e.t, e.dur), dx = Math.abs(px - x); if (dx < bd) { bd = dx; best = e.slot; } }
    const d = Math.round(this.dmax - (py - this.top) / this.hs);
    return { slot: best, d: Math.max(this.dmin, Math.min(this.dmax, d)), dx: bd };
  }
  draw(st) {
    const c = this.ctx, hs = this.hs, p = this.p;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const INK = '#2b2118', FAINT = 'rgba(43,33,24,.22)';
    const x0 = this.left - 14, x1 = this.W - this.right + 8;
    // selected column band
    if (st.sel !== null && st.sel !== undefined && st.sel >= 0) {
      const sx = this.slotX(st.sel);
      c.fillStyle = 'rgba(184,134,43,.13)';
      const half = Math.min(this.bw / 2, 34);
      c.fillRect(sx - half * 0.7, this.top - 8, half * 1.4, (this.dmax - this.dmin) * hs + 16);
    }
    // staves
    c.strokeStyle = INK; c.lineWidth = 1;
    for (const ds of [[2, 4, 6, 8, 10], [-10, -8, -6, -4, -2]]) for (const d of ds) { c.beginPath(); c.moveTo(x0, this.y(d)); c.lineTo(x1, this.y(d)); c.stroke(); }
    c.beginPath(); c.moveTo(x0, this.y(10)); c.lineTo(x0, this.y(-10)); c.stroke();
    // barlines
    const n = p.cf.length;
    for (let i = 1; i <= n; i++) {
      const x = this.left + i * this.bw;
      if (i < n) { for (const [a, b] of [[10, 2], [-2, -10]]) { c.beginPath(); c.moveTo(x, this.y(a)); c.lineTo(x, this.y(b)); c.stroke(); } }
      c.fillStyle = FAINT; c.font = '10px Georgia, serif'; c.textAlign = 'left';
      if (i <= n) c.fillText(String(i), this.left + (i - 1) * this.bw + 4, this.top - 12 + 0);
    }
    { const x = this.left + n * this.bw; c.lineWidth = 1; for (const [a, b] of [[10, 2], [-2, -10]]) { c.beginPath(); c.moveTo(x, this.y(a)); c.lineTo(x, this.y(b)); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(x + 4, this.y(a)); c.lineTo(x + 4, this.y(b)); c.stroke(); c.lineWidth = 1; } }
    this.clefs(c);
    // mode label

    if (p.sp === 5) {
      for (let b = 0; b < n - 1; b++) {
        const pat = CP.PATTERNS[(p.rh || [])[b] || 0], cx = this.left + b * this.bw + this.bw / 2, w = Math.min(this.bw - 16, 64), x0 = cx - w / 2, y0 = this.top - 40;
        c.fillStyle = 'rgba(184,134,43,.12)'; c.strokeStyle = 'rgba(184,134,43,.6)'; c.lineWidth = 1; c.beginPath(); c.roundRect ? c.roundRect(x0, y0, w, 22, 5) : c.rect(x0, y0, w, 22); c.fill(); c.stroke();
        let t = 0; c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 1.3;
        for (const dur of pat) {
          const x = x0 + 8 + (w - 16) * ((t + dur / 2) / 4);
          c.beginPath(); c.ellipse(x, y0 + 14, dur === 4 ? 5 : 3.6, dur === 4 ? 3.6 : 2.8, -0.35, 0, 7); if (dur >= 2) c.stroke(); else c.fill();
          if (dur < 4) { c.beginPath(); c.moveTo(x + (dur === 4 ? 5 : 3.4), y0 + 13); c.lineTo(x + (dur === 4 ? 5 : 3.4), y0 + 3); c.stroke(); }
          t += dur;
        }
      }
      c.fillStyle = 'rgba(43,33,24,.45)'; c.font = 'italic 11px Georgia, serif'; c.textAlign = 'right'; c.fillText('rhythm', this.left - 18, this.top - 24);
    }
    const res = st.res, evs = res.evs, S = res.S;
    // severity per event
    const sev = new Map();
    if (st.showIssues !== false) for (const is of res.issues) for (const i of is.at) { if (sev.get(i) !== 'error') sev.set(i, is.sev); }
    const hi = st.hi || new Set();
    // cantus
    for (let i = 0; i < n; i++) {
      const e = res.cfe[i];
      this.head(c, this.xOf(4 * i, 4), e.d, 4, '#2b2118', e.ficta ? true : false, false, 1);
    }
    // legal dots
    if (st.legal && st.sel >= 0) {
      const sx = this.slotX(st.sel);
      for (const d of st.legal) { c.fillStyle = 'rgba(60,110,71,.8)'; c.beginPath(); c.arc(sx + 19, this.y(d), 3.6, 0, 7); c.fill(); }
    }
    // solution ghost
    if (st.ghost) {
      const g = CP.build(p.sp, p.cf, st.ghost, p.above, p.mode, st.ghostRh || p.rh).evs;
      for (const e of g) if (e.att && e.d !== null) this.head(c, this.xOf(e.t, e.dur), e.d, e.dur, 'rgba(60,110,71,.55)', e.ficta, false, 1, true);
    }
    // counterpoint notes
    const stemUp = d => d < (d >= -1 ? 6 : -6);
    for (const e of evs) {
      if (e.d === null) {
        if (e.att && st.ghostSlots !== false) { // placeholder
          const sx = this.xOf(e.t, e.dur), cfd = p.cf[e.bar];
          c.fillStyle = 'rgba(43,33,24,.16)'; c.beginPath();
          c.arc(sx, this.y(cfd + (p.above ? 5 : -5)), 3, 0, 7); c.fill();
        }
        continue;
      }
      const s = sev.get(e.i);
      let col = st.playIdx === e.i ? '#2c6a8d' : s === 'error' ? '#b3261e' : s === 'warn' ? '#c07a10' : '#2b2118';
      if (st.marks && st.marks.has(e.slot)) col = '#b3261e';
      if (e.att) {
        const x = this.xOf(e.t, e.dur);
        this.head(c, x, e.d, e.dur, col, e.ficta, true, 1, false, hi.has(e.i) || (st.marks && st.marks.has(e.slot)));
        if (st.sel === e.slot) { c.strokeStyle = '#b8862b'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, this.y(e.d), hs * 1.9, hs * 1.6, 0, 0, 7); c.stroke(); }
      } else { // tied continuation
        const x = this.xOf(e.t, e.dur);
        const prev = evs[e.i - 1], px = this.xOf(prev.t, prev.dur);
        this.head(c, x, e.d, e.dur, col, false, true, 1, false, hi.has(e.i));
        this.tie(c, px, x, e.d, stemUp(e.d), col);
      }
    }
    // sp4 opening rest
    if (p.sp === 4) {
      const first = evs[0]; const dd = first.d !== null ? first.d : p.cf[0] + (p.above ? 5 : -5);
      const rd = dd % 2 === 0 ? dd : dd + 1; const rx = this.xOf(0, 2), ry = this.y(rd);
      c.fillStyle = INK; c.fillRect(rx - hs * 1.1, ry - hs * 1, hs * 2.2, hs * 1);
    }
    // figures
    c.textAlign = 'center'; c.font = '12px Georgia, serif';
    const fy = this.top + (this.dmax - this.dmin) * hs + 22;
    c.fillStyle = 'rgba(43,33,24,.35)'; c.font = 'italic 10px Georgia, serif'; c.textAlign = 'right';
    c.fillText('intervals', this.left - 20, fy);
    c.textAlign = 'center';
    if (st.figures !== false) for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (!s) continue;
      const x = this.xOf(s.e.t, s.e.dur);
      c.font = (s.e.att ? '' : 'italic ') + '12px Georgia, serif';
      c.fillStyle = s.v < 0 ? '#b3261e' : s.cons ? '#4a3d2e' : '#b3261e';
      c.fillText(s.v < 0 ? '×' : String(s.num), x, fy);
    }
    // hover ghost
    if (st.hover && st.hover.slot >= 0 && !st.readOnly) {
      const e = this.tpl.find(e => e.slot === st.hover.slot && e.att);
      this.head(c, this.xOf(e.t, e.dur), st.hover.d, e.dur, 'rgba(184,134,43,.8)', false, true, 1, true);
    }
    // playhead
    if (st.play !== null && st.play !== undefined) {
      const x = this.left + this.bw * (st.play / 4);
      c.strokeStyle = 'rgba(44,106,141,.8)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, this.top - 10); c.lineTo(x, this.top + (this.dmax - this.dmin) * hs + 4); c.stroke();
    }
  }
  head(c, x, d, dur, col, sharp, stem, _s, ghost, ring) {
    const hs = this.hs, y = this.y(d);
    // ledger lines
    c.strokeStyle = ghost ? col : '#2b2118'; c.lineWidth = 1;
    const led = [];
    if (d >= 12) for (let k = 12; k <= d; k += 2) led.push(k);
    if (d <= -12) for (let k = -12; k >= d; k -= 2) led.push(k);
    if (d >= -1 && d <= 1) led.push(0);
    if (d === 0 || d === 1 || d === -1) { /* middle C */ }
    for (const k of led) { c.beginPath(); c.moveTo(x - hs * 1.9, this.y(k)); c.lineTo(x + hs * 1.9, this.y(k)); c.stroke(); }
    if (ring) { c.strokeStyle = 'rgba(179,38,30,.45)'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, hs * 2.1, hs * 1.8, 0, 0, 7); c.stroke(); }
    c.save(); c.translate(x, y); c.rotate(-0.38);
    c.fillStyle = col; c.strokeStyle = col;
    if (dur >= 2) {
      c.lineWidth = dur >= 4 ? 2.2 : 2;
      c.beginPath(); c.ellipse(0, 0, hs * 1.35, hs * 0.98, 0, 0, 7); c.stroke();
      if (dur >= 4) { c.lineWidth = 1.6; c.save(); c.rotate(1.1); c.beginPath(); c.ellipse(0, 0, hs * 0.5, hs * 0.85, 0, 0, 7); c.stroke(); c.restore(); }
    } else { c.beginPath(); c.ellipse(0, 0, hs * 1.3, hs * 0.95, 0, 0, 7); c.fill(); }
    c.restore();
    if (stem && dur < 4) {
      const up = d < (d >= -1 ? 6 : -6);
      c.strokeStyle = col; c.lineWidth = 1.4; c.beginPath();
      if (up) { c.moveTo(x + hs * 1.25, y - 1); c.lineTo(x + hs * 1.25, y - hs * 7); }
      else { c.moveTo(x - hs * 1.25, y + 1); c.lineTo(x - hs * 1.25, y + hs * 7); }
      c.stroke();
    }
    if (sharp) { // ♯
      const sx = x - hs * 2.6; c.strokeStyle = col; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(sx - 1.6, y - hs * 1.6); c.lineTo(sx - 1.6, y + hs * 1.6); c.moveTo(sx + 1.6, y - hs * 1.8); c.lineTo(sx + 1.6, y + hs * 1.4); c.stroke();
      c.lineWidth = 1.9; c.beginPath(); c.moveTo(sx - 3.6, y - hs * 0.45); c.lineTo(sx + 3.6, y - hs * 0.95); c.moveTo(sx - 3.6, y + hs * 0.95); c.lineTo(sx + 3.6, y + hs * 0.45); c.stroke();
    }
  }
  tie(c, x1, x2, d, up, col) {
    const y = this.y(d) + (up ? this.hs * 1.5 : -this.hs * 1.5);
    c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath();
    c.moveTo(x1 + this.hs, y); c.quadraticCurveTo((x1 + x2) / 2, y + (up ? this.hs * 2.2 : -this.hs * 2.2), x2 - this.hs, y); c.stroke();
  }
  clefs(c) {
    const hs = this.hs, x = this.left - 44;
    c.strokeStyle = '#2b2118'; c.fillStyle = '#2b2118'; c.lineWidth = 2.2;
    // treble: stem from below the staff up through the G line, with the upper bowl and the lower loop
    const yG = this.y(4), yTop = this.y(12), yBot = this.y(-1);
    c.beginPath();
    c.moveTo(x + 12, yBot - 2);
    c.bezierCurveTo(x + 22, yBot - 2, x + 22, yBot - 26, x + 11, this.y(2) - 2);  // up the right
    c.bezierCurveTo(x - 4, this.y(6), x + 2, this.y(10), x + 13, yTop + 4);       // bowl around G? (up left)
    c.bezierCurveTo(x + 20, yTop - 6, x + 15, yTop - 10, x + 12, yTop - 4);
    c.bezierCurveTo(x + 9, this.y(10), x + 9, this.y(6), x + 11, this.y(2));
    c.stroke();
    c.beginPath(); c.moveTo(x + 11, this.y(2)); c.lineTo(x + 11, yBot + 6); c.bezierCurveTo(x + 11, yBot + 18, x + 1, yBot + 16, x + 3, yBot + 10); c.stroke();
    c.beginPath(); c.arc(x + 10, yBot + 12, 2.5, 0, 7); c.fill();
    // inner loop around the G line
    c.beginPath(); c.ellipse(x + 10.5, yG + 1, 7, 8, 0, 0, 7); c.stroke();
    // bass clef
    const yF = this.y(-4), bx = x + 2;
    c.beginPath(); c.arc(bx + 3, yF, 3.6, 0, 7); c.fill();
    c.lineWidth = 2.4; c.beginPath(); c.moveTo(bx - 1, yF - 1); c.bezierCurveTo(bx - 1, yF - 14, bx + 22, yF - 10, bx + 18, yF + 6);
    c.bezierCurveTo(bx + 16, yF + 16, bx + 6, yF + 24, bx - 3, yF + 30); c.stroke();
    c.beginPath(); c.arc(bx + 26, this.y(-3) + 1, 2, 0, 7); c.fill();
    c.beginPath(); c.arc(bx + 26, this.y(-5) - 1, 2, 0, 7); c.fill();
  }
}
