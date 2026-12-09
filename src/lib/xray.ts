const UNIT = 650;
const BRAIN_Y = 0.12;
const BRAIN_Z = 0.66;
const HEAD_MID = -0.04;
const HEAD_PIVOT = [0, 1.5, 1.4];
const LINE = '185,184,230';

export const VIEW = { w: 1340, h: 1030 };
export const BRAIN_SHIFT = (BRAIN_Y - HEAD_MID) * UNIT;

export type Turn = { yaw: number; pitch: number };
export type Part = { k: string; p: number[]; m: ArrayLike<number> | null };
export type Projector = (x: number, y: number, z: number) => void;

const LAYERS: { parts: RegExp; fill: number; line: number }[] = [
  { parts: /^(thorax|abdomen|wing|leg)/, fill: 0.03, line: 0.22 },
  { parts: /^head$/, fill: 0.045, line: 0.55 },
  { parts: /^(eye|mouth)$/, fill: 0.04, line: 0.4 },
];

export const projector = (
  { yaw, pitch }: Turn,
  scale: number,
  cx: number,
  cy: number,
  out: Float32Array
): Projector => {
  const [ca, sa] = [Math.cos(yaw), Math.sin(yaw)];
  const [cb, sb] = [Math.cos(pitch), Math.sin(pitch)];

  return (x, y, z) => {
    const depth = z * ca - x * sa;
    out[0] = cx - (x * ca + z * sa) * scale;
    out[1] = cy - (y * cb - depth * sb) * scale;
  };
};

const sheet = (w: number, h: number) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d') as CanvasRenderingContext2D] as const;
};

export const createXray = (width: number, height: number) => {
  const [out, octx] = sheet(width, height);
  const [mask, mctx] = sheet(width, height);
  const [ring, rctx] = sheet(width, height);
  const t = Math.max(1, Math.round(width / 260));
  const at = new Float32Array(2);
  const tri = new Float32Array(6);

  const draw = (parts: Part[], project: Projector) => {
    octx.clearRect(0, 0, width, height);
    LAYERS.forEach(({ parts: wanted, fill, line }) => {
      mctx.globalCompositeOperation = 'source-over';
      mctx.clearRect(0, 0, width, height);
      mctx.fillStyle = '#fff';
      mctx.strokeStyle = '#fff';
      mctx.lineWidth = 1;
      mctx.beginPath();
      parts.forEach(({ k, p, m }) => {
        if (!wanted.test(k)) return;
        for (let i = 0; i < p.length; i += 9) {
          for (let v = 0; v < 3; v++) {
            const [x, y, z] = [
              p[i + v * 3],
              p[i + v * 3 + 1],
              p[i + v * 3 + 2],
            ];
            const lx = m
              ? m[0] * x + m[4] * y + m[8] * z + m[12]
              : x - HEAD_PIVOT[0];
            const ly = m
              ? m[1] * x + m[5] * y + m[9] * z + m[13]
              : y - HEAD_PIVOT[1];
            const lz = m
              ? m[2] * x + m[6] * y + m[10] * z + m[14]
              : z - HEAD_PIVOT[2];
            project(lx * UNIT, (ly - BRAIN_Y) * UNIT, (lz - BRAIN_Z) * UNIT);
            tri[v * 2] = at[0];
            tri[v * 2 + 1] = at[1];
          }
          const flip =
            (tri[2] - tri[0]) * (tri[5] - tri[1]) -
              (tri[3] - tri[1]) * (tri[4] - tri[0]) <
            0;
          mctx.moveTo(tri[0], tri[1]);
          mctx.lineTo(flip ? tri[4] : tri[2], flip ? tri[5] : tri[3]);
          mctx.lineTo(flip ? tri[2] : tri[4], flip ? tri[3] : tri[5]);
          mctx.closePath();
        }
      });
      mctx.fill();
      mctx.stroke();

      rctx.globalCompositeOperation = 'source-over';
      rctx.clearRect(0, 0, width, height);
      for (let dx = -t; dx <= t; dx += t)
        for (let dy = -t; dy <= t; dy += t)
          if (dx || dy) rctx.drawImage(mask, dx, dy);
      rctx.globalCompositeOperation = 'destination-out';
      rctx.drawImage(mask, 0, 0);
      rctx.globalCompositeOperation = 'source-in';
      rctx.fillStyle = `rgba(${LINE},${line})`;
      rctx.fillRect(0, 0, width, height);

      mctx.globalCompositeOperation = 'source-in';
      mctx.fillStyle = `rgba(${LINE},${fill})`;
      mctx.fillRect(0, 0, width, height);

      octx.drawImage(mask, 0, 0);
      octx.drawImage(ring, 0, 0);
    });
  };

  return { canvas: out, at, draw };
};
