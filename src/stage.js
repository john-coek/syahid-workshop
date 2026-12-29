// WebGL stage: one fixed canvas, three procedural models (hero engine, cutaway cylinder, exploded parts)
// blended by scroll state. Everything here is a pure function of the state passed in, so it rewinds on upward scroll.
import * as THREE from '../vendor/three.module.min.js';
import { makeEnvironment, createMaterials, makeBlobTexture } from './materials.js';
import { buildHeroEngine } from './hero-engine.js';
import { buildCutaway } from './cutaway.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

// Where the model centre lands on screen and how many world units fit vertically.
const LAYOUT = {
  desktop: {
    hero: { ax: 0.73, ay: 0.45, fitW: 6.4, fitH: 4.2, fillX: 0.52, fillY: 0.72 },
    cut: { ax: 0.65, ay: 0.52, fitW: 4.6, fitH: 4.9, fillX: 0.38, fillY: 0.84 },
    parts: { ax: 0.74, ay: 0.48, fitW: 6.2, fitH: 5.0, fillX: 0.48, fillY: 0.8 },
  },
  mobile: {
    hero: { ax: 0.5, ay: 0.25, fitW: 6.4, fitH: 4.2, fillX: 0.9, fillY: 0.32 },
    cut: { ax: 0.5, ay: 0.26, fitW: 4.6, fitH: 4.9, fillX: 0.74, fillY: 0.36 },
    parts: { ax: 0.5, ay: 0.25, fitW: 6.2, fitH: 5.0, fillX: 0.86, fillY: 0.36 },
  },
};

function makeFader(root) {
  const mats = new Set();
  root.traverse((o) => {
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
  });
  mats.forEach((m) => {
    m.userData.baseOpacity = m.opacity ?? 1;
    m.userData.baseTransparent = !!m.transparent;
  });
  let last = 1;
  return (a) => {
    if (Math.abs(a - last) < 0.002) return;
    last = a;
    mats.forEach((m) => {
      m.transparent = a < 0.995 || m.userData.baseTransparent;
      m.opacity = m.userData.baseOpacity * a;
    });
  };
}

export async function createStage(canvas) {
  const attrs = { antialias: true, alpha: true, powerPreference: 'high-performance' };
  const gl = canvas.getContext('webgl2', attrs) ||
    canvas.getContext('webgl', attrs) ||
    canvas.getContext('webgl2', { alpha: true }) ||
    canvas.getContext('webgl', { alpha: true });
  if (!gl) throw new Error('WebGL unavailable');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const FOV_T = Math.tan((24 * Math.PI) / 360);

  const env = makeEnvironment(renderer);
  const blob = makeBlobTexture();

  // lights
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9db4c4, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(4, 7, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xcfe4ff, 0.9);
  fill.position.set(-6, 2, 4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xfff0d8, 0.8);
  rim.position.set(-2, 4, -6);
  scene.add(rim);

  const shadowSprite = (w, h, y) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 1 }));
    s.scale.set(w, h, 1);
    s.position.set(0, y, -0.3);
    s.renderOrder = -1;
    return s;
  };

  // ----- hero
  const Mh = createMaterials(env);
  const hero = buildHeroEngine(Mh);
  const heroPivot = new THREE.Group();
  const heroYaw = new THREE.Group();
  heroPivot.add(heroYaw);
  heroYaw.add(hero.root);
  heroPivot.rotation.x = 0.26;
  const heroShadow = shadowSprite(7.4, 1.1, -2.1);
  scene.add(heroShadow);
  scene.add(heroPivot);
  const fadeHero = makeFader(hero.root);

  // ----- cutaway
  const Mc = createMaterials(env);
  const cut = buildCutaway(Mc);
  const cutPivot = new THREE.Group();
  cutPivot.add(cut.root);
  const cutShadow = shadowSprite(4.2, 0.6, -2.55);
  scene.add(cutShadow);
  scene.add(cutPivot);

  // ----- exploded parts (loaded lazily, after the first view)
  const partsPivot = new THREE.Group();
  scene.add(partsPivot);
  const partsShadow = shadowSprite(5.6, 0.7, -2.7);
  scene.add(partsShadow);
  let parts = null;
  let setExplode = null;
  let activeTrans = 'manual';
  const pstate = { current: 0, s: 0, e: 0 };
  async function loadParts() {
    try {
      const mod = await import('./parts.js');
      const Mp = createMaterials(env);
      parts = mod.createParts(THREE, Mp);
      setExplode = mod.setExplode;
      parts.services.forEach((svc) => {
        svc.group.visible = false;
        partsPivot.add(svc.group);
      });
      parts.setTrans?.(activeTrans);
      return parts.services.map((s) => ({ id: s.id, label: s.label }));
    } catch (err) {
      console.warn('Exploded parts failed to load', err);
      return [];
    }
  }

  let W = 1;
  let H = 1;
  let mobile = false;
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    mobile = W < 900 || W / H < 0.9;
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  resize();

  function viewHeightFor(l) {
    return Math.max(l.fitH / l.fillY, l.fitW / (l.fillX * (W / H)));
  }

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const cam = { ax: null, ay: null, vh: null };
  let heroAngle = 0;
  let yawDrag = 0;
  let pitchDrag = 0;
  let time = 0;
  let cutAngle = 0;
  let activeSvc = 0;

  function update(S, dt, now = performance.now()) {
    time += dt;
    const lay = mobile ? LAYOUT.mobile : LAYOUT.desktop;
    const t1 = smooth(0, 1, S.morph1);
    const t2 = smooth(0, 1, S.morph2);

    // camera framing: blend targets and smoothly damp camera aim (matching reference rate 9)
    const a1 = { ax: lerp(lay.hero.ax, lay.cut.ax, t1), ay: lerp(lay.hero.ay, lay.cut.ay, t1), vh: lerp(viewHeightFor(lay.hero), viewHeightFor(lay.cut), t1) };
    const targetAx = lerp(a1.ax, lay.parts.ax, t2);
    const targetAy = lerp(a1.ay, lay.parts.ay, t2);
    const targetVh = lerp(a1.vh, viewHeightFor(lay.parts), t2);
    if (cam.ax === null) {
      cam.ax = targetAx;
      cam.ay = targetAy;
      cam.vh = targetVh;
    } else {
      cam.ax = damp(cam.ax, targetAx, 9, dt);
      cam.ay = damp(cam.ay, targetAy, 9, dt);
      cam.vh = damp(cam.vh, targetVh, 9, dt);
    }
    const dist = cam.vh / (2 * FOV_T);
    camera.position.set(0, 0, dist);
    camera.setViewOffset(W, H, -(cam.ax - 0.5) * W, -(cam.ay - 0.5) * H, W, H);

    // pointer parallax
    pointer.sx = damp(pointer.sx, pointer.x, 4, dt);
    pointer.sy = damp(pointer.sy, pointer.y, 4, dt);

    // ----- hero engine
    const heroA = 1 - smooth(0.12, 0.62, t1);
    heroPivot.visible = heroA > 0.01;
    heroShadow.visible = heroPivot.visible;
    if (heroPivot.visible) {
      if (S.angle !== undefined) {
        heroAngle = (S.angle * Math.PI) / 180;
      } else {
        const rps = 0.5 + clamp01((S.rpm - 850) / 5960) * 2.6;
        heroAngle += dt * rps * Math.PI * 2;
      }
      yawDrag = damp(yawDrag, S.dragYaw || 0, 12, dt);
      pitchDrag = damp(pitchDrag, S.dragPitch || 0, 12, dt);
      hero.setCrank(heroAngle);
      heroYaw.rotation.y = lerp(-0.62 + yawDrag + pointer.sx * 0.1, 1.45, t1);
      heroPivot.rotation.x = lerp(0.27 + pitchDrag - pointer.sy * 0.05, 0.1, t1);
      const shake = S.shake !== undefined ? S.shake : clamp01((S.rpm - 850) / 6000) * 0.012;
      hero.engine.position.x = -0.1 + Math.cos(now * 0.113) * shake;
      hero.engine.position.y = -0.35 + Math.sin(now * 0.09) * shake;
      hero.engine.rotation.x = Math.sin(now * 0.071) * shake * 0.35;
      const introScale = lerp(0.9, 1, S.introEase ?? 1);
      const sc = lerp(1, 0.78, t1) * introScale;
      heroPivot.scale.setScalar(sc);
      heroPivot.position.y = lerp(0, 0.25, t1);
      fadeHero(heroA);
      heroShadow.material.opacity = heroA * (S.introEase ?? 1);
    }

    // ----- cutaway
    const cutA = smooth(0.38, 0.88, t1) * (1 - smooth(0.05, 0.55, t2));
    cutPivot.visible = cutA > 0.01;
    cutShadow.visible = cutPivot.visible;
    if (cutPivot.visible) {
      cut.setOpacity(cutA);
      const targetTheta = S.cutAngle !== undefined ? S.cutAngle : S.theta;
      cutAngle = damp(cutAngle, targetTheta, 11, dt);
      if (Math.abs(targetTheta - cutAngle) < 0.02) cutAngle = targetTheta;
      cut.update(cutAngle, time);
      cutPivot.rotation.y = -0.1 + pointer.sx * 0.08 + Math.sin(S.sway * 6.0) * 0.03;
      cutPivot.rotation.x = -0.03 + pointer.sy * 0.03;
      cutPivot.scale.setScalar(lerp(0.88, 1, smooth(0.3, 1, t1)) * lerp(1, 0.86, t2));
      cutPivot.position.y = lerp(-0.2, 0, t1);
      cutShadow.material.opacity = cutA;
    }

    // ----- parts
    const partsOn = parts && t2 > 0.02;
    partsPivot.visible = !!partsOn;
    partsShadow.visible = !!partsOn;
    if (partsOn) {
      activeSvc = S.svc;
      const swap = pstate.current !== activeSvc;
      let eTarget = S.svcOpen;
      let sTarget = 1;
      if (swap) {
        eTarget = 0;
        if (pstate.e < 0.06) sTarget = 0;
        if (pstate.s < 0.03) {
          parts.services[pstate.current].group.visible = false;
          pstate.current = activeSvc;
        }
      }
      pstate.e = damp(pstate.e, eTarget, swap ? 14 : 4.5, dt);
      pstate.s = damp(pstate.s, sTarget, 9, dt);
      const svc = parts.services[pstate.current];
      svc.group.visible = true;
      setExplode(svc, smooth(0, 1, pstate.e));
      const v = svc.view || { yaw: -0.5, pitch: 0.25, scale: 1 };
      const grow = smooth(0.25, 1, t2);
      partsPivot.scale.setScalar(Math.max(0.0001, (v.scale || 1) * pstate.s * grow));
      partsPivot.rotation.y = v.yaw + Math.sin(now * 0.0005) * 0.28 + pointer.sx * 0.12;
      partsPivot.rotation.x = v.pitch - pointer.sy * 0.06;
      partsPivot.position.y = lerp(-0.4, 0, grow);
      if (svc.spin) svc.spin(time);
      partsShadow.material.opacity = grow * pstate.s;
    }
  }

  function render() {
    const r = canvas.getBoundingClientRect();
    if (r.width > 1 && r.height > 1 && (Math.round(r.width) !== W || Math.round(r.height) !== H)) {
      resize();
    }
    renderer.render(scene, camera);
  }

  function dispose() {
    renderer.dispose();
  }

  return {
    update,
    render,
    resize,
    dispose,
    loadParts,
    setTrans(trans) {
      activeTrans = trans;
      parts?.setTrans?.(trans);
    },
    setPointer(x, y) {
      pointer.x = x;
      pointer.y = y;
    },
    renderer,
    get hasParts() {
      return !!parts;
    },
  };
}
