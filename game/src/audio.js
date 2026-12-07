// All sound is made live with Web Audio: the referee's whistle, kicks, the post, and a crowd
// bed that swells as the ball nears goal and roars at a goal. No sound files are loaded.

let ac = null; let crowdGain = null; let master = null; let muted = false;

export function startAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  ac = new Ctx();
  master = ac.createGain(); master.gain.value = 0.7; master.connect(ac.destination);
  // Crowd: looping brown noise through a band-pass, like a distant terrace.
  const len = ac.sampleRate * 2;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.5; }
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  const band = ac.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.6;
  crowdGain = ac.createGain(); crowdGain.gain.value = 0.05;
  src.connect(band); band.connect(crowdGain); crowdGain.connect(master);
  src.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.7;
  return muted;
}

export function setCrowdLevel(level) {
  if (!ac || !crowdGain) return;
  crowdGain.gain.setTargetAtTime(0.04 + level * 0.5, ac.currentTime, 0.25);
}

function tone(freq, dur, type = 'sine', vol = 0.2, slide = 0) {
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator(); const g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

function thud(vol = 0.35) {
  if (!ac) return;
  const t = ac.currentTime;
  const buf = ac.createBuffer(1, ac.sampleRate * 0.08, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const src = ac.createBufferSource(); src.buffer = buf;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(lp); lp.connect(g); g.connect(master); src.start(t);
  tone(110, 0.09, 'sine', vol * 0.6, -50);
}

export function whistle(long) {
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator(); const lfo = ac.createOscillator(); const lg = ac.createGain(); const g = ac.createGain();
  o.type = 'square'; o.frequency.value = 2650;
  lfo.frequency.value = 32; lg.gain.value = 90;
  lfo.connect(lg); lg.connect(o.frequency);
  const dur = long ? 1.1 : 0.35;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.03);
  g.gain.setValueAtTime(0.08, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2700; bp.Q.value = 4;
  o.connect(bp); bp.connect(g); g.connect(master);
  o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
}

function roar() {
  if (!ac || !crowdGain) return;
  const t = ac.currentTime;
  crowdGain.gain.cancelScheduledValues(t);
  crowdGain.gain.setTargetAtTime(0.9, t, 0.08);
  crowdGain.gain.setTargetAtTime(0.12, t + 2.2, 0.8);
  [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.08), i * 110));
}

// Plays the sound for each thing that happened this frame.
export function playEvents(events) {
  if (!ac) return;
  for (const e of events) {
    if (e.type === 'pass') thud(0.25);
    else if (e.type === 'shot') thud(0.5);
    else if (e.type === 'tackle') thud(e.won ? 0.3 : 0.15);
    else if (e.type === 'post') tone(880, 0.5, 'triangle', 0.25, -200);
    else if (e.type === 'save') thud(0.35);
    else if (e.type === 'whistle') whistle(e.long);
    else if (e.type === 'fulltime') setTimeout(() => { whistle(false); setTimeout(() => whistle(true), 450); }, 400);
    else if (e.type === 'goal') roar();
  }
}
