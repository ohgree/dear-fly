import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../public/scene.json', import.meta.url);

const model = () => {
  const p = [];
  const c = [];
  const tri = (a, b, d, color) => {
    p.push(...a, ...b, ...d);
    c.push(...color);
  };
  const quad = (a, b, d, e, color) => {
    tri(a, b, d, color);
    tri(a, d, e, color);
  };
  const ring = (n, r, y, cx = 0, cz = 0, turn = 0) =>
    Array.from({ length: n }, (_, i) => {
      const t = turn + (i / n) * Math.PI * 2;
      return [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r];
    });
  const band = (lo, hi, color) =>
    lo.forEach((a, i) => {
      const j = (i + 1) % lo.length;
      quad(a, hi[i], hi[j], lo[j], color);
    });
  const cap = (pts, color, up = true) => {
    const mid = pts
      .reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0])
      .map((v) => v / pts.length);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      if (up) tri(mid, b, a, color);
      else tri(mid, a, b, color);
    });
  };
  const lathe = (n, steps, cx = 0, cz = 0) => {
    const rings = steps.map(([r, y]) => ring(n, r, y, cx, cz));
    cap(rings[0], steps[0][2], false);
    for (let i = 1; i < rings.length; i++)
      band(rings[i - 1], rings[i], steps[i][2]);
    cap(rings.at(-1), steps.at(-1)[2]);
  };
  const box = (x0, y0, z0, x1, y1, z1, color, top = color) => {
    const lo = [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ];
    const hi = lo.map(([x, , z]) => [x, y1, z]);
    cap(lo, color, false);
    band(lo, hi, color);
    cap(hi, top);
  };
  const prism = (base, y0, y1, color, top = color) => {
    const area = base.reduce((sum, [x, z], i) => {
      const [nx, nz] = base[(i + 1) % base.length];
      return sum + x * nz - nx * z;
    }, 0);
    const turned = area < 0 ? base.toReversed() : base;
    const lo = turned.map(([x, z]) => [x, y0, z]);
    const hi = turned.map(([x, z]) => [x, y1, z]);
    cap(lo, color, false);
    band(lo, hi, color);
    cap(hi, top);
  };
  const done = () => ({
    p: p.map((v) => Math.round(v * 1000) / 1000),
    c,
  });
  return { tri, quad, ring, band, cap, lathe, box, prism, done };
};

const pizza = () => {
  const m = model();
  const crust = [186, 112, 58];
  const cheese = [250, 212, 84];
  const meat = [196, 52, 44];
  m.lathe(10, [
    [0.16, 0, crust],
    [0.175, 0.02, crust],
    [0.165, 0.042, crust],
    [0.138, 0.042, crust],
    [0.138, 0.03, cheese],
  ]);
  [
    [0.0, 0.01],
    [0.075, 0.045],
    [-0.07, 0.055],
    [-0.055, -0.065],
    [0.06, -0.07],
  ].forEach(([x, z]) =>
    m.prism(
      m.ring(6, 0.032, 0, x, z).map(([px, , pz]) => [px, pz]),
      0.03,
      0.04,
      meat
    )
  );
  return m.done();
};

const boba = () => {
  const m = model();
  const tea = [214, 168, 122];
  const pearl = [58, 40, 34];
  const lid = [245, 245, 249];
  const straw = [236, 104, 142];
  m.lathe(8, [
    [0.075, 0, pearl],
    [0.083, 0.1, pearl],
    [0.103, 0.36, tea],
    [0.108, 0.37, lid],
    [0.108, 0.39, lid],
  ]);
  const lo = m.ring(5, 0.014, 0.3, 0.02, 0);
  const hi = m.ring(5, 0.014, 0.56, 0.06, 0);
  m.band(lo, hi, straw);
  m.cap(hi, straw);
  return m.done();
};

const sports = () => {
  const m = model();
  const drink = [64, 156, 226];
  const label = [245, 245, 249];
  const top = [244, 122, 52];
  m.lathe(8, [
    [0.078, 0, drink],
    [0.085, 0.03, drink],
    [0.085, 0.16, drink],
    [0.087, 0.16, label],
    [0.087, 0.27, label],
    [0.085, 0.27, drink],
    [0.085, 0.36, drink],
    [0.04, 0.45, drink],
    [0.04, 0.47, top],
    [0.046, 0.47, top],
    [0.046, 0.53, top],
  ]);
  return m.done();
};

const choc = () => {
  const m = model();
  const bar = [92, 58, 40];
  const hi = [116, 76, 52];
  const wrap = [201, 60, 72];
  const foil = [226, 226, 236];
  const salt = [249, 245, 242];
  m.box(-0.15, 0, -0.09, 0.15, 0.022, 0.09, bar);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const x = -0.145 + i * 0.062;
      const z = -0.085 + j * 0.058;
      m.box(x + 0.006, 0.022, z + 0.006, x + 0.056, 0.04, z + 0.052, bar, hi);
    }
  [
    [-0.11, -0.05],
    [-0.05, 0.02],
    [0.0, -0.06],
    [-0.1, 0.05],
    [-0.02, 0.06],
  ].forEach(([x, z]) => m.box(x, 0.04, z, x + 0.012, 0.046, z + 0.012, salt));
  m.box(0.045, -0.001, -0.096, 0.156, 0.046, 0.096, wrap);
  m.box(0.03, -0.0005, -0.093, 0.045, 0.043, 0.093, foil);
  return m.done();
};

const scene = JSON.parse(readFileSync(FILE, 'utf8'));
Object.assign(scene.k, {
  pizza: pizza(),
  boba: boba(),
  sports: sports(),
  choc: choc(),
});
writeFileSync(FILE, JSON.stringify(scene));
