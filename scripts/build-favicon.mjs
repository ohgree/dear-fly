import { readFileSync, writeFileSync } from 'node:fs';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { Fragment, createElement } from 'react';
import * as T3 from 'three';
import { createServer } from 'vite';

const SIZE = 64;
const N = 768;
const PAD = 0.12;
const FOV = 32;
const VIEW = new T3.Vector3(3.9, 1.2, -1.7).normalize();
const HIDDEN = ['plant', 'desk', 'stool'];
const FRAMED = ['screen', 'head'];
const SQUIRCLE = 5;
const SQUIRCLE_POINTS = 72;
const DETAIL = 0.45;
const SPECK = 1.5;
const SCREEN_ROWS = [
  [28, 38, 230, 60],
  [28, 84, 210, 106],
  [28, 150, 360, 176],
];

const scene = JSON.parse(
  readFileSync(new URL('../public/scene.json', import.meta.url), 'utf8')
);

const blank = new Proxy(() => blank, { get: () => blank, set: () => true });
const page = {
  createElement: () => ({ width: 0, height: 0, getContext: () => blank }),
  fonts: { ready: Promise.resolve() },
};

const server = await createServer({
  root: new URL('..', import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
});
const { Desk } = await server.ssrLoadModule('/src/scene/Desk.tsx');
const { Fly } = await server.ssrLoadModule('/src/scene/Fly.tsx');
const stage = await ReactThreeTestRenderer.create(
  createElement(
    Fragment,
    null,
    createElement(Desk, { data: scene }),
    createElement(Fly, {
      data: scene,
      reduce: true,
      nudge: false,
      onTap: () => {},
      onCursor: () => {},
    })
  ),
  {
    beforeReturn: () => {
      globalThis.document = page;
    },
  }
);
performance.now = () => 0;
await stage.advanceFrames(1, 0);
const root = stage.scene.instance;
root.updateMatrixWorld(true);
await server.close();

const sources = [
  ...scene.fly.map((part) => [part.k, part.p]),
  ...Object.entries(scene.k).map(([k, v]) => [k, v.p]),
];
const nameOf = (array) =>
  sources.find(
    ([, p]) =>
      p.length === array.length &&
      Math.fround(p[0]) === array[0] &&
      Math.fround(p[1]) === array[1]
  )?.[0] ?? '';

const shown = (o) => (o ? o.visible && shown(o.parent) : true);
const tris = [];
const subject = new T3.Box3();
const framed = [];
const a = new T3.Vector3();
const b = new T3.Vector3();
const c = new T3.Vector3();
const n = new T3.Vector3();

root.traverse((o) => {
  if (!o.isMesh || !shown(o)) return;
  const pos = o.geometry.getAttribute('position');
  const uv = o.material.map ? o.geometry.getAttribute('uv') : null;
  const index = o.geometry.getIndex();
  const count = index ? index.count : pos.count;
  const at = (i) => (index ? index.getX(i) : i);
  const name = uv ? 'screen' : nameOf(pos.array);
  if (HIDDEN.includes(name)) return;
  for (let i = 0; i < count; i += 3) {
    const [i0, i1, i2] = [at(i), at(i + 1), at(i + 2)];
    a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
    b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
    c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
    if (FRAMED.includes(name)) {
      [a, b, c].forEach((p) => {
        subject.expandByPoint(p);
        framed.push(p.clone());
      });
    }
    tris.push({
      p: [a.clone(), b.clone(), c.clone()],
      n: n.clone(),
      twoSided: o.material.side === T3.DoubleSide || Boolean(uv),
      uv: uv ? [i0, i1, i2].map((k) => [uv.getX(k), uv.getY(k)]) : null,
    });
  }
});

const camera = new T3.PerspectiveCamera(FOV, 1, 0.1, 100);
const target = subject.getCenter(new T3.Vector3());
const aim = (distance, centre) => {
  camera.position.copy(centre).addScaledVector(VIEW, distance);
  camera.lookAt(centre);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  const box = new T3.Box2();
  framed.forEach((p) => {
    const q = p.clone().project(camera);
    box.expandByPoint(new T3.Vector2(q.x, q.y));
  });
  return box;
};
let distance = 4;
for (let i = 0; i < 12; i++) {
  const box = aim(distance, target);
  const mid = box.getCenter(new T3.Vector2());
  const right = new T3.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new T3.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const half = Math.tan((FOV * Math.PI) / 360) * distance;
  target.addScaledVector(right, mid.x * half).addScaledVector(up, mid.y * half);
  const size = box.getSize(new T3.Vector2());
  distance *= Math.max(size.x, size.y) / (2 - 4 * PAD);
}
aim(distance, target);

const ink = new Uint8Array(N * N);
const depth = new Float32Array(N * N).fill(Infinity);

tris.forEach((tri) => {
  const facing = tri.n.dot(camera.position.clone().sub(tri.p[0])) >= 0;
  if (!facing && !tri.twoSided) return;
  const q = tri.p.map((p) => p.clone().project(camera));
  if (q.some((p) => p.z < -1 || p.z > 1)) return;
  const s = q.map((p) => [(p.x * 0.5 + 0.5) * N, (0.5 - p.y * 0.5) * N, p.z]);
  const area =
    (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) -
    (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]);
  if (!area) return;
  const x0 = Math.max(0, Math.floor(Math.min(s[0][0], s[1][0], s[2][0])));
  const x1 = Math.min(N - 1, Math.ceil(Math.max(s[0][0], s[1][0], s[2][0])));
  const y0 = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1])));
  const y1 = Math.min(N - 1, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1])));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const w0 =
        ((s[1][0] - px) * (s[2][1] - py) - (s[2][0] - px) * (s[1][1] - py)) /
        area;
      const w1 =
        ((s[2][0] - px) * (s[0][1] - py) - (s[0][0] - px) * (s[2][1] - py)) /
        area;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * s[0][2] + w1 * s[1][2] + w2 * s[2][2];
      const at = y * N + x;
      if (z >= depth[at]) continue;
      depth[at] = z;
      if (!tri.uv) {
        ink[at] = 1;
        continue;
      }
      const u =
        (w0 * tri.uv[0][0] + w1 * tri.uv[1][0] + w2 * tri.uv[2][0]) * 512;
      const v =
        (1 - (w0 * tri.uv[0][1] + w1 * tri.uv[1][1] + w2 * tri.uv[2][1])) * 320;
      ink[at] = SCREEN_ROWS.some(
        ([l, t, r, bt]) => u >= l && u <= r && v >= t && v <= bt
      )
        ? 0
        : 1;
    }
  }
});

const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && ink[y * N + x] === 1;
const W = N + 1;
const next = new Map();
const link = (x0, y0, x1, y1) => {
  const from = y0 * W + x0;
  if (!next.has(from)) next.set(from, []);
  next.get(from).push(y1 * W + x1);
};
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    if (!on(x, y)) continue;
    if (!on(x, y - 1)) link(x, y, x + 1, y);
    if (!on(x + 1, y)) link(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) link(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) link(x, y + 1, x, y);
  }
}

const loops = [];
next.forEach((ends, start) => {
  while (ends.length) {
    const loop = [];
    let at = start;
    do {
      loop.push([at % W, Math.floor(at / W)]);
      at = next.get(at).pop();
    } while (at !== start);
    loops.push(loop);
  }
});

const span = (p, a0, b0) => {
  const dx = b0[0] - a0[0];
  const dy = b0[1] - a0[1];
  const len = Math.hypot(dx, dy);
  if (!len) return Math.hypot(p[0] - a0[0], p[1] - a0[1]);
  return Math.abs(dy * (p[0] - a0[0]) - dx * (p[1] - a0[1])) / len;
};
const thin = (pts, eps) => {
  if (pts.length < 3) return pts;
  let far = 0;
  let worst = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = span(pts[i], pts[0], pts.at(-1));
    if (d > worst) {
      worst = d;
      far = i;
    }
  }
  if (worst <= eps) return [pts[0], pts.at(-1)];
  return [
    ...thin(pts.slice(0, far + 1), eps).slice(0, -1),
    ...thin(pts.slice(far), eps),
  ];
};
const areaOf = (pts) =>
  Math.abs(
    pts.reduce(
      (sum, p, i) =>
        sum +
        p[0] * pts[(i + 1) % pts.length][1] -
        pts[(i + 1) % pts.length][0] * p[1],
      0
    )
  ) / 2;

const unit = SIZE / N;
const path = loops
  .map((loop) => {
    const far = loop.reduce(
      (best, p, i) =>
        Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]) >
        Math.hypot(loop[best][0] - loop[0][0], loop[best][1] - loop[0][1])
          ? i
          : best,
      0
    );
    const eps = DETAIL / unit;
    return [
      ...thin(loop.slice(0, far + 1), eps).slice(0, -1),
      ...thin([...loop.slice(far), loop[0]], eps).slice(0, -1),
    ];
  })
  .filter((loop) => loop.length > 2 && areaOf(loop) * unit * unit > SPECK)
  .map(
    (loop) =>
      `M${loop.map(([x, y]) => `${+(x * unit).toFixed(1)} ${+(y * unit).toFixed(1)}`).join('L')}Z`
  )
  .join('');

const tile = `M${Array.from({ length: SQUIRCLE_POINTS }, (_, i) => {
  const t = (i / SQUIRCLE_POINTS) * Math.PI * 2;
  const bend = (v) => Math.sign(v) * Math.abs(v) ** (2 / SQUIRCLE);
  const at = (v) => +((SIZE / 2) * (1 + bend(v))).toFixed(1);
  return `${at(Math.cos(t))} ${at(Math.sin(t))}`;
}).join('L')}Z`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">
  <style>.tile{fill:#1a1a1a}.ink{fill:#f9f5f2}@media (prefers-color-scheme:dark){.tile{fill:#f9f5f2}.ink{fill:#1a1a1a}}</style>
  <clipPath id="tile"><path d="${tile}"/></clipPath>
  <path class="tile" d="${tile}"/>
  <path class="ink" clip-path="url(#tile)" fill-rule="evenodd" d="${path}"/>
</svg>
`;

writeFileSync(new URL('../public/favicon.svg', import.meta.url), svg);
