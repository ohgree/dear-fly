import { create } from 'zustand';
import { i18n } from '@/i18n';
import { fontsSettled } from '@/lib/fonts';
import type { SceneData } from '@/scene/models';
import { loadEngine } from '@/scene/physics';
import type { Engine } from '@/scene/physics';
import { renderThumbs } from '@/scene/thumbs';
import type { Thumbs } from '@/scene/thumbs';
import { createBrain } from '@/sim/brain';
import type { Brain } from '@/sim/brain';
import { buildNet } from '@/sim/network';
import type { FlyData, Net } from '@/sim/network';

type Assets = {
  net: Net | null;
  brain: Brain | null;
  scene: SceneData | null;
  thumbs: Thumbs | null;
  engine: Engine | null | undefined;
  failed: boolean;
  flat: boolean;
  typeset: boolean;
  stageReady: boolean;
};

export const useAssets = create<Assets>(() => ({
  net: null,
  brain: null,
  scene: null,
  thumbs: null,
  engine: undefined,
  failed: false,
  flat: !document.createElement('canvas').getContext('webgl2'),
  typeset: false,
  stageReady: false,
}));

export const isStaged = ({ scene, flat }: Assets) => scene !== null && !flat;
export const isShown = (assets: Assets) =>
  assets.typeset &&
  (assets.net !== null || assets.failed) &&
  (assets.scene !== null || assets.flat) &&
  (!isStaged(assets) || assets.stageReady);

const load = async <D>(path: string): Promise<D> => {
  const r = await fetch(path);
  if (!r.ok) throw new Error(path);
  return r.json();
};

export const loadAssets = () => {
  const set = useAssets.setState;
  load<FlyData>('fly.json').then(
    (d) => set({ net: buildNet(d), brain: createBrain(d) }),
    () => set({ failed: true })
  );
  load<SceneData>('scene.json').then(
    (d) => set({ scene: d, thumbs: renderThumbs(d) }),
    () => set({ flat: true })
  );
  loadEngine().then(
    (engine) => set({ engine }),
    () => set({ engine: null })
  );
  void fontsSettled(i18n.t(($) => $.title)).then(() => set({ typeset: true }));
};
