import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Mesh, MeshLambertMaterial } from 'three';
import type { Group, Object3D } from 'three';
import { DESK_Y, PEN, SNACK_SPOT } from '@/scene/models';
import type { SceneData } from '@/scene/models';
import { createPile } from '@/scene/physics';
import type { Engine } from '@/scene/physics';
import { Prop } from '@/scene/Prop';
import { SNACK_KEYS } from '@/sim/network';
import type { Snack } from '@/sim/network';

const backOut = (x: number) =>
  1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

const skinOf = (o: Object3D) =>
  o instanceof Mesh && o.material instanceof MeshLambertMaterial
    ? o.material
    : null;

type Mode = 'away' | 'fixed' | 'falling';
type Props = {
  data: SceneData;
  snacks: Snack[];
  engine: Engine | null | undefined;
  reduce: boolean;
  onRemove: (snack: Snack) => void;
  onCursor: (cursor: string) => void;
};

export const Snacks = ({
  data,
  snacks,
  engine,
  reduce,
  onRemove,
  onCursor,
}: Props) => {
  const invalidate = useThree((s) => s.invalidate);
  const pile = useMemo(() => {
    if (!engine) return null;

    const made = createPile(engine, PEN);
    const bodies = Object.fromEntries(
      SNACK_KEYS.map((key) => {
        const [name, s] = SNACK_SPOT[key];
        return [key, made.add(Float32Array.from(data.k[name].p, (v) => v * s))];
      })
    );

    return { ...made, bodies };
  }, [engine, data]);
  const groups = useRef<Partial<Record<Snack, Group>>>({});
  const lit = useRef<MeshLambertMaterial>(null);
  const states = useRef(
    Object.fromEntries(
      SNACK_KEYS.map((key) => [key, { k: 0, mode: 'away' }])
    ) as Record<Snack, { k: number; mode: Mode }>
  );

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    pile?.step(dt);
    SNACK_KEYS.forEach((key) => {
      const g = groups.current[key];
      if (!g) return;

      const sn = states.current[key];
      const on = snacks.includes(key);
      const body = pile?.bodies[key] ?? null;
      if (on && sn.mode === 'away' && engine !== undefined) {
        if (pile && body && !reduce) {
          sn.mode = 'falling';
          pile.drop(body);
        } else {
          const [, , x, z, turn] = SNACK_SPOT[key];
          sn.mode = 'fixed';
          g.position.set(x, DESK_Y, z);
          g.rotation.set(0, turn, 0);
        }
      }
      if (on && sn.mode === 'falling' && body) {
        const at = body.translation();
        const turn = body.rotation();
        g.position.set(at.x, at.y, at.z);
        g.quaternion.set(turn.x, turn.y, turn.z, turn.w);
        if (sn.k === 1) return;
        sn.k = 1;
        g.visible = true;
        g.scale.setScalar(1);
        return;
      }
      const to = on && sn.mode !== 'away' ? 1 : 0;
      if (sn.k === to) return;

      if (reduce) sn.k = to;
      else
        sn.k = on
          ? Math.min(1, sn.k + dt / 0.45)
          : Math.max(0, sn.k - dt / 0.25);
      g.visible = sn.k > 0;
      g.scale.setScalar(Math.max(0.001, on ? backOut(sn.k) : sn.k));
      if (sn.k > 0) return;
      sn.mode = 'away';
      body?.setEnabled(false);
    });
  });

  const light = (skin: MeshLambertMaterial | null) => {
    lit.current?.emissive.setScalar(0);
    lit.current = skin;
    skin?.emissive.setScalar(0.18);
    onCursor(skin ? 'pointer' : 'grab');
    invalidate();
  };

  return SNACK_KEYS.map((key) => {
    const on = snacks.includes(key);
    return (
      <group
        key={key}
        ref={(g) => {
          if (g) groups.current[key] = g;
        }}
        position={[0, DESK_Y, 0]}
        visible={false}
      >
        <Prop
          data={data}
          name={SNACK_SPOT[key][0]}
          scale={SNACK_SPOT[key][1]}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => {
            if (!on) return;
            e.stopPropagation();
            if (e.pointerType === 'mouse') light(skinOf(e.object));
          }}
          onPointerOut={() => {
            if (on) light(null);
          }}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (!on) return;
            e.stopPropagation();
            if (e.delta > 6) return;
            light(null);
            onRemove(key);
          }}
        />
      </group>
    );
  });
};
