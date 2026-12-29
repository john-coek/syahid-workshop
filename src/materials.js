// Shared palette, procedural environment map and material kit.
// Everything in the 3D scene is procedural: no external meshes or textures.
import * as THREE from '../vendor/three.module.min.js';

export const PAL = {
  cold: 0xbfd9e6,
  naphtha: 0x0f3b49,
  spark: 0xffbe0b,
  smoke: 0xd5d3db,
  cut: 0xcf141c,
  ink: 0x08242e,
  paper: 0xf7fafb,
  steel: 0xb4bcc4,
  steelDark: 0x58636d,
  steelBlue: 0x6f8798,
  gold: 0xd9a521,
  teal: 0x14485a,
  orange: 0xd9742a,
  rubber: 0x1b2227,
};

/** Small studio-like environment (soft boxes) baked through PMREM for metal reflections. */
export function makeEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fb4c2);
  const panel = (w, h, x, y, z, intensity, color = 0xffffff) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(14, 8, 0, 11, 2, 2.4);
  panel(7, 12, -10, 3, 4, 1.7, 0xf2f8ff);
  panel(7, 12, 10, 2, -3, 1.2, 0xfff4e0);
  panel(18, 5, 0, -8, 5, 0.55, 0x9ec0d4);
  panel(8, 6, 3, 4, -11, 1.1);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: 0x6d8696, side: THREE.DoubleSide })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -9;
  scene.add(floor);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  scene.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  return rt.texture;
}

/** Material kit shared by the engine, cutaway and exploded parts. */
export function createMaterials(envMap) {
  const std = (color, rough, metal, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMap, envMapIntensity: 1, ...extra });
  return {
    red: std(PAL.cut, 0.32, 0.12, { envMapIntensity: 1.2 }),
    redMatte: std(0xb8121a, 0.55, 0.05),
    steel: std(PAL.steel, 0.38, 0.85),
    steelLight: std(0xd3d9de, 0.3, 0.9),
    steelDark: std(PAL.steelDark, 0.45, 0.8),
    steelBlue: std(PAL.steelBlue, 0.4, 0.7),
    block: std(0xaab2ba, 0.5, 0.55),
    alu: std(0xc9cfd5, 0.28, 0.95),
    gold: std(PAL.gold, 0.3, 0.9, { envMapIntensity: 1.3 }),
    yellow: std(0xf7b500, 0.38, 0.3),
    black: std(0x14191d, 0.5, 0.25),
    rubber: std(PAL.rubber, 0.85, 0.0),
    pan: std(PAL.teal, 0.5, 0.35),
    orange: std(PAL.orange, 0.55, 0.1),
    friction: std(0xb8581e, 0.8, 0.0),
    ceramic: std(0xf1efe8, 0.35, 0.0),
    copper: std(0xc77b4a, 0.35, 0.85),
    paper: std(0xe9dfc6, 0.9, 0.0),
    white: std(0xf4f6f7, 0.5, 0.0),
    glass: new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.35 }),
  };
}

/** Procedural radial blob used as contact shadow below the models. */
export function makeBlobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(8,36,46,0.55)');
  grd.addColorStop(0.5, 'rgba(8,36,46,0.2)');
  grd.addColorStop(1, 'rgba(8,36,46,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
