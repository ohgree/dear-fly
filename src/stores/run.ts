import { create } from 'zustand';
import { prefersReducedMotion } from '@/lib/motion';
import { anim } from '@/sim/anim';
import {
  LETTERS,
  STEPS,
  SYMBOLS,
  derive,
  randU32,
  simulate,
  stimOf,
} from '@/sim/network';
import type { Net, RunResult, Snack } from '@/sim/network';
import { useAssets } from '@/stores/assets';

const PLAY_MS = 3000;
const ASK_MS = 800;
const LOCK_MS = 1000;
const SWAP_MS = 40;

export type Phase = 'idle' | 'busy' | 'churn' | 'done';
export type Churn = { locked: string; hot: string };
export type RunOptions = { snacks: Snack[]; length: number; symbols: boolean };

type Run = {
  pw: string;
  phase: Phase;
  churn: Churn;
  counts: Uint32Array | null;
};

export const useRun = create<Run>(() => ({
  pw: '',
  phase: 'idle',
  churn: { locked: '', hot: '' },
  counts: null,
}));

const CALM_MOVES = 600;
const FRANTIC_MOVES = 2000;
const RATE_MS = 250;

const frenzyAt = (movesPerRun: number) =>
  Math.min(
    1,
    Math.max(0, (movesPerRun - CALM_MOVES) / (FRANTIC_MOVES - CALM_MOVES))
  );

const movesOf = (net: Net, { counts }: RunResult) => {
  let moves = 0;
  counts.forEach((c, i) => {
    moves += c * net.motor[i];
  });

  return moves;
};

let raf = 0;
let running = false;

const play = (
  net: Net,
  result: RunResult,
  next: string,
  alphabet: string,
  reduce: boolean,
  done: () => void
) => {
  cancelAnimationFrame(raf);
  const level = new Float32Array(net.n);
  anim.level = level;
  const sp = result.spikes;
  if (reduce) {
    let max = 1;
    result.counts.forEach((c) => {
      max = Math.max(max, c);
    });
    result.counts.forEach((c, i) => {
      level[i] = c ? 0.25 + 0.75 * (c / max) : 0;
    });
    anim.frenzy = frenzyAt(movesOf(net, result));
    anim.heat = anim.frenzy;
    anim.tick++;
    done();
    return;
  }
  let k = 0;
  let last = performance.now();
  let lastSwap = -1;
  let rate = 0;
  let moved = 0;
  let asking = true;
  const total = movesOf(net, result);
  const start = last;
  const cool = (now: number) => {
    const decay = Math.exp(-(now - last) / 350);
    last = now;
    let max = 0;
    for (let i = 0; i < net.n; i++) {
      level[i] *= decay;
      if (level[i] > max) max = level[i];
    }
    anim.heat *= decay;
    if (max < 0.02) {
      level.fill(0);
      anim.heat = 0;
    } else raf = requestAnimationFrame(cool);
    anim.tick++;
  };
  const tick = (now: number) => {
    const elapsed = now - start;
    const frac = Math.min(1, elapsed / PLAY_MS);
    const step = frac * STEPS;
    const dt = now - last;
    const decay = Math.exp(-dt / 140);
    last = now;
    for (let i = 0; i < net.n; i++) level[i] *= decay;
    let moves = 0;
    while (k < sp.length && sp[k] <= step) {
      level[sp[k + 1]] = 1;
      moves += net.motor[sp[k + 1]];
      k += 2;
    }
    if (dt > 0) rate += (moves / dt - rate) * (1 - Math.exp(-dt / RATE_MS));
    const frenzy = frenzyAt(rate * PLAY_MS);
    anim.frenzy = frenzy;
    anim.heat = frenzy;
    if (moves) anim.pending = Math.min(6 + 24 * frenzy, anim.pending + moves);
    moved += moves;
    anim.typed = Math.floor(next.length * (total ? moved / total : frac));
    anim.tick++;
    if (asking && elapsed >= ASK_MS) {
      asking = false;
      useRun.setState({ pw: next, phase: 'churn' });
    }
    const swap = Math.floor(elapsed / SWAP_MS);
    if (!asking && swap !== lastSwap) {
      lastSwap = swap;
      const locked = Math.floor(
        next.length *
          Math.min(1, Math.max(0, (elapsed - (PLAY_MS - LOCK_MS)) / LOCK_MS))
      );
      const hot = Array.from(
        randU32(next.length - locked),
        (x) => alphabet[x % alphabet.length]
      ).join('');
      useRun.setState({ churn: { locked: next.slice(0, locked), hot } });
    }
    if (frac < 1) raf = requestAnimationFrame(tick);
    else {
      done();
      raf = requestAnimationFrame(cool);
    }
  };
  raf = requestAnimationFrame(tick);
};

export const generate = async ({ snacks, length, symbols }: RunOptions) => {
  const { net, brain } = useAssets.getState();
  if (!net || !brain || running) return;

  running = true;
  useRun.setState({ phase: 'busy' });
  const reduce = prefersReducedMotion();
  const alphabet = LETTERS + (symbols ? SYMBOLS : '');
  const seed = new Uint8Array(32);
  crypto.getRandomValues(seed);
  const stim = stimOf(net, snacks);
  let result: RunResult;
  let next: string;
  try {
    result = await brain.run(stim).catch(() => simulate(net, stim));
    next = await derive(
      seed,
      result.spikes,
      snacks.join('+'),
      length,
      alphabet
    );
  } catch (error) {
    running = false;
    useRun.setState({ phase: 'done' });
    throw error;
  }

  anim.pw = next;
  anim.frenzy = 0;
  anim.live = true;
  anim.typed = 0;
  anim.pending = 0;
  anim.heat = 0;
  useRun.setState(
    reduce
      ? { pw: next, churn: { locked: '', hot: '' }, phase: 'done' }
      : { churn: { locked: '', hot: '' } }
  );
  play(net, result, next, alphabet, reduce, () => {
    anim.typed = next.length;
    anim.pending = 0;
    anim.live = false;
    useRun.setState({ counts: result.counts, phase: 'done' });
    running = false;
  });
};
