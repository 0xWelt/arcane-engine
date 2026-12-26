import type { CoinFace } from './engine.ts';

// Lengths in coin diameters, time in seconds. The camera looks down toward -Y.
const gravity = 44;
const halfThickness = 0.048;
const view = 0.61;
const { sin, cos, PI, abs } = Math;
export const settledAt = 1000;

export function support(pitch: number) {
  return 0.5 * abs(sin(pitch)) + halfThickness * abs(cos(pitch));
}

function restingAngle(lane: number, round: number) {
  return [-0.31, 0.12, 0.41][lane] + (round < 0 ? 0 : 0.28 * sin(round * 3 + lane * 2 + 1));
}

// Choreography is a function of the *existing* physical faces. No entropy or integration
// state: a missed frame, pause or resize cannot affect the next impact or the result.
export function flight(lane: number, round: number, from: CoinFace, to: CoinFace, ms: number) {
  const variation = (lane + round + 3) % 3;
  const delay = [0, 0.085, 0.043][variation];
  const duration = [0.525, 0.55, 0.49][variation];
  const t = Math.max(0, ms / 1000 - delay);
  const start = from === 'back' ? PI : 0;
  const direction = (lane + round) % 2 ? -1 : 1;
  // The shorter flight has room for one full revolution without the rising
  // rim scraping the table at launch. A change of face takes three half turns.
  const halfTurns = from !== to ? 3 : variation === 2 ? 2 : 4;
  const end = start + direction * halfTurns * PI;
  const impact = end - direction * 0.52;
  const speed = (gravity * duration) / 2 + (support(impact) - halfThickness) / duration;
  const omega = (impact - start) / duration;
  const since = t - duration;
  let pitch = start + omega * t;
  let z = halfThickness + speed * t - gravity * t * t * 0.5;
  if (since >= 0) {
    // The first rim strike brakes the spin. Each smaller bounce starts and ends at
    // the support height of the tilted cylinder, followed by rocking on its edge.
    const decay = Math.max(0, 1 - since / 0.35) ** 2;
    pitch = end - direction * 0.52 * decay * cos(since * 28);
    const bounce = since < 0.174 ? since : since - 0.174;
    const period = since < 0.174 ? 0.174 : 0.077;
    z = support(pitch) + Math.max(0, (gravity * bounce * (period - bounce)) / 2);
  }
  const axis = [-0.38, 0.21, 0.44][lane] * direction;
  const initial = (restingAngle(lane, round - 1) - axis) * cos(start);
  const final = (restingAngle(lane, round) - axis) * cos(end);
  const progress = Math.min(t / (duration + 0.19), 1);
  const spin = initial + (final - initial) * progress + direction * 0.88 * sin(progress * PI);
  const drift = sin(progress * PI);
  const x = (lane - 1) * 0.13 * drift;
  const y = [0, 0.32, -0.12][lane] - 0.11 * drift;
  return { pitch, axis, spin, x, y, z: Math.max(support(pitch), z) };
}

// Rz(axis) Rx(pitch) Rz(spin), then orthographic projection. Align the SVG's
// horizontal with the line of nodes. Its vertical scale is the visible normal's
// depth component. The remaining component exposes the thickness of the rim.
export function projectCoin({ axis, pitch, spin, x, y, z }: ReturnType<typeof flight>) {
  const nx = sin(axis) * sin(pitch);
  const ny = -cos(axis) * sin(pitch) * cos(view) - cos(pitch) * sin(view);
  const nz = -cos(axis) * sin(pitch) * sin(view) + cos(pitch) * cos(view);
  const side = nz < 0 ? -1 : 1;
  const angle = Math.atan2(side * nx, -side * ny);
  const u = cos(angle) * cos(axis) + sin(angle) * sin(axis) * cos(view);
  const v =
    -cos(angle) * sin(axis) * cos(pitch) +
    sin(angle) * (cos(axis) * cos(pitch) * cos(view) - sin(pitch) * sin(view));
  const roll = side * (spin - Math.atan2(v, u));
  const light = -0.47 * nx - 0.57 * ny + 0.67 * nz;
  return {
    face: nz < 0 ? 'back' : 'character',
    x: x * 76,
    y: (y * cos(view) - z * sin(view)) * 76,
    floor: y * cos(view) * 76,
    altitude: z - halfThickness,
    angle: (angle * 180) / PI,
    roll,
    scale: abs(nz),
    thickness: 152 * halfThickness * Math.hypot(nx, ny),
    light: side * light,
  };
}
