// Hero controls: tachometer, hold-to-throttle pedal (with rev limiter, engine roar sound, heat, idle jitter) and inertia drag-to-rotate.
import { engineSound, pop, sleep } from './engine-sound.js';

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
export const MAX_RPM = 7000;

export function initHero({ onFirstDrag } = {}) {
  const svg = document.getElementById('tach');
  const pedal = document.getElementById('pedal');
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
  el('path', { class: 'red', d: arcPath(6.5, 8, 80) }, svg);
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
  const num = el('text', { class: 'num', x: CX, y: 121 }, svg);
  num.textContent = IDLE_RPM;

  const state = {
    rpm: IDLE_RPM,
    throttle: 0,
    down: false,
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

  function setDown(v) {
    if (state.down === v) return;
    state.down = v;
    pedal.classList.toggle('down', v);
    if (v) {
      state.quiet = 0;
      engineSound.start();
    } else if (state.rpm > 3800) {
      state.pops = 5 + Math.floor(Math.random() * 4);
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
    if (state.rpm > 6850) state.cut = now + 70;
    const gas = state.down && now > state.cut ? 1 : 0;
    state.throttle = damp(state.throttle, gas, 14, dt);
    state.rpm = gas
      ? Math.min(MAX_RPM, state.rpm + (2600 + state.rpm * 0.9) * dt)
      : Math.max(IDLE_RPM, state.rpm - (900 + state.rpm * 0.85) * dt);
    state.quiet = state.down ? 0 : state.quiet + dt;
    state.heat = damp(
      state.heat,
      state.down ? clamp((state.rpm - 2500) / 4000) : 0,
      state.down ? 0.9 : 0.5,
      dt
    );
    if (state.pops > 0 && Math.random() < dt * 11) {
      state.pops--;
      pop();
    }
    engineSound.update(state.rpm, state.throttle, hidden ? 0 : clamp(1.6 - state.quiet * 0.7));

    if (!state.dragging) {
      state.dragYaw += state.vaz * dt;
      state.vaz = damp(state.vaz, 0, 2.6, dt);
      if (returnRate > 0) {
        if (Math.abs(state.vaz) < 0.3) state.dragYaw = damp(state.dragYaw, 0, returnRate, dt);
        state.dragPitch = damp(state.dragPitch, 0, returnRate, dt);
      }
    }

    const jitter = Math.sin(now * 0.021) * 14 + Math.sin(now * 0.0083) * 10;
    const shown = state.rpm + (state.down ? 0 : jitter);
    const v = shown / 1000;
    const a = ang(v);
    needle.setAttribute('x2', CX + Math.cos(a) * 62);
    needle.setAttribute('y2', CY - Math.sin(a) * 62);
    const rounded = Math.round(shown / 10) * 10;
    if (num.textContent != rounded) num.textContent = rounded;
  }

  return { state, update };
}
