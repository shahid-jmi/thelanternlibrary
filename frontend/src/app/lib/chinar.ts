/**
 * Chinar (Platanus orientalis) leaf, drawn from numbers so the flat watermark
 * and the 3D drifting leaves always share one shape. Coordinates run roughly
 * from -1.1 to 1.1 on both axes, with y pointing down.
 */
type Point = [number, number];

/** Where the stalk meets the blade, and every main vein starts. */
const BASE: Point = [0, 0.42];

/** Each lobe: angle from upright in degrees, length, half-width. */
const LOBES: [number, number, number][] = [
  [-122, 0.42, 0.1],
  [-82, 0.74, 0.135],
  [-41, 0.95, 0.16],
  [0, 1.08, 0.17],
  [41, 0.95, 0.16],
  [82, 0.74, 0.135],
  [122, 0.42, 0.1],
];

/** Lobe edge from sinus to tip: position along the lobe, width factor (peaks are teeth). */
const EDGE: Point[] = [
  [0.52, 0.92],
  [0.6, 1.38],
  [0.68, 0.86],
  [0.77, 1.02],
  [0.85, 0.52],
];

/** Point `along` a lobe's centre line, pushed `aside` at right angles to it. */
function lobePoint(angle: number, along: number, aside: number): Point {
  const a = (angle * Math.PI) / 180;
  return [
    BASE[0] + Math.sin(a) * along + Math.cos(a) * aside,
    BASE[1] - Math.cos(a) * along + Math.sin(a) * aside,
  ];
}

const xy = ([x, y]: Point) => `${x.toFixed(4)},${y.toFixed(4)}`;

function buildOutline(): string {
  let d = `M${xy([BASE[0] - 0.03, BASE[1] + 0.03])}`;
  LOBES.forEach(([angle, length, width], i) => {
    const previous = LOBES[i - 1];
    if (previous) {
      const sinus = Math.min(length, previous[1]) * 0.44;
      d += `L${xy(lobePoint((angle + previous[0]) / 2, sinus, 0))}`;
    }
    const curve = (from: Point, to: Point, side: number) => {
      const bend = Math.min(from[1], to[1]) * 0.93;
      const control = lobePoint(angle, (length * (from[0] + to[0])) / 2, side * width * bend);
      return `Q${xy(control)} ${xy(lobePoint(angle, length * to[0], side * width * to[1]))}`;
    };
    EDGE.forEach((to, j) => {
      d += curve(EDGE[j - 1] ?? [0.44, 0.7], to, -1);
    });
    const shoulder = (side: number) => xy(lobePoint(angle, length * 0.93, side * width * 0.24));
    d += `Q${shoulder(-1)} ${xy(lobePoint(angle, length, 0))}`;
    d += `Q${shoulder(1)} ${xy(lobePoint(angle, length * 0.85, width * 0.52))}`;
    for (let j = EDGE.length - 1; j > 0; j--) d += curve(EDGE[j], EDGE[j - 1], 1);
  });
  return `${d}L${xy([BASE[0] + 0.03, BASE[1] + 0.03])}Z`;
}

function buildSideVeins(): string {
  let d = '';
  for (const [angle, length, width] of LOBES) {
    for (let t = 0.3; t < 0.86; t += 0.09) {
      const reach = width * (t < 0.5 ? 0.62 : 0.8) * (1.15 - t * 0.5);
      for (const side of [-1, 1]) {
        const start = xy(lobePoint(angle, length * t, 0));
        d += `M${start}L${xy(lobePoint(angle, length * (t + 0.09), side * reach))}`;
      }
    }
  }
  return d;
}

export const CHINAR_OUTLINE = buildOutline();
export const CHINAR_MAIN_VEINS = LOBES.map(
  ([angle, length]) => `M${xy(BASE)}L${xy(lobePoint(angle, length * 0.95, 0))}`
).join('');
/** May poke past the edge between teeth: clip these to the outline. */
export const CHINAR_SIDE_VEINS = buildSideVeins();
export const CHINAR_STALK = `M${xy(BASE)}Q.03,.7 .1,.93`;
