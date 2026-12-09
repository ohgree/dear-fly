import { buildNet, simulate } from '@/sim/network';
import type { FlyData, Net } from '@/sim/network';

type Job = { data: FlyData } | { id: number; stim: number[] };

let net: Net | null = null;

addEventListener('message', (e: MessageEvent<Job>) => {
  if ('data' in e.data) {
    net = buildNet(e.data.data);
    return;
  }
  if (!net) return;
  const result = simulate(net, e.data.stim);
  postMessage(
    { id: e.data.id, ...result },
    { transfer: [result.spikes.buffer, result.counts.buffer] }
  );
});
