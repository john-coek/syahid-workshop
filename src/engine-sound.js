// Procedural Web Audio engine roar & exhaust pop synthesizer triggered by the throttle pedal.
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
  master.gain.value = 0.8;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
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
  for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
  for (let i = 0; i < d.length; i++) d[i] *= peak / (m || 1);
  return d;
};

const stampInto = (d, at, len, fn) => {
  for (let i = 0; i < len; i++) d[(Math.floor(at) + i) % d.length] += fn(i / SR, i);
};

function engineLoop(rpm, cycles) {
  const cyc = Math.round((SR * 120) / rpm);
  const d = new Float32Array(cyc * cycles);
  const bias = [1, 0.86, 1.08, 0.92];
  const base = rpm < 1500 ? 58 : 92;
  for (let c = 0; c < cycles; c++) {
    for (let k = 0; k < 4; k++) {
      const amp = bias[k] * (0.9 + Math.random() * 0.2);
      const at = c * cyc + ((k + (Math.random() - 0.5) * 0.03) * cyc) / 4;
      stampInto(d, at, Math.floor(cyc * 0.42), (t) => {
        const e = Math.exp(-t * (rpm < 1500 ? 26 : 62));
        return (
          amp *
          e *
          (Math.sin(2 * Math.PI * base * t) +
            0.55 * Math.sin(2 * Math.PI * base * 2.02 * t + 0.6) +
            0.3 * Math.sin(2 * Math.PI * base * 3.9 * t) +
            (Math.random() - 0.5) * 0.7 * Math.exp(-t * 90))
        );
      });
    }
  }
  return normalize(d);
}

export const engineSound = {
  start() {
    if (!wake()) return;
    if (!motor) {
      const mix = ctx.createGain();
      const shaper = ctx.createWaveShaper();
      shaper.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 2.4));
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const out = ctx.createGain();
      out.gain.value = 0;
      mix.connect(shaper).connect(filter).connect(out).connect(master);

      const layer = (rpm, n) => {
        const src = ctx.createBufferSource();
        src.buffer = toBuffer(engineLoop(rpm, n));
        src.loop = true;
        const gain = ctx.createGain();
        src.connect(gain).connect(mix);
        src.start();
        return { src, gain, rpm };
      };
      motor = { low: layer(850, 10), high: layer(3400, 24), filter, out };
    }
  },
  update(rpm, throttle, level) {
    if (!motor || !ctx) return;
    const t = ctx.currentTime;
    const x = Math.min(1, Math.max(0, (rpm - 1400) / 1800));
    for (const l of [motor.low, motor.high]) {
      l.src.playbackRate.setTargetAtTime(rpm / l.rpm, t, 0.02);
    }
    motor.low.gain.gain.setTargetAtTime(Math.cos((x * Math.PI) / 2), t, 0.03);
    motor.high.gain.gain.setTargetAtTime(Math.sin((x * Math.PI) / 2), t, 0.03);
    motor.filter.frequency.setTargetAtTime(420 + throttle * 3600 + rpm * 0.18, t, 0.04);
    motor.out.gain.setTargetAtTime(level * (0.3 + throttle * 0.28), t, 0.08);
  },
};

export function pop() {
  if (!ctx || ctx.state !== 'running') return;
  const len = 0.09;
  const n = Math.floor(SR * len);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-6 * i) / n);
  const src = ctx.createBufferSource();
  src.buffer = toBuffer(d);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 240 + Math.random() * 260;
  f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.value = 1.6;
  src.connect(f).connect(g).connect(master);
  src.start();
}
