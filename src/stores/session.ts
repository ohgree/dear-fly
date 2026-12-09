import { create } from 'zustand';
import type { Snack } from '@/sim/network';
import { isShown, useAssets } from '@/stores/assets';
import { generate } from '@/stores/run';

type Session = {
  picked: Snack[];
  length: number;
  symbols: boolean;
  hinting: boolean;
  stale: boolean;
  unfed: boolean;
  toggle: (snack: Snack) => void;
  setLength: (length: number) => void;
  setSymbols: (symbols: boolean) => void;
  work: () => void;
};

export const useSession = create<Session>((set, get) => ({
  picked: ['energy'],
  length: 16,
  symbols: true,
  hinting: true,
  stale: false,
  unfed: false,
  toggle: (snack) =>
    set(({ picked }) => ({
      stale: true,
      unfed: false,
      picked: picked.includes(snack)
        ? picked.filter((k) => k !== snack)
        : [...picked, snack],
    })),
  setLength: (length) => set({ length }),
  setSymbols: (symbols) => set({ symbols }),
  work: () => {
    const { picked, length, symbols } = get();
    set({ hinting: false, stale: false, unfed: picked.length === 0 });
    if (picked.length === 0) return;

    void generate({ snacks: picked, length, symbols });
  },
}));

let greeted = false;
useAssets.subscribe((assets) => {
  if (greeted || !isShown(assets) || !assets.net || !assets.brain) return;

  greeted = true;
  const { picked, length, symbols } = useSession.getState();
  void generate({ snacks: picked, length, symbols });
});
