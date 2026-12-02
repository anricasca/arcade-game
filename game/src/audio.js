// Nova Drift — WebAudio synth effects only. No sound files, no network.
// Each effect builds a tiny oscillator/noise envelope on demand.
let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(m) {
  muted = m;
}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freqA, freqB, dur, type, vol, when) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + (when || 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freqA, t0);
  if (freqB !== freqA) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur, vol, filterFreq, when) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + (when || 0);
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

export function playEvent(name) {
  if (muted) return;
  switch (name) {
    case 'shoot':
      tone(920, 240, 0.09, 'square', 0.05);
      break;
    case 'kill':
      noise(0.22, 0.16, 1400);
      tone(220, 50, 0.2, 'sawtooth', 0.08);
      break;
    case 'hit':
      noise(0.35, 0.25, 900);
      tone(160, 40, 0.35, 'sawtooth', 0.16);
      break;
    case 'shield':
      tone(520, 780, 0.16, 'sine', 0.12);
      break;
    case 'powerup':
      tone(660, 660, 0.08, 'sine', 0.1);
      tone(880, 880, 0.1, 'sine', 0.1, 0.08);
      tone(1320, 1320, 0.14, 'sine', 0.1, 0.16);
      break;
    case 'waveclear':
      tone(523, 523, 0.12, 'triangle', 0.12);
      tone(659, 659, 0.12, 'triangle', 0.12, 0.1);
      tone(784, 784, 0.2, 'triangle', 0.12, 0.2);
      break;
    case 'boss':
      tone(70, 38, 0.7, 'sawtooth', 0.2);
      noise(0.5, 0.14, 500);
      break;
    case 'bosskill':
      noise(0.8, 0.3, 1100);
      tone(180, 30, 0.7, 'sawtooth', 0.18);
      tone(523, 523, 0.15, 'triangle', 0.12, 0.2);
      tone(784, 784, 0.25, 'triangle', 0.12, 0.35);
      break;
    case 'gameover':
      tone(392, 392, 0.25, 'triangle', 0.12);
      tone(311, 311, 0.25, 'triangle', 0.12, 0.22);
      tone(233, 220, 0.6, 'triangle', 0.12, 0.44);
      break;
    case 'dash':
      noise(0.16, 0.1, 3200);
      break;
    case 'bomb':
      noise(0.6, 0.3, 700);
      tone(120, 28, 0.55, 'sine', 0.2);
      break;
    case 'eshoot':
      tone(340, 180, 0.1, 'sine', 0.04);
      break;
    case 'bossburst':
      tone(200, 90, 0.25, 'sawtooth', 0.07);
      break;
    case 'bossfan':
      tone(300, 140, 0.18, 'square', 0.05);
      break;
    case 'bosssummon':
      tone(140, 420, 0.3, 'sine', 0.08);
      break;
    default:
      break;
  }
}
