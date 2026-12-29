// Procedural inline-four engine for the hero. Crank axis runs along X, cylinders along Y, belt end at -X.
import * as THREE from '../vendor/three.module.min.js';

const TAU = Math.PI * 2;

/** Toothed disc outline as a Shape (in XY), optional lightening holes. */
export function gearShape(r, teeth, toothH, holes = 0, holeR = 0.05, holeAt = 0.6, bore = 0.06) {
  const s = new THREE.Shape();
  const step = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts = [
      [a + step * 0.0, r],
      [a + step * 0.14, r + toothH],
      [a + step * 0.5 - step * 0.1, r + toothH],
      [a + step * 0.5, r],
    ];
    pts.forEach(([ang, rad], k) => {
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0 && k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * TAU;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * r * holeAt, Math.sin(a) * r * holeAt, holeR, 0, TAU, true);
    s.holes.push(h);
  }
  if (bore > 0) {
    const h = new THREE.Path();
    h.absarc(0, 0, bore, 0, TAU, true);
    s.holes.push(h);
  }
  return s;
}

/** Extruded shape whose axis is the world X axis (so rotation.x spins it). */
function axisXGeometry(shape, depth, bevel = 0.012) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 18,
  });
  g.translate(0, 0, -depth / 2);
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function convexHull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const pt of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop();
    lower.push(pt);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const pt = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop();
    upper.push(pt);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper); // counter-clockwise
}

/** Resample a closed polygon to evenly spaced points. */
function resample(poly, n) {
  const len = [0];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    len.push(len[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = len[len.length - 1];
  const out = [];
  let seg = 0;
  for (let k = 0; k < n; k++) {
    const d = (k / n) * total;
    while (len[seg + 1] < d) seg++;
    const a = poly[seg];
    const b = poly[(seg + 1) % poly.length];
    const t = (d - len[seg]) / (len[seg + 1] - len[seg] || 1);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { pts: out, total };
}

export function buildHeroEngine(M) {
  const root = new THREE.Group();
  const engine = new THREE.Group();
  root.add(engine);
  const spin = { crank: [], cam: [], belt: null };

  const box = (w, h, d, mat, x = 0, y = 0, z = 0, parent = engine) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const cylX = (r, len, mat, x, y, z, seg = 32, parent = engine, r2 = r) => {
    const g = new THREE.CylinderGeometry(r, r2, len, seg);
    g.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const cylZ = (r, len, mat, x, y, z, seg = 32, parent = engine) => {
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const cylX_ = [-1.65, -0.55, 0.55, 1.65];
  const crankY = -0.32;

  // ---- Block, pan, head
  box(4.8, 1.55, 1.5, M.block, 0, 0, 0);
  box(4.9, 0.09, 1.6, M.steel, 0, 0.8, 0);
  // vertical ribs on the front face
  for (let i = 0; i < 9; i++) {
    const x = -2.0 + i * 0.5;
    box(0.07, 1.3, 0.06, M.steelLight, x, 0, 0.77);
  }
  // pan with flange
  box(4.55, 0.62, 1.32, M.pan, 0, -1.1, 0);
  box(4.95, 0.1, 1.62, M.steel, 0, -0.82, 0);
  const boltGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10);
  const bolts = new THREE.InstancedMesh(boltGeo, M.gold, 28);
  const bm = new THREE.Matrix4();
  for (let i = 0; i < 14; i++) {
    const x = -2.3 + (i / 13) * 4.6;
    bm.makeTranslation(x, -0.76, 0.76);
    bolts.setMatrixAt(i, bm);
    bm.makeTranslation(x, -0.76, -0.76);
    bolts.setMatrixAt(14 + i, bm);
  }
  engine.add(bolts);
  // head
  box(4.7, 0.52, 1.36, M.steelBlue, 0, 1.09, 0);
  box(4.78, 0.06, 1.44, M.steel, 0, 0.88, 0);

  // ---- Valve cover (red, bevelled trapezoid extruded along X)
  const cov = new THREE.Shape();
  cov.moveTo(-0.66, 0);
  cov.lineTo(0.66, 0);
  cov.lineTo(0.5, 0.6);
  cov.lineTo(-0.5, 0.6);
  cov.closePath();
  const covGeo = new THREE.ExtrudeGeometry(cov, { depth: 4.3, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 4, curveSegments: 8 });
  covGeo.translate(0, 0, -2.15);
  covGeo.rotateY(Math.PI / 2);
  covGeo.computeVertexNormals();
  const cover = new THREE.Mesh(covGeo, M.red);
  cover.position.set(0, 1.35, 0);
  engine.add(cover);
  // decal
  const dc = document.createElement('canvas');
  dc.width = 1024;
  dc.height = 160;
  const dg = dc.getContext('2d');
  dg.fillStyle = '#fff';
  dg.font = 'italic 900 88px "Anybody Variable", Impact, sans-serif';
  dg.textAlign = 'center';
  dg.textBaseline = 'middle';
  dg.fillText('Syahid Workshop', 512, 84);
  const decalTex = new THREE.CanvasTexture(dc);
  decalTex.colorSpace = THREE.SRGBColorSpace;
  decalTex.anisotropy = 4;
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 0.36),
    new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  decal.position.set(0, 1.35 + 0.3, 0.586);
  decal.rotation.x = -0.17;
  engine.add(decal);
  // coils, grille, caps, dipstick
  cylX_.forEach((x) => {
    box(0.34, 0.34, 0.3, M.black, x, 2.1, -0.18);
    box(0.2, 0.08, 0.2, M.rubber, x, 2.31, -0.18);
  });
  const grille = box(4.0, 0.06, 0.22, M.steelDark, 0, 1.98, -0.32);
  grille.rotation.x = 0.2;
  for (let i = 0; i < 26; i++) box(0.05, 0.07, 0.24, M.steelLight, -1.95 + i * 0.156, 2.0, -0.32).rotation.x = 0.2;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 24), M.black);
  cap.position.set(2.05, 1.97, 0.1);
  engine.add(cap);
  const dip = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 24), M.yellow);
  dip.position.set(2.42, 1.9, 0.52);
  dip.rotation.y = Math.PI / 2;
  engine.add(dip);
  // cover bolts
  const cb = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), M.steelLight, 10);
  for (let i = 0; i < 5; i++) {
    bm.makeTranslation(-1.8 + i * 0.9, 1.4, 0.74);
    cb.setMatrixAt(i, bm);
    bm.makeTranslation(-1.8 + i * 0.9, 1.4, -0.74);
    cb.setMatrixAt(5 + i, bm);
  }
  engine.add(cb);

  // ---- Intake plenum and runners on the front (+Z)
  const plenum = cylX(0.4, 4.2, M.alu, 0.05, 0.32, 1.45, 48);
  void plenum;
  [-2.05, 2.15].forEach((x) => {
    const cap2 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 16, 0, Math.PI), M.alu);
    cap2.scale.set(0.35, 1, 1);
    cap2.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    cap2.position.set(x, 0.32, 1.45);
    engine.add(cap2);
  });
  [-1.1, 0, 1.1, 2.05].forEach((x) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.035, 10, 48), M.steelLight);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(x, 0.32, 1.45);
    engine.add(ring);
  });
  cylX_.forEach((x) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 1.0, 0.64),
      new THREE.Vector3(x, 1.28, 0.95),
      new THREE.Vector3(x, 1.28, 1.32),
      new THREE.Vector3(x, 1.02, 1.62),
      new THREE.Vector3(x, 0.7, 1.58),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.17, 20, false), M.alu);
    engine.add(tube);
    const flange = box(0.5, 0.08, 0.34, M.steel, x, 1.0, 0.68);
    void flange;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 20), M.steelLight);
    collar.position.set(x, 0.74, 1.54);
    engine.add(collar);
  });
  // throttle body, fuel rail
  cylX(0.22, 0.6, M.steel, 2.6, 0.32, 1.45, 28);
  cylX(0.28, 0.1, M.steelDark, 2.3, 0.32, 1.45, 28);
  box(0.3, 0.3, 0.3, M.black, 2.55, 0.62, 1.5);
  cylX(0.045, 4.0, M.steelLight, 0.05, 0.88, 1.0, 12);

  // ---- Exhaust side (back, partly visible)
  cylX_.forEach((x) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 1.0, -0.64),
      new THREE.Vector3(x, 0.9, -0.98),
      new THREE.Vector3(x, 0.55, -1.2),
      new THREE.Vector3(x + (x < 0 ? 0.25 : -0.1), 0.2, -1.32),
    ]);
    engine.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.11, 14, false), M.steelDark));
  });
  cylX(0.18, 3.5, M.steelDark, 0.2, 0.2, -1.32, 20);

  // ---- Oil filter (yellow), front low
  const filter = new THREE.Group();
  filter.position.set(1.3, -0.34, 0.76);
  engine.add(filter);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.72, 40), M.yellow);
  can.rotation.x = Math.PI / 2;
  can.position.z = 0.4;
  filter.add(can);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 12, 0, TAU, 0, Math.PI / 2), M.yellow);
  dome.rotation.x = Math.PI / 2;
  dome.position.z = 0.76;
  filter.add(dome);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 40), M.rubber);
  base.rotation.x = Math.PI / 2;
  base.position.z = 0.04;
  filter.add(base);
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.012, 6, 40), M.steelDark);
    r.position.z = 0.1 + i * 0.12;
    filter.add(r);
  }
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 6), M.steelLight);
  nut.rotation.x = Math.PI / 2;
  nut.position.z = 0.82;
  filter.add(nut);

  // ---- Front drive: back plate, pulleys, belt
  const xBelt = -2.62;
  const gearX = xBelt - 0.02;
  box(0.07, 2.75, 1.5, M.steelDark, -2.44, 0.55, 0);
  const camR = 0.34;
  const camCenters = [
    [0.34, 1.65],
    [-0.34, 1.65],
  ]; // [z, y]
  const crankC = [0.04, crankY];
  const tensC = [-0.78, 0.45];
  const camGeo = axisXGeometry(gearShape(camR, 36, 0.045, 6, 0.06, 0.58, 0.05), 0.2, 0.012);
  camCenters.forEach(([z, y]) => {
    const g = new THREE.Mesh(camGeo, M.gold);
    g.position.set(gearX, y, z);
    engine.add(g);
    spin.cam.push(g);
    cylX(0.07, 0.3, M.steelDark, gearX - 0.02, y, z, 14);
  });
  const crankGeo = axisXGeometry(gearShape(0.3, 18, 0.04, 0, 0.05, 0.5, 0.04), 0.26, 0.015);
  const crankP = new THREE.Mesh(crankGeo, M.steelDark);
  crankP.position.set(gearX, crankC[1], crankC[0]);
  engine.add(crankP);
  spin.crank.push(crankP);
  const crankBolt = cylX(0.1, 0.1, M.steelLight, gearX - 0.16, crankC[1], crankC[0], 6);
  spin.crank.push(crankBolt);
  const tens = cylX(0.17, 0.2, M.steelDark, gearX, tensC[1], tensC[0], 24);
  cylX(0.05, 0.26, M.steelLight, gearX - 0.03, tensC[1], tensC[0], 12);
  spin.crank.push(tens);

  // belt hull in the (z, y) plane
  const circles = [
    { z: camCenters[0][0], y: camCenters[0][1], r: camR + 0.07 },
    { z: camCenters[1][0], y: camCenters[1][1], r: camR + 0.07 },
    { z: crankC[0], y: crankC[1], r: 0.3 + 0.07 },
    { z: tensC[0], y: tensC[1], r: 0.17 + 0.05 },
  ];
  const cloud = [];
  circles.forEach((c) => {
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * TAU;
      cloud.push([c.z + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r]);
    }
  });
  const hull = convexHull(cloud);
  const { pts: path, total } = resample(hull, 220);
  // belt band: outer = path offset outward
  const normals = path.map((p, i) => {
    const a = path[(i - 1 + path.length) % path.length];
    const b = path[(i + 1) % path.length];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    return [ty / l, -tx / l]; // outward for CCW polygon
  });
  const thick = 0.045;
  const shapeFrom = (pts) => {
    const s = new THREE.Shape();
    pts.forEach(([z, y], i) => (i ? s.lineTo(-z, y) : s.moveTo(-z, y)));
    s.closePath();
    return s;
  };
  const outer = path.map((p, i) => [p[0] + normals[i][0] * thick, p[1] + normals[i][1] * thick]);
  const beltShape = shapeFrom(outer);
  const hole = new THREE.Path();
  path.forEach(([z, y], i) => (i ? hole.lineTo(-z, y) : hole.moveTo(-z, y)));
  hole.closePath();
  beltShape.holes.push(hole);
  const beltGeo = new THREE.ExtrudeGeometry(beltShape, { depth: 0.24, bevelEnabled: false });
  beltGeo.translate(0, 0, -0.12);
  beltGeo.rotateY(Math.PI / 2);
  const belt = new THREE.Mesh(beltGeo, M.rubber);
  belt.position.set(gearX, 0, 0);
  engine.add(belt);

  // moving teeth on the outer face of the belt
  const NT = 84;
  const toothGeo = new THREE.BoxGeometry(0.25, 0.034, 0.05);
  const teeth = new THREE.InstancedMesh(toothGeo, M.black, NT);
  engine.add(teeth);
  const markGeo = new THREE.BoxGeometry(0.255, 0.04, 0.05);
  const marks = new THREE.InstancedMesh(markGeo, M.yellow, 3);
  engine.add(marks);
  // direction of travel: match the crank pulley rotation about +X
  const lowest = path.reduce((best, p, i) => (p[1] < path[best][1] ? i : best), 0);
  const tLow = [path[(lowest + 1) % path.length][0] - path[lowest][0], path[(lowest + 1) % path.length][1] - path[lowest][1]];
  const rz = path[lowest][0] - crankC[0];
  const ry = path[lowest][1] - crankC[1];
  // velocity of crank surface for +omega about +X: (vz, vy) = (-rz? ...)
  const vz = ry; // omega x r -> y' = -w*rz, z' = w*ry  => (vz, vy) = (ry, -rz)
  const vy = -rz;
  const dirSign = tLow[0] * vz + tLow[1] * vy >= 0 ? 1 : -1;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const place = (mesh, idx, s, lift) => {
    const sNorm = (((s % total) + total) % total) / total;
    const f = sNorm * path.length;
    const i0 = Math.floor(f) % path.length;
    const i1 = (i0 + 1) % path.length;
    const t = f - Math.floor(f);
    const p0 = path[i0];
    const p1 = path[i1];
    const z = p0[0] + (p1[0] - p0[0]) * t;
    const y = p0[1] + (p1[1] - p0[1]) * t;
    const n0 = normals[i0];
    const n1 = normals[i1];
    const nz = n0[0] + (n1[0] - n0[0]) * t;
    const ny = n0[1] + (n1[1] - n0[1]) * t;
    const nl = Math.hypot(nz, ny) || 1;
    const tz = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    e.set(Math.atan2(-ty, tz), 0, 0);
    q.setFromEuler(e);
    pos.set(gearX, y + (ny / nl) * (thick + lift), z + (nz / nl) * (thick + lift));
    m4.compose(pos, q, one);
    mesh.setMatrixAt(idx, m4);
  };
  spin.belt = (crankRad) => {
    const travel = crankRad * 0.3 * dirSign; // belt speed = crank radius * angular speed
    const pitch = total / NT;
    for (let i = 0; i < NT; i++) place(teeth, i, i * pitch + travel, 0.012);
    place(marks, 0, 0.35 * total + travel, 0.014);
    place(marks, 1, 0.352 * total + travel + 0.07, 0.014);
    place(marks, 2, 0.35 * total + travel + 0.14, 0.014);
    teeth.instanceMatrix.needsUpdate = true;
    marks.instanceMatrix.needsUpdate = true;
  };
  spin.belt(0);

  // ---- Flywheel and bell flange (right end)
  const fly = new THREE.Mesh(axisXGeometry(gearShape(0.88, 96, 0.04, 0, 0.05, 0.5, 0.0), 0.16, 0.014), M.steelDark);
  fly.position.set(2.62, crankY, 0.04);
  engine.add(fly);
  spin.crank.push(fly);
  const flyDisc = cylX(0.8, 0.2, M.steel, 2.5, crankY, 0.04, 56);
  spin.crank.push(flyDisc);
  const boltsF = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10), M.steelLight, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    bm.makeRotationZ(Math.PI / 2);
    bm.setPosition(2.74, Math.sin(a) * 0.52, Math.cos(a) * 0.52);
    boltsF.setMatrixAt(i, bm);
  }
  const flyBolts = new THREE.Group();
  flyBolts.position.set(0, crankY, 0.04);
  flyBolts.add(boltsF);
  engine.add(flyBolts);
  spin.crank.push(flyBolts);
  cylX(0.28, 0.35, M.steelBlue, 2.78, crankY, 0.04, 24);
  cylX(0.2, 0.5, M.steel, 2.9, crankY, 0.04, 24);

  // Centre the pose: pivot near visual centre
  engine.position.set(-0.1, -0.35, -0.1);

  const state = { crank: 0 };
  function setCrank(rad) {
    state.crank = rad;
    // pulleys (+X rotation)
    spin.cam.forEach((m) => (m.rotation.x = rad * 0.5));
    spin.crank.forEach((m) => (m.rotation.x = rad));
    spin.belt(rad);
  }
  return { root, engine, setCrank, tipRadius: 3.6 };
}
