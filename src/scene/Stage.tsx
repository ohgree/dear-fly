import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ComponentRef, RefObject } from 'react';
import { Vector3 } from 'three';
import type { Camera, Object3D, PerspectiveCamera } from 'three';
import { Desk } from '@/scene/Desk';
import { Fly } from '@/scene/Fly';
import { FOCUS } from '@/scene/models';
import type { SceneData } from '@/scene/models';
import type { Engine } from '@/scene/physics';
import { Snacks } from '@/scene/Snacks';
import type { Snack } from '@/sim/network';

const EDGE = 8;
const TAIL_INSET = 29;
const HEAD_RISE = 0.3;
const point = new Vector3();
const above = (
  box: HTMLElement | null,
  head: Object3D,
  camera: Camera,
  size: { width: number; height: number }
) => {
  head.getWorldPosition(point);
  point.y += HEAD_RISE;
  point.project(camera);
  const w = box?.offsetWidth ?? 0;
  const h = box?.offsetHeight ?? 0;
  const x = (point.x * 0.5 + 0.5) * size.width - (w - TAIL_INSET);
  const y = (-point.y * 0.5 + 0.5) * size.height - h;

  return [
    Math.round(Math.min(size.width - w - EDGE, Math.max(EDGE, x))),
    Math.round(Math.max(EDGE, y)),
  ];
};

const Rig = ({ reduce }: { reduce: boolean }) => {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const started = useRef(false);

  useLayoutEffect(() => {
    const title = document.getElementById('title');
    const dock = document.getElementById('dock');
    const frame = () => {
      const { width: w, height: h } = size;
      if (!w || !h) return;

      const r = gl.domElement.getBoundingClientRect();
      const top = (title?.getBoundingClientRect().bottom ?? r.top) - r.top;
      const bottom = (dock?.getBoundingClientRect().top ?? r.top) - r.top;
      const wide = w / h > 1.25;
      const span = Math.max(120, bottom - top);
      const far = wide
        ? Math.max(1.45, 1.45 * (1.42 / (w / h)) ** 0.5)
        : Math.max((0.82 * h) / span, (1.25 * h) / w);
      const arm = new Vector3(3.9 * far, 2.3 + 0.4 * (far - 1), -0.9 * far).sub(
        FOCUS
      );
      const dir = started.current
        ? camera.position.clone().sub(FOCUS).normalize()
        : arm.clone().normalize();
      started.current = true;
      camera.position.copy(FOCUS).addScaledVector(dir, arm.length());
      const mid = wide ? 0.48 * h : (top + bottom) / 2 + 0.04 * span;
      camera.setViewOffset(w, h, wide ? -0.12 * w : 0, h / 2 - mid, w, h);
      camera.updateProjectionMatrix();
      controls.current?.update();
      document.documentElement.style.setProperty(
        '--cy',
        `${((mid + (wide ? 0.06 * h : 0)) / h) * 100}%`
      );
      invalidate();
    };
    const observer = new ResizeObserver(frame);
    [title, dock].forEach((el) => el && observer.observe(el));
    frame();

    return () => observer.disconnect();
  }, [size, gl, camera, invalidate]);

  return (
    <OrbitControls
      ref={controls}
      target={FOCUS}
      enablePan={false}
      enableZoom={false}
      enableDamping={!reduce}
      dampingFactor={0.12}
      rotateSpeed={0.6}
      minPolarAngle={0.35}
      maxPolarAngle={1.5}
    />
  );
};

type SceneProps = {
  data: SceneData;
  snacks: Snack[];
  reduce: boolean;
  guide: string | null;
  nudge: boolean;
  guideHost: RefObject<HTMLElement | null>;
  onTap: () => void;
  onRemove: (snack: Snack) => void;
  onCursor: (cursor: string) => void;
  engine: Engine | null | undefined;
};

const Scene = ({
  data,
  snacks,
  reduce,
  guide,
  nudge,
  guideHost,
  onTap,
  onRemove,
  onCursor,
  engine,
}: SceneProps) => {
  const invalidate = useThree((s) => s.invalidate);
  const bubble = useRef<HTMLDivElement>(null);

  useEffect(() => {
    invalidate();
  });

  return (
    <>
      <hemisphereLight args={[0xf3efff, 0x61609a, 1.7]} />
      <directionalLight
        position={[4, 7, -3]}
        color={0xfff0d8}
        intensity={2.4}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-camera-near={1}
        shadow-camera-far={20}
      />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[3.4, 64]} />
        <meshLambertMaterial color={0x61609a} />
      </mesh>
      <Desk data={data} />
      <Snacks
        data={data}
        snacks={snacks}
        engine={engine}
        reduce={reduce}
        onRemove={onRemove}
        onCursor={onCursor}
      />
      <Fly
        data={data}
        reduce={reduce}
        nudge={nudge}
        onTap={onTap}
        onCursor={onCursor}
      >
        {guide !== null && (
          <Html
            portal={guideHost as RefObject<HTMLElement>}
            calculatePosition={(head, camera, size) =>
              above(bubble.current, head, camera, size)
            }
            pointerEvents="none"
          >
            <div
              ref={bubble}
              className="relative w-max max-w-[44vw] animate-bob pb-2.75 drop-shadow-[3px_3px_0_var(--color-ink)] motion-reduce:animate-none desk:max-w-85"
            >
              <div className="tip-outer absolute inset-0 bg-ink" />
              <div className="tip-inner absolute inset-0.75 bg-bone" />
              <p className="relative m-0 px-3.75 py-2.75 text-center font-mono text-xs text-balance break-keep leading-[1.4] font-semibold text-black">
                {guide}
              </p>
            </div>
          </Html>
        )}
      </Fly>
      <Rig reduce={reduce} />
    </>
  );
};

type StageProps = Omit<SceneProps, 'onCursor'> & {
  onReady: () => void;
};

export const Stage = ({ onReady, ...scene }: StageProps) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const setCursor = (cursor: string) => {
    if (canvas.current) canvas.current.style.cursor = cursor;
  };

  return (
    <Canvas
      ref={canvas}
      onCreated={() => requestAnimationFrame(onReady)}
      flat
      shadows
      dpr={[1, 2]}
      frameloop={scene.reduce ? 'demand' : 'always'}
      camera={{ fov: 32, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true }}
      style={{ cursor: 'grab' }}
    >
      <Scene {...scene} onCursor={setCursor} />
    </Canvas>
  );
};
