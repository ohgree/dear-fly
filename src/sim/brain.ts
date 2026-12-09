import type { FlyData, RunResult } from '@/sim/network';

type Reply = RunResult & { id: number };
type Pending = {
  resolve: (result: RunResult) => void;
  reject: (reason: unknown) => void;
};

export const createBrain = (data: FlyData) => {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
  });
  const pending = new Map<number, Pending>();
  let seq = 0;
  worker.addEventListener('message', (e: MessageEvent<Reply>) => {
    pending.get(e.data.id)?.resolve(e.data);
    pending.delete(e.data.id);
  });
  worker.addEventListener('error', (e) => {
    pending.forEach((p) => p.reject(e));
    pending.clear();
  });
  worker.postMessage({ data });
  return {
    run: (stim: number[]) =>
      new Promise<RunResult>((resolve, reject) => {
        const id = seq++;
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, stim });
      }),
    stop: () => worker.terminate(),
  };
};

export type Brain = ReturnType<typeof createBrain>;
