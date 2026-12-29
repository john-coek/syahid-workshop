// Lightweight SVG cutaways: used for reduced motion and when WebGL is unavailable.
import { STROKES, GEOM, pinY } from './physics.js';

const S = 78; // px per model unit
const X = (x) => 150 + x * S;
const Y = (y) => 232 - y * S;

const REP = [90, 270, 372, 630]; // representative crank angles for each stroke

const GAS = ['#8fd3ff', '#5b95f0', '#ffa21f', '#8d949b'];
const GAS_ALPHA = [0.55, 0.7, 0.85, 0.6];

export function strokeSVG(i, { labelled = true } = {}) {
  const th = REP[i];
  const t = (th * Math.PI) / 180;
  const py = pinY(th);
  const crown = py + GEOM.crownAbovePin;
  const px = GEOM.crankR * Math.sin(t);
  const pyc = GEOM.crankR * Math.cos(t);
  const intakeOpen = i === 0;
  const exhaustOpen = i === 3;
  const lift = 9;

  const wall = '#cf141c';
  const parts = [];
  parts.push(`<svg viewBox="0 0 300 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Potongan silinder: ${STROKES[i].name}">`);
  // back fills
  parts.push(`<path d="M${X(-1.05)} ${Y(-0.55)} V${Y(2.1)} L${X(-0.6)} ${Y(2.7)} H${X(-0.1)} L${X(0)} ${Y(2.5)} L${X(0.1)} ${Y(2.7)} H${X(0.6)} L${X(1.05)} ${Y(2.1)} V${Y(-0.55)} Q${X(0)} ${Y(-1.3)} ${X(-1.05)} ${Y(-0.55)}Z" fill="#c9d1d8"/>`);
  // gas
  parts.push(`<path d="M${X(-0.5)} ${Y(crown)} H${X(0.5)} V${Y(1.5)} L${X(0.1)} ${Y(1.72)} H${X(-0.1)} L${X(-0.5)} ${Y(1.5)}Z" fill="${GAS[i]}" opacity="${GAS_ALPHA[i]}"/>`);
  // bore + chamber back
  parts.push(`<path d="M${X(-0.5)} ${Y(1.5)} V${Y(0.1)} M${X(0.5)} ${Y(1.5)} V${Y(0.1)}" stroke="${wall}" stroke-width="7" fill="none"/>`);
  parts.push(`<path d="M${X(-0.5)} ${Y(1.5)} L${X(-0.1)} ${Y(1.72)} H${X(0.1)} L${X(0.5)} ${Y(1.5)}" stroke="${wall}" stroke-width="7" fill="none"/>`);
  // oil
  parts.push(`<path d="M${X(-0.78)} ${Y(-0.78)} Q${X(0)} ${Y(-0.97)} ${X(0.78)} ${Y(-0.78)} Q${X(0)} ${Y(-1.12)} ${X(-0.78)} ${Y(-0.78)}Z" fill="#e59a3a"/>`);
  // outer walls
  parts.push(`<path d="M${X(-1.05)} ${Y(-0.55)} V${Y(2.1)} L${X(-0.6)} ${Y(2.7)} H${X(-0.1)} L${X(0)} ${Y(2.5)} L${X(0.1)} ${Y(2.7)} H${X(0.6)} L${X(1.05)} ${Y(2.1)} V${Y(-0.55)} Q${X(0)} ${Y(-1.3)} ${X(-1.05)} ${Y(-0.55)}Z" stroke="${wall}" stroke-width="7" fill="none" stroke-linejoin="round"/>`);
  // intake / exhaust pipes
  parts.push(`<path d="M${X(0.3)} ${Y(1.6)} Q${X(0.4)} ${Y(2.05)} ${X(0.9)} ${Y(2)} T${X(1.7)} ${Y(1.5)}" stroke="${wall}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M${X(0.3)} ${Y(1.6)} Q${X(0.4)} ${Y(2.05)} ${X(0.9)} ${Y(2)} T${X(1.7)} ${Y(1.5)}" stroke="#d9dee2" stroke-width="10" fill="none" stroke-linecap="round"/>`);
  parts.push(`<path d="M${X(-0.3)} ${Y(1.6)} Q${X(-0.4)} ${Y(2.05)} ${X(-0.9)} ${Y(2)} T${X(-1.7)} ${Y(1.2)} V${Y(0.1)}" stroke="${wall}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M${X(-0.3)} ${Y(1.6)} Q${X(-0.4)} ${Y(2.05)} ${X(-0.9)} ${Y(2)} T${X(-1.7)} ${Y(1.2)} V${Y(0.1)}" stroke="#5d6770" stroke-width="10" fill="none" stroke-linecap="round"/>`);
  // valves
  const valve = (side, open) => {
    const s = side;
    const baseX = X(0.28 * s);
    const baseY = Y(1.597) + (open ? lift : 0);
    const tilt = 14 * s;
    return `<g transform="translate(${baseX} ${baseY}) rotate(${tilt})"><rect x="-1.6" y="-62" width="3.2" height="62" fill="#3b444b"/><rect x="-11" y="-2" width="22" height="4.5" rx="2" fill="#59636d"/></g>`;
  };
  parts.push(valve(1, intakeOpen), valve(-1, exhaustOpen));
  // spark plug + spark
  parts.push(`<rect x="${X(0) - 4}" y="${Y(2.6)}" width="8" height="${Y(1.72) - Y(2.6)}" fill="#f2f0e8" stroke="#3b444b" stroke-width="1"/>`);
  if (i === 2) parts.push(`<circle cx="${X(0)}" cy="${Y(1.74)}" r="10" fill="#ffd34a"/><circle cx="${X(0)}" cy="${Y(1.74)}" r="5" fill="#fff"/>`);
  // piston
  parts.push(`<rect x="${X(-0.485)}" y="${Y(crown)}" width="${0.97 * S}" height="${0.5 * S}" rx="3" fill="#c7cdd2" stroke="#59636d" stroke-width="2"/>`);
  parts.push(`<path d="M${X(-0.485)} ${Y(crown) + 9}H${X(0.485)}M${X(-0.485)} ${Y(crown) + 15}H${X(0.485)}M${X(-0.485)} ${Y(crown) + 21}H${X(0.485)}" stroke="#59636d" stroke-width="2"/>`);
  // rod + crank
  parts.push(`<line x1="${X(0)}" y1="${Y(py)}" x2="${X(px)}" y2="${Y(pyc)}" stroke="#4a5560" stroke-width="12" stroke-linecap="round"/>`);
  parts.push(`<circle cx="${X(0)}" cy="${Y(0)}" r="${0.5 * S}" fill="none" stroke="#59636d" stroke-width="2" stroke-dasharray="4 5"/>`);
  parts.push(`<line x1="${X(0)}" y1="${Y(0)}" x2="${X(px)}" y2="${Y(pyc)}" stroke="#59636d" stroke-width="16" stroke-linecap="round"/>`);
  parts.push(`<circle cx="${X(0)}" cy="${Y(0)}" r="12" fill="#ffbe0b"/><circle cx="${X(px)}" cy="${Y(pyc)}" r="9" fill="#ffbe0b"/>`);
  // flow arrows
  const arrow = (x1, y1, x2, y2, col) => `<g stroke="${col}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M${x1} ${y1}L${x2} ${y2}"/><path d="M${x2 - (x2 > x1 ? 9 : -9)} ${y2 - 8}L${x2} ${y2}L${x2 - (x2 > x1 ? 9 : -9)} ${y2 + 8}"/></g>`;
  if (i === 0) parts.push(arrow(X(1.45), Y(1.05), X(0.8), Y(1.05), '#1f78c8'));
  if (i === 3) parts.push(arrow(X(-0.95), Y(1.05), X(-1.55), Y(1.05), '#59636d'));
  if (i === 1 || i === 2) {
    // vertical arrow showing piston direction: up when compressing, down on the power stroke
    const ax = X(1.35);
    const [y1, y2, h] = i === 1 ? [Y(0.25), Y(0.95), 9] : [Y(0.95), Y(0.25), -9];
    parts.push(`<g stroke="#08242e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M${ax} ${y1}V${y2}"/><path d="M${ax - 8} ${y2 + h}L${ax} ${y2}L${ax + 8} ${y2 + h}"/></g>`);
  }
  void labelled;
  parts.push('</svg>');
  return parts.join('');
}

export function renderStaticStrokes(root, copy) {
  const cards = STROKES.map((s, i) => {
    return `<article class="static-card" aria-labelledby="sc-${i}">
      <p class="num">Langkah ${i + 1} dari 4</p>
      ${strokeSVG(i)}
      <h3 id="sc-${i}">${s.name}</h3>
      <h4>${copy[i].title}</h4>
      <p>${copy[i].text}</p>
    </article>`;
  }).join('');
  root.innerHTML = `<h2>Cara kerja kami: empat langkah</h2>
    <p class="sub">Potongan satu silinder dalam empat langkah: hisap, kompresi, usaha, dan buang. Alur yang sama kami terapkan pada setiap perbaikan.</p>
    <div class="static-grid">${cards}</div>`;
}
