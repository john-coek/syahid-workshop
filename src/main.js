// Main application entry: coordinates the WebGL 3D stage, scroll timeline, and interactive sections.
import { CAR_GROUPS, SERVICES, resolveService, STROKE_COPY, FAULTS, WEAR, HOURS, fmtRp } from './data.js';
import { pinY } from './physics.js';
import { COLD, TEMPERATURE, createScroll, ramp, rgb, smooth } from './scroll.js';
import { initHero } from './ui-hero.js';
import { initStrokes } from './ui-strokes.js';
import { initPrice } from './ui-price.js';
import { renderStaticStrokes } from './still.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const isReduced = () => rootEl.classList.contains('reduced');

const rootEl = document.documentElement;
const nav = document.getElementById('nav');
const burger = document.getElementById('burger');
const menuLinks = [...document.querySelectorAll('#menu a[data-sec]')];
const stageEl = document.getElementById('stage');
const canvas = document.getElementById('gl');

// ----- Navigation drawer & active links
function setMenuOpen(open) {
  nav.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', String(open));
}
burger.addEventListener('click', () => setMenuOpen(!nav.classList.contains('open')));
menuLinks.forEach((a) => a.addEventListener('click', () => setMenuOpen(false)));

// ----- Scroll & UI sections
const scroll = createScroll({ serviceCount: SERVICES.length });
const heroUI = initHero();
const strokesUI = initStrokes({
  onJump(i) {
    window.scrollTo({ top: scroll.target.stroke(i), behavior: 'smooth' });
  },
});

const fService = document.getElementById('f-service');
let syncBookingFilter = null;
const priceUI = initPrice({
  onJump(i) {
    window.scrollTo({ top: scroll.target.service(i), behavior: 'smooth' });
  },
  onBook(id, trans, engine) {
    syncBookingFilter?.(trans, engine, id);
  },
  onFilterChange({ trans, engine }) {
    stage?.setTrans(trans);
    syncBookingFilter?.(trans, engine);
  },
});

// Always populate static cutaway fallback in case static mode is active or WebGL fails
renderStaticStrokes(document.getElementById('static-strokes'), STROKE_COPY);

// ----- Logo miniature piston animation (driven directly by crank angle in degrees)
const logoPiston = document.getElementById('logo-piston');
const logoRod = document.getElementById('logo-rod');
const logoPin = document.getElementById('logo-pin');

function drawLogo(deg) {
  if (!logoPiston || rootEl.classList.contains('static')) return;
  const a = (deg * Math.PI) / 180;
  const cx = 15;
  const cy = 34;
  const r = 5.5;
  const px = cx + Math.sin(a) * r;
  const py = cy - Math.cos(a) * r;
  const top = Math.max(4, cy - pinY(deg) * (5.5 / 0.42));
  logoPiston.setAttribute('transform', `translate(0 ${(top - 4).toFixed(2)})`);
  logoRod.setAttribute('x1', cx);
  logoRod.setAttribute('y1', top.toFixed(2));
  logoRod.setAttribute('x2', px.toFixed(2));
  logoRod.setAttribute('y2', py.toFixed(2));
  logoPin.setAttribute('cx', px.toFixed(2));
  logoPin.setAttribute('cy', py.toFixed(2));
}

// ----- Outgoing copy fade near the navigation bar (matching reference)
const copyBlocks = {
  hero: [document.querySelector('.hero-copy'), document.querySelector('.throttle'), document.getElementById('hint')].filter(Boolean),
  strokes: [document.getElementById('stroke-copy'), document.getElementById('stepper'), document.querySelector('.pv')].filter(Boolean),
  services: [document.querySelector('.price-copy')].filter(Boolean),
};
const TRAVEL = new Map();
function measureTravel() {
  for (const el of Object.values(copyBlocks).flat()) {
    const box = el.getBoundingClientRect();
    const host = el.closest('.pin, .hero')?.getBoundingClientRect();
    if (!host) continue;
    TRAVEL.set(el, Math.min(0.3, Math.max(0.08, (box.top - host.top - nav.offsetHeight) / Math.max(1, window.innerHeight))));
  }
}
function fadeCopy(list, gone) {
  for (const el of list) {
    const tr = TRAVEL.get(el) ?? 0.16;
    const o = (1 - smooth(tr * 0.2, tr * 0.9, gone)).toFixed(2);
    if (el.dataset.o !== o) {
      el.dataset.o = o;
      el.style.opacity = o;
      el.style.visibility = o === '0.00' ? 'hidden' : '';
    }
  }
}
measureTravel();
document.fonts?.ready.then(() => {
  strokesUI.fitWord?.();
  measureTravel();
  scroll.measure();
});

// ----- WebGL Stage
let stage = null;
let stageFailed = false;

function activateStaticFallback() {
  stageFailed = true;
  rootEl.classList.remove('gl-on');
  rootEl.classList.add('static', 'gl-off');
  priceUI.setStatic(true);
  scroll.measure();
}

async function initStage() {
  if (rootEl.classList.contains('static')) {
    priceUI.setStatic(true);
    return;
  }
  try {
    const { createStage } = await import('./stage.js');
    stage = await createStage(canvas);
    rootEl.classList.remove('gl-off', 'static');
    rootEl.classList.add('gl-on');
    scroll.measure();

    const s0 = scroll.state(window.scrollY);
    stage.update({ ...s0, rpm: heroUI.state.rpm, dragYaw: heroUI.state.dragYaw, sway: s0.strokeP }, 0.016);
    stage.render();

    // Load exploded service parts promptly after first paint
    setTimeout(async () => {
      await stage.loadParts();
      stage.setTrans(priceUI.getTrans());
    }, 20);
  } catch (err) {
    console.warn('3D WebGL stage unavailable, falling back to static mode:', err);
    activateStaticFallback();
  }
}

window.addEventListener('pointermove', (e) => {
  if (!stage) return;
  const x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  const y = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  stage.setPointer(x, y);
}, { passive: true });

window.addEventListener('resize', () => {
  scroll.measure();
  strokesUI.fitWord?.();
  measureTravel();
  if (stage) stage.resize();
});

// ----- Main animation loop (matched to byterpp.github.io/cztery-suwy)
const afterSec = document.getElementById('suara');
const themeColor = document.querySelector('meta[name="theme-color"]');
let lastTime = performance.now();
let lastNavBg = '';
let lastNavTone = '';
let lastNavId = '';
let lastBg = '';
let lastFg = '';
let lastTint = '';
let intro = isReduced() ? 1 : 0;
let crankDeg = 300;
let baseAngle = null;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (intro < 1) intro = Math.min(1, intro + dt / 2.1);
  const introEase = 1 - Math.pow(1 - intro, 3);

  const s = scroll.state(window.scrollY);
  const inStroke = s.morph1 > 0.35 && s.morph2 < 0.6;
  const returnRate = inStroke || s.morph2 > 0.5 ? 3 : s.morph1 > 0.05 ? 5 : 0;

  heroUI.update(dt, now, { returnRate, hidden: !s.visible || document.hidden });
  const motor = heroUI.state;

  // Continuous crank angle: stationary when engine is OFF, cranks slowly on starter, spins with RPM when running
  if (inStroke) {
    if (baseAngle === null) baseAngle = Math.round((crankDeg - s.theta) / 720) * 720;
    crankDeg = isReduced() ? baseAngle + s.theta : damp(crankDeg, baseAngle + s.theta, 11, dt);
  } else {
    baseAngle = null;
    const still = (isReduced() && !motor.down) || motor.rpm < 10;
    const calm = s.morph2 > 0.5 ? 0.45 : 1;
    if (!still) {
      const spinRate = (Math.min(motor.rpm, 850) / 850) * 0.42 + (Math.max(0, motor.rpm - 850) / 6000) * 3.4;
      crankDeg += dt * 360 * calm * spinRate * smooth(0.55, 1, intro);
    }
  }
  const shownCycle = ((crankDeg % 720) + 720) % 720;

  // Background follows gas temperature in cylinder + hero throttle warming
  let bg = s.morph1 < 1 ? ramp(COLD, smooth(0.2, 1, s.morph1)) : ramp(TEMPERATURE, s.theta);
  const warm = motor.heat * (1 - s.morph1);
  if (warm > 0.004) {
    const to = warm < 0.5 ? [250, 240, 214] : [255, 196, 64];
    const from = warm < 0.5 ? bg : [250, 240, 214];
    bg = from.map((c, i) => Math.round(lerp(c, to[i], warm < 0.5 ? warm * 2 : warm * 2 - 1)));
  }
  const isDark = bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11 < 128;
  const fgColor = isDark ? '#e9f4f8' : '#08242e';
  const pageBg = rgb(bg);
  if (pageBg !== lastBg) {
    lastBg = pageBg;
    rootEl.style.setProperty('--bg', pageBg);
  }
  if (fgColor !== lastFg) {
    lastFg = fgColor;
    rootEl.style.setProperty('--fg', fgColor);
  }

  const look = scroll.navLook(window.scrollY, s, bg, isDark);
  const tint = look.bg === 'transparent' ? pageBg : look.bg;
  if (themeColor && tint !== lastTint) {
    lastTint = tint;
    themeColor.content = tint;
  }
  if (look.bg !== lastNavBg) {
    lastNavBg = look.bg;
    rootEl.style.setProperty('--nav-bg', look.bg);
  }
  if (look.tone !== lastNavTone) {
    lastNavTone = look.tone;
    rootEl.style.setProperty('--nav-fg', look.tone === 'light' ? '#e9f4f8' : 'var(--ink)');
  }
  if (look.id !== lastNavId) {
    lastNavId = look.id;
    menuLinks.forEach((a) => a.classList.toggle('active', a.dataset.sec === look.id));
  }

  if (!rootEl.classList.contains('static')) {
    strokesUI.update(s.theta, {
      active: s.morph1 > 0.35 && s.morph2 < 0.65,
      volAngle: inStroke ? shownCycle : s.theta,
      morph1: s.morph1,
      morph2: s.morph2,
      fgColor,
    });
    if (s.morph2 > 0.05) priceUI.show(s.svc);
  }

  const afterA = afterSec ? clamp01(1 - afterSec.getBoundingClientRect().top / Math.max(1, window.innerHeight)) : 0;
  fadeCopy(copyBlocks.hero, s.morph1);
  fadeCopy(copyBlocks.strokes, s.morph2);
  fadeCopy(copyBlocks.services, afterA);

  drawLogo(crankDeg);

  if (stage && !stageFailed) {
    stageEl.style.visibility = s.visible ? 'visible' : 'hidden';
    if (s.visible) {
      const shake = isReduced() ? 0 : motor.throttle * 0.012 + clamp01((motor.rpm - 850) / 6000) * 0.012;
      stage.update(
        {
          ...s,
          rpm: motor.rpm,
          dragYaw: motor.dragYaw,
          dragPitch: motor.dragPitch,
          sway: s.strokeP,
          angle: crankDeg,
          cutAngle: inStroke ? shownCycle : s.theta,
          shake,
          introEase,
        },
        dt,
        now
      );
      stage.render();
    }
  }

  requestAnimationFrame(frame);
}

initStage();
requestAnimationFrame(frame);

// ----- 4. Fault sounds & oscilloscope
(function initSounds() {
  const faultsEl = document.getElementById('faults');
  const verdictEl = document.getElementById('verdict');
  const scope = document.getElementById('scope');
  if (!faultsEl || !verdictEl || !scope) return;

  faultsEl.innerHTML = FAULTS.map((f) => `
    <button type="button" class="fault" data-id="${f.id}" aria-pressed="false">
      <span class="ico" aria-hidden="true">
        <svg class="play" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
        <svg class="pause" viewBox="0 0 24 24"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg>
      </span>
      <span>${f.name}</span>
    </button>
  `).join('');

  verdictEl.innerHTML = '<p>Pilih gejala di atas untuk mendengarkan contoh suara kerusakan dan melihat saran dari mekanik kami.</p>';

  let ctx = null;
  let analyser = null;
  let activeId = null;
  let stopFn = null;

  function stopAudio() {
    if (stopFn) {
      stopFn();
      stopFn = null;
    }
    activeId = null;
    [...faultsEl.children].forEach((b) => b.setAttribute('aria-pressed', 'false'));
  }

  function startFaultSound(fault) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctx) {
      ctx = new AudioCtx();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();

    const master = ctx.createGain();
    master.gain.value = 0.28;
    master.connect(analyser);

    const nodes = [];
    const timers = [];

    const noiseBuffer = (() => {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return buf;
    })();

    if (fault.kind === 'knock' || fault.kind === 'rattle') {
      const rate = fault.kind === 'knock' ? 140 : 75;
      const baseFreq = fault.kind === 'knock' ? 175 : 320;
      const pulse = () => {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = fault.kind === 'knock' ? 'triangle' : 'square';
        osc.frequency.setValueAtTime(baseFreq + Math.random() * 40, t);
        osc.frequency.exponentialRampToValueAtTime(55, t + 0.06);
        g.gain.setValueAtTime(0.8, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        osc.connect(g).connect(master);
        osc.start(t);
        osc.stop(t + 0.08);
      };
      pulse();
      timers.push(setInterval(pulse, rate));
    } else if (fault.kind === 'squeal') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 2850;
      lfo.frequency.value = 7;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain).connect(osc.frequency);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2900;
      filter.Q.value = 8;
      osc.connect(filter).connect(master);
      osc.start();
      lfo.start();
      nodes.push(osc, lfo);
    } else if (fault.kind === 'hum') {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.value = 115;
      osc2.frequency.value = 230;
      const g2 = ctx.createGain();
      g2.gain.value = 0.3;
      osc.connect(master);
      osc2.connect(g2).connect(master);
      osc.start();
      osc2.start();
      nodes.push(osc, osc2);
    } else {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = fault.kind === 'hiss' ? 'highpass' : 'bandpass';
      filter.frequency.value = fault.kind === 'hiss' ? 3200 : 950;
      filter.Q.value = fault.kind === 'hiss' ? 1.5 : 3.5;
      src.connect(filter).connect(master);
      src.start();
      nodes.push(src);
    }

    stopFn = () => {
      timers.forEach(clearInterval);
      nodes.forEach((n) => { try { n.stop(); } catch (_) {} });
      master.disconnect();
    };
  }

  faultsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button.fault');
    if (!btn) return;
    const id = btn.dataset.id;
    const fault = FAULTS.find((f) => f.id === id);
    if (!fault) return;

    const wasActive = activeId === id;
    stopAudio();
    if (wasActive) return;

    activeId = id;
    btn.setAttribute('aria-pressed', 'true');
    const tagCls = fault.level === 'stop' ? 'stop' : fault.level === 'ok' ? 'ok' : '';
    verdictEl.innerHTML = `<span class="tag ${tagCls}">${fault.tag}</span><p>${fault.verdict}</p>`;
    startFaultSound(fault);
  });

  // Oscilloscope loop
  const sg = scope.getContext('2d');
  const buf = new Uint8Array(256);
  function drawScope() {
    const r = scope.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    if (scope.width !== w || scope.height !== h) {
      scope.width = w;
      scope.height = h;
    }
    sg.clearRect(0, 0, w, h);
    sg.strokeStyle = 'rgba(255,255,255,0.12)';
    sg.lineWidth = 1;
    sg.beginPath();
    sg.moveTo(0, h / 2);
    sg.lineTo(w, h / 2);
    sg.stroke();

    sg.strokeStyle = '#ffbe0b';
    sg.lineWidth = 3;
    sg.beginPath();
    if (analyser && activeId) {
      analyser.getByteTimeDomainData(buf);
      for (let i = 0; i < buf.length; i++) {
        const x = (i / (buf.length - 1)) * w;
        const y = ((buf[i] - 128) / 128) * (h * 0.42) + h / 2;
        if (i === 0) sg.moveTo(x, y);
        else sg.lineTo(x, y);
      }
    } else {
      sg.moveTo(0, h / 2);
      sg.lineTo(w, h / 2);
    }
    sg.stroke();
    requestAnimationFrame(drawScope);
  }
  requestAnimationFrame(drawScope);
})();

// ----- 5. Mileage & wear (mechanical rolling odometer + damped wheel + auto-roll on first view)
(function initWear() {
  const odo = document.getElementById('odo');
  const kmInput = document.getElementById('km');
  const kmOut = document.getElementById('km-out');
  const wheel = document.getElementById('wheel');
  const gauges = document.getElementById('gauges');
  const wearText = document.getElementById('wear-text');
  const wearCost = document.getElementById('wear-cost');
  const road = document.querySelector('.road');
  if (!odo || !kmInput || !gauges) return;

  odo.innerHTML = '<div><span></span></div>'.repeat(6);
  for (const s of odo.querySelectorAll('span')) {
    s.innerHTML = Array.from({ length: 11 }, (_, i) => `<b>${i % 10}</b>`).join('');
  }
  const reels = [...odo.querySelectorAll('span')];

  wheel.innerHTML = `
    <g id="wheel-spin">
      <circle class="tire" cx="0" cy="0" r="46"/>
      <circle class="rim" cx="0" cy="0" r="28"/>
      <line class="spoke" x1="0" y1="-26" x2="0" y2="26"/>
      <line class="spoke" x1="-25" y1="-8" x2="25" y2="8"/>
      <line class="spoke" x1="-15" y1="21" x2="15" y2="-21"/>
      <circle class="cap" cx="0" cy="0" r="8"/>
    </g>
  `;
  const wheelSpin = document.getElementById('wheel-spin');

  gauges.innerHTML = WEAR.map((w) => `
    <article class="gauge" data-id="${w.id}">
      <h3><span>${w.name}</span><span class="pct">0%</span></h3>
      <div class="meter"><i></i></div>
      <p>${w.note}</p>
    </article>
  `).join('');

  const cards = [...gauges.children];
  let shown = 0;
  let raf = 0;

  function renderWear(km) {
    const k = km / 60000;
    const width = kmInput.clientWidth || 300;
    const travel = Math.max(0, width - 56);
    wheel.style.setProperty('--x', `${(k * 100).toFixed(2)}%`);
    wheelSpin.setAttribute('transform', `rotate(${((travel * k) / (Math.PI * 56)) * 360})`);

    // Mechanical odometer: each drum rolls only when the digit before it passes 9 -> 0
    reels.forEach((r, i) => {
      const unit = 10 ** (5 - i);
      const whole = Math.floor(km / unit) % 10;
      const rest = (km % unit) / unit;
      const turn = unit === 1 ? km % 10 : whole + clamp01((rest - 0.9) * 10);
      r.style.transform = `translateY(${(-turn * 1.24).toFixed(4)}em)`;
    });

    let total = 0;
    WEAR.forEach((w, idx) => {
      const ratio = km / w.limit;
      const p = Math.min(100, Math.round(ratio * 100));
      const card = cards[idx];
      if (card) {
        card.style.setProperty('--w', Math.min(1, ratio).toFixed(3));
        card.querySelector('.pct').textContent = `${p}%`;
        card.classList.toggle('warn', ratio >= 0.7 && ratio < 1);
        card.classList.toggle('bad', ratio >= 1);
      }
      if (ratio >= 1) total += w.cost;
    });
    wearCost.textContent = fmtRp(total);
  }

  function updateLabel() {
    const km = Number(kmInput.value);
    kmOut.textContent = `${new Intl.NumberFormat('id-ID').format(km)} km`;
    const due = WEAR.filter((w) => km / w.limit >= 1).map((w) => w.name.toLowerCase());
    if (km === 0) {
      wearText.textContent = 'Mobil baru selesai diservis berkala. Semua komponen dalam kondisi prima.';
    } else if (due.length === 0) {
      wearText.textContent = 'Masih dalam batas aman, meski oli mesin mulai mendekati jadwal ganti.';
    } else {
      wearText.textContent = `Komponen yang sudah waktunya diganti: ${due.join(', ')}.`;
    }
  }

  function tick() {
    raf = 0;
    const goal = Number(kmInput.value);
    shown += (goal - shown) * 0.24;
    if (Math.abs(goal - shown) < 4 || isReduced()) shown = goal;
    renderWear(shown);
    if (shown !== goal) raf = requestAnimationFrame(tick);
  }

  function go() {
    updateLabel();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  kmInput.addEventListener('input', go);
  window.addEventListener('resize', () => renderWear(shown));
  renderWear(0);
  updateLabel();

  if (road && typeof IntersectionObserver !== 'undefined') {
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      if (Number(kmInput.value) === 0) {
        kmInput.value = '15000';
        go();
      }
    }, { threshold: 0.6 }).observe(road);
  }
})();

// ----- 6. Booking form & ticket
(function initBooking() {
  const form = document.getElementById('form');
  const carSelect = document.getElementById('f-car');
  const daysEl = document.getElementById('days');
  const hoursEl = document.getElementById('hours');
  const plateInput = document.getElementById('f-plate');
  const phoneInput = document.getElementById('f-phone');
  const errPlate = document.getElementById('e-plate');
  const errPhone = document.getElementById('e-phone');
  const ticket = document.getElementById('ticket');
  const tCar = document.getElementById('t-car');
  const tPlate = document.getElementById('t-plate');
  const tService = document.getElementById('t-service');
  const tWhen = document.getElementById('t-when');
  const tPrice = document.getElementById('t-price');
  if (!form || !fService) return;

  if (carSelect) {
    carSelect.innerHTML = CAR_GROUPS.map((g) =>
      `<optgroup label="${g.label}">${g.cars.map((c) => `<option value="${c}" data-engine="${g.engine}">${c}</option>`).join('')}</optgroup>`
    ).join('');
  }

  function getBookingTrans() {
    return form.querySelector('input[name="trans"]:checked')?.value || 'manual';
  }
  function getBookingEngine() {
    return form.querySelector('input[name="engine"]:checked')?.value || 'bensin';
  }

  function populateServiceOptions(trans, engine, selectedId) {
    const prevId = selectedId || fService.value || SERVICES[0].id;
    fService.innerHTML = SERVICES.map((base) => {
      const s = resolveService(base, trans, engine);
      return `<option value="${s.id}">${s.name} (mulai ${fmtRp(s.price)})</option>`;
    }).join('');
    fService.value = prevId;
  }
  populateServiceOptions(getBookingTrans(), getBookingEngine());

  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const days = [];
  const d = new Date();
  while (days.length < 5) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) {
      days.push({
        label: `${dayNames[d.getDay()]} ${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`,
        sat: d.getDay() === 6,
      });
    }
  }
  daysEl.innerHTML = days.map((item, i) => `
    <label class="chip">
      <input type="radio" name="day" value="${item.label}" data-sat="${item.sat}" ${i === 0 ? 'checked' : ''}>
      <span>${item.label}</span>
    </label>
  `).join('');

  const slots = ['08.00', '10.00', '12.00', '14.00', '16.00'];
  hoursEl.innerHTML = slots.map((h, i) => `
    <label class="chip">
      <input type="radio" name="hour" value="${h}" ${i === 0 ? 'checked' : ''}>
      <span>${h}</span>
    </label>
  `).join('');

  function syncSaturday() {
    const selDay = form.querySelector('input[name="day"]:checked');
    const isSat = selDay?.dataset.sat === 'true';
    const hourInputs = [...form.querySelectorAll('input[name="hour"]')];
    hourInputs.forEach((inp) => {
      const hr = parseInt(inp.value, 10);
      inp.disabled = isSat && hr >= 13;
    });
    const checkedHour = form.querySelector('input[name="hour"]:checked');
    if (!checkedHour || checkedHour.disabled) {
      const firstValid = hourInputs.find((i) => !i.disabled);
      if (firstValid) firstValid.checked = true;
    }
  }

  function updateTicket() {
    syncSaturday();
    const trans = getBookingTrans();
    const engine = getBookingEngine();
    const base = SERVICES.find((s) => s.id === fService.value) || SERVICES[0];
    const svc = resolveService(base, trans, engine);
    const day = form.querySelector('input[name="day"]:checked')?.value || '—';
    const hour = form.querySelector('input[name="hour"]:checked')?.value || '—';
    const plate = plateInput.value.trim().toUpperCase();
    const transLabel = trans === 'matic' ? 'Matic' : 'Manual';
    const engLabel = engine === 'diesel' ? 'Diesel' : engine === 'klasik' ? 'Mobil Tua' : 'Bensin';
    if (tCar) tCar.textContent = carSelect ? `${carSelect.value} · ${engLabel} ${transLabel}` : `${engLabel} ${transLabel}`;
    tPlate.textContent = plate || '—';
    tService.textContent = svc.name;
    tWhen.textContent = `${day}, ${hour} WIB`;
    tPrice.textContent = `mulai ${fmtRp(svc.price)}`;
  }

  syncBookingFilter = (trans, engine, serviceId) => {
    const radioT = form.querySelector(`input[name="trans"][value="${trans}"]`);
    if (radioT) radioT.checked = true;
    const radioE = form.querySelector(`input[name="engine"][value="${engine}"]`);
    if (radioE) radioE.checked = true;
    populateServiceOptions(trans, engine, serviceId);
    ticket.classList.remove('done');
    updateTicket();
  };

  form.addEventListener('input', () => {
    ticket.classList.remove('done');
    updateTicket();
  });
  form.addEventListener('change', (e) => {
    if (e.target === carSelect) {
      const opt = carSelect.selectedOptions?.[0];
      const autoEng = opt?.dataset?.engine;
      if (autoEng) {
        const radioE = form.querySelector(`input[name="engine"][value="${autoEng}"]`);
        if (radioE) radioE.checked = true;
      }
    }
    if (e.target === carSelect || e.target.name === 'trans' || e.target.name === 'engine') {
      const nextTrans = getBookingTrans();
      const nextEngine = getBookingEngine();
      populateServiceOptions(nextTrans, nextEngine);
      priceUI.setFilter(nextTrans, nextEngine);
      stage?.setTrans(nextTrans);
    }
    ticket.classList.remove('done');
    updateTicket();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const plateClean = plateInput.value.replace(/[^a-zA-Z0-9]/g, '');
    const phoneClean = phoneInput.value.replace(/\D/g, '');
    let ok = true;

    if (plateClean.length < 4) {
      errPlate.textContent = 'Masukkan nomor polisi yang valid (mis. AA 1408 WP).';
      plateInput.setAttribute('aria-invalid', 'true');
      ok = false;
    } else {
      errPlate.textContent = '';
      plateInput.removeAttribute('aria-invalid');
    }

    if (phoneClean.length < 9) {
      errPhone.textContent = 'Masukkan minimal 9 digit nomor HP / WhatsApp.';
      phoneInput.setAttribute('aria-invalid', 'true');
      ok = false;
    } else {
      errPhone.textContent = '';
      phoneInput.removeAttribute('aria-invalid');
    }

    updateTicket();
    if (ok) ticket.classList.add('done');
  });

  updateTicket();
})();

// ----- 7. Footer open hours & interactive variable-font wave (matching reference)
(function initFooter() {
  const mark = document.getElementById('mark');
  if (mark) {
    const label = mark.textContent.trim() || 'Syahid Workshop Wonosobo';
    mark.innerHTML = [...label].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    const letters = [...mark.children];
    const width = letters.map(() => 62);
    let x = null;
    let raf = 0;
    const tick = () => {
      raf = 0;
      let busy = false;
      const centers = letters.map((l) => {
        const r = l.getBoundingClientRect();
        return r.left + r.width / 2;
      });
      letters.forEach((l, i) => {
        const goal = x === null ? 62 : 52 + 98 * Math.exp(-(((centers[i] - x) / (Math.max(1, window.innerWidth) * 0.1)) ** 2));
        width[i] += (goal - width[i]) * 0.16;
        if (Math.abs(goal - width[i]) > 0.4) busy = true;
        l.style.fontStretch = `${width[i].toFixed(1)}%`;
      });
      if (busy) raf = requestAnimationFrame(tick);
    };
    const go = (v) => {
      x = v;
      if (!raf && !isReduced()) raf = requestAnimationFrame(tick);
    };
    mark.addEventListener('pointermove', (e) => go(e.clientX));
    mark.addEventListener('pointerleave', () => go(null));
  }

  const openEl = document.getElementById('open');
  if (!openEl) return;
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: HOURS.tz,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const get = (t) => parts.find((p) => p.type === t)?.value;
    const wd = get('weekday');
    const mins = Number(get('hour')) * 60 + Number(get('minute'));
    const toMin = (s) => {
      const [h, m] = s.split(':').map(Number);
      return h * 60 + m;
    };
    let isOpen = false;
    if (['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(wd)) {
      isOpen = mins >= toMin(HOURS.weekday.from) && mins < toMin(HOURS.weekday.to);
    } else if (wd === 'Sat') {
      isOpen = mins >= toMin(HOURS.saturday.from) && mins < toMin(HOURS.saturday.to);
    }
    openEl.textContent = isOpen ? 'Sedang buka' : 'Sedang tutup';
  } catch (_) {
    openEl.textContent = '';
  }
})();
