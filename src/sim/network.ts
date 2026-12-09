export const GROUPS = [
  'sugar',
  'bitter',
  'salt',
  'glu',
  'water',
  'fizz',
] as const;
export type Group = (typeof GROUPS)[number];
export const SNACK_KEYS = [
  'energy',
  'taco',
  'fries',
  'cola',
  'coffee',
  'pizza',
  'boba',
  'sports',
  'choc',
] as const;
export type Snack = (typeof SNACK_KEYS)[number];
export const SNACKS: Record<Snack, Group[]> = {
  energy: ['sugar', 'bitter', 'fizz'],
  taco: ['salt', 'glu'],
  fries: ['salt'],
  cola: ['sugar', 'water', 'fizz'],
  coffee: ['bitter', 'water'],
  pizza: ['sugar', 'salt', 'glu'],
  boba: ['sugar', 'bitter', 'water'],
  sports: ['sugar', 'salt', 'water'],
  choc: ['sugar', 'bitter', 'salt'],
};
export const groupsOf = (snacks: Snack[]) =>
  GROUPS.filter((g) => snacks.some((k) => SNACKS[k].includes(g)));

export type FlyData = {
  n: number;
  x: number[];
  y: number[];
  t: string[];
  s: string[];
  pre: number[];
  post: number[];
  w: number[];
  stim: Record<Group, number[]>;
  z: number[];
  bx: number[];
  by: number[];
  bz: number[];
  w_: number;
  h_: number;
  d_: number;
};
export type Net = FlyData & {
  ptr: Uint32Array;
  tgt: Uint16Array;
  wt: Float32Array;
  motor: Uint8Array;
};
export type RunResult = { spikes: Uint32Array; counts: Uint32Array };

const DT = 0.1;
const DELAY = 18;
const RATE = 150;
const W_SYN = 0.275;
const W_POI = 68.75;
const EM = Math.exp(-DT / 20);
const EG = Math.exp(-DT / 5);
const CG = (5 / 15) * (EM - EG);
export const STEPS = 5000;
export const SHARE = '99.999%';
export const CORR = '0.99';
export const LETTERS =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export const SYMBOLS = '!@#$%^&*-_=+?';

export const randU32 = (n: number) => {
  const out = new Uint32Array(n);
  for (let i = 0; i < n; i += 16384)
    crypto.getRandomValues(out.subarray(i, Math.min(n, i + 16384)));
  return out;
};

export const buildNet = (d: FlyData): Net => {
  const n = d.n;
  const ptr = new Uint32Array(n + 1);
  d.pre.forEach((p) => ptr[p + 1]++);
  for (let i = 0; i < n; i++) ptr[i + 1] += ptr[i];
  const fill = ptr.slice(0, n);
  const tgt = new Uint16Array(d.pre.length);
  const wt = new Float32Array(d.pre.length);
  d.pre.forEach((p, k) => {
    const j = fill[p]++;
    tgt[j] = d.post[k];
    wt[j] = d.w[k] * W_SYN;
  });
  const motor = Uint8Array.from(d.s, (c) =>
    c === 'motor' || c === 'descending' ? 1 : 0
  );
  return { ...d, ptr, tgt, wt, motor };
};

export const stimOf = (net: Net, snacks: Snack[]) => [
  ...new Set(groupsOf(snacks).flatMap((g) => net.stim[g])),
];

export const simulate = (net: Net, stim: number[]): RunResult => {
  const n = net.n;
  const v = new Float32Array(n).fill(-52);
  const g = new Float32Array(n);
  const ref = new Float32Array(n);
  const rfc = new Float32Array(n).fill(2.2);
  stim.forEach((i) => {
    rfc[i] = 0;
  });
  const buf = new Float32Array(DELAY * n);
  const draws = randU32(STEPS * stim.length);
  const thresh = Math.floor(((RATE * DT) / 1000) * 2 ** 32);
  const spikes: number[] = [];
  const counts = new Uint32Array(n);
  for (let t = 0; t < STEPS; t++) {
    const slot = (t % DELAY) * n;
    for (let i = 0; i < n; i++) {
      g[i] += buf[slot + i];
      buf[slot + i] = 0;
      if (ref[i] <= 0) {
        v[i] = -52 + (v[i] + 52) * EM + g[i] * CG;
        g[i] *= EG;
      }
      ref[i] -= DT;
    }
    for (let k = 0; k < stim.length; k++) {
      if (draws[t * stim.length + k] < thresh) v[stim[k]] += W_POI;
    }
    for (let i = 0; i < n; i++) {
      if (v[i] <= -45) continue;
      v[i] = -52;
      g[i] = 0;
      ref[i] = rfc[i];
      counts[i]++;
      spikes.push(t, i);
      for (let j = net.ptr[i]; j < net.ptr[i + 1]; j++)
        buf[slot + net.tgt[j]] += net.wt[j];
    }
  }
  return { spikes: Uint32Array.from(spikes), counts };
};

export const derive = async (
  seed: Uint8Array,
  spikes: Uint32Array,
  tag: string,
  len: number,
  alphabet: string
) => {
  const label = new TextEncoder().encode(tag);
  const material = new Uint8Array(
    seed.length + label.length + spikes.byteLength
  );
  material.set(seed, 0);
  material.set(label, seed.length);
  material.set(new Uint8Array(spikes.buffer), seed.length + label.length);
  const key = new Uint8Array(await crypto.subtle.digest('SHA-256', material));
  const limit = 256 - (256 % alphabet.length);
  let out = '';
  for (let ctr = 0; out.length < len; ctr++) {
    const block = new Uint8Array(key.length + 4);
    block.set(key);
    new DataView(block.buffer).setUint32(key.length, ctr);
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', block));
    for (const b of bytes) {
      if (b < limit && out.length < len) out += alphabet[b % alphabet.length];
    }
  }
  return out;
};
