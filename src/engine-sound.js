// Procedural Web Audio engine roar modeled after a Honda K24 i-VTEC 4-cylinder with manual gear shifts.
const SR = 44100;
let ctx = null;
let master = null;
let motor = null;

function boot() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.82;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  master.connect(limiter).connect(ctx.destination);
  return ctx;
}

export function wake() {
  const c = boot();
  if (c?.state === 'suspended') c.resume().catch(() => {});
  return c;
}

export function sleep() {
  if (ctx?.state === 'running') ctx.suspend().catch(() => {});
}

const toBuffer = (data) => {
  const b = ctx.createBuffer(1, data.length, SR);
  b.copyToChannel(data, 0);
  return b;
};

const normalize = (d, peak = 0.9) => {
  let m = 0;
  for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(vAbs(d[i])));
  for (let i = 0; i < d.length; i++) d[i] *= peak / (m || 1);
  return d;
};
const vAbs = (v) => (v < 0 ? -v : v);

const stampInto = (d, at, len, fn) => {
  for (let i = 0; i < len; i++) d[(Math.floor(at) + i) % d.length] += fn(i / SR, i);
};

/** K24 4-cylinder firing loop: low DOHC rumble, punchy mid, and sharp high-cam VTEC harmonics. */
function k24Loop(rpm, cycles, mode) {
  const cyc = Math.round((SR * 120) / rpm);
  const d = new Float32Array(cyc * cycles);
  const bias = [1.0, 0.9, 1.07, 0.94];
  const base = mode === 'low' ? 60 : mode === 'mid' ? 98 : 132;
  const decay = mode === 'low' ? 25 : mode === 'mid' ? 54 : 74;

  for (let c = 0; c < cycles; c++) {
    for (let k = 0; k < 4; k++) {
      const amp = bias[k] * (0.92 + Math.random() * 0.16);
      const at = c * cyc + ((k + (Math.random() - 0.5) * 0.025) * cyc) / 4;
      stampInto(d, at, Math.floor(cyc * 0.44), (t) => {
        const e = Math.exp(-t * decay);
        const h1 = Math.sin(2 * Math.PI * base * t);
        const h2 = Math.sin(2 * Math.PI * base * 2.01 * t + 0.5);
        const h3 = Math.sin(2 * Math.PI * base * 3.03 * t + 1.1);
        const h4 = Math.sin(2 * Math.PI * base * 4.02 * t + 0.3);
        const intakeNoise = (Math.random() - 0.5) * (mode === 'vtec' ? 0.95 : 0.65) * Math.exp(-t * 85);
        if (mode === 'vtec') {
          return amp * e * (0.75 * h1 + 0.72 * h2 + 0.54 * h3 + 0.32 * h4 + intakeNoise);
        }
        return amp * e * (h1 + 0.56 * h2 + 0.28 * h3 + intakeNoise);
      });
    }
  }
  return normalize(d);
}

const smooth01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const engineSound = {
  start() {
    if (!wake()) return;
    if (!motor) {
      const mix = ctx.createGain();
      const shaper = ctx.createWaveShaper();
      shaper.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 2.6));

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';

      // Intake induction peak typical of Honda K24 VTEC crossover
      const intakePeak = ctx.createBiquadFilter();
      intakePeak.type = 'peaking';
      intakePeak.frequency.value = 1450;
      intakePeak.Q.value = 1.4;
      intakePeak.gain.value = 0;

      const out = ctx.createGain();
      out.gain.value = 0;
      mix.connect(shaper).connect(intakePeak).connect(lowpass).connect(out).connect(master);

      const layer = (rpm, n, mode) => {
        const src = ctx.createBufferSource();
        src.buffer = toBuffer(k24Loop(rpm, n, mode));
        src.loop = true;
        const gain = ctx.createGain();
        src.connect(gain).connect(mix);
        src.start();
        return { src, gain, rpm };
      };

      motor = {
        low: layer(850, 10, 'low'),
        mid: layer(3200, 22, 'mid'),
        vtec: layer(5600, 28, 'vtec'),
        lowpass,
        intakePeak,
        out,
      };
    }
  },
  update(rpm, throttle, level) {
    if (!motor || !ctx) return;
    const t = ctx.currentTime;
    const midMix = smooth01(1300, 3200, rpm);
    const vtecMix = smooth01(4950, 5600, rpm); // K24 i-VTEC cam crossover around 5200 RPM

    for (const l of [motor.low, motor.mid, motor.vtec]) {
      l.src.playbackRate.setTargetAtTime(Math.max(0.4, rpm / l.rpm), t, 0.018);
    }

    const lowGain = Math.cos((midMix * Math.PI) / 2);
    const midGain = Math.sin((midMix * Math.PI) / 2) * (1 - vtecMix * 0.55);
    const vtecGain = vtecMix * 1.15;

    motor.low.gain.gain.setTargetAtTime(lowGain, t, 0.025);
    motor.mid.gain.gain.setTargetAtTime(midGain, t, 0.025);
    motor.vtec.gain.gain.setTargetAtTime(vtecGain, t, 0.025);

    motor.intakePeak.gain.setTargetAtTime(vtecMix * (4 + throttle * 5), t, 0.03);
    motor.lowpass.frequency.setTargetAtTime(420 + throttle * 3400 + rpm * 0.25 + vtecMix * 1600, t, 0.03);
    motor.out.gain.setTargetAtTime(level * (0.28 + throttle * 0.34 + vtecMix * 0.1), t, 0.05);
  },
};

function burst({ hz = 1200, q = 1.5, len = 0.06, gain = 0.5, tone = 0 }) {
  if (!ctx || ctx.state !== 'running') return;
  const n = Math.floor(SR * len);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const nVal = Math.random() * 2 - 1;
    const tVal = tone ? Math.sin((2 * Math.PI * tone * i) / SR) : 0;
    d[i] = (nVal * (tone ? 0.45 : 1) + tVal) * Math.exp((-7 * i) / n);
  }
  const src = ctx.createBufferSource();
  src.buffer = toBuffer(d);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = hz;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(master);
  src.start();
}

/** Mechanical manual shifter sound that varies by RPM, gear, and upshift/downshift direction. */
export function shiftSound({ rpm = 3000, gear = 2, dir = 1 } = {}) {
  if (!ctx || ctx.state !== 'running') return;
  const r = Math.min(1, Math.max(0, (rpm - 1200) / 6400));
  const vtec = smooth01(4950, 5650, rpm);
  const gOff = (gear - 1) * 55;

  if (dir >= 0) {
    // Upshift: higher RPM & higher gear produce sharper synchro snick + stronger exhaust lift-off bark
    const snickLo = 820 + r * 620 + gOff;
    const snickHi = 1320 + r * 780 + gOff;
    const bodyTone = 140 + r * 110 + gear * 10;
    const popGain = 0.45 + r * 0.95 + vtec * 0.35;
    const popHz = 210 + r * 360 + gOff * 0.5;

    burst({ hz: snickLo, q: 2.0 + r * 1.1, len: 0.032, gain: 0.5 + r * 0.25, tone: bodyTone });
    setTimeout(() => burst({ hz: popHz, q: 0.85, len: 0.065 + r * 0.03, gain: popGain }), 35);
    setTimeout(() => burst({ hz: snickHi, q: 2.3 + r * 1.2, len: 0.04, gain: 0.65 + r * 0.3, tone: bodyTone * 0.78 }), 60);
    if (vtec > 0.35) {
      setTimeout(() => burst({ hz: 380 + r * 280, q: 1.0, len: 0.055, gain: 0.65 * vtec }), 90);
    }
  } else {
    // Downshift: deeper synchro engagement + pitch-scaled rev-match intake/exhaust blip
    const clunkHz = 640 + r * 420 + gOff;
    const blipHz = 360 + r * 520 + gOff;
    const blipTone = 92 + r * 95 + gear * 8;

    burst({ hz: clunkHz, q: 1.8, len: 0.042, gain: 0.6 + r * 0.2, tone: 115 + r * 65 });
    setTimeout(() => burst({ hz: blipHz, q: 1.1, len: 0.095, gain: 0.65 + r * 0.4, tone: blipTone }), 65);
    setTimeout(() => burst({ hz: clunkHz * 1.38, q: 2.2, len: 0.038, gain: 0.55 + r * 0.25, tone: blipTone * 1.25 }), 125);
  }
}

export const pop = () => burst({ hz: 240 + Math.random() * 260, q: 0.8, len: 0.09, gain: 1.4 });

/** 1st press (ACC/ON): relay click, brief fuel-pump prime, and soft dash chime during needle sweep. */
export function ignitionOnSound() {
  if (!wake()) return;
  const now = ctx.currentTime;
  // Relay click
  burst({ hz: 1900, q: 3.0, len: 0.024, gain: 0.65, tone: 220 });
  // Fuel pump prime (0.55s soft whir)
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(290, now);
  osc.frequency.linearRampToValueAtTime(340, now + 0.55);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 380;
  f.Q.value = 2.5;
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.11, now + 0.08);
  g.gain.setValueAtTime(0.1, now + 0.42);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
  osc.connect(f).connect(g).connect(master);
  osc.start(now);
  osc.stop(now + 0.6);

  // Soft two-tone dash chime
  [880, 1174.66].forEach((freq, idx) => {
    const ch = ctx.createOscillator();
    const cg = ctx.createGain();
    ch.type = 'sine';
    ch.frequency.value = freq;
    const t0 = now + 0.06 + idx * 0.14;
    cg.gain.setValueAtTime(0.001, t0);
    cg.gain.linearRampToValueAtTime(0.08, t0 + 0.015);
    cg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
    ch.connect(cg).connect(master);
    ch.start(t0);
    ch.stop(t0 + 0.26);
  });
}

/** 2nd press (CRANK -> K24 FIRE UP): starter motor compression pulses then K24 startup roar. */
export function starterSound() {
  if (!wake()) return;
  engineSound.start();
  const len = 0.58;
  const n = Math.floor(SR * len);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    // ~7.2 Hz compression cranking pulses + starter gear whine
    const crankMod = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 7.2 * t - Math.PI / 2), 1.6);
    const whine = Math.sin(2 * Math.PI * (520 + 65 * crankMod) * t) * 0.22;
    const thump = Math.sin(2 * Math.PI * (95 + 35 * crankMod) * t) * 0.55;
    const grit = (Math.random() * 2 - 1) * 0.35;
    const env = Math.min(1, t / 0.04) * (t > len - 0.08 ? Math.max(0, (len - t) / 0.08) : 1);
    d[i] = (thump + whine + grit) * (0.25 + 0.75 * crankMod) * env;
  }
  const src = ctx.createBufferSource();
  src.buffer = toBuffer(normalize(d, 0.85));
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1100;
  const g = ctx.createGain();
  g.gain.value = 0.72;
  src.connect(f).connect(g).connect(master);
  src.start();
  burst({ hz: 1500, q: 2.2, len: 0.03, gain: 0.7, tone: 190 });
}

/** 3rd press (OFF): ignition relay off click. */
export function shutoffSound() {
  if (!ctx || ctx.state !== 'running') return;
  burst({ hz: 1350, q: 2.6, len: 0.025, gain: 0.55, tone: 160 });
}

/** Mechanical R-N-D selector gate clunk (+ subtle reverse chime when shifting to R). */
export function leverSound(mode) {
  if (!wake()) return;
  burst({ hz: mode === 'R' ? 780 : mode === 'D' ? 920 : 1080, q: 2.2, len: 0.036, gain: 0.65, tone: 150 });
  setTimeout(() => burst({ hz: 1380, q: 2.5, len: 0.032, gain: 0.55, tone: 120 }), 38);
  if (mode === 'R') {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 1046.5;
    g.gain.setValueAtTime(0.001, now + 0.04);
    g.gain.linearRampToValueAtTime(0.07, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g).connect(master);
    osc.start(now + 0.04);
    osc.stop(now + 0.26);
  }
}
