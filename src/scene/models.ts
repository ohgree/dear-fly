import * as T3 from 'three';
import type { Snack } from '@/sim/network';

export type SceneData = {
  fly: { k: string; p: number[] }[];
  k: Record<string, { p: number[]; c: number[] }>;
};

export const S = 0.26;
export const STOOL = 0.16;
export const DESK_Y = 3.84 * S;
export const FOCUS = new T3.Vector3(0, 1.1, 0.8);
const HANG = 0.08;
export const PEN = {
  minX: 0.41,
  maxX: 0.954,
  minZ: 0.694,
  maxZ: 1.708,
  floor: DESK_Y,
  hang: { minX: 0, maxX: HANG, minZ: HANG, maxZ: HANG },
};
export const SNACK_SPOT: Record<
  Snack,
  [string, number, number, number, number]
> = {
  cola: ['bottle', 0.75, 0.5, 1.64, 0],
  energy: ['can', 0.85, 0.52, 1.44, 0.4],
  boba: ['boba', 0.8, 0.5, 1.24, 0.9],
  sports: ['sports', 0.8, 0.52, 1.04, 0.3],
  fries: ['fries', 0.85, 0.5, 0.84, 0.3],
  taco: ['taco', 1, 0.84, 1.54, 0.95],
  coffee: ['coffee', 0.95, 0.8, 1.27, 0.7],
  pizza: ['pizza', 0.85, 0.8, 1.04, 2.2],
  choc: ['choc', 0.85, 0.86, 0.79, 0.5],
};

export const shape = (p: number[], c?: number[]) => {
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(p, 3));
  if (c) {
    const col = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++)
      col[i] = (c[Math.floor(i / 9) * 3 + (i % 3)] / 255) ** 2.2;
    g.setAttribute('color', new T3.BufferAttribute(col, 3));
  }
  g.computeVertexNormals();
  return g;
};

export const snackModel = (data: SceneData, key: Snack) => {
  const [name, s] = SNACK_SPOT[key];
  const m = new T3.Mesh(
    shape(data.k[name].p, data.k[name].c),
    new T3.MeshLambertMaterial({ flatShading: true, vertexColors: true })
  );
  m.scale.setScalar(s);
  return m;
};
