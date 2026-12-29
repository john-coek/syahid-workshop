// Single-cylinder cutaway built from flat red "cut faces", a half bore and real 3D moving parts.
// Everything is a pure function of crank angle theta (0..720 degrees), so scrolling back rewinds it.
import * as THREE from '../vendor/three.module.min.js';
import { GEOM, pinY, valveLift } from './physics.js';

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const CUT_RED = 0xd9231f;
const VALVE_TILT = 14 * D2R;
const SEAT_Y = 1.597;
const SEAT_X = 0.28;
const LIFT_MAX = 0.14;
const CAM_PEAK = { intake: 100, exhaust: 620 };
const ROOF = (x) => 1.72 - 0.44 * Math.abs(x);

function ribbon(points, width, { closed = false, a = -width / 2, b = width / 2 } = {}) {
  const n = points.length;
  const pos = [];
  const idx = [];
  const nrm = (p, q) => {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  for (let i = 0; i < n; i++) {
    const prev = closed ? points[(i - 1 + n) % n] : points[Math.max(0, i - 1)];
    const next = closed ? points[(i + 1) % n] : points[Math.min(n - 1, i + 1)];
    const cur = points[i];
    const n1 = i === 0 && !closed ? nrm(cur, next) : nrm(prev, cur);
    const n2 = i === n - 1 && !closed ? nrm(prev, cur) : nrm(cur, next);
    let mx = n1[0] + n2[0];
    let my = n1[1] + n2[1];
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml;
    my /= ml;
    const dot = Math.max(0.5, mx * n1[0] + my * n1[1]);
    const k = 1 / dot;
    pos.push(cur[0] + mx * a * k, cur[1] + my * a * k, 0, cur[0] + mx * b * k, cur[1] + my * b * k, 0);
  }
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n;
    const a0 = i * 2;
    const b0 = i * 2 + 1;
    const a1 = j * 2;
    const b1 = j * 2 + 1;
    idx.push(a0, b0, a1, b0, b1, a1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function polyGeo(points) {
  const s = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], p[1])));
  return new THREE.ShapeGeometry(s, 24);
}

function ellipsePts(cx, cy, rx, ry, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildCutaway(M) {
  const root = new THREE.Group();
  const model = new THREE.Group();
  model.position.y = -0.85;
  root.add(model);

  const flat = (hex, opts = {}) => new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, ...opts });
  const addFlat = (geo, mat, z, parent = model) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.z = z;
    parent.add(m);
    return m;
  };

  // ----- outlines
  const outer = [[-1.05, -0.45], [-1.05, 2.35], [-0.95, 2.6], [-0.75, 2.8], [-0.55, 2.87], [-0.3, 2.8], [-0.1, 2.6], [0, 2.55], [0.1, 2.6], [0.3, 2.8], [0.55, 2.87], [0.75, 2.8], [0.95, 2.6], [1.05, 2.35], [1.05, -0.45]]
    .concat(ellipsePts(0, -0.45, 1.05, -0.78, 0, Math.PI, 28).slice(1, -1).map((p) => p));
  // The polygon above is clockwise starting up the left side; reverse so it is CCW for ribbon sidedness.
  const outerCCW = outer.slice().reverse();

  // fills (behind everything)
  addFlat(polyGeo(outerCCW), flat(0xdde3e8), -0.6);
  // cam chamber lighter
  addFlat(polyGeo([[-1.05, 2.12], [-1.05, 2.35], [-0.95, 2.6], [-0.75, 2.8], [-0.55, 2.87], [-0.3, 2.8], [-0.1, 2.6], [0, 2.55], [0.1, 2.6], [0.3, 2.8], [0.55, 2.87], [0.75, 2.8], [0.95, 2.6], [1.05, 2.35], [1.05, 2.12]]), flat(0xf0f4f6), -0.59);
  // head mass
  addFlat(polyGeo([[-1.05, 1.5], [1.05, 1.5], [1.05, 2.12], [-1.05, 2.12]]), flat(0xa9b4bf), -0.59);
  // water jackets
  [-1, 1].forEach((s) => {
    const x0 = s * 0.6;
    const x1 = s * 0.98;
    const jacket = [[x0, 0.3], [x1, 0.3], [x1, 1.44], [x0, 1.44]];
    addFlat(polyGeo(s < 0 ? jacket.slice().reverse() : jacket), flat(0xbddbe8), -0.58);
    // block mass behind jacket
  });
  // block mass (grey) between bore and jackets + crankcase wall tone
  addFlat(polyGeo([[-1.05, -0.45], [1.05, -0.45], [1.05, 1.5], [-1.05, 1.5]]), flat(0xb3bec8), -0.595);

  // cavity polygon (bore + crankcase)
  const crankCav = ellipsePts(0, -0.45, 0.95, 0.55, 0, Math.PI, 28);
  const cavity = [[0.5, 1.5], [0.5, 0.15], [0.9, 0.1], [0.95, -0.45]].concat(crankCav.slice(1, -1).map((p) => p)).concat([[-0.95, -0.45], [-0.9, 0.1], [-0.5, 0.15], [-0.5, 1.5], [-0.1, 1.72], [0.1, 1.72]]);
  // crankCav goes from (0.95,-0.45) around the bottom to (-0.95,-0.45): (angles 0..PI at ry>0 would go up) -> invert y offset
  const crankBottom = ellipsePts(0, -0.45, 0.95, -0.55, 0, Math.PI, 28).slice(1, -1);
  const cavityPts = [[0.5, 1.5], [0.5, 0.15], [0.9, 0.1], [0.95, -0.45]].concat(crankBottom).concat([[-0.95, -0.45], [-0.9, 0.1], [-0.5, 0.15], [-0.5, 1.5], [0, 1.72]]);
  void cavity;
  addFlat(polyGeo(cavityPts), flat(0x687a89), -0.57);
  // soft lighter disc behind the crank
  addFlat(new THREE.CircleGeometry(0.66, 40), flat(0x8296a5), -0.565);

  // half bore (back wall) in 3D
  const boreGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.35, 48, 1, true, Math.PI / 2, Math.PI);
  const bore = new THREE.Mesh(boreGeo, new THREE.MeshStandardMaterial({ color: 0xb9c6d0, roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide, envMap: M.steel.envMap }));
  bore.position.y = 0.825;
  model.add(bore);
  // honing lines
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.499, 0.004, 4, 48, Math.PI), new THREE.MeshBasicMaterial({ color: 0x7e8d99 }));
    ring.rotation.z = Math.PI;
    ring.rotation.y = Math.PI;
    ring.position.y = 0.4 + i * 0.3;
    model.add(ring);
  }

  // oil in the sump
  const oilPts = [];
  const oilA0 = Math.asin((-0.8 + 0.45) / -0.55 * -1);
  void oilA0;
  for (let i = 0; i <= 30; i++) {
    const a = 0.65 + ((Math.PI - 1.3) * i) / 30;
    oilPts.push([0.95 * Math.cos(a), -0.45 - 0.55 * Math.sin(a)]);
  }
  addFlat(polyGeo(oilPts.reverse()), flat(0xe8962e), 0.0);

  // ----- red cut-face ribbons (drawn inside the cavity edge / inside the outer edge)
  const redMat = flat(CUT_RED);
  const W = 0.085;
  const addRibbon = (pts, mat, opts, z) => addFlat(ribbon(pts, W, opts), mat, z);
  addRibbon(outerCCW, redMat, { closed: true, a: 0, b: W * 1.15 }, 0.02);
  // cavity chain A (roof centre between the valve seats), chain B (rest), both outside the cavity
  const chainA = [[-0.14, ROOF(-0.14)], [-0.05, ROOF(-0.05)], [0, ROOF(0)], [0.05, ROOF(0.05)], [0.14, ROOF(0.14)]];
  const chainB = [[0.42, ROOF(0.42)], [0.5, 1.5], [0.5, 0.15], [0.9, 0.1], [0.95, -0.45]].concat(crankBottom).concat([[-0.95, -0.45], [-0.9, 0.1], [-0.5, 0.15], [-0.5, 1.5], [-0.42, ROOF(-0.42)]]);
  // chains are traced CCW around the cavity? B goes down the right wall first => clockwise about the cavity, left normal = outside.
  addRibbon(chainB, redMat, { a: 0, b: W }, 0.02);
  // chain A runs right-to-left visually? it goes left->right along the roof; left normal points up (outside)
  addRibbon(chainA, redMat, { a: 0, b: W }, 0.02);
  // head gasket line + jacket outlines
  const thin = (pts, closed = true) => addFlat(ribbon(pts, 0.035, { closed }), redMat, 0.018);
  [-1, 1].forEach((s) => {
    const x0 = s * 0.6;
    const x1 = s * 0.98;
    thin([[x0, 0.3], [x1, 0.3], [x1, 1.44], [x0, 1.44]], true);
  });
  addFlat(ribbon([[-1.05, 1.5], [-0.5, 1.5]], 0.04), flat(0x3b444b), 0.019);
  addFlat(ribbon([[0.5, 1.5], [1.05, 1.5]], 0.04), flat(0x3b444b), 0.019);
  // crank webs bolt lines
  addFlat(ribbon([[-0.9, 0.1], [-1.05, 0.1]], 0.05), redMat, 0.02);
  addFlat(ribbon([[0.9, 0.1], [1.05, 0.1]], 0.05), redMat, 0.02);

  // ----- ducts (red walls + coloured bore)
  const duct = (center, hwOuter, hwInner, innerColor, zOff = 0) => {
    const c = new THREE.CatmullRomCurve3(center.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', 0.4);
    const pts = c.getPoints(64).map((p) => [p.x, p.y]);
    addFlat(ribbon(pts, hwOuter * 2), redMat, 0.03 + zOff);
    addFlat(ribbon(pts, hwInner * 2), flat(innerColor), 0.034 + zOff);
    return c;
  };
  const intakeCenter = [[0.3, 1.64], [0.36, 1.86], [0.58, 2.02], [0.98, 2.06], [1.4, 2.03], [1.75, 1.82], [1.9, 1.5], [1.9, 1.1]];
  const exhaustCenter = [[-0.3, 1.64], [-0.36, 1.86], [-0.58, 2.02], [-0.98, 2.04], [-1.42, 1.94], [-1.78, 1.5], [-1.92, 0.9], [-1.86, 0.2], [-1.7, -0.4], [-1.45, -0.95]];
  // plenum disc first (under the duct)
  const plenumRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 12, 48), redMat);
  plenumRing.position.set(1.9, 1.0, 0.03);
  model.add(plenumRing);
  addFlat(new THREE.CircleGeometry(0.3, 40), flat(0xc3cbd2), 0.034).position.set(1.9, 1.0, 0.034);
  const intakeCurve = duct(intakeCenter, 0.17, 0.115, 0xdfe5ea);
  const exhaustCurve = duct(exhaustCenter, 0.17, 0.115, 0x4a5662);
  // highlight along the exhaust
  const hl = new THREE.CatmullRomCurve3(exhaustCenter.slice(2).map((p) => new THREE.Vector3(p[0] - 0.04, p[1], 0)), false, 'catmullrom', 0.4).getPoints(48).map((p) => [p.x, p.y]);
  addFlat(ribbon(hl, 0.025), flat(0x7e8c99), 0.036);
  const exhaustFlame = [new THREE.Color(0x3f4a70), new THREE.Color(0x56545e)];
  void exhaustFlame;

  // ----- crank
  const crank = new THREE.Group();
  model.add(crank);
  const cr = GEOM.crankR;
  const webShape = new THREE.Shape();
  // counterweight fan (bottom) + arm to the pin (top) + hub
  const cwR = 0.56;
  webShape.moveTo(0.0, 0.0);
  for (let i = 0; i <= 20; i++) {
    const a = -Math.PI / 2 - 1.05 + (2.1 * i) / 20;
    webShape.lineTo(Math.cos(a) * cwR, Math.sin(a) * cwR);
  }
  webShape.lineTo(0, 0);
  const web = new THREE.Mesh(new THREE.ExtrudeGeometry(webShape, { depth: 0.05, bevelEnabled: false, curveSegments: 12 }), M.steelDark);
  crank.add(web);
  const arm = new THREE.Shape();
  arm.moveTo(-0.12, 0);
  arm.lineTo(-0.1, cr);
  arm.absarc(0, cr, 0.1, Math.PI, 0, true);
  arm.lineTo(0.12, 0);
  arm.absarc(0, 0, 0.12, 0, Math.PI, true);
  const armMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(arm, { depth: 0.05, bevelEnabled: false, curveSegments: 12 }), M.steelDark);
  crank.add(armMesh);
  const goldY = new THREE.MeshStandardMaterial({ color: 0xf2c231, roughness: 0.35, metalness: 0.4 });
  const journal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 32), goldY);
  journal.rotation.x = Math.PI / 2;
  journal.position.z = 0.2;
  crank.add(journal);
  const pinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 24), goldY);
  pinMesh.rotation.x = Math.PI / 2;
  pinMesh.position.set(0, cr, 0.17);
  crank.add(pinMesh);
  const counterHole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.062, 20), M.steelLight);
  counterHole.rotation.x = Math.PI / 2;
  counterHole.position.set(0, -0.36, 0.025);
  crank.add(counterHole);
  crank.position.z = 0.04;

  // ----- connecting rod
  const rod = new THREE.Group();
  const rodShape = new THREE.Shape();
  const L = GEOM.rodL;
  rodShape.moveTo(-0.075, 0);
  rodShape.lineTo(-0.058, -0.2);
  rodShape.lineTo(-0.1, -(L - 0.2));
  rodShape.lineTo(-0.15, -L + 0.02);
  rodShape.absarc(0, -L, 0.17, Math.PI * 0.85, Math.PI * 0.15 + Math.PI * 2, false);
  rodShape.lineTo(0.15, -L + 0.02);
  rodShape.lineTo(0.1, -(L - 0.2));
  rodShape.lineTo(0.058, -0.2);
  rodShape.lineTo(0.075, 0);
  rodShape.absarc(0, 0, 0.075, 0, Math.PI, false);
  const rodMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(rodShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 16 }), M.steel);
  rodMesh.position.z = 0.07;
  rod.add(rodMesh);
  const bigEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.08, 28), goldY);
  bigEnd.rotation.x = Math.PI / 2;
  bigEnd.position.set(0, -L, 0.17);
  rod.add(bigEnd);
  model.add(rod);

  // ----- piston
  const piston = new THREE.Group();
  const pBody = new THREE.Mesh(new THREE.CylinderGeometry(0.484, 0.484, 0.5, 48), M.alu);
  pBody.position.y = -0.05;
  piston.add(pBody);
  const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.484, 0.03, 48), M.steelLight);
  crownCap.position.y = 0.215;
  piston.add(crownCap);
  [0.12, 0.07, 0.02].forEach((y) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.4865, 0.4865, 0.022, 48), M.steelDark);
    r.position.y = y;
    piston.add(r);
  });
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.96, 20), M.steelDark);
  wrist.rotation.x = Math.PI / 2;
  piston.add(wrist);
  const skirtCut = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.001, 24), M.rubber);
  void skirtCut;
  model.add(piston);

  // ----- valves, springs, cams
  const valves = {};
  const mkValve = (kind, side) => {
    const g = new THREE.Group(); // at seat; rotated to the valve axis; moves along -axis by lift
    const seat = new THREE.Vector3(SEAT_X * side, SEAT_Y, 0.04);
    const axis = new THREE.Vector3(Math.sin(VALVE_TILT) * side, Math.cos(VALVE_TILT), 0);
    const holder = new THREE.Group();
    holder.position.copy(seat);
    holder.rotation.z = -VALVE_TILT * side;
    model.add(holder);
    holder.add(g);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.035, 28), M.steelLight);
    g.add(head);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.1, 0.1, 20), M.steel);
    cone.position.y = 0.065;
    g.add(cone);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.86, 12), M.steelLight);
    stem.position.y = 0.4;
    g.add(stem);
    const retainer = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20), M.steelDark);
    retainer.position.y = 0.78;
    g.add(retainer);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 22), M.steelDark);
    bucket.position.y = 0.85;
    g.add(bucket);
    // spring: helix tube anchored at the guide, compressing with lift
    const pts = [];
    const turns = 7;
    for (let i = 0; i <= turns * 18; i++) {
      const t = i / (turns * 18);
      const a = t * turns * TAU;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.085, t * 0.3, Math.sin(a) * 0.085));
    }
    const springGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 18 * 2, 0.014, 6, false);
    const spring = new THREE.Mesh(springGeo, M.steel);
    const springHolder = new THREE.Group();
    springHolder.position.y = 0.46;
    springHolder.add(spring);
    holder.add(springHolder);
    // guide + seat ring
    const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 14), M.steelDark);
    guide.position.y = 0.4;
    holder.add(guide);
    // cam
    const tipLocal = 0.88 + 0.1; // top of bucket along the valve axis
    const camCenter = seat.clone().addScaledVector(axis, tipLocal + 0.11);
    const camGroup = new THREE.Group();
    camGroup.position.set(camCenter.x, camCenter.y, 0.06);
    const lobeShape = new THREE.Shape();
    for (let i = 0; i <= 64; i++) {
      const phi = (i / 64) * TAU;
      const d = Math.atan2(Math.sin(phi), Math.cos(phi));
      const r = 0.1 + 0.115 * Math.exp(-Math.pow(d / 0.55, 2));
      const x = r * Math.sin(phi);
      const y = -r * Math.cos(phi);
      if (i === 0) lobeShape.moveTo(x, y);
      else lobeShape.lineTo(x, y);
    }
    const lobe = new THREE.Mesh(new THREE.ExtrudeGeometry(lobeShape, { depth: 0.1, bevelEnabled: false }), M.gold);
    lobe.position.z = -0.03;
    camGroup.add(lobe);
    const camShaftHub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 14), M.steelDark);
    camShaftHub.rotation.x = Math.PI / 2;
    camGroup.add(camShaftHub);
    model.add(camGroup);
    valves[kind] = { g, springHolder, axis, camGroup, kind, seat };
  };
  mkValve('intake', 1);
  mkValve('exhaust', -1);

  // ----- spark plug and coil
  const plug = new THREE.Group();
  const cer = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.8, 18), M.ceramic);
  cer.position.y = 2.2;
  plug.add(cer);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 6), M.steelLight);
  shell.position.y = 1.9;
  plug.add(shell);
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12), M.steelDark);
  thread.position.y = 1.78;
  plug.add(thread);
  const coil = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.62, 0.3), M.black);
  coil.position.y = 2.88;
  plug.add(coil);
  const coilBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.3, 16), M.rubber);
  coilBoot.position.y = 2.5;
  plug.add(coilBoot);
  plug.position.z = 0.05;
  model.add(plug);

  // ----- gas
  const gasMat = new THREE.MeshBasicMaterial({ color: 0x8fd3ff, transparent: true, opacity: 0.5, depthWrite: false });
  const gasBore = new THREE.Mesh(new THREE.CylinderGeometry(0.478, 0.478, 1, 40), gasMat);
  gasBore.renderOrder = 6;
  model.add(gasBore);
  const prism = new THREE.Shape();
  prism.moveTo(-0.5, 1.5);
  prism.lineTo(-0.1, 1.72);
  prism.lineTo(0.1, 1.72);
  prism.lineTo(0.5, 1.5);
  prism.closePath();
  const gasChamberGeo = new THREE.ExtrudeGeometry(prism, { depth: 0.9, bevelEnabled: false });
  gasChamberGeo.translate(0, 0, -0.45);
  const gasChamber = new THREE.Mesh(gasChamberGeo, gasMat);
  gasChamber.renderOrder = 6;
  model.add(gasChamber);

  // spark glow
  const soft = softTexture();
  const sparkSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xffd34a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  sparkSprite.position.set(0, 1.7, 0.3);
  sparkSprite.renderOrder = 9;
  model.add(sparkSprite);

  // ----- particles
  const NC = 46;
  const NF = 26;
  const cylSeeds = Array.from({ length: NC }, () => [Math.random(), Math.random(), Math.random(), Math.random() * TAU]);
  const flowSeeds = Array.from({ length: NF }, (_, i) => [i / NF + Math.random() * 0.02, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12]);
  const mkPoints = (n, size) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const mat = new THREE.PointsMaterial({ size, map: soft, vertexColors: true, transparent: true, depthWrite: false, opacity: 0.95, sizeAttenuation: true });
    const p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    p.renderOrder = 8;
    model.add(p);
    return p;
  };
  const cylPts = mkPoints(NC, 0.085);
  const inPts = mkPoints(NF, 0.075);
  const outPts = mkPoints(NF, 0.08);
  const inPath = new THREE.CatmullRomCurve3(
    [[1.9, 1.1], [1.9, 1.5], [1.75, 1.82], [1.4, 2.03], [0.98, 2.06], [0.58, 2.02], [0.36, 1.86], [0.3, 1.64], [0.2, 1.3], [0.06, 1.0]].map((p) => new THREE.Vector3(p[0], p[1], 0.06))
  );
  const outPath = new THREE.CatmullRomCurve3(
    [[-0.06, 1.1], [-0.2, 1.4], [-0.3, 1.64], [-0.36, 1.86], [-0.58, 2.02], [-0.98, 2.04], [-1.42, 1.94], [-1.78, 1.5], [-1.92, 0.9], [-1.86, 0.2], [-1.7, -0.4], [-1.45, -0.95]].map((p) => new THREE.Vector3(p[0], p[1], 0.06))
  );

  // gas colours per phase
  const cBlue = new THREE.Color(0x7cc8ff);
  const cComp = new THREE.Color(0x4f86f0);
  const cFire = new THREE.Color(0xffd650);
  const cOrange = new THREE.Color(0xff7a1a);
  const cRed = new THREE.Color(0xc94a28);
  const cSmoke = new THREE.Color(0x868d95);
  const tmp = new THREE.Color();
  const sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  function gasColor(th, out) {
    if (th < 180) return out.copy(cBlue);
    if (th < 360) return out.copy(cBlue).lerp(cComp, sm(180, 360, th));
    if (th < 540) {
      // ignition at 360, white-hot then cooling
      out.copy(cComp).lerp(cFire, sm(358, 372, th));
      out.lerp(cOrange, sm(372, 430, th));
      out.lerp(cRed, sm(430, 540, th));
      return out;
    }
    out.copy(cRed).lerp(cSmoke, sm(540, 580, th));
    return out;
  }

  const unitY = new THREE.Vector3(0, 1, 0);
  void unitY;

  function update(thetaIn, time) {
    const th = ((thetaIn % 720) + 720) % 720;
    const rad = th * D2R;
    const py = pinY(th);
    const crown = py + GEOM.crownAbovePin;
    piston.position.set(0, py, 0.0);
    const px = cr * Math.sin(rad);
    const pyc = cr * Math.cos(rad);
    crank.rotation.z = -rad;
    const dx = px;
    const dy = pyc - py;
    rod.position.set(0, py, 0);
    rod.rotation.z = Math.atan2(dx, -dy);

    // valves + cams
    ['intake', 'exhaust'].forEach((k) => {
      const v = valves[k];
      const lift = valveLift(th, k) * LIFT_MAX;
      v.g.position.y = -lift;
      v.springHolder.scale.y = Math.max(0.2, 1 - lift / 0.3);
      const camDeg = (th - CAM_PEAK[k]) / 2;
      v.camGroup.rotation.z = -camDeg * D2R;
    });

    // gas volume
    const top = 1.5;
    const h = Math.max(0.002, top - crown);
    gasBore.scale.set(1, h, 1);
    gasBore.position.set(0, crown + h / 2, 0.0);
    gasColor(th, tmp);
    gasMat.color.copy(tmp);
    let alpha = 0.42;
    if (th >= 180 && th < 360) alpha = 0.42 + 0.3 * sm(180, 360, th);
    else if (th >= 360 && th < 540) alpha = 0.78 - 0.22 * sm(380, 540, th);
    else if (th >= 540) alpha = 0.5 - 0.1 * sm(560, 720, th);
    gasMat.opacity = alpha;

    // spark
    const sparkOn = th > 352 && th < 392;
    const sp = sparkOn ? Math.max(0, 1 - Math.abs(th - 364) / 28) : 0;
    sparkSprite.material.opacity = sp;
    sparkSprite.scale.setScalar(0.25 + sp * 0.9);

    // in-cylinder particles
    const cp = cylPts.geometry.attributes.position;
    const cc = cylPts.geometry.attributes.color;
    const yTop = 1.62;
    for (let i = 0; i < NC; i++) {
      const s = cylSeeds[i];
      const rr = Math.sqrt(s[0]) * 0.44;
      const ang = s[3] + time * (0.6 + s[2]);
      const wob = Math.sin(time * 2 + i) * 0.015;
      const x = Math.cos(ang) * rr * (0.35 + 0.65 * Math.abs(Math.cos(time * 0.5 + i)));
      const z = Math.sin(ang) * rr * 0.9;
      const y = crown + 0.04 + s[1] * Math.max(0.01, yTop - crown - 0.06) + wob;
      cp.setXYZ(i, x, y, z + 0.1);
      const bright = th >= 360 && th < 470 ? 1 : 0.85;
      cc.setXYZ(i, Math.min(1, tmp.r * 1.15 * bright + 0.1), Math.min(1, tmp.g * 1.15 * bright + 0.1), Math.min(1, tmp.b * 1.15 * bright + 0.1));
    }
    cp.needsUpdate = true;
    cc.needsUpdate = true;
    cylPts.visible = true;

    // intake flow (plenum -> cylinder) and exhaust flow (cylinder -> pipe)
    const li = valveLift(th, 'intake');
    const le = valveLift(th, 'exhaust');
    const flow = (pts, curve, openness, travelDeg, colorFn, stuff, dirOut) => {
      const pp = pts.geometry.attributes.position;
      const pc = pts.geometry.attributes.color;
      for (let i = 0; i < NF; i++) {
        const sd = flowSeeds[i];
        const u = (((sd[0] + travelDeg / 240) % 1) + 1) % 1;
        const p = curve.getPoint(u);
        const vis = openness > 0.05 ? 1 : 0;
        pp.setXYZ(i, p.x + sd[1], p.y + sd[2], p.z + sd[1] * 0.5);
        const f = vis * Math.min(1, openness * 2.2) * Math.sin(u * Math.PI);
        pc.setXYZ(i, colorFn.r * f, colorFn.g * f, colorFn.b * f);
      }
      pp.needsUpdate = true;
      pc.needsUpdate = true;
      void stuff;
      void dirOut;
    };
    flow(inPts, inPath, li, th, new THREE.Color(0x6bc2ff), null, false);
    flow(outPts, outPath, le, th - 0, new THREE.Color(0x5d5f66), null, true);
    inPts.material.blending = THREE.NormalBlending;
    return { th, crown, pressureHint: 0 };
  }

  // ----- fade support (all materials in this group)
  const mats = new Set();
  root.traverse((o) => {
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
  });
  mats.forEach((m) => {
    m.userData.baseOpacity = m.opacity === undefined ? 1 : m.opacity;
    m.userData.baseTransparent = m.transparent;
  });
  function setOpacity(a) {
    mats.forEach((m) => {
      if (m === gasMat) return;
      if (m.userData.baseOpacityDyn) return;
      m.transparent = a < 0.999 || m.userData.baseTransparent;
      m.opacity = m.userData.baseOpacity * a;
    });
    root.userData.fade = a;
    gasMat.userData.fadeMul = a;
  }
  // gas opacity is dynamic; scale it separately
  const _update = update;
  function updateWithFade(th, time) {
    const r = _update(th, time);
    const a = root.userData.fade ?? 1;
    gasMat.opacity *= a;
    cylPts.material.opacity = 0.95 * a;
    inPts.material.opacity = 0.95 * a;
    outPts.material.opacity = 0.95 * a;
    sparkSprite.material.opacity *= a;
    return r;
  }

  return { root, model, update: updateWithFade, setOpacity };
}
