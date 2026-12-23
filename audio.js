/* Tiny WebAudio chamber: two timbres, a soft room. */
const Snd = (() => {
  let ctx = null, master = null, verb = null, enabled = true;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    // synthetic room
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    verb = ctx.createConvolver(); verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.35;
    verb.connect(vg); vg.connect(master);
    return ctx;
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // kind 'cf': flute-ish; 'cp': reedy organ; 'tick': short pluck
  function note(midi, t0, dur, kind, vel = 1) {
    if (!ctx || !enabled) return;
    const f = hz(midi);
    const out = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = kind === 'cf' ? -0.3 : 0.3; out.connect(pan); pan.connect(master); pan.connect(verb); }
    else { out.connect(master); out.connect(verb); }
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = kind === 'cf' ? 1800 : 2600; lp.Q.value = 0.4;
    lp.connect(out);
    const parts = kind === 'cf'
      ? [[1, 'sine', 1], [2, 'sine', 0.35], [3, 'sine', 0.1]]
      : [[1, 'triangle', 0.9], [2, 'sawtooth', 0.16], [3, 'sine', 0.2], [4, 'sine', 0.07]];
    const peak = (kind === 'cf' ? 0.2 : 0.17) * vel;
    const a = 0.04, r = 0.18, end = t0 + dur;
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.linearRampToValueAtTime(peak, t0 + a);
    out.gain.setValueAtTime(peak * 0.88, Math.max(t0 + a, end - 0.05));
    out.gain.exponentialRampToValueAtTime(0.0001, end + r);
    for (const [m, type, g] of parts) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * m;
      const og = ctx.createGain(); og.gain.value = g;
      if (m === 1) { // slow vibrato
        const lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = 4.6 + Math.random() * 0.6; lg.gain.value = f * 0.0035;
        lfo.connect(lg); lg.connect(o.frequency); lfo.start(t0 + 0.2); lfo.stop(end + r + 0.05);
      }
      o.connect(og); og.connect(lp); o.start(t0); o.stop(end + r + 0.05);
    }
  }
  function click(ok) { // UI blip
    if (!init() || !enabled) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = ok ? 880 : 220;
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
  }
  function chord(midis, dur = 1.2) { // success flourish
    if (!init()) return;
    const t = ctx.currentTime + 0.02;
    midis.forEach((m, i) => note(m, t + i * 0.13, dur, i % 2 ? 'cp' : 'cf', 0.9));
  }
  return {
    init, note, click, chord,
    get now() { return ctx ? ctx.currentTime : 0; },
    get on() { return enabled; }, set on(v) { enabled = v; },
  };
})();
