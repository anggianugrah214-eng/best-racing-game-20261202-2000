// The track: a closed Catmull-Rom spline through the control points, sampled into a dense
// polyline with cumulative distances. Everything about a car's place in the race — how far
// along the lap it is, how far off the centreline, which way the road bends next — comes
// from here.
import { createRandom } from './random.js';

const SAMPLES_PER_SEGMENT = 48;

/** Catmull-Rom point on the loop between p1 and p2, with p0 and p3 as neighbours. */
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(def, seed) {
  const pts = def.points;
  const n = pts.length;
  const xs = [];
  const ys = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const [x, y] = catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      xs.push(x);
      ys.push(y);
    }
  }
  const count = xs.length;
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    cum[i + 1] = cum[i] + Math.hypot(xs[j] - xs[i], ys[j] - ys[i]);
  }
  const length = cum[count];
  // Tangent angle at each sample, for the direction of the road.
  const angle = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    const k = (i - 1 + count) % count;
    angle[i] = Math.atan2(ys[j] - ys[k], xs[j] - xs[k]);
  }
  // Curvature at each sample (radians per metre), smoothed over a short window.
  const curve = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = angle[(i - 6 + count) % count];
    const b = angle[(i + 6) % count];
    let d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    curve[i] = d / (12 * (length / count));
  }
  // Decorations: deterministic scatter off the road, never on it.
  const random = createRandom(seed);
  const decor = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i += 1) {
    minX = Math.min(minX, xs[i]);
    maxX = Math.max(maxX, xs[i]);
    minY = Math.min(minY, ys[i]);
    maxY = Math.max(maxY, ys[i]);
  }
  const halfW = def.width / 2;
  for (let tries = 0; tries < 900 && decor.length < 150; tries += 1) {
    const x = minX - 60 + random() * (maxX - minX + 120);
    const y = minY - 60 + random() * (maxY - minY + 120);
    const near = nearestOnTrack({ xs, ys, cum, length, angle, curve, count }, x, y, 0);
    if (Math.abs(near.lateral) < halfW + 26) continue;
    decor.push({ x, y, s: 0.7 + random() * 0.9, r: random() * Math.PI * 2 });
  }
  return {
    def,
    xs,
    ys,
    cum,
    length,
    angle,
    curve,
    count,
    halfWidth: halfW,
    bounds: { minX: minX - 90, maxX: maxX + 90, minY: minY - 90, maxY: maxY + 90 },
    decor,
  };
}

/** Distance along the lap (0..length) at sample index i. */
export function distAt(track, i) {
  return track.cum[((i % track.count) + track.count) % track.count];
}

/** Sample index nearest to a distance along the lap. */
export function indexAt(track, dist) {
  const d = ((dist % track.length) + track.length) % track.length;
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1);
}

/** Point on the centreline at a distance along the lap, with the road's angle. */
export function pointAt(track, dist) {
  const i = indexAt(track, dist);
  return { x: track.xs[i], y: track.ys[i], angle: track.angle[i], index: i };
}

/**
 * Where a car sits relative to the road: the nearest sample, its distance along the lap,
 * and the signed lateral offset (positive = left of the direction of travel).
 * `hint` is the sample found last step, so the search stays local and cheap.
 */
export function nearestOnTrack(track, x, y, hint) {
  const { xs, ys, count } = track;
  let best = hint | 0;
  let bestD2 = Infinity;
  const coarse = 16;
  for (let i = 0; i < count; i += coarse) {
    const dx = xs[i] - x;
    const dy = ys[i] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  // Refine around the coarse winner and around the hint.
  for (const centre of [best, hint | 0]) {
    for (let k = -coarse; k <= coarse; k += 1) {
      const i = (((centre + k) % count) + count) % count;
      const dx = xs[i] - x;
      const dy = ys[i] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  }
  const a = track.angle[best];
  const dx = x - xs[best];
  const dy = y - ys[best];
  const lateral = -Math.sin(a) * dx + Math.cos(a) * dy;
  return { index: best, dist: distAt(track, best), lateral, d: Math.sqrt(bestD2) };
}

/** Fastest speed (m/s) the road's bend at `index` allows, from lateral grip. */
export function cornerSpeed(track, index, latAccel) {
  const k = Math.abs(track.curve[((index % track.count) + track.count) % track.count]);
  if (k < 0.004) return Infinity;
  return Math.sqrt(latAccel / k);
}
