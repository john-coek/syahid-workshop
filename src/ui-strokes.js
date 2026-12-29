// Stroke stepper, big word, article swap and the live pressure-volume diagram.
import { STROKES, pvPoint, pressure, PEAK_BAR } from './physics.js';
import { STROKE_COPY } from './data.js';

export function initStrokes({ onJump }) {
  const articles = document.getElementById('stroke-articles');
  const stepper = document.getElementById('stepper');
  const word = document.getElementById('word');
  const live = document.getElementById('stroke-live');
  const pvCanvas = document.getElementById('pv');
  const pvBar = document.getElementById('pv-bar');
  const pvDeg = document.getElementById('pv-deg');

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

  // P-V diagram
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const CW = 320;
  const CH = 220;
  pvCanvas.width = CW * dpr;
  pvCanvas.height = CH * dpr;
  const g = pvCanvas.getContext('2d');
  g.scale(dpr, dpr);
  const X0 = 24;
  const X1 = CW - 10;
  const Y0 = CH - 24;
  const Y1 = 10;
  const px = (v) => X0 + v * (X1 - X0);
  const py = (p) => Y0 - Math.min(1, p / PEAK_BAR) * (Y0 - Y1);
  const loop = [];
  for (let t = 0; t <= 720; t += 2) loop.push({ t, ...pvPoint(t) });
  const css = getComputedStyle(document.documentElement);
  const ink = css.getPropertyValue('--ink').trim() || '#08242e';
  const cut = css.getPropertyValue('--cut').trim() || '#cf141c';

  let lastIdx = -1;
  let lastDraw = -1;
  function drawPV(theta) {
    const th = Math.min(720, Math.max(0, theta));
    if (Math.abs(th - lastDraw) < 0.15) return;
    lastDraw = th;
    g.clearRect(0, 0, CW, CH);
    // axes
    g.strokeStyle = 'rgba(8,36,46,.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(X0, Y1);
    g.lineTo(X0, Y0);
    g.lineTo(X1, Y0);
    g.stroke();
    g.fillStyle = 'rgba(8,36,46,.6)';
    g.font = '600 11px "Instrument Sans Variable", sans-serif';
    g.fillText('p', 6, 16);
    g.fillText('V', X1 - 8, CH - 6);
    // faint full loop
    g.setLineDash([3, 5]);
    g.strokeStyle = 'rgba(8,36,46,.22)';
    g.lineWidth = 2;
    g.beginPath();
    loop.forEach((q, i) => (i ? g.lineTo(px(q.v), py(q.p)) : g.moveTo(px(q.v), py(q.p))));
    g.stroke();
    g.setLineDash([]);
    // progress
    g.strokeStyle = ink;
    g.lineWidth = 3.4;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    let started = false;
    for (const q of loop) {
      if (q.t > th) break;
      if (!started) {
        g.moveTo(px(q.v), py(q.p));
        started = true;
      } else g.lineTo(px(q.v), py(q.p));
    }
    const cur = pvPoint(th);
    g.lineTo(px(cur.v), py(cur.p));
    g.stroke();
    g.fillStyle = cut;
    g.beginPath();
    g.arc(px(cur.v), py(cur.p), 6, 0, Math.PI * 2);
    g.fill();
  }
  drawPV(0);

  function update(theta, active) {
    const th = Math.min(719.999, Math.max(0, theta));
    const idx = Math.min(3, Math.floor(th / 180));
    if (idx !== lastIdx) {
      lastIdx = idx;
      arts.forEach((a, i) => a.classList.toggle('on', i === idx));
      btns.forEach((b, i) => (i === idx ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
      word.textContent = STROKES[idx].name;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        word.animate(
          [
            { transform: 'translateY(32%) skewY(3deg)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' }
        );
      }
      if (active) live.textContent = `Langkah ${idx + 1} dari 4: ${STROKES[idx].name}. ${STROKE_COPY[idx].title}.`;
    }
    bars.forEach((b, i) => {
      const f = Math.min(1, Math.max(0, (th - i * 180) / 180));
      b.style.transform = `scaleX(${f})`;
    });
    pvBar.textContent = pressure(th).toFixed(1).replace('.', ',');
    pvDeg.textContent = Math.round(th);
    drawPV(th);
  }
  return { update };
}
