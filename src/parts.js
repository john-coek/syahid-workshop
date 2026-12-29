// Procedural hard-surface models for the eight service "exploded" showcases.
// No external assets: everything is extruded outlines (with holes + bevels),
// lathe/revolve profiles, swept tubes and instanced details.
//
//   const { services } = createParts(THREE, createMaterials(envMap));
//   setExplode(services[i], easedAmount01);
//
export function createParts(THREE, M) {
  const {
    Vector2, Vector3, Shape, Path, Group, Mesh, BufferGeometry, Float32BufferAttribute,
    ExtrudeGeometry, TubeGeometry, CatmullRomCurve3, Matrix4, Euler, Quaternion,
    InstancedMesh, DoubleSide, BoxGeometry, CylinderGeometry, SphereGeometry,
  } = THREE;
  const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */
  const dblCache = new Map();
  const dbl = (m) => {
    if (!dblCache.has(m)) { const c = m.clone(); c.side = DoubleSide; dblCache.set(m, c); }
    return dblCache.get(m);
  };

  const arcPts = (cx, cy, r, a0, a1, n) => {
    const p = [];
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + r * cos(a), cy + r * sin(a)]); }
    return p;
  };
  const circPts = (cx, cy, r, n = 32) => arcPts(cx, cy, r, 0, TAU, n).slice(0, n);
  const rrectPts = (w, h, r, n = 5, cx = 0, cy = 0) => {
    r = Math.min(r, w / 2, h / 2);
    const x = w / 2 - r, y = h / 2 - r, out = [];
    [[x, y, 0], [-x, y, PI / 2], [-x, -y, PI], [x, -y, PI * 1.5]].forEach(([ox, oy, a0]) =>
      out.push(...arcPts(cx + ox, cy + oy, r, a0, a0 + PI / 2, n)));
    return out;
  };
  const hexPts = (R, rot = PI / 6) => circPts(0, 0, R, 6).map(([x, y]) => [x * cos(rot) - y * sin(rot), x * sin(rot) + y * cos(rot)]);
  const starPts = (R, lobes, depth, n = 72) => {
    const o = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU; const r = R * (1 + depth * cos(lobes * a)); o.push([r * cos(a), r * sin(a)]); }
    return o;
  };
  const rotPts = (pts, a, dx = 0, dy = 0) => pts.map(([x, y]) => [x * cos(a) - y * sin(a) + dx, x * sin(a) + y * cos(a) + dy]);
  const rev = (pts) => pts.slice().reverse();
  const annulusSector = (rIn, rOut, a0, a1, n = 16) => [...arcPts(0, 0, rOut, a0, a1, n), ...arcPts(0, 0, rIn, a1, a0, n)];
  /** toothed outline (trapezoid teeth); frac = tooth shape in fractions of the pitch */
  const gearPts = (n, rRoot, rTip, fr = [0.31, 0.2, 0.2, 0.31], a0 = 0) => {
    const p = TAU / n, out = [];
    for (let k = 0; k < n; k++) {
      const a = a0 + k * p;
      [[-fr[0], rRoot], [-fr[1], rTip], [fr[2], rTip], [fr[3], rRoot]].forEach(([f, r]) => {
        const aa = a + f * p; out.push([r * cos(aa), r * sin(aa)]);
      });
    }
    return out;
  };
  const dedupe = (pts) => {
    const o = [];
    for (const p of pts) { const q = o[o.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5) o.push(p); }
    while (o.length > 2 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) < 1e-5) o.pop();
    return o;
  };
  const toV2 = (pts) => dedupe(pts).map((p) => new Vector2(p[0], p[1]));
  const shp = (pts, holes = []) => {
    const s = new Shape(toV2(pts));
    for (const h of holes) s.holes.push(new Path(toV2(h)));
    return s;
  };

  /** convex hull (monotone chain), CCW */
  function hull(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    const up = [];
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    lo.pop(); up.pop();
    return lo.concat(up);
  }

  /** smooth/crease normals for non-indexed geometry (e.g. ExtrudeGeometry). Flat z-lids never blend. */
  function crease(geo, angle = 40) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position.array;
    const nv = pos.length / 3, nf = (nv / 3) | 0;
    const fn = new Float32Array(nf * 3), fa = new Float32Array(nf), lid = new Uint8Array(nf);
    for (let f = 0; f < nf; f++) {
      const i = f * 9;
      const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2];
      const bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz);
      if (l > 1e-12) { fn[f * 3] = nx / l; fn[f * 3 + 1] = ny / l; fn[f * 3 + 2] = nz / l; fa[f] = l; }
      lid[f] = Math.abs(fn[f * 3 + 2]) > 0.9999 ? 1 : 0;
    }
    const ids = new Int32Array(nv), map = new Map();
    let nid = 0;
    const Q = 4000, OFF = 65536;
    for (let i = 0; i < nv; i++) {
      const key = ((Math.round(pos[i * 3] * Q) + OFF) * 131072 + (Math.round(pos[i * 3 + 1] * Q) + OFF)) * 131072 + (Math.round(pos[i * 3 + 2] * Q) + OFF);
      let id = map.get(key);
      if (id === undefined) { id = nid++; map.set(key, id); }
      ids[i] = id;
    }
    const start = new Int32Array(nid + 1);
    for (let i = 0; i < nv; i++) start[ids[i] + 1]++;
    for (let i = 0; i < nid; i++) start[i + 1] += start[i];
    const fill = start.slice(0, nid), faces = new Int32Array(nv);
    for (let i = 0; i < nv; i++) faces[fill[ids[i]]++] = (i / 3) | 0;
    const c = Math.cos(angle * PI / 180);
    const out = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) {
      const f = (i / 3) | 0, id = ids[i];
      const fx = fn[f * 3], fy = fn[f * 3 + 1], fz = fn[f * 3 + 2];
      let sx = 0, sy = 0, sz = 0;
      for (let k = start[id]; k < start[id + 1]; k++) {
        const f2 = faces[k];
        if (fa[f2] === 0) continue;
        const d = fx * fn[f2 * 3] + fy * fn[f2 * 3 + 1] + fz * fn[f2 * 3 + 2];
        const ok = (lid[f] || lid[f2]) ? d > 0.9999 : d >= c;
        if (ok) { sx += fn[f2 * 3] * fa[f2]; sy += fn[f2 * 3 + 1] * fa[f2]; sz += fn[f2 * 3 + 2] * fa[f2]; }
      }
      let l = Math.hypot(sx, sy, sz);
      if (l < 1e-9) { sx = fx; sy = fy; sz = fz; l = 1; }
      out[i * 3] = sx / l; out[i * 3 + 1] = sy / l; out[i * 3 + 2] = sz / l;
    }
    g.setAttribute('normal', new Float32BufferAttribute(out, 3));
    g.deleteAttribute('uv');
    return g;
  }

  /** extrude `shape` to a total thickness d centred on z=0, bevel b on both lips (wall stays on outline) */
  function extRaw(shape, d, b = 0.012, bs = 2, steps = 1) {
    b = Math.min(b, d * 0.45);
    const depth = Math.max(d - 2 * b, 1e-4);
    const g = new ExtrudeGeometry(shape, {
      depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: bs, steps, curveSegments: 1,
    });
    g.translate(0, 0, -depth / 2);
    return g;
  }
  const ext = (shape, d, b, bs, steps, ang) => crease(extRaw(shape, d, b, bs, steps), ang);
  const extY = (shape, d, b, bs, steps, ang) => ext(shape, d, b, bs, steps, ang).rotateX(-PI / 2); // shape (x,y) -> world (x,-z), axis Y
  const extX = (shape, d, b, bs, steps, ang) => ext(shape, d, b, bs, steps, ang).rotateY(PI / 2); // shape (x,y) -> world (-z,y), axis X

  function merge(list) {
    const gs = list.map((g) => (g.index ? g.toNonIndexed() : g));
    let n = 0;
    gs.forEach((g) => (n += g.attributes.position.count));
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
    let o = 0;
    for (const g of gs) {
      P.set(g.attributes.position.array, o * 3);
      N.set(g.attributes.normal.array, o * 3);
      o += g.attributes.position.count;
    }
    const m = new BufferGeometry();
    m.setAttribute('position', new Float32BufferAttribute(P, 3));
    m.setAttribute('normal', new Float32BufferAttribute(N, 3));
    return m;
  }

  const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _v = new Vector3(), _s = new Vector3();
  /** bake translation + euler rotation + uniform scale into a geometry */
  const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
    _e.set(rx, ry, rz); _q.setFromEuler(_e);
    _m.compose(_v.set(x, y, z), _q, _s.set(s, s, s));
    g.applyMatrix4(_m);
    return g;
  };
  const mk = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = new Mesh(g, m);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
    return o;
  };
  const grp = (...c) => { const g = new Group(); c.flat().forEach((x) => g.add(x)); return g; };
  /** InstancedMesh from list of [x,y,z,rx,ry,rz,s] */
  function inst(geo, mat, list) {
    const im = new InstancedMesh(geo, mat, list.length);
    list.forEach((t, i) => {
      _e.set(t[3] || 0, t[4] || 0, t[5] || 0); _q.setFromEuler(_e);
      const s = t[6] === undefined ? 1 : t[6];
      _m.compose(_v.set(t[0], t[1], t[2]), _q, _s.set(s, s, s));
      im.setMatrixAt(i, _m);
    });
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    return im;
  }

  /**
   * Surface of revolution around Y. pts = [[r, y, smooth?], ...] traversed with the solid on the LEFT
   * (up the outside wall, in across the top, down the inside). Corners are crisp unless smooth flag is 1.
   */
  function revolve(pts, seg = 40, p0 = 0, plen = TAU) {
    const n = pts.length, sn = [];
    for (let i = 0; i < n - 1; i++) {
      const dr = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dy) || 1;
      sn.push([dy / l, -dr / l]);
    }
    const rings = [], inI = [], outI = [];
    const push = (r, y, nr, ny) => { rings.push([r, y, nr, ny]); return rings.length - 1; };
    for (let i = 0; i < n; i++) {
      const p = pts[i], prev = i > 0 ? sn[i - 1] : null, next = i < n - 1 ? sn[i] : null;
      if (prev && next && p[2]) {
        let a = prev[0] + next[0], b = prev[1] + next[1]; const l = Math.hypot(a, b) || 1;
        inI[i] = outI[i] = push(p[0], p[1], a / l, b / l);
      } else {
        if (prev) inI[i] = push(p[0], p[1], prev[0], prev[1]);
        if (next) outI[i] = push(p[0], p[1], next[0], next[1]);
      }
    }
    const cols = seg + 1, P = new Float32Array(rings.length * cols * 3), N = new Float32Array(rings.length * cols * 3);
    rings.forEach(([r, y, nr, ny], k) => {
      for (let c = 0; c < cols; c++) {
        const phi = p0 + plen * c / seg, s = sin(phi), co = cos(phi), o = (k * cols + c) * 3;
        P[o] = r * s; P[o + 1] = y; P[o + 2] = r * co;
        N[o] = nr * s; N[o + 1] = ny; N[o + 2] = nr * co;
      }
    });
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const a = outI[i], b = inI[i + 1];
      if (pts[i][0] === 0 && pts[i + 1][0] === 0) continue;
      for (let c = 0; c < seg; c++) {
        const A = a * cols + c, C = a * cols + c + 1, B = b * cols + c, D = b * cols + c + 1;
        idx.push(A, C, B, C, D, B);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new Float32BufferAttribute(N, 3));
    g.setIndex(idx);
    return g;
  }
  /** profile arc helper: smooth interior points */
  const arcProf = (cx, cy, r, a0, a1, n = 8) => arcPts(cx, cy, r, a0, a1, n).map((p, i) => [p[0], p[1], i > 0 && i < n ? 1 : 0]);
  /** cylinder along Y built with revolve (crisp edges), bottom at y0 */
  const cylProf = (r, y0, y1) => [[0, y0], [r, y0], [r, y1], [0, y1]];

  /** variable-radius tube along a curve (open ends) */
  function sweep(curve, segs, radial, rFn) {
    const fr = curve.computeFrenetFrames(segs, false);
    const P = [], N = [], idx = [];
    const p = new Vector3(), nrm = new Vector3();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs; curve.getPointAt(u, p);
      const r = rFn ? rFn(u) : 1;
      for (let j = 0; j <= radial; j++) {
        const v = j / radial * TAU, sn = sin(v), cs = -cos(v);
        nrm.set(cs * fr.normals[i].x + sn * fr.binormals[i].x, cs * fr.normals[i].y + sn * fr.binormals[i].y, cs * fr.normals[i].z + sn * fr.binormals[i].z);
        N.push(nrm.x, nrm.y, nrm.z);
        P.push(p.x + r * nrm.x, p.y + r * nrm.y, p.z + r * nrm.z);
      }
    }
    for (let j = 1; j <= segs; j++) for (let i = 1; i <= radial; i++) {
      const a = (radial + 1) * (j - 1) + (i - 1), b = (radial + 1) * j + (i - 1), c = (radial + 1) * j + i, d = (radial + 1) * (j - 1) + i;
      idx.push(a, b, d, b, c, d);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new Float32BufferAttribute(N, 3));
    g.setIndex(idx);
    return g;
  }
  const curveOf = (pts, tension = 0.5) => new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'catmullrom', tension);

  /* ---- shared small geometries ---- */
  const hexBoltHead = (R, h, recess = 0) => {
    const holes = recess ? [starPts(recess, 6, 0.28, 36)] : [];
    return extY(shp(hexPts(R), holes), h, Math.min(0.012, h * 0.2), 2);
  };
  const washerGeo = (ro, ri, h) => extY(shp(circPts(0, 0, ro, 28), [circPts(0, 0, ri, 20)]), h, Math.min(0.01, h * 0.25), 1);
  const threaded = (rOut, rRoot, y0, y1, pitch) => {
    const pts = [];
    const n = Math.max(1, Math.round((y1 - y0) / pitch));
    for (let i = 0; i < n; i++) {
      const y = y0 + i * (y1 - y0) / n, h = (y1 - y0) / n;
      pts.push([rRoot, y], [rOut, y + h * 0.35], [rOut, y + h * 0.55], [rRoot, y + h * 0.9]);
    }
    return pts;
  };

  /* ------------------------------------------------------------------ */
  /* service registry                                                    */
  /* ------------------------------------------------------------------ */
  function newSvc(id, label, view, opts = {}) {
    const group = new Group();
    group.name = id;
    return { id, label, group, parts: [], view, push: opts.push === undefined ? 1 : opts.push, off: opts.off || null };
  }
  function reg(svc, obj, dir, dist, pos, zp) {
    if (pos) obj.position.set(pos[0], pos[1], pos[2]);
    if (svc.off) obj.position.add(svc.off);
    svc.group.add(obj);
    const idx = svc.parts.length;
    const d = new Vector3(dir[0], dir[1], dir[2]);
    svc.parts.push({
      object: obj, dir: d, dist, base: obj.position.clone(),
      zpush: svc.push * (zp === undefined ? 0.12 + 0.07 * Math.min(idx, 8) : zp),
    });
    return obj;
  }

  const services = [];

  /* ------------------------------------------------------------------ */
  /* 1. Świece i cewki (spark plugs + coil-on-plug packs)                */
  /* ------------------------------------------------------------------ */
  {
    const s = newSvc('swiece', 'Busi & Koil Pengapian', { yaw: -0.42, pitch: 0.28, scale: 1.05 });
    const plugBodyGeo = revolve([
      [0, -0.35], [0.025, -0.35], [0.025, -0.22], [0.08, -0.22],
      ...threaded(0.115, 0.095, -0.22, 0.05, 0.045),
      [0.145, 0.05], [0.145, 0.14], [0.11, 0.14], [0.11, 0.24], [0, 0.24],
    ], 24);
    const hexNutGeo = hexBoltHead(0.155, 0.14);
    const ceramicGeo = revolve([
      [0, 0.22], [0.09, 0.22], [0.09, 0.3], [0.078, 0.34], [0.09, 0.38],
      [0.078, 0.42], [0.09, 0.46], [0.075, 0.56], [0.035, 0.58], [0.035, 0.66], [0, 0.66],
    ], 24);
    const groundStrapGeo = new BoxGeometry(0.035, 0.09, 0.025);
    const washer = washerGeo(0.15, 0.115, 0.025);
    const bootGeo = revolve([
      [0.065, -0.32], [0.115, -0.32], [0.125, 0.08], [0.11, 0.36], [0.07, 0.36], [0.07, -0.25],
    ], 24);
    const coilHeadGeo = extY(shp(rrectPts(0.42, 0.36, 0.07)), 0.22, 0.025, 2, 1, 35);
    const coilCapGeo = extY(shp(rrectPts(0.32, 0.26, 0.05)), 0.08, 0.012, 2, 1, 35);
    const harnessGeo = extY(shp(rrectPts(2.9, 0.16, 0.04)), 0.1, 0.015, 2, 1, 35);

    const xs = [-1.2, -0.4, 0.4, 1.2];
    xs.forEach((x, idx) => {
      const plug = grp(
        mk(plugBodyGeo, M.steel),
        mk(hexNutGeo, M.steelLight, 0, 0.15, 0),
        mk(ceramicGeo, M.ceramic),
        mk(groundStrapGeo, M.steelDark, 0.04, -0.35, 0),
      );
      reg(s, plug, [0, -1, 0], 0.55, [x, -0.55, 0], 0.15 + idx * 0.04);
      reg(s, mk(washer, M.copper), [0, -0.5, 0.4], 0.45, [x, -0.46, 0], 0.25);
      reg(s, mk(bootGeo, M.rubber), [0, 0.3, 0.2], 0.4, [x, 0.18, 0], 0.35);
      const coil = grp(
        mk(coilHeadGeo, M.black),
        mk(coilCapGeo, M.red, 0, 0.13, 0),
        mk(hexBoltHead(0.055, 0.05), M.steelLight, 0.14, 0.13, 0.12),
      );
      reg(s, coil, [0, 1, 0], 0.72, [x, 0.7, 0], 0.4 + idx * 0.04);
    });
    const rail = grp(
      mk(harnessGeo, M.black),
      inst(new CylinderGeometry(0.04, 0.04, 0.14, 12), M.red, xs.map((x) => [x, -0.05, 0.12, Math.PI / 2, 0, 0])),
    );
    reg(s, rail, [0, 1.1, -0.5], 0.85, [0, 1.05, -0.22], 0.2);
    services.push(s);
  }

  /* ------------------------------------------------------------------ */
  /* 2. Uszczelka pod głowicą (head, gaskets, valve cover, head bolts)   */
  /* ------------------------------------------------------------------ */
  {
    const s = newSvc('uszczelka', 'Paking Kepala Silinder', { yaw: -0.52, pitch: 0.32, scale: 0.88 });
    const bores = [-1.05, -0.35, 0.35, 1.05].map((bx) => circPts(bx, 0, 0.27, 24));
    const boltHoles = [];
    for (let i = 0; i < 5; i++) {
      const bx = -1.4 + i * 0.7;
      boltHoles.push(circPts(bx, 0.42, 0.05, 12), circPts(bx, -0.42, 0.05, 12));
    }
    const gasketGeo = extY(shp(rrectPts(3.2, 1.18, 0.1), [...bores, ...boltHoles]), 0.045, 0.005, 1, 1, 35);
    const fireRings = inst(
      new THREE.TorusGeometry(0.275, 0.018, 8, 28),
      M.copper,
      [-1.05, -0.35, 0.35, 1.05].map((bx) => [bx, 0.02, 0, Math.PI / 2, 0, 0])
    );
    const headGeo = extY(shp(rrectPts(3.24, 1.22, 0.12), bores), 0.56, 0.03, 2, 1, 38);
    const coverGasketGeo = extY(shp(rrectPts(3.1, 1.08, 0.1), [rrectPts(2.78, 0.76, 0.07)]), 0.04, 0.005, 1, 1, 35);
    const coverGeo = extY(shp(rrectPts(3.12, 1.1, 0.12)), 0.34, 0.04, 3, 1, 38);

    const headBoltGeo = merge([
      at(revolve([[0, -0.6], [0.045, -0.6], ...threaded(0.055, 0.042, -0.6, -0.25, 0.03), [0.055, 0.18], [0.095, 0.18], [0.095, 0.22], [0, 0.22]], 16), 0, 0, 0),
      at(hexBoltHead(0.085, 0.11, 0.04), 0, 0.26, 0),
    ]);

    reg(s, grp(mk(gasketGeo, M.steelDark), fireRings), [0, -1, 0], 0.5, [0, -0.58, 0], 0.15);
    reg(s, mk(headGeo, M.alu), [0, 0, 0], 0.08, [0, 0, 0], 0.25);
    reg(s, mk(coverGasketGeo, M.rubber), [0, 0.9, 0], 0.48, [0, 0.46, 0], 0.35);
    reg(s, mk(coverGeo, M.red), [0, 1.2, 0], 0.85, [0, 0.74, 0], 0.45);

    const boltPts = [];
    for (let i = 0; i < 5; i++) {
      const bx = -1.4 + i * 0.7;
      boltPts.push([bx, 0.98, 0.42, 0, 0, 0], [bx, 0.98, -0.42, 0, 0, 0]);
    }
    reg(s, inst(headBoltGeo, M.gold, boltPts), [0, 1.4, 0], 1.15, [0, 0, 0], 0.55);
    services.push(s);
  }

  /* ------------------------------------------------------------------ */
  /* 3. Rozrząd (timing belt, gears, tensioner, idler, water pump)       */
  /* ------------------------------------------------------------------ */
  {
    const s = newSvc('rozrzad', 'Timing Belt / Rantai', { yaw: -0.25, pitch: 0.15, scale: 0.96 });
    const camGearGeo = ext(shp(gearPts(32, 0.42, 0.47), [circPts(0, 0, 0.09, 18), ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * TAU;
      return circPts(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.065, 14);
    })]), 0.18, 0.015, 2, 1, 40);
    const crankGearGeo = ext(shp(gearPts(18, 0.24, 0.285), [circPts(0, 0, 0.07, 16)]), 0.2, 0.015, 2, 1, 40);
    const rollerGeo = revolve([[0.06, -0.1], [0.22, -0.1], [0.22, 0.1], [0.06, 0.1], [0.06, -0.1]], 28);
    const pumpImpGeo = ext(shp(gearPts(8, 0.16, 0.26, [0.4, 0.18, 0.18, 0.4]), [circPts(0, 0, 0.06, 14)]), 0.12, 0.01, 2, 1, 40);
    const pumpBodyGeo = ext(shp(rrectPts(0.75, 0.72, 0.22), [circPts(0, 0, 0.12, 18)]), 0.24, 0.025, 2, 1, 38);

    const camL = mk(camGearGeo, M.gold, -0.62, 0.95, 0);
    const camR = mk(camGearGeo, M.gold, 0.62, 0.95, 0);
    const crank = mk(crankGearGeo, M.steelDark, 0, -1.05, 0);
    const tens = grp(mk(rollerGeo, M.steelLight), mk(hexBoltHead(0.06, 0.08), M.gold, 0, 0, 0.12));
    tens.rotation.x = Math.PI / 2;
    const idler = grp(mk(rollerGeo, M.steel), mk(hexBoltHead(0.06, 0.08), M.steelLight, 0, 0, 0.12));
    idler.rotation.x = Math.PI / 2;
    const pump = grp(mk(pumpBodyGeo, M.alu), mk(pumpImpGeo, M.steelBlue, 0, 0, -0.18), mk(crankGearGeo, M.steelDark, 0, 0, 0.18));

    // Belt loop polygon
    const beltPts = [];
    const addArc = (cx, cy, r, a0, a1, n = 14) => {
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        beltPts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    };
    addArc(-0.62, 0.95, 0.51, Math.PI * 0.5, Math.PI * 1.15);
    addArc(-0.52, -0.05, 0.25, Math.PI * 0.9, Math.PI * 1.25, 8);
    addArc(0, -1.05, 0.32, Math.PI * 1.2, Math.PI * 1.85);
    addArc(0.55, -0.1, 0.26, -Math.PI * 0.2, Math.PI * 0.15, 8);
    addArc(0.62, 0.95, 0.51, -Math.PI * 0.15, Math.PI * 0.5);
    const outerBelt = beltPts.map(([x, y]) => {
      const l = Math.hypot(x, y) || 1;
      return [x + (x / l) * 0.065, y + (y / l) * 0.065];
    });
    const beltGeo = ext(shp(outerBelt, [beltPts]), 0.2, 0.008, 1, 1, 35);

    reg(s, camL, [-0.8, 0.5, 0.4], 0.55, [-0.62, 0.95, 0], 0.2);
    reg(s, camR, [0.8, 0.5, 0.4], 0.55, [0.62, 0.95, 0], 0.25);
    reg(s, crank, [0, -1, 0.3], 0.55, [0, -1.05, 0], 0.3);
    reg(s, tens, [-1, -0.2, 0.6], 0.6, [-0.52, -0.05, 0], 0.4);
    reg(s, idler, [1, -0.1, 0.6], 0.55, [0.55, -0.1, 0], 0.45);
    reg(s, pump, [0.7, -0.4, -0.6], 0.75, [0.55, -0.45, -0.28], 0.1);
    reg(s, mk(beltGeo, M.rubber), [0, 0, 1], 0.85, [0, 0, 0.04], 0.6);

    s.spin = (t) => {
      camL.rotation.z = -t * 0.8;
      camR.rotation.z = -t * 0.8;
      crank.rotation.z = -t * 1.6;
    };
    services.push(s);
  }

  /* ------------------------------------------------------------------ */
  /* 4. Dolot i wtrysk (intake manifold, throttle, fuel rail, injectors) */
  /* ------------------------------------------------------------------ */
  {
    const s = newSvc('dolot', 'Throttle Body & Injektor', { yaw: -0.48, pitch: 0.24, scale: 0.92 });
    const plenumGeo = at(new CylinderGeometry(0.32, 0.32, 2.7, 28), 0, 0, 0, 0, 0, Math.PI / 2);
    const runnerGeo = (x) =>
      new TubeGeometry(
        curveOf([
          [x, 0.05, 0.32],
          [x, 0.45, 0.18],
          [x, 0.58, -0.22],
          [x, 0.42, -0.58],
        ]),
        20,
        0.13,
        14,
        false
      );
    const flangeGeo = ext(shp(rrectPts(2.85, 0.34, 0.07), [-1.05, -0.35, 0.35, 1.05].map((x) => circPts(x, 0, 0.11, 16))), 0.08, 0.01, 1, 1, 35);
    const runners = [-1.05, -0.35, 0.35, 1.05].map((x) => mk(runnerGeo(x), M.alu));
    const manifold = grp(mk(plenumGeo, M.alu, 0, -0.05, 0.35), ...runners, mk(flangeGeo, M.steel, 0, 0.42, -0.6));

    const throttleGeo = revolve([[0.18, -0.2], [0.26, -0.2], [0.26, 0.2], [0.18, 0.2]], 28);
    const butterflyGeo = new CylinderGeometry(0.175, 0.175, 0.02, 24);
    const throttle = grp(
      mk(throttleGeo, M.steel, 0, 0, 0, 0, 0, Math.PI / 2),
      mk(butterflyGeo, M.gold, 0, 0, 0, 0.3, 0, Math.PI / 2),
      mk(new BoxGeometry(0.24, 0.24, 0.24), M.black, 0, 0.28, 0.05)
    );
    const railGeo = at(new CylinderGeometry(0.055, 0.055, 2.5, 16), 0, 0, 0, 0, 0, Math.PI / 2);
    const injGeo = revolve([[0, -0.22], [0.035, -0.22], [0.055, -0.05], [0.055, 0.15], [0.04, 0.22], [0, 0.22]], 16);
    const injCapGeo = new CylinderGeometry(0.06, 0.06, 0.1, 14);
    const oringGeo = new THREE.TorusGeometry(0.055, 0.015, 8, 16);

    reg(s, manifold, [0, -0.2, 0.5], 0.3, [0, 0, 0], 0.1);
    reg(s, throttle, [1, 0, 0.3], 0.72, [1.65, -0.05, 0.35], 0.25);
    reg(s, mk(railGeo, M.steelLight), [0, 0.9, -0.4], 0.65, [0, 0.78, -0.2], 0.35);
    [-1.05, -0.35, 0.35, 1.05].forEach((x, i) => {
      const inj = grp(mk(injGeo, M.black), mk(injCapGeo, M.orange, 0, 0.08, 0), mk(oringGeo, M.red, 0, -0.14, 0, Math.PI / 2));
      inj.rotation.x = -0.35;
      reg(s, inj, [0, 0.6, -0.8], 0.52, [x, 0.62, -0.35], 0.45 + i * 0.04);
    });
    services.push(s);
  }

  /* ------------------------------------------------------------------ */
  /* 5. Układ wydechowy (manifold, cat, mid & rear muffler, clamps)      */
  /* ------------------------------------------------------------------ */
  {
    const s = newSvc('wydech', 'Sistem Knalpot', { yaw: -0.44, pitch: 0.26, scale: 0.88 });
    const headerPipes = [-0.9, -0.3, 0.3, 0.9].map((x) =>
      mk(
        new TubeGeometry(
          curveOf([[x, 0.65, -0.35], [x * 0.85, 0.35, -0.05], [x * 0.4, 0.0, 0.15], [0, -0.25, 0.2]]),
          18,
          0.085,
          12,
          false
        ),
        M.steelDark
      )
    );
    const headerFlange = mk(ext(shp(rrectPts(2.2, 0.26, 0.06)), 0.06, 0.008, 1, 1, 35), M.steel, 0, 0.65, -0.36);
    const header = grp(headerFlange, ...headerPipes);

    const catGeo = revolve([
      [0.09, -0.55], [0.09, -0.4], [0.24, -0.25], [0.24, 0.25], [0.09, 0.4], [0.09, 0.55],
    ], 24);
    const cat = grp(mk(catGeo, M.steel), mk(new THREE.TorusGeometry(0.245, 0.015, 8, 28), M.gold, 0, 0, 0, Math.PI / 2));
    cat.rotation.z = Math.PI / 2;

    const midPipeGeo = new TubeGeometry(curveOf([[-0.6, 0, 0], [0, 0.04, 0.1], [0.6, 0, 0]]), 18, 0.08, 12, false);
    const midCanGeo = revolve([[0.08, -0.32], [0.18, -0.28], [0.18, 0.28], [0.08, 0.32]], 22);
    const mid = grp(mk(midPipeGeo, M.steelDark), mk(midCanGeo, M.steel, 0, 0, 0.06, 0, 0, Math.PI / 2));

    const rearBoxGeo = extX(shp(rrectPts(0.46, 0.32, 0.1)), 0.95, 0.03, 2, 1, 35);
    const tailTipGeo = revolve([[0.065, -0.2], [0.085, -0.2], [0.085, 0.2], [0.065, 0.2], [0.065, -0.2]], 22);
    const rear = grp(
      mk(rearBoxGeo, M.steelLight),
      mk(tailTipGeo, M.alu, 0.62, -0.04, 0.08, 0, 0, Math.PI / 2),
      mk(tailTipGeo, M.alu, 0.62, -0.04, -0.08, 0, 0, Math.PI / 2)
    );
    const clampGeo = new THREE.TorusGeometry(0.105, 0.02, 8, 20);

    reg(s, header, [-0.5, 0.7, -0.3], 0.6, [-1.05, 0.25, -0.1], 0.15);
    reg(s, cat, [-0.2, -0.2, 0.3], 0.45, [-0.45, -0.2, 0.15], 0.25);
    reg(s, mid, [0.3, -0.4, 0.4], 0.55, [0.45, -0.25, 0.15], 0.35);
    reg(s, rear, [0.9, -0.1, 0.3], 0.68, [1.45, -0.25, 0.1], 0.45);
    reg(s, inst(clampGeo, M.gold, [[-0.95, -0.2, 0.15, 0, Math.PI / 2, 0], [0.0, -0.22, 0.15, 0, Math.PI / 2, 0], [0.98, -0.25, 0.12, 0, Math.PI / 2, 0]]), [0, 0.9, 0.5], 0.65, [0, 0, 0], 0.55);
    services.push(s);
  }

  /* ------------------------------------------------------------------ */
  /* 6. Remont silnika (pistons, rings, rods, bearings, crank/seals)     */
  /* ------------------------------------------------------------------ */
  {
    const s = newSvc('remont', 'Turun Mesin (Overhaul)', { yaw: -0.48, pitch: 0.22, scale: 0.95 });
    const pistonGeo = revolve([
      [0, 0.24], [0.34, 0.24], [0.36, 0.22], [0.36, -0.22], [0.31, -0.22], [0.31, 0.14], [0, 0.14],
    ], 32);
    const ringGeo = new THREE.TorusGeometry(0.368, 0.014, 8, 32);
    const pinGeo = at(new CylinderGeometry(0.09, 0.09, 0.62, 20), 0, 0, 0, 0, 0, Math.PI / 2);
    const rodBeamGeo = ext(shp(rrectPts(0.14, 0.85, 0.04)), 0.11, 0.012, 2, 1, 35);
    const bigEndGeo = ext(shp(circPts(0, 0, 0.26, 24), [circPts(0, 0, 0.17, 20)]), 0.16, 0.014, 2, 1, 35);
    const rodCapGeo = ext(shp(annulusSector(0.17, 0.26, Math.PI, TAU, 16)), 0.16, 0.012, 2, 1, 35);
    const bearingGeo = ext(shp(annulusSector(0.155, 0.172, 0.05, Math.PI - 0.05, 16)), 0.14, 0.004, 1, 1, 35);

    [-0.9, 0.9].forEach((x, idx) => {
      reg(s, mk(pistonGeo, M.alu), [0, 1, 0], 0.65, [x, 0.55, 0], 0.2 + idx * 0.04);
      reg(s, grp(
        mk(ringGeo, M.steelDark, 0, 0.14, 0, Math.PI / 2),
        mk(ringGeo, M.gold, 0, 0.07, 0, Math.PI / 2),
        mk(ringGeo, M.steelLight, 0, 0.0, 0, Math.PI / 2)
      ), [0, 1.2, 0.3], 0.95, [x, 0.55, 0], 0.35);
      reg(s, mk(pinGeo, M.steelLight), [idx ? 1 : -1, 0.3, 0.4], 0.72, [x, 0.5, 0], 0.4);
      const rod = grp(mk(rodBeamGeo, M.steelDark, 0, 0.05, 0), mk(bigEndGeo, M.steelDark, 0, -0.4, 0));
      reg(s, rod, [0, -0.2, 0], 0.3, [x, -0.05, 0], 0.25);
      reg(s, mk(bearingGeo, M.copper), [0, -0.6, 0.5], 0.58, [x, -0.45, 0], 0.45);
      reg(s, mk(rodCapGeo, M.steel), [0, -1, 0], 0.68, [x, -0.45, 0], 0.5);
    });
    const crankSealGeo = revolve([[0.32, -0.06], [0.48, -0.06], [0.48, 0.06], [0.32, 0.06]], 28);
    const sealMesh = mk(crankSealGeo, M.rubber);
    sealMesh.rotation.x = Math.PI / 2;
    reg(s, sealMesh, [0, -0.7, 0.8], 0.75, [0, -0.7, 0.25], 0.6);
    services.push(s);
  }

  /* ------------------------------------------------------------------ */
  /* 7. Kopling Manual vs Transmisi Matic (Torque Converter + ATF)       */
  /* ------------------------------------------------------------------ */
  {
    const s = newSvc('sprzeglo', 'Kopling & Oli Transmisi Manual', { yaw: -0.58, pitch: 0.22, scale: 0.94 });
    const flyGeo = ext(shp(gearPts(64, 1.02, 1.07), [circPts(0, 0, 0.22, 20)]), 0.24, 0.02, 2, 1, 40);
    const flyHubGeo = ext(shp(circPts(0, 0, 0.72, 32), [circPts(0, 0, 0.22, 20)]), 0.14, 0.015, 2, 1, 40);
    const flywheel = grp(mk(flyGeo, M.steelDark), mk(flyHubGeo, M.steel, 0, 0, 0.14));

    const discBodyGeo = ext(shp(circPts(0, 0, 0.84, 36), [circPts(0, 0, 0.26, 20)]), 0.09, 0.008, 1, 1, 35);
    const discHubGeo = ext(shp(gearPts(16, 0.14, 0.18), [circPts(0, 0, 0.08, 14)]), 0.2, 0.01, 1, 1, 35);
    const springGeo = at(new CylinderGeometry(0.065, 0.065, 0.2, 12), 0, 0, 0, 0, 0, Math.PI / 2);
    const springs = inst(springGeo, M.gold, [0, 1, 2, 3].map((i) => {
      const a = (i / 4) * TAU;
      return [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0, 0, 0, a + Math.PI / 2];
    }));
    const disc = grp(mk(discBodyGeo, M.friction), mk(discHubGeo, M.steelLight), springs);

    const coverGeo = ext(shp(circPts(0, 0, 0.94, 36), [circPts(0, 0, 0.36, 24)]), 0.16, 0.02, 2, 1, 40);
    const fingers = inst(
      new BoxGeometry(0.06, 0.34, 0.025),
      M.steelBlue,
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * TAU;
        return [Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.08, 0, 0, a - Math.PI / 2];
      })
    );
    const pressurePlate = grp(mk(coverGeo, M.steel), fingers);

    const bearingGeo = revolve([
      [0.14, -0.09], [0.3, -0.09], [0.3, 0.09], [0.14, 0.09], [0.14, -0.09],
    ], 28);
    const releaseBearing = mk(bearingGeo, M.steelLight);
    releaseBearing.rotation.x = Math.PI / 2;

    const bolts = inst(
      at(hexBoltHead(0.05, 0.08), 0, 0, 0, Math.PI / 2, 0, 0),
      M.gold,
      [0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * TAU;
        return [Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0, 0, 0, 0];
      })
    );

    reg(s, flywheel, [0, 0, -1], 0.85, [0, 0, -0.55], 0);
    reg(s, disc, [0, 0, -0.2], 0.25, [0, 0, -0.08], 0.15);
    reg(s, pressurePlate, [0, 0, 0.6], 0.6, [0, 0, 0.35], 0.35);
    reg(s, releaseBearing, [0, 0, 1], 0.95, [0, 0, 0.72], 0.6);
    reg(s, bolts, [0, 0, 1], 1.15, [0, 0, 0.52], 0.75);
    const manualParts = s.parts.slice();

    // Matic variant: torque converter, planetary gearset, ATF filter & oil pan
    const maticSvc = newSvc('sprzeglo-matic', 'Kuras Oli Matic (ATF/CVT) & Filter', s.view);
    const tcBodyGeo = revolve([
      [0, -0.24], [0.68, -0.24], ...arcProf(0.68, 0, 0.24, -Math.PI / 2, Math.PI / 2, 8),
      [0.24, 0.24], [0.24, 0.36], [0.14, 0.36], [0.14, 0.24], [0, 0.24],
    ], 32);
    const tc = grp(
      mk(tcBodyGeo, M.pan, 0, 0, 0, Math.PI / 2),
      mk(ext(shp(gearPts(48, 0.92, 0.96), [circPts(0, 0, 0.72, 24)]), 0.06, 0.008, 1, 1, 35), M.steelDark, 0, 0, -0.22)
    );
    const sunGeo = ext(shp(gearPts(18, 0.22, 0.27), [circPts(0, 0, 0.11, 16)]), 0.22, 0.012, 2, 1, 35);
    const planetGeo = ext(shp(gearPts(12, 0.14, 0.18), [circPts(0, 0, 0.06, 12)]), 0.2, 0.01, 2, 1, 35);
    const ringGeo = ext(shp(circPts(0, 0, 0.74, 32), [circPts(0, 0, 0.62, 28)]), 0.22, 0.012, 2, 1, 35);
    const planetary = grp(
      mk(sunGeo, M.gold),
      ...[0, 1, 2].map((i) => {
        const a = (i / 3) * TAU;
        return mk(planetGeo, M.steelLight, Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0);
      }),
      mk(ringGeo, M.steelBlue)
    );
    const atfFilterGeo = extY(shp(rrectPts(1.15, 0.85, 0.12)), 0.14, 0.02, 2, 1, 35);
    const atfNeckGeo = new CylinderGeometry(0.12, 0.14, 0.16, 18);
    const atfFilter = grp(
      mk(atfFilterGeo, M.black),
      mk(atfNeckGeo, M.steelLight, -0.25, 0.12, 0),
      mk(new THREE.TorusGeometry(0.12, 0.02, 8, 20), M.orange, -0.25, 0.19, 0, Math.PI / 2)
    );
    const panGasket = mk(extY(shp(rrectPts(1.55, 1.18, 0.14), [rrectPts(1.32, 0.95, 0.1)]), 0.04, 0.005, 1, 1, 35), M.rubber);
    const atfPan = mk(extY(shp(rrectPts(1.58, 1.2, 0.14)), 0.22, 0.025, 2, 1, 35), M.steelDark);

    reg(maticSvc, tc, [0, 0.1, -1], 0.85, [0, 0.12, -0.52], 0);
    reg(maticSvc, planetary, [0, 0.25, 0.4], 0.45, [0, 0.12, 0.08], 0.25);
    reg(maticSvc, atfFilter, [0, -0.8, 0.4], 0.6, [0, -0.68, 0.12], 0.45);
    reg(maticSvc, panGasket, [0, -1, 0.6], 0.8, [0, -0.85, 0.12], 0.55);
    reg(maticSvc, atfPan, [0, -1.2, 0.8], 1.05, [0, -1.04, 0.12], 0.7);
    const maticParts = maticSvc.parts.slice();
    maticParts.forEach((p) => {
      p.object.visible = false;
      s.group.add(p.object);
    });

    s.setTrans = (trans) => {
      const isMatic = trans === 'matic';
      manualParts.forEach((p) => (p.object.visible = !isMatic));
      maticParts.forEach((p) => (p.object.visible = isMatic));
      s.parts = isMatic ? maticParts : manualParts;
      s.label = isMatic ? 'Kuras Oli Matic (ATF/CVT) & Filter' : 'Kopling & Oli Transmisi Manual';
    };

    s.spin = (t) => {
      flywheel.rotation.z = t * 0.45;
      disc.rotation.z = t * 0.45;
      pressurePlate.rotation.z = t * 0.45;
      tc.rotation.z = t * 0.45;
      planetary.rotation.z = -t * 0.35;
    };
    services.push(s);
  }

  /* ------------------------------------------------------------------ */
  /* 8. Olej i filtry (oil filter, air filter, cabin filter, drain plug) */
  /* ------------------------------------------------------------------ */
  {
    const s = newSvc('olej', 'Ganti Oli & Filter', { yaw: -0.46, pitch: 0.24, scale: 0.98 });
    const oilCanGeo = revolve([
      [0, -0.42], [0.34, -0.42], [0.36, -0.38], [0.36, 0.34],
      ...arcProf(0.24, 0.34, 0.12, 0, Math.PI / 2, 6), [0, 0.46],
    ], 32);
    const oilFlange = new CylinderGeometry(0.37, 0.37, 0.08, 32);
    const oilGasket = new THREE.TorusGeometry(0.31, 0.025, 8, 28);
    const oilFilter = grp(mk(oilCanGeo, M.yellow), mk(oilFlange, M.steelDark, 0, -0.38, 0), mk(oilGasket, M.rubber, 0, -0.43, 0, Math.PI / 2));

    const airFrameGeo = extY(shp(rrectPts(1.45, 0.98, 0.08), [rrectPts(1.23, 0.76, 0.05)]), 0.18, 0.02, 2, 1, 35);
    const pleatGeo = new BoxGeometry(0.03, 0.14, 0.76);
    const airPleats = inst(pleatGeo, M.paper, Array.from({ length: 18 }, (_, i) => [-0.56 + i * 0.066, 0, 0, 0, 0, i % 2 ? 0.16 : -0.16]));
    const airFilter = grp(mk(airFrameGeo, M.orange), airPleats);

    const cabinFrameGeo = extY(shp(rrectPts(1.2, 0.85, 0.06), [rrectPts(1.06, 0.71, 0.04)]), 0.14, 0.015, 2, 1, 35);
    const cabinPleatGeo = new BoxGeometry(0.025, 0.11, 0.71);
    const cabinPleats = inst(cabinPleatGeo, M.white, Array.from({ length: 15 }, (_, i) => [-0.48 + i * 0.068, 0, 0, 0, 0, i % 2 ? 0.14 : -0.14]));
    const cabinFilter = grp(mk(cabinFrameGeo, M.steelBlue), cabinPleats);

    const plugGeo = merge([
      at(revolve([[0, -0.22], ...threaded(0.09, 0.072, -0.22, 0.02, 0.035), [0.13, 0.02], [0.13, 0.07], [0, 0.07]], 20), 0, 0, 0),
      at(hexBoltHead(0.11, 0.1), 0, 0.12, 0),
    ]);

    reg(s, oilFilter, [-0.8, 0.4, 0.5], 0.65, [-0.95, 0.15, 0.15], 0.25);
    reg(s, airFilter, [0.4, 0.8, -0.2], 0.62, [0.45, 0.45, -0.15], 0.2);
    reg(s, cabinFilter, [0.6, -0.7, 0.3], 0.65, [0.45, -0.4, 0.15], 0.4);
    reg(s, mk(plugGeo, M.steelLight), [-0.7, -0.9, 0.6], 0.7, [-0.95, -0.58, 0.22], 0.5);
    reg(s, mk(washerGeo(0.15, 0.092, 0.025), M.copper), [-0.7, -0.6, 0.8], 0.82, [-0.95, -0.44, 0.22], 0.65);
    services.push(s);
  }

  return {
    services,
    setTrans(trans) {
      services.forEach((s) => s.setTrans?.(trans));
    },
  };
}

export function setExplode(svc, t) {
  for (const p of svc.parts) {
    p.object.position.set(
      p.base.x + p.dir.x * p.dist * t,
      p.base.y + p.dir.y * p.dist * t,
      p.base.z + p.dir.z * p.dist * t + p.zpush * t
    );
  }
}
