// Hero controls: tachometer, hold-to-throttle pedal and drag-to-rotate. No scoring, just a gauge and a pedal.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  if (parent) parent.appendChild(n);
  return n;
};

const CX = 100;
const CY = 100;
const A0 = 200; // degrees (math convention) at 0 rpm
const A1 = -20; // degrees at 8000 rpm
const ang = (v) => ((A0 + (A1 - A0) * (v / 8)) * Math.PI) / 180;
const pt = (v, r) => [CX + Math.cos(ang(v)) * r, CY - Math.sin(ang(v)) * r];

export const IDLE_RPM = 840;
export const MAX_RPM = 6900;

export function initHero({ onFirstDrag } = {}) {
  const svg = document.getElementById('tach');
  const pedal = document.getElementById('pedal');
  const live = document.getElementById('rpm-live');
  const drag = document.getElementById('drag');
  const hint = document.getElementById('hint');

  // gauge drawing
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
  const num = el('text', { class: 'num', x: CX, y: 121 }, svg);
  num.textContent = IDLE_RPM;

  const state = { rpm: IDLE_RPM, down: false, dragYaw: 0, dragged: false };
  let lastAnnounce = '';

  function setDown(v) {
    if (state.down === v) return;
    state.down = v;
    pedal.classList.toggle('down', v);
    const msg = v ? 'Menekan pedal gas' : 'Melepas pedal gas';
    if (msg !== lastAnnounce) {
      live.textContent = msg;
      lastAnnounce = msg;
    }
  }
  pedal.addEventListener('pointerdown', (e) => {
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

  // drag to rotate
  let dragging = false;
  let lastX = 0;
  drag.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    drag.setPointerCapture?.(e.pointerId);
  });
  drag.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    state.dragYaw += dx * 0.0085;
    if (!state.dragged && Math.abs(dx) > 0) {
      state.dragged = true;
      hint.classList.add('gone');
      onFirstDrag?.();
    }
  });
  const end = () => (dragging = false);
  drag.addEventListener('pointerup', end);
  drag.addEventListener('pointercancel', end);

  function update(dt) {
    const target = state.down ? MAX_RPM : IDLE_RPM;
    const rate = state.down ? 2.6 : 1.4;
    state.rpm += (target - state.rpm) * (1 - Math.exp(-rate * dt));
    // slow settle of the drag rotation back is intentionally absent: the user keeps what they set
    const v = state.rpm / 1000;
    const a = ang(v);
    needle.setAttribute('x2', CX + Math.cos(a) * 62);
    needle.setAttribute('y2', CY - Math.sin(a) * 62);
    const shown = Math.round(state.rpm / 10) * 10;
    if (num.textContent != shown) num.textContent = shown;
  }

  return { state, update };
}
