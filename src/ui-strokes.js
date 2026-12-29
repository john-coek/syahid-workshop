// Stroke stepper, breathing variable-font word (width = cylinder volume) and live P-V diagram.
import { STROKES, volume, pressure } from './physics.js';
import { STROKE_COPY } from './data.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function initStrokes({ onJump }) {
  const articles = document.getElementById('stroke-articles');
  const stepper = document.getElementById('stepper');
  const word = document.getElementById('word');
  const wordWrap = word?.parentElement;
  const live = document.getElementById('stroke-live');
  const pvCanvas = document.getElementById('pv');
  const pvBar = document.getElementById('pv-bar');
  const pvDeg = document.getElementById('pv-deg');
  const nav = document.getElementById('nav');

  articles.innerHTML = STROKE_COPY.map(
    (c, i) => `<article data-i="${i}" ${i === 0 ? 'class="on"' : ''}><h3>${c.title}</h3><p>${c.text}</p></article>`
  ).join('');
  stepper.innerHTML = STROKES.map(
    (s, i) =>
      `<li><button type="button" data-i="${i}" ${i === 0 ? 'aria-current="step"' : ''} aria-label="Langkah ${i + 1} dari 4: ${s.name}"><span class="bar"><i></i></span><span class="name">${s.name}</span></button></li>`
  ).join('');
  const arts = [...articles.children];
  const btns = [...stepper.querySelectorAll('button')];
  const bars = btns.map((b) => b.querySelector('i'));
  stepper.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) onJump(Number(b.dataset.i));
  });

  // Fit each stroke word cleanly across the viewport at full letter width
  let wordSizes = STROKES.map(() => 120);
  let lastWordIdx = -1;
  function fitWord() {
    if (!word) return;
    const prev = word.textContent;
    const prevSize = word.style.fontSize;
    word.style.fontSize = '100px';
    word.style.letterSpacing = '0';
    word.style.fontStretch = '150%';
    const padLeft = nav ? parseFloat(getComputedStyle(nav).paddingLeft) || 24 : 24;
    const small = window.innerWidth <= 900;
    const room = small
      ? Math.max(220, window.innerWidth - 2 * padLeft)
      : Math.min(450, window.innerWidth * 0.36);
    wordSizes = STROKES.map((s) => {
      word.textContent = s.name;
      const w = Math.max(1, word.getBoundingClientRect().width);
      return Math.min((room / w) * 100, window.innerHeight * (small ? 0.085 : 0.16));
    });
    word.textContent = prev;
    word.style.fontSize = prevSize;
    lastWordIdx = -1;
  }
  fitWord();
  document.fonts?.ready.then(fitWord);

  // P-V diagram (matching reference sqrt pressure curve & dynamic fg ink color)
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const CW = 320;
  const CH = 220;
  pvCanvas.width = CW * dpr;
  pvCanvas.height = CH * dpr;
  const g = pvCanvas.getContext('2d');
  g.scale(dpr, dpr);
  const X = (v) => 14 + v * (CW - 30);
  const Y = (p) => CH - 14 - p * (CH - 30);
  const PV = Array.from({ length: 361 }, (_, i) => [volume(i * 2), Math.sqrt(pressure(i * 2) / 62)]);

  let lastIdx = -1;
  let lastDraw = -1;
  let lastCol = '';
  function drawPV(cycle, color = '#08242e') {
    const th = Math.min(720, Math.max(0, cycle));
    if (Math.abs(th - lastDraw) < 0.15 && color === lastCol) return;
    lastDraw = th;
    lastCol = color;
    g.clearRect(0, 0, CW, CH);
    g.strokeStyle = color;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.globalAlpha = 0.28;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(6, 6);
    g.lineTo(6, CH - 6);
    g.lineTo(CW - 6, CH - 6);
    PV.forEach(([v, p], i) => (i ? g.lineTo(X(v), Y(p)) : g.moveTo(X(v), Y(p))));
    g.stroke();

    g.globalAlpha = 1;
    g.lineWidth = 5;
    g.beginPath();
    const n = Math.floor(th / 2);
    for (let i = 0; i <= n; i++) {
      if (i === 0) g.moveTo(X(PV[i][0]), Y(PV[i][1]));
      else g.lineTo(X(PV[i][0]), Y(PV[i][1]));
    }
    const [cx, cy] = [X(volume(th)), Y(Math.sqrt(pressure(th) / 62))];
    g.lineTo(cx, cy);
    g.stroke();

    g.fillStyle = '#cf141c';
    g.beginPath();
    g.arc(cx, cy, 9, 0, Math.PI * 2);
    g.fill();
  }
  drawPV(0);

  function update(cycle, { active = false, volAngle = cycle, morph1 = 1, morph2 = 0, fgColor = '#08242e' } = {}) {
    const th = Math.min(719.999, Math.max(0, cycle));
    const idx = Math.min(3, Math.floor(th / 180));
    if (idx !== lastIdx) {
      lastIdx = idx;
      btns.forEach((b, i) => (i === idx ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
      if (active) live.textContent = `Langkah ${idx + 1} dari 4: ${STROKES[idx].name}. ${STROKE_COPY[idx].title}.`;
    }
    arts.forEach((a, i) => a.classList.toggle('on', i === idx && morph1 > 0.7));

    // Big stroke word: letter width continuously tracks cylinder volume
    const wordOn = smooth(0.55, 0.95, morph1) * (1 - smooth(0.05, 0.5, morph2));
    if (wordWrap) wordWrap.style.opacity = wordOn.toFixed(3);
    if (word && wordOn > 0.005) {
      if (lastWordIdx !== idx) {
        lastWordIdx = idx;
        word.textContent = STROKES[idx].name;
        word.style.fontSize = `${wordSizes[idx].toFixed(1)}px`;
      }
      const vol = volume(volAngle);
      word.style.fontStretch = `${(52 + 98 * vol).toFixed(1)}%`;
      word.style.letterSpacing = `${(0.012 - 0.04 * vol).toFixed(3)}em`;
    }

    bars.forEach((b, i) => {
      const f = clamp((th - i * 180) / 180);
      b.style.transform = `scaleX(${f})`;
    });
    pvBar.textContent = Math.max(1, Math.round(pressure(th)));
    pvDeg.textContent = Math.round(th);
    drawPV(th, fgColor);
  }

  return { update, fitWord };
}
