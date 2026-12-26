/** Coordinates in the unscaled square plates, before the door crops the foot of the print. */
export const plate = 1254;
export const sky = 710;
export type Luminary = 'zhouyi' | 'tarot';
export type Pose = { x: number; y: number; lift: number };
type Point = [number, number];
type Paint = string | CanvasGradient;
type Context = CanvasRenderingContext2D;
const pi = Math.PI;
const lens = 1650;

// A circular band in camera space. Positive z comes out of the page. Revolve a profile
// (radius, height) about the inclined axle; roll is applied to the whole assembly.
function wheel(radius: number, pitch: number, roll: number, offset: number) {
  const sin = Math.sin(pitch);
  const cos = Math.cos(pitch);
  function at(angle: number, height = 0, dr = 0): Point {
    const r = radius + dr;
    const depth = r * Math.sin(angle);
    const h = offset + height;
    const scale = lens / (lens - depth * cos + h * sin);
    return [scale * r * Math.cos(angle), scale * (depth * sin + h * cos)];
  }
  // At a silhouette the radial normal is perpendicular to the sight line.
  const edge = Math.asin(radius / (lens * cos));
  return { radius, roll, at, edge, sin, cos };
}
type Wheel = ReturnType<typeof wheel>;

export function instrument(id: Luminary, { x, y, lift }: Pose) {
  const day = id === 'zhouyi';
  return {
    center: day ? ([624, 275] as const) : ([620, 272] as const),
    outer: day
      ? wheel(410, 0.49 + y * 0.035, 0.123 + 0.095 * x - 0.15 * lift, 28)
      : wheel(409, 0.49 + y * 0.04, -0.38 + 0.085 * x + 0.17 * lift, 39),
    inner: day
      ? wheel(311, 0.85 - y * 0.04, -0.67 - x * 0.09 + 0.21 * lift, 77)
      : wheel(305, 0.68 - y * 0.045, 0.73 - 0.1 * x - 0.26 * lift, 70),
    turn: 0.135 * x + 0.28 * lift,
  };
}

function fill(ctx: Context, color: Paint) {
  ctx.fillStyle = color;
  ctx.fill();
}

function facet(ctx: Context, color: Paint, ...points: Point[]) {
  ctx.beginPath();
  for (const p of points) ctx.lineTo(...p);
  fill(ctx, color);
}

const bronze = [
  '#392716',
  '#b88246',
  '#fff8bf',
  '#905e38',
  '#392119',
  '#daa656',
  '#fff7be',
  '#714c29',
];
const silver = [
  '#162440',
  '#627eae',
  '#fffad5',
  '#647fa1',
  '#162440',
  '#c1dcff',
  '#fffbe4',
  '#635336',
];
const foil = [
  '#c28544',
  '#fff7ca',
  '#d89b48',
  '#fff2ac',
  '#ffe59a',
  '#fffbd9',
  '#ffd585',
  '#b57735',
];
const enamel = [
  '#081b21',
  '#285257',
  '#0a2228',
  '#192f2c',
  '#06171f',
  '#305152',
  '#12272c',
  '#0a1723',
];
const stops = [0, 0.16, 0.235, 0.36, 0.58, 0.78, 0.84, 1];

function reflection(ctx: Context, radius: number, colors: string[], shift: number) {
  const gradient = ctx.createLinearGradient(-radius, 0, radius, 0);
  colors.forEach((color, i) => {
    const t = stops[i];
    gradient.addColorStop(t + shift * t * (1 - t), color);
  });
  return gradient;
}

// Sweep the two edges of a continuous face in opposite directions. Each face gets
// one reflected sky gradient, avoiding cracks and a draw call per polygon.
function band(ctx: Context, wheel: Wheel, back: boolean, width: number, metal: Paint, rim: Paint) {
  const { edge, at } = wheel;
  const half = width / 2;
  const span = back ? -pi - 2 * edge : pi - 2 * edge;
  function strip(a: number, b: number, paint: Paint, dr = 0) {
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) ctx.lineTo(...at(edge + (span * i) / 72, a, dr));
    for (let i = 72; i >= 0; i--) ctx.lineTo(...at(edge + (span * i) / 72, b));
    fill(ctx, paint);
  }
  const lip = Math.min(6, width * 0.27);
  if (!back) {
    strip(-half, half + 7, '#07132659');
    strip(-half, half + 4, '#05121a99');
  }
  strip(-half - 1.5, half + 2, '#10141c');
  strip(-half, half, metal);
  strip(-half, -half + lip, rim);
  strip(half - lip, half - 1, rim);
  strip(
    -half,
    -half + 0.5,
    reflection(ctx, wheel.radius, width < 18 ? silver : bronze, -0.22),
    -Math.min(width * 0.4, 10),
  );
  if (!back) {
    strip(-half - 0.5, -half + 1.5, '#fff9d6');
    strip(half - 2.5, half, '#5b311b');
    strip(half - 3.5, half - 2.5, '#ffe2a5');
    if (width >= 20) {
      strip(-half + 2, -half + 4, '#4c210d9c');
      strip(half - 6, half - 5, '#ffefae');
    }
  }
}

// Project a fixed half-vector (view + light) into the plane of the hoop.
// The polished bevel catches it at the point with the closest radial normal.
function glint(ctx: Context, ring: Wheel, height: number, lightX: number) {
  const { roll, sin, cos, at } = ring;
  const u = lightX * Math.cos(roll) - 0.25 * Math.sin(roll);
  const v = (-lightX * Math.sin(roll) - 0.25 * Math.cos(roll)) * sin + 0.8 * cos;
  const t = Math.atan2(v, u);
  const [x, y] = at(t, height);
  const size = Math.hypot(u, v) ** 3 * 32;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-roll);
  for (const sign of [-1, 1]) {
    facet(ctx, '#fff9d6ba', [-2, 0], [0, sign * size], [2, 0]);
    facet(ctx, '#fff9d6ef', [0, -2], [sign * size * 1.4, 0], [0, 2]);
  }
  ctx.restore();
}

function dial(ctx: Context, wheel: Wheel, turn: number, light: Paint) {
  const { at, edge } = wheel;
  // Divide the drum into eight sectors. Mount individual enamel plaques over the scale.
  const tick = pi / 96;
  for (let i = -24; i < 120; i++) {
    const angle = i * tick + turn;
    if (angle < edge || angle > pi - edge) continue;
    const major = i % 6 === 0;
    const size = major ? 0.004 : 0.0022;
    const length = major ? 12 : i % 2 ? 4 : 7;
    if (i % 3 === 0) {
      const d = major ? 0.006 : 0.003;
      facet(
        ctx,
        light,
        at(angle - d, 0),
        at(angle, -d * 500),
        at(angle + d, 0),
        at(angle, d * 500),
      );
    }
    for (const side of [-1, 1]) {
      const h = 16 * side;
      facet(
        ctx,
        light,
        at(angle - size, h),
        at(angle + size, h),
        at(angle + size, h - length * side),
        at(angle - size, h - length * side),
      );
    }
  }
  for (let i = 0; i <= 4; i++) {
    const mid = (i * pi) / 4 + turn;
    if (mid < edge || mid > pi - edge) continue;
    function plaque(size: number, h: number, paint: Paint) {
      ctx.beginPath();
      for (const side of [-1, 1]) {
        ctx.lineTo(...at(mid + side * size, h * side * 0.63));
        ctx.lineTo(...at(mid + side * size * 0.68, h * side));
        ctx.lineTo(...at(mid - side * size * 0.68, h * side));
        ctx.lineTo(...at(mid - side * size, h * side * 0.63));
      }
      fill(ctx, paint);
    }
    plaque(0.083, 26, '#1c130d');
    plaque(0.079, 25, reflection(ctx, wheel.radius, bronze, turn));
    plaque(0.074, 22, light);
    plaque(0.067, 18, '#10262a');
    for (let j = 0; j < 3; j++) {
      const h = (j - 1) * 8;
      const broken = [5, 4, 0, 1, 2][i] & (1 << j);
      for (const side of [-1, 1]) {
        const a = mid + (broken ? 0.009 : -0.001) * side;
        const b = mid + 0.039 * side;
        facet(ctx, light, at(a, h - 2), at(b, h - 2), at(b, h + 2), at(a, h + 2));
      }
    }
  }
}

function jewel(ctx: Context, wheel: Wheel, angle: number, radius: number, star: boolean) {
  const [x, y] = wheel.at(angle);
  const [dx, dy] = wheel.at(angle, -1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy - y, dx - x) + pi / 2);
  function disc(r: number, paint: Paint, offset = 0) {
    ctx.beginPath();
    ctx.arc(0, offset, r, 0, 2 * pi);
    fill(ctx, paint);
  }
  disc(radius * 0.62, '#030f20b8', radius * 0.12);
  disc(radius * 0.59, reflection(ctx, radius * 0.59, bronze, 0));
  disc(radius * 0.49, '#0a2030');
  if (!star) {
    const r = radius * 0.43;
    ctx.rotate(-angle);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(r * 1.34, -r, r * 1.34, r, 0, r);
    ctx.bezierCurveTo(-r * 0.67, r, -r * 0.67, 0, 0, 0);
    ctx.bezierCurveTo(r * 0.67, 0, r * 0.67, -r, 0, -r);
    fill(ctx, reflection(ctx, r, foil, 0));
    disc(r * 0.17, '#ffecaf', -r * 0.5);
    disc(r * 0.17, '#081d28', r * 0.5);
    ctx.restore();
    return;
  }
  const point = (i: number, r: number): Point => [
    Math.cos((i * pi) / 8) * r,
    Math.sin((i * pi) / 8) * r,
  ];
  const tip: Point = [-radius * 0.07, -radius * 0.09];
  const colors = ['#edfaff', '#8aa7cf', '#ffe9ac', '#567097'];
  for (let i = 0; i < 16; i += 2) {
    const beam = point(i, radius * (i % 4 ? 0.78 : i % 8 ? 1.65 : 1.17));
    const left = point(i - 1, radius * 0.25);
    const right = point(i + 1, radius * 0.25);
    facet(ctx, '#162032', left, beam, right, tip);
    facet(ctx, colors[(i / 2) % 4], left, beam, tip);
    facet(ctx, colors[(i / 2 + 1) % 4], right, beam, tip);
  }
  disc(radius * 0.2, '#fff0ad');
  disc(radius * 0.13, '#123344');
  ctx.restore();
}

export function drawInstrument(ctx: Context, id: Luminary, pose: Pose) {
  const { center, outer, inner, turn } = instrument(id, pose);
  const day = id === 'zhouyi';
  ctx.save();
  ctx.translate(center[0], center[1]);
  for (const back of [true, false]) {
    ctx.save();
    if (back) {
      // The distant halves pass behind the printed lights.
      ctx.beginPath();
      ctx.rect(-plate, -plate, 2 * plate, 2 * plate);
      if (day) {
        ctx.moveTo(192, 0);
        ctx.arc(0, 0, 192, 0, 2 * pi);
      } else {
        ctx.moveTo(98, -172);
        ctx.bezierCurveTo(-30, -232, -200, -151, -195, 7);
        ctx.bezierCurveTo(-192, 192, 47, 256, 165, 110);
        ctx.bezierCurveTo(58, 203, -115, 131, -115, -16);
        ctx.bezierCurveTo(-115, -121, -16, -206, 98, -172);
      }
      ctx.clip('evenodd');
      ctx.globalAlpha = 0.8;
    }
    for (const ring of back ? [outer, inner] : [inner, outer]) {
      ctx.save();
      ctx.rotate(ring.roll);
      const main = ring === outer;
      const rim = reflection(ctx, ring.radius, foil, turn);
      const metal = reflection(ctx, ring.radius, day ? (main ? enamel : bronze) : silver, turn * 2);
      const width = day ? (main ? 46 : 18) : main ? 16 : 7;
      band(ctx, ring, back, width, metal, rim);
      if (!back) {
        if (!day && main) {
          const { at, edge } = ring;
          for (let i = -12; i < 72; i++) {
            const t = (i * pi) / 60 + turn;
            if (t < edge || t > pi - edge) continue;
            const r = i % 5 ? 0.004 : 0.012;
            const height = i % 5 ? 2 : 5;
            facet(ctx, '#182646', at(t - r, 0), at(t, -height), at(t + r, 0), at(t, height));
          }
        }
        if (day && main) dial(ctx, ring, turn, rim);
        if (main) glint(ctx, ring, -width / 2, day ? 0.28 : 0.19);
        if (day && !main) jewel(ctx, ring, 1.07 - turn, 42, false);
        if (!day && main) {
          jewel(ctx, ring, 2.06 + turn, 45, true);
          jewel(ctx, ring, 0.72 + turn, 24, true);
        }
        if (!day && !main) jewel(ctx, ring, 1.95 - turn * 0.55, 32, true);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}
