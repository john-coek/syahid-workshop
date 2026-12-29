// Hero controls: 2-step Push Start/Stop, tachometer (0..8 + 0..275 km/h), 6-speed manual shifts, K24 VTEC sound, and drag-to-rotate.
import { engineSound, ignitionOnSound, leverSound, pop, shiftSound, shutoffSound, sleep, starterSound } from './engine-sound.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  if (parent) parent.appendChild(n);
  return n;
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

const CX = 100;
const CY = 100;
const A0 = 200; // degrees (math convention) at 0 rpm
const A1 = -20; // degrees at 8000 rpm
const ang = (v) => ((A0 + (A1 - A0) * (v / 8)) * Math.PI) / 180;
const pt = (v, r) => [CX + Math.cos(ang(v)) * r, CY - Math.sin(ang(v)) * r];

export const IDLE_RPM = 850;
export const MAX_RPM = 7600;

// 6-speed manual gearbox ratios + final drive 4.760 (max 275 km/h at G6 redline)
const FINAL_DRIVE = 4.760;
const TOP_SPEED = 275;
const RATIOS = [
  { ratio: 3.267, rate: 0.85, shiftAt: 7150, downAt: 0 },
  { ratio: 2.040, rate: 0.65, shiftAt: 7220, downAt: 2820 },
  { ratio: 1.429, rate: 0.52, shiftAt: 7280, downAt: 2930 },
  { ratio: 1.073, rate: 0.42, shiftAt: 7340, downAt: 3040 },
  { ratio: 0.830, rate: 0.34, shiftAt: 7400, downAt: 3150 },
  { ratio: 0.647, rate: 0.085, shiftAt: 7600, downAt: 3260 },
];
const SPEED_CONST = (TOP_SPEED * RATIOS[5].ratio * FINAL_DRIVE) / 7.48;
const GEARS = RATIOS.map((g, i) => ({
  ...g,
  dropRatio: i < RATIOS.length - 1 ? RATIOS[i + 1].ratio / g.ratio : 1.0,
  kph: SPEED_CONST / (g.ratio * FINAL_DRIVE),
}));

export function initHero({ onFirstDrag } = {}) {
  const svg = document.getElementById('tach');
  const ignitionBtn = document.getElementById('ignition');
  const pedal = document.getElementById('pedal');
  const shifter = document.getElementById('shifter');
  const live = document.getElementById('rpm-live');
  const drag = document.getElementById('drag');
  const hint = document.getElementById('hint');

  const arcPath = (v0, v1, r) => {
    const [x0, y0] = pt(v0, r);
    const [x1, y1] = pt(v1, r);
    const large = Math.abs(ang(v0) - ang(v1)) > Math.PI ? 1 : 0;
    return `M${x0} ${y0}A${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
  };
  el('path', { class: 'arc', d: arcPath(0, 8, 80) }, svg);
  el('path', { class: 'red', d: arcPath(7, 8, 80) }, svg);
  for (let i = 0; i <= 16; i++) {
    const v = i / 2;
    const major = i % 2 === 0;
    const [x0, y0] = pt(v, major ? 68 : 72);
    const [x1, y1] = pt(v, 78);
    el('line', { class: 'tk' + (major ? '' : ' minor'), x1: x0, y1: y0, x2: x1, y2: y1 }, svg);
    if (major) {
      const [tx, ty] = pt(v, 56);
      const t = el('text', { x: tx, y: ty }, svg);
      t.textContent = v;
    }
  }
  const needle = el('line', { class: 'needle', x1: CX, y1: CY, x2: CX + 60, y2: CY }, svg);
  el('circle', { class: 'hub', cx: CX, cy: CY, r: 7 }, svg);
  const speedText = el('text', { class: 'speed', x: CX, y: 76 }, svg);
  const speedNum = el('tspan', { class: 'speed-val' }, speedText);
  speedNum.textContent = '0';
  const speedUnit = el('tspan', { class: 'speed-unit' }, speedText);
  speedUnit.textContent = ' km/jam';
  const gearText = el('text', { class: 'gear', x: CX, y: 120 }, svg);
  gearText.textContent = 'OFF';

  const state = {
    ignition: 'off', // 'off' -> 1st press 'acc' (sweep) -> 2nd press 'cranking' -> 'running' -> 3rd press 'off'
    mode: 'N', // 'R' (mundur), 'N' (netral), 'D' (maju)
    sweepT: 0,
    crankT: 0,
    rpm: 0,
    speed: 0,
    throttle: 0,
    down: false,
    gear: 1,
    shifting: 0,
    shiftDir: 0,
    shiftTargetRpm: 0,
    cut: 0,
    heat: 0,
    quiet: 10,
    pops: 0,
    dragYaw: 0,
    dragPitch: 0,
    vaz: 0,
    dragging: false,
    dragged: false,
  };
  let lastAnnounce = '';
  if (pedal) pedal.disabled = true;

  function setMode(nextMode) {
    if (!['R', 'N', 'D'].includes(nextMode) || state.mode === nextMode) return;
    state.mode = nextMode;
    state.gear = 1;
    state.shifting = 0;
    state.shiftDir = 0;
    if (shifter) {
      shifter.dataset.mode = nextMode;
      shifter.querySelectorAll?.('button[data-mode]').forEach((b) => {
        b.setAttribute('aria-checked', String(b.dataset.mode === nextMode));
      });
    }
    leverSound(nextMode);
    const label = nextMode === 'D' ? 'Transmisi Maju (D)' : nextMode === 'R' ? 'Transmisi Mundur (R)' : 'Transmisi Netral (N)';
    if (label !== lastAnnounce) {
      live.textContent = label;
      lastAnnounce = label;
    }
  }
  shifter?.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('button[data-mode]');
    if (btn) setMode(btn.dataset.mode);
  });

  function syncIgnitionUI(msg) {
    if (ignitionBtn) {
      ignitionBtn.dataset.state = state.ignition;
      ignitionBtn.setAttribute('aria-pressed', String(state.ignition === 'running' || state.ignition === 'cranking'));
    }
    if (pedal) pedal.disabled = state.ignition !== 'running';
    if (msg && msg !== lastAnnounce) {
      live.textContent = msg;
      lastAnnounce = msg;
    }
  }

  function pressIgnition() {
    if (state.ignition === 'off') {
      state.ignition = 'acc';
      state.sweepT = 0.95;
      ignitionOnSound();
      syncIgnitionUI('Kontak ON, tekan sekali lagi untuk menyalakan mesin');
    } else if (state.ignition === 'acc') {
      state.ignition = 'cranking';
      state.sweepT = 0;
      state.crankT = 0.92;
      state.gear = 1;
      state.quiet = 0;
      starterSound();
      syncIgnitionUI('Menyalakan mesin K24');
    } else {
      setDown(false);
      state.ignition = 'off';
      state.sweepT = 0;
      state.crankT = 0;
      state.shifting = 0;
      state.shiftDir = 0;
      state.gear = 1;
      shutoffSound();
      syncIgnitionUI('Mesin dimatikan');
    }
  }
  ignitionBtn?.addEventListener('click', pressIgnition);

  function setDown(v) {
    if (v && state.ignition !== 'running') return;
    if (state.down === v) return;
    state.down = v;
    pedal.classList.toggle('down', v);
    if (v) {
      state.quiet = 0;
      if (state.shiftDir < 0) state.shifting = 0;
      if (state.rpm < 1400) state.gear = 1;
      engineSound.start();
    } else {
      if (state.shiftDir > 0) state.shifting = 0;
      if (state.rpm > 4200 && state.ignition === 'running') state.pops = 4 + Math.floor(Math.random() * 4);
    }
    const msg = v ? 'Menekan pedal gas' : 'Melepas pedal gas';
    if (msg !== lastAnnounce) {
      live.textContent = msg;
      lastAnnounce = msg;
    }
  }
  pedal.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    pedal.setPointerCapture?.(e.pointerId);
    setDown(true);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => pedal.addEventListener(t, () => setDown(false)));
  pedal.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) setDown(true);
    }
  });
  pedal.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') setDown(false);
  });
  pedal.addEventListener('blur', () => setDown(false));
  pedal.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => setDown(false));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setDown(false);
      sleep();
    }
  });

  // drag to rotate with angular momentum (matching reference)
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;
  let moved = 0;
  drag.addEventListener('pointerdown', (e) => {
    state.dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = performance.now();
    moved = 0;
    drag.setPointerCapture?.(e.pointerId);
  });
  drag.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    const now = performance.now();
    moved += Math.abs(dx) + Math.abs(dy);
    state.dragYaw += dx * 0.0075;
    if (e.pointerType === 'mouse') {
      state.dragPitch = clamp(state.dragPitch - dy * 0.005, -0.7, 0.9);
    }
    state.vaz = clamp((dx * 0.0075) / Math.max(0.008, (now - lastT) / 1000), -7, 7);
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = now;
    if (!state.dragged && moved > 40) {
      state.dragged = true;
      hint.classList.add('gone');
      onFirstDrag?.();
    }
  });
  const end = () => {
    if (!state.dragging) return;
    if (performance.now() - lastT > 90) state.vaz = 0;
    state.dragging = false;
  };
  drag.addEventListener('pointerup', end);
  drag.addEventListener('pointercancel', end);

  function update(dt, now = performance.now(), { returnRate = 0, hidden = false } = {}) {
    const g = GEARS[state.gear - 1];
    let gas = 0;
    let soundLevel = 0;
    let shown = 0;
    let gLabel = 'OFF';

    if (state.ignition === 'off') {
      state.rpm = damp(state.rpm, 0, 5.5, dt);
      if (state.rpm < 6) state.rpm = 0;
      state.throttle = damp(state.throttle, 0, 12, dt);
      state.heat = damp(state.heat, 0, 1.2, dt);
      state.speed = damp(state.speed, 0, 6, dt);
      if (state.speed < 0.3) state.speed = 0;
      soundLevel = hidden ? 0 : clamp(state.rpm / IDLE_RPM) * 0.24;
      shown = state.rpm;
      gLabel = 'OFF';
    } else if (state.ignition === 'acc') {
      state.rpm = 0;
      state.throttle = 0;
      state.heat = damp(state.heat, 0, 1.2, dt);
      state.speed = 0;
      if (state.sweepT > 0) {
        state.sweepT = Math.max(0, state.sweepT - dt);
        const p = 1 - state.sweepT / 0.95;
        shown = Math.pow(Math.sin(p * Math.PI), 0.9) * 8000;
      } else {
        shown = 0;
      }
      gLabel = 'ON';
    } else if (state.ignition === 'cranking') {
      state.crankT = Math.max(0, state.crankT - dt);
      const elapsed = 0.92 - state.crankT;
      if (elapsed < 0.52) {
        state.rpm = damp(state.rpm, 320 + Math.sin(elapsed * 45) * 45, 16, dt);
        gas = 0.1;
        soundLevel = hidden ? 0 : 0.26;
      } else {
        const flareP = (elapsed - 0.52) / 0.4;
        const flareTarget = flareP < 0.45 ? 1850 : IDLE_RPM;
        state.rpm = damp(state.rpm, flareTarget, flareP < 0.45 ? 15 : 8, dt);
        gas = flareP < 0.45 ? 0.65 : 0.1;
        soundLevel = hidden ? 0 : 0.95;
      }
      state.throttle = damp(state.throttle, gas, 16, dt);
      if (state.crankT <= 0) {
        state.ignition = 'running';
        state.rpm = IDLE_RPM;
        syncIgnitionUI('Mesin menyala');
      }
      shown = state.rpm;
      gLabel = 'N';
    } else {
      if (state.mode === 'N') {
        // Netral: free-rev RPM cleanly without moving the car (0 km/h)
        state.shifting = 0;
        state.shiftDir = 0;
        state.gear = 1;
        if (state.down) {
          if (state.rpm > 7480) state.cut = now + 80;
          gas = now > state.cut ? 1 : 0;
          state.rpm = gas
            ? Math.min(MAX_RPM, state.rpm + 1.55 * (2200 + state.rpm * 0.65) * dt)
            : Math.max(IDLE_RPM, state.rpm - 1400 * dt);
        } else {
          state.rpm = Math.max(IDLE_RPM, state.rpm - (1050 + state.rpm * 0.72) * dt);
        }
        state.speed = damp(state.speed, 0, 5, dt);
        if (state.speed < 0.3) state.speed = 0;
        gLabel = 'N';
      } else if (state.mode === 'R') {
        // Reverse: capped at 45 km/h
        state.shifting = 0;
        state.shiftDir = 0;
        state.gear = 1;
        if (state.down) {
          if (state.rpm > 7480) state.cut = now + 80;
          gas = now > state.cut ? 1 : 0;
          state.rpm = gas
            ? Math.min(MAX_RPM, state.rpm + 0.85 * (2200 + state.rpm * 0.65) * dt)
            : Math.max(IDLE_RPM, state.rpm - 1400 * dt);
        } else {
          state.rpm = Math.max(IDLE_RPM, state.rpm - (850 + state.rpm * 0.62) * dt);
        }
        const revRatio = clamp((state.rpm - IDLE_RPM) / (7480 - IDLE_RPM));
        state.speed = damp(state.speed, state.down || state.rpm > 1050 ? revRatio * 45 : 0, state.down ? 10 : 6, dt);
        if (state.speed < 0.3 && !state.down) state.speed = 0;
        gLabel = 'R';
      } else {
        // Drive (D): 6-speed forward up to 275 km/h
        if (state.down) {
          if (state.shifting > 0 && state.shiftDir > 0) {
            state.shifting -= dt;
            state.rpm = damp(state.rpm, state.shiftTargetRpm, 9, dt);
          } else if (state.gear < GEARS.length && state.rpm >= g.shiftAt) {
            const shiftRpm = state.rpm;
            state.shiftTargetRpm = Math.max(2400, shiftRpm * g.dropRatio);
            state.gear += 1;
            state.shiftDir = 1;
            state.shifting = 0.45;
            shiftSound({ rpm: shiftRpm, gear: state.gear, dir: 1 });
          } else {
            state.shifting = 0;
            state.shiftDir = 0;
            if (state.gear === GEARS.length && state.rpm > 7480) state.cut = now + 80;
            gas = now > state.cut ? 1 : 0;
            if (gas) {
              state.rpm = Math.min(MAX_RPM, state.rpm + g.rate * (2200 + state.rpm * 0.65) * dt);
            } else {
              state.rpm = Math.max(IDLE_RPM, state.rpm - 1400 * dt);
            }
          }
        } else {
          if (state.shifting > 0 && state.shiftDir < 0) {
            state.shifting -= dt;
            state.rpm = damp(state.rpm, state.shiftTargetRpm, 14, dt);
            gas = 0.42;
          } else if (state.gear > 1 && state.rpm <= g.downAt) {
            const lowerGear = GEARS[state.gear - 2];
            state.shiftTargetRpm = Math.min(6200, state.rpm / lowerGear.dropRatio);
            state.gear -= 1;
            state.shiftDir = -1;
            state.shifting = 0.32;
            shiftSound({ rpm: state.shiftTargetRpm, gear: state.gear, dir: -1 });
          } else {
            state.shifting = 0;
            state.shiftDir = 0;
            state.rpm = Math.max(IDLE_RPM, state.rpm - (680 + state.rpm * 0.55) * dt);
          }
        }

        const curGear = GEARS[state.gear - 1];
        const effRpm = state.gear === 1
          ? Math.max(0, state.rpm - IDLE_RPM) * (curGear.shiftAt / (curGear.shiftAt - IDLE_RPM))
          : state.rpm;
        const rawSpeed = Math.min(TOP_SPEED, (effRpm / 1000) * curGear.kph);
        if (state.down) {
          if (state.shifting <= 0) {
            const targetSpeed = Math.max(state.speed, rawSpeed);
            state.speed = damp(state.speed, targetSpeed, 14, dt);
          }
        } else if (state.shifting <= 0) {
          const targetSpeed = state.gear === 1 && state.rpm < 1050 ? 0 : Math.min(state.speed, rawSpeed);
          state.speed = damp(state.speed, targetSpeed, 8, dt);
        }
        gLabel = `D${state.gear}`;
      }

      state.throttle = damp(state.throttle, gas, 16, dt);
      state.quiet = state.down ? 0 : state.quiet + dt;
      state.heat = damp(
        state.heat,
        state.down ? clamp((state.rpm - 2800) / 4500) : 0,
        state.down ? 0.9 : 0.5,
        dt
      );
      if (state.pops > 0 && Math.random() < dt * 11) {
        state.pops--;
        pop();
      }
      soundLevel = hidden ? 0 : Math.max(0.28, clamp(1.6 - state.quiet * 0.7));

      const jitter = Math.sin(now * 0.021) * 14 + Math.sin(now * 0.0083) * 10;
      shown = state.rpm + (state.down ? 0 : jitter);
    }

    engineSound.update(Math.max(400, state.rpm), state.throttle, soundLevel);

    if (!state.dragging) {
      state.dragYaw += state.vaz * dt;
      state.vaz = damp(state.vaz, 0, 2.6, dt);
      if (returnRate > 0) {
        if (Math.abs(state.vaz) < 0.3) state.dragYaw = damp(state.dragYaw, 0, returnRate, dt);
        state.dragPitch = damp(state.dragPitch, 0, returnRate, dt);
      }
    }

    const v = shown / 1000;
    const a = ang(v);
    needle.setAttribute('x2', CX + Math.cos(a) * 62);
    needle.setAttribute('y2', CY - Math.sin(a) * 62);
    if (gearText.textContent !== gLabel) gearText.textContent = gLabel;

    const shownSpeed = String(Math.min(TOP_SPEED, Math.max(0, Math.round(state.speed))));
    if (speedNum.textContent !== shownSpeed) speedNum.textContent = shownSpeed;
  }

  return { state, update };
}
