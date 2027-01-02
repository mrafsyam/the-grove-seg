// Engine, wind, horn and small cues, all synthesised.
export class Sound {
  constructor(on) { this.on = on; }
  start() {
    if (this.ctx) return this.ctx.resume();
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx; this.out = c.createGain(); this.out.gain.value = this.on ? 0.55 : 0; this.out.connect(c.destination);
    this.eng = c.createGain(); this.eng.gain.value = 0; const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; lp.connect(this.eng).connect(this.out);
    this.osc = [['sawtooth', 1, 0.5], ['square', 0.5, 0.35], ['triangle', 2.01, 0.22]].map(([type, k, v]) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = v; o.connect(g).connect(lp); o.start(); return [o, k]; });
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.buf = b; const n = c.createBufferSource(); n.buffer = b; n.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.4; this.wind = c.createGain(); this.wind.gain.value = 0; n.connect(f).connect(this.wind).connect(this.out); n.start();
  }
  set(on) { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05); }
  update(s, active, engine = true, deep = 1) {
    if (!this.ctx) return; const t = this.ctx.currentTime, v = Math.abs(s.v); if (!active) this.fall(0);
    // a CVT holds the revs up while the speed catches up
    const rpm = 1500 + s.throttle * 4200 * Math.min(1, 0.45 + v / 9) + v * 75, hz = rpm / 60 * deep;
    for (const [o, k] of this.osc) o.frequency.setTargetAtTime(hz * k, t, 0.06);
    this.lp.frequency.setTargetAtTime(220 + rpm * 0.12 + s.throttle * 500, t, 0.08); this.eng.gain.setTargetAtTime(active && engine ? 0.13 + s.throttle * 0.16 : 0, t, 0.08); this.wind.gain.setTargetAtTime(active ? engine ? Math.min(0.22, v * v * 0.00022) : Math.min(0.1, v * 0.016) : 0, t, 0.15);
  }
  fall(vol) { // water that falls into a pool; vol 0 to 1
    if (!this.ctx) return; if (!this.splash) { if (vol < 0.01) return; const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = this.buf; n.loop = true; n.playbackRate.value = 0.8; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.5; this.splash = c.createGain(); this.splash.gain.value = 0; n.connect(f).connect(this.splash).connect(this.out); n.start(); }
    this.splash.gain.setTargetAtTime(vol * 0.14, this.ctx.currentTime, 0.2);
  }
  tone(freqs, len, type = 'square', vol = 0.12) { if (!this.ctx) return; const c = this.ctx, g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.setTargetAtTime(0, c.currentTime + len, 0.03); g.connect(this.out); for (const f of freqs) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); o.start(); o.stop(c.currentTime + len + 0.2); } }
  // A short friendly voice. Reads the words if the device has its own Malay or Indonesian voice, otherwise hums their rhythm.
  voice(text, pitch = 1, vol = 1) {
    if (!this.ctx || !this.on || !/[a-z]/i.test(text)) return; const S = globalThis.speechSynthesis, own = S?.getVoices().find(v => v.localService && /^(ms|id)\b/i.test(v.lang));
    if (own) { const u = new SpeechSynthesisUtterance(text); u.voice = own; u.lang = own.lang; u.pitch = pitch; u.volume = vol * 0.9; u.rate = 1.05; if (!S.speaking) S.speak(u); return; }
    const c = this.ctx, beats = Math.min(6, (text.match(/[aeiou]+/gi) ?? [1]).length), g = c.createGain(), o = c.createOscillator(), t0 = c.currentTime + 0.02; g.gain.value = 0; o.type = 'sawtooth'; for (const [f, q, a] of [[620, 5, 1], [1250, 7, 0.55], [2600, 8, 0.2]]) { const b = c.createBiquadFilter(), m = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * (0.9 + pitch * 0.12); b.Q.value = q; m.gain.value = a; o.connect(b).connect(m).connect(g); }
    for (let i = 0; i < beats; i++) { const t = t0 + i * 0.15, hz = 165 * pitch * (1 + 0.12 * Math.sin(i * 2.1) + (i === beats - 1 ? 0.14 : 0)); o.frequency.setValueAtTime(hz * 0.94, t); o.frequency.linearRampToValueAtTime(hz * 1.05, t + 0.1); g.gain.setTargetAtTime(0.5 * vol, t, 0.018); g.gain.setTargetAtTime(0, t + 0.09, 0.022); }
    g.connect(this.out); o.start(t0); o.stop(t0 + beats * 0.15 + 0.3);
  }
  // A recording: fetched once, then played. done(whether it was heard); what comes back stops it
  clip(url, vol = 1, done = () => {}) {
    if (!this.ctx || !this.on) return null; const c = this.ctx; let src = null, over = false; const end = ok => { if (!over) { over = true; done(ok); } }, kept = this.clips ??= new Map(); if (kept.size > 24) kept.delete(kept.keys().next().value);
    if (!kept.has(url)) kept.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => c.decodeAudioData(b)));
    kept.get(url).then(b => { if (over) return; const g = c.createGain(); g.gain.value = vol * 1.5; src = c.createBufferSource(); src.buffer = b; src.connect(g).connect(this.out); src.onended = () => end(true); src.start(); }).catch(() => { kept.delete(url); end(false); });
    return { stop() { over = true; try { src?.stop(); } catch { /* it had not begun */ } } };
  }
  bell(vol) { if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime; for (const [k, v, l] of [[1, 1, 0.9], [2.01, 0.6, 0.6], [2.76, 0.45, 0.4], [5.4, 0.25, 0.15]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880 * k; g.gain.setValueAtTime(0.3 * vol * v, t); g.gain.setTargetAtTime(0, t + 0.01, l); o.connect(g).connect(this.out); o.start(t); o.stop(t + 4); } } // small, of brass
  gust() { if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.buf; n.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(700, t + 1.6); f.frequency.linearRampToValueAtTime(240, t + 4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + 1.4); g.gain.linearRampToValueAtTime(0, t + 4); n.connect(f).connect(g).connect(this.out); n.start(); n.stop(t + 4.1); } // cold wind across the park
  // One call of an animal: a tone that glides through `notes` [seconds, Hz], shaped by a mouth that opens and closes
  call(notes, { vol, rasp = 0, low = 700, high = 1500 }) {
    if (!this.ctx || !this.on || vol < 0.01) return; const c = this.ctx, t0 = c.currentTime + 0.02, len = notes.at(-1)[0], o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 2.2; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + len * 0.15); g.gain.setValueAtTime(vol, t0 + len * 0.6); g.gain.linearRampToValueAtTime(0, t0 + len);
    notes.forEach(([t, hz], i) => i ? o.frequency.linearRampToValueAtTime(hz, t0 + t) : o.frequency.setValueAtTime(hz, t0)); f.frequency.setValueAtTime(low, t0); f.frequency.linearRampToValueAtTime(high, t0 + len * 0.4); f.frequency.linearRampToValueAtTime(low, t0 + len); o.connect(f).connect(g).connect(this.out);
    if (rasp) { const r = c.createOscillator(), k = c.createGain(); r.type = 'square'; r.frequency.value = 74; k.gain.value = rasp; r.connect(k).connect(o.frequency); r.start(t0); r.stop(t0 + len); } o.start(t0); o.stop(t0 + len + 0.05);
  }
  caw(vol, pitch = 1) { const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) setTimeout(() => this.call([[0, 520 * pitch], [0.06, 590 * pitch], [0.26, 430 * pitch]], { vol, rasp: 150, low: 1100, high: 1700 }), i * 330); }
  meow(vol, pitch = 1) { this.call([[0, 480 * pitch], [0.14, 720 * pitch], [0.34, 690 * pitch], [0.62, 420 * pitch]], { vol, low: 800, high: 1900 }); }
  howl(vol, pitch = 1) { this.call([[0, 190 * pitch], [0.5, 390 * pitch], [1.1, 455 * pitch], [2.3, 430 * pitch], [3.1, 250 * pitch]], { vol: vol * 0.5, low: 480, high: 900 }); setTimeout(() => this.call([[0, 290 * pitch], [0.7, 580 * pitch], [1.8, 560 * pitch], [2.4, 330 * pitch]], { vol: vol * 0.12, low: 700, high: 1100 }), 260); }
  beep(vol) { for (const t of [0, 260]) setTimeout(() => this.tone([392, 494], 0.12, 'square', 0.1 * vol), t); }
  ball(kind, vol) { // a basketball on the ground, in the hands, on the ring or through the net
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, g = c.createGain(); g.connect(this.out); if (kind === 'net') { const n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = this.buf; f.type = 'highpass'; f.frequency.value = 2600; g.gain.setValueAtTime(0.16 * vol, t); g.gain.setTargetAtTime(0, t + 0.06, 0.07); n.connect(f).connect(g); n.start(); n.stop(t + 0.5); return; }
    const o = c.createOscillator(), [a, b, l] = { bounce: [150, 72, 0.05], pass: [210, 120, 0.025], rim: [430, 405, 0.13] }[kind]; o.type = kind === 'rim' ? 'triangle' : 'sine'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + 0.09); g.gain.setValueAtTime(0.5 * vol, t); g.gain.setTargetAtTime(0, t + 0.01, l); o.connect(g); o.start(); o.stop(t + 0.6);
  }
  horn(engine = true) { engine ? this.tone([420, 528], 0.28) : this.tone([2093, 2637], 0.05, 'triangle', 0.16); }
  zap() { // a shot: a bright tone that falls, with a hiss
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, g = c.createGain(), h = c.createGain(), n = c.createBufferSource(), f = c.createBiquadFilter(); g.gain.setValueAtTime(0.17, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); g.connect(this.out);
    for (const [type, a, b] of [['sawtooth', 1750, 190], ['square', 2400, 260]]) { const o = c.createOscillator(), k = c.createGain(); k.gain.value = type === 'square' ? 0.35 : 1; o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + 0.2); o.connect(k).connect(g); o.start(); o.stop(t + 0.26); }
    n.buffer = this.buf; f.type = 'highpass'; f.frequency.value = 2200; h.gain.setValueAtTime(0.12, t); h.gain.setTargetAtTime(0, t + 0.02, 0.03); n.connect(f).connect(h).connect(this.out); n.start(); n.stop(t + 0.3);
  }
  crackle(vol) { if (!this.ctx || !this.on || vol < 0.02) return; const c = this.ctx; for (let i = 0; i < 7; i++) { const t = c.currentTime + i * 0.055 + Math.random() * 0.03, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.setValueAtTime(120 + Math.random() * 1500, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12 * vol, t + 0.004); g.gain.setTargetAtTime(0, t + 0.012, 0.012); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.09); } }
  chime(done) { this.tone(done ? [523, 659, 784] : [784, 1047], done ? 0.7 : 0.14, 'triangle', 0.2); }
  thud(k) { if (!this.ctx) return; const c = this.ctx, n = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); n.buffer = this.buf; f.type = 'lowpass'; f.frequency.value = 260; g.gain.setValueAtTime(Math.min(1, k / 8), c.currentTime); g.gain.setTargetAtTime(0, c.currentTime + 0.05, 0.06); n.connect(f).connect(g).connect(this.out); n.start(); n.stop(c.currentTime + 0.4); }
}
