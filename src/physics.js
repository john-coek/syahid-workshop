// Four-stroke kinematics shared by the 3D cutaway, the stepper and the pressure diagram.
// Crank angle theta is in degrees, 0 to 720: 0 = TDC at the start of intake.

export const STROKES = [
  { id: 'ssanie', name: 'Hisap', from: 0, to: 180 },
  { id: 'sprezanie', name: 'Kompresi', from: 180, to: 360 },
  { id: 'praca', name: 'Usaha', from: 360, to: 540 },
  { id: 'wydech', name: 'Buang', from: 540, to: 720 },
];

export const GEOM = {
  crankR: 0.3, // crank throw
  rodL: 0.98, // connecting rod length
  crownAbovePin: 0.2,
};

const D2R = Math.PI / 180;

/** Piston pin height above crank axis. */
export function pinY(thetaDeg) {
  const t = thetaDeg * D2R;
  const { crankR: r, rodL: l } = GEOM;
  return r * Math.cos(t) + Math.sqrt(l * l - r * r * Math.sin(t) * Math.sin(t));
}

/** Normalised piston travel: 0 at TDC, 1 at BDC. */
export function travel(thetaDeg) {
  const top = pinY(0);
  const bot = pinY(180);
  return (top - pinY(thetaDeg)) / (top - bot);
}

export function strokeIndex(thetaDeg) {
  const t = ((thetaDeg % 720) + 720) % 720;
  return Math.min(3, Math.floor(t / 180));
}

function cycDelta(a, b) {
  // signed shortest difference on a 720-degree cycle
  let d = (a - b) % 720;
  if (d > 360) d -= 720;
  if (d < -360) d += 720;
  return d;
}

/** Valve lift 0..1. Intake peaks mid-intake, exhaust mid-exhaust. */
export function valveLift(thetaDeg, kind) {
  const peak = kind === 'intake' ? 100 : 620;
  const half = 125;
  const d = cycDelta(thetaDeg, peak) / half;
  if (Math.abs(d) >= 1) return 0;
  const c = Math.cos((Math.PI / 2) * d);
  return c * c;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Relative cylinder volume (0 = clearance, 1 = full displacement + clearance). */
export function volume(thetaDeg) {
  const clearance = 0.12;
  return clearance + (1 - clearance) * travel(thetaDeg);
}

/** Cylinder pressure in bar (illustrative, gives a recognisable P-V loop). */
export function pressure(thetaDeg) {
  const t = ((thetaDeg % 720) + 720) % 720;
  const v = volume(t);
  const vMax = 1;
  const vMin = 0.12;
  const n = 1.32;
  const pIntake = 0.82;
  const pComp = (v1) => pIntake * Math.pow(vMax / v1, n);
  const pEndComp = pComp(vMin);
  const peak = 46;
  if (t < 180) {
    // intake: slightly below atmosphere
    return pIntake + 0.1 * (1 - Math.sin((t / 180) * Math.PI)) * (1 - t / 180);
  }
  if (t < 360) {
    return pComp(v);
  }
  if (t < 540) {
    // spark at 360: fast burn over ~22 degrees at near constant volume, then expansion
    const burn = smooth(360, 384, t);
    const vBurn = volume(384);
    const pBurnPeak = peak;
    const expand = pBurnPeak * Math.pow(vBurn / Math.max(v, vBurn), 1.28);
    const rise = pEndComp + (pBurnPeak - pEndComp) * burn;
    return t < 384 ? rise : expand;
  }
  // exhaust: blow-down at 540 then slight overpressure
  const pBottom = peak * Math.pow(volume(384) / 1, 1.28);
  const blow = smooth(540, 556, t);
  const base = 0.95 + 0.3 * Math.sin(((t - 556) / 164) * Math.PI);
  return pBottom * (1 - blow) + base * blow;
}

/** Point on the P-V diagram for plotting: x = volume 0..1, y = pressure bar. */
export function pvPoint(thetaDeg) {
  return { v: volume(thetaDeg), p: pressure(thetaDeg) };
}

export const PEAK_BAR = 48;
