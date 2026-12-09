import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import * as T3 from 'three';
import { STOOL, shape } from '@/scene/models';
import type { SceneData } from '@/scene/models';
import { anim } from '@/sim/anim';
import type { PosePart } from '@/sim/anim';

const F = 0.2;
const ARM = 0.95;
const REACH_IN = 0.55;
const REACH_OUT = 0.05;
const COLORS: Record<string, number> = {
  thorax: 0xc9a36a,
  head: 0xd8b77e,
  abdomen: 0xb98d52,
  eye: 0xd93030,
  mouth: 0x4a3a2a,
  wing: 0xeaf3f8,
  leg: 0x5b4630,
};
const TINTED = ['head', 'thorax'];
const FEVER = new T3.Color(0xd8342c);
const PIVOTS: Record<string, [number, number, number]> = {
  head: [0, 1.5, 1.4],
  wingL: [0.1, 1.9, 0.3],
  wingR: [-0.1, 1.9, 0.3],
  leg_frontL: [0.5, 1.0, 0.3],
  leg_frontR: [-0.5, 1.0, 0.3],
  leg_midL: [0.8, 0.9, 0.1],
  leg_midR: [-0.8, 0.9, 0.1],
};
const REST: Record<string, number> = {
  leg_frontL: ARM,
  leg_frontR: ARM,
  leg_midL: 0.35,
  leg_midR: 0.35,
};
const PIVOT_OF: Record<string, string> = { eye: 'head', mouth: 'head' };
const ARMS = ['leg_frontL', 'leg_frontR'];

const kindOf = (k: string) =>
  k.startsWith('leg') ? 'leg' : k.startsWith('wing') ? 'wing' : k;

type Tint = { col: T3.BufferAttribute; wgt: Float32Array; base: T3.Color };
type Part = {
  kind: string;
  pivot: string | null;
  geometry: T3.BufferGeometry;
  tint: Tint | null;
  pose: PosePart;
};

const mix = new T3.Color();
const tintTo = (parts: Part[], fever: number) =>
  parts.forEach(({ tint }) => {
    if (!tint) return;
    tint.wgt.forEach((g, i) => {
      mix.copy(tint.base).lerp(FEVER, fever * 0.85 * g);
      tint.col.setXYZ(i, mix.r, mix.g, mix.b);
    });
    tint.col.needsUpdate = true;
  });

const build = (data: SceneData) => {
  const parts = data.fly.map((part): Part => {
    const kind = kindOf(part.k);
    const geometry = shape(part.p);
    const pos = geometry.getAttribute('position');
    const tint = TINTED.includes(kind)
      ? {
          col: new T3.BufferAttribute(new Float32Array(pos.count * 3), 3),
          wgt: Float32Array.from({ length: pos.count }, (_, i) => {
            if (kind === 'head') return 1;
            const d = Math.hypot(
              pos.getX(i),
              pos.getY(i) - 1.5,
              pos.getZ(i) - 1.4
            );
            const x = Math.min(1, Math.max(0, 1 - (d - 0.5) / 1.5));
            return x * x * (3 - 2 * x);
          }),
          base: new T3.Color(COLORS[kind]),
        }
      : null;
    if (tint) geometry.setAttribute('color', tint.col);

    return {
      kind,
      pivot: PIVOT_OF[part.k] ?? (part.k in PIVOTS ? part.k : null),
      geometry,
      tint,
      pose: { k: part.k, p: part.p, m: new Float32Array(16) },
    };
  });
  tintTo(parts, 0);
  const skins = Object.fromEntries(
    Object.entries(COLORS).map(([kind, color]) => [
      kind,
      new T3.MeshLambertMaterial({
        flatShading: true,
        vertexColors: TINTED.includes(kind),
        color: TINTED.includes(kind) ? 0xffffff : color,
        ...(kind === 'wing'
          ? { transparent: true, opacity: 0.6, side: T3.DoubleSide }
          : {}),
      }),
    ])
  );

  return { parts, skins };
};

type Props = {
  data: SceneData;
  reduce: boolean;
  nudge: boolean;
  onTap: () => void;
  onCursor: (cursor: string) => void;
  children?: ReactNode;
};

export const Fly = ({
  data,
  reduce,
  nudge,
  onTap,
  onCursor,
  children,
}: Props) => {
  const invalidate = useThree((s) => s.invalidate);
  const model = useMemo(() => build(data), [data]);
  const root = useRef<T3.Group>(null);
  const tilt = useRef<T3.Group>(null);
  const pivots = useRef<Record<string, T3.Group>>({});
  const meshes = useRef<T3.Mesh[]>([]);
  const motion = useRef({
    fever: 0,
    side: 0,
    kick: 0,
    lastTap: 0,
    armKick: [0, 0],
    depth: [0.22, 0.22],
    reach: [0, 0],
    sway: [0, 0],
    glow: 0,
    touch: 0,
    hover: false,
    headInverse: new T3.Matrix4(),
    relative: new T3.Matrix4(),
  });

  useEffect(() => {
    anim.pose = model.parts.map((part) => part.pose);

    return () => {
      anim.pose = null;
    };
  }, [model]);

  useFrame((_, delta) => {
    const m = motion.current;
    const { head, wingL, wingR } = pivots.current;
    if (!root.current || !tilt.current || !head) return;

    const dt = Math.min(0.05, delta);
    const now = performance.now();
    const t = now / 1000;
    if (anim.pending > 0 && now - m.lastTap > 170 - 140 * anim.frenzy) {
      anim.pending--;
      m.side = Math.random() < 0.8 ? 1 - m.side : m.side;
      m.armKick[m.side] = 1;
      m.depth[m.side] = 0.14 + Math.random() * 0.16;
      m.reach[m.side] =
        (m.side ? 1 : -1) * (Math.random() * REACH_IN - REACH_OUT);
      m.kick = Math.min(1.5 + 1.5 * anim.frenzy, m.kick + 0.6);
      m.lastTap = now;
    }
    m.kick *= Math.exp(-dt * 6);

    const goal = anim.live || reduce ? anim.frenzy : 0;
    if (Math.abs(goal - m.fever) > 0.002) {
      m.fever = reduce
        ? goal
        : m.fever + (goal - m.fever) * (1 - Math.exp(-dt * (goal ? 1.6 : 0.8)));
      anim.fever = m.fever;
      tintTo(model.parts, m.fever);
    }

    tilt.current.rotation.z =
      Math.sin(t * 1.4) * 0.03 + Math.sin(t * 23) * 0.02 * m.kick;
    tilt.current.rotation.x = -1.05 + m.kick * 0.04;
    head.rotation.z =
      Math.sin(t * 1.1 + 1) * 0.1 + m.kick * 0.06 * Math.sin(t * 31);
    head.rotation.x = 0.7 + Math.sin(t * 0.7) * 0.06;
    wingL.rotation.z = -0.12 * m.kick * Math.abs(Math.sin(t * 40));
    wingR.rotation.z = 0.12 * m.kick * Math.abs(Math.sin(t * 40));
    ARMS.forEach((name, i) => {
      const arm = pivots.current[name];
      m.armKick[i] *= Math.exp(-dt * 18);
      m.sway[i] += (m.reach[i] - m.sway[i]) * (1 - Math.exp(-dt * 20));
      arm.rotation.x = ARM - m.depth[i] * m.armKick[i];
      arm.rotation.y = m.sway[i];
    });

    m.touch *= Math.exp(-dt * 4);
    const pulse = reduce ? 0.6 : 0.5 + 0.5 * Math.sin(t * 3.2);
    const aim = Math.max(m.hover ? 1 : 0, m.touch, nudge ? pulse : 0);
    const next = reduce
      ? aim
      : m.glow + (aim - m.glow) * (1 - Math.exp(-dt * 12));
    if (Math.abs(next - m.glow) >= 0.001) {
      m.glow = next;
      Object.values(model.skins).forEach((skin) =>
        skin.emissive.setScalar(0.18 * next)
      );
    }

    root.current.updateWorldMatrix(true, true);
    m.headInverse.copy(head.matrixWorld).invert();
    model.parts.forEach(({ pose }, i) => {
      m.relative.multiplyMatrices(m.headInverse, meshes.current[i].matrixWorld);
      pose.m.set(m.relative.elements);
    });
    anim.poseTick++;
  });

  const hoverOn = (on: boolean) => {
    motion.current.hover = on;
    onCursor(on ? 'pointer' : 'grab');
    invalidate();
  };
  const part = (i: number, offset?: [number, number, number]) => (
    <mesh
      key={i}
      ref={(mesh) => {
        if (mesh) meshes.current[i] = mesh;
      }}
      geometry={model.parts[i].geometry}
      material={model.skins[model.parts[i].kind]}
      position={offset}
      castShadow
      receiveShadow
    />
  );
  const partsOf = (pivot: string | null, offset?: [number, number, number]) =>
    model.parts.map((p, i) => (p.pivot === pivot ? part(i, offset) : null));

  return (
    <group
      ref={root}
      position={[0, 4.35 * STOOL, 0.22]}
      scale={F}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        if (e.pointerType === 'mouse') hoverOn(true);
      }}
      onPointerOut={() => hoverOn(false)}
      onPointerDown={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        motion.current.touch = 1;
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta <= 6) onTap();
      }}
    >
      <group ref={tilt} rotation-x={-1.05}>
        <group position={[0, -0.75, 2.3]}>
          {partsOf(null)}
          {Object.entries(PIVOTS).map(([name, [x, y, z]]) => (
            <group
              key={name}
              ref={(pivot) => {
                if (pivot) pivots.current[name] = pivot;
              }}
              position={[x, y, z]}
              rotation-x={REST[name] ?? 0}
            >
              {partsOf(name, [-x, -y, -z])}
              {name === 'head' && children}
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};
