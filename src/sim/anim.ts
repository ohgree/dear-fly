export type PosePart = { k: string; p: number[]; m: Float32Array };

export const anim = {
  pw: '',
  typed: 0,
  pending: 0,
  frenzy: 0,
  live: false,
  heat: 0,
  fever: 0,
  level: null as Float32Array | null,
  tick: 0,
  pose: null as PosePart[] | null,
  poseTick: 0,
};
