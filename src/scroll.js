// Scroll model: converts window scroll into the shared timeline state, color ramps, and progress metrics.
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const COLD = [
  [0, '#bfd9e6'],
  [1, '#a9cfe2'],
];

export const TEMPERATURE = [
  [0, '#a9cfe2'],
  [150, '#a9cfe2'],
  [300, '#0f3b49'],
  [345, '#0b2f3b'],
  [356, '#fff7dd'],
  [385, '#ffbe0b'],
  [525, '#ffbe0b'],
  [640, '#d5d3db'],
  [720, '#d5d3db'],
];

export function ramp(stops, v) {
  let i = 0;
  while (i < stops.length - 2 && v > stops[i + 1][0]) i++;
  const [[a, ca], [b, cb]] = [stops[i], stops[i + 1]];
  const t = clamp01((v - a) / (b - a));
  const [x, y] = [hex(ca), hex(cb)];
  return x.map((n, k) => Math.round(lerp(n, y[k], t)));
}

export const COLORS = {
  cold: [191, 217, 230],
  smoke: [213, 211, 219],
};
export const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
export const rgb = (c) => `rgb(${c[0]} ${c[1]} ${c[2]})`;

export function createScroll({ serviceCount }) {
  const q = (s) => document.querySelector(s);
  const strokesTrack = q('#strokes-track');
  const priceTrack = q('#price-track');
  const navSections = [...document.querySelectorAll('[data-nav]')];
  let m = null;

  function top(el) {
    return el.getBoundingClientRect().top + window.scrollY;
  }

  function measure() {
    const vh = window.innerHeight;
    const staticMode = document.documentElement.classList.contains('static');
    m = {
      vh,
      staticMode,
      strokesStart: top(strokesTrack),
      strokesLen: Math.max(1, strokesTrack.offsetHeight - vh),
      priceStart: top(priceTrack),
      priceLen: Math.max(1, priceTrack.offsetHeight - vh),
      secTops: navSections.map((s) => ({ el: s, top: top(s) })),
      navh: q('#nav').offsetHeight,
    };
    return m;
  }
  measure();

  function state(y) {
    const { vh } = m;
    const morph1 = clamp01((y - (m.strokesStart - vh)) / vh);
    const strokeP = clamp01((y - m.strokesStart) / m.strokesLen);
    const theta = 719.9 * clamp01((strokeP - 0.05) / 0.9);
    const morph2 = clamp01((y - (m.priceStart - vh)) / vh);
    const priceP = clamp01((y - m.priceStart) / m.priceLen);
    const f = clamp01((priceP - 0.02) / 0.96);
    const svc = Math.min(serviceCount - 1, Math.floor(f * serviceCount));
    const visible = y < m.priceStart + m.priceLen + 0.98 * vh;
    return { y, morph1, strokeP, theta, morph2, priceP, svc, svcOpen: priceP > 0.012 || morph2 > 0.98 ? 1 : 0, visible };
  }

  const target = {
    stroke(i) {
      const p = 0.05 + (0.9 * (i * 180 + 70)) / 720;
      return m.strokesStart + p * m.strokesLen;
    },
    service(i) {
      const f = (i + 0.5) / serviceCount;
      return m.priceStart + (0.02 + 0.96 * f) * m.priceLen;
    },
  };

  function navLook(y, s, liveBg = null, liveDark = false) {
    const bgBlend = liveBg || mix(COLORS.cold, COLORS.smoke, s.morph1);
    let bg = 'transparent';
    let tone = liveDark ? 'light' : 'dark';
    let id = 'start';
    for (let i = m.secTops.length - 1; i >= 0; i--) {
      const sec = m.secTops[i];
      if (sec.top <= y + 36) {
        id = sec.el.id || 'footer';
        const dn = sec.el.dataset.nav;
        if (sec.el.classList.contains('foot') || ['suara', 'jarak-tempuh', 'booking'].includes(sec.el.id)) {
          bg = dn;
          tone = sec.el.dataset.tone || 'dark';
        }
        break;
      }
    }
    return { bg, tone, id, bgBlend };
  }

  return { measure, state, target, navLook, get m() { return m; } };
}
