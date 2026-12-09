import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { SRGBColorSpace } from 'three';
import type { CanvasTexture } from 'three';
import { DESK_Y, S } from '@/scene/models';
import type { SceneData } from '@/scene/models';
import { Prop } from '@/scene/Prop';
import { anim } from '@/sim/anim';

const W = 512;
const H = 320;

export const Monitor = ({ data }: { data: SceneData }) => {
  const invalidate = useThree((s) => s.invalidate);
  const painted = useRef('');
  const texture = useRef<CanvasTexture>(null);
  const [canvas] = useState(() => {
    const made = document.createElement('canvas');
    made.width = W;
    made.height = H;
    return made;
  });

  useEffect(() => {
    let live = true;
    void document.fonts.ready.then(() => {
      if (!live) return;
      painted.current = '';
      invalidate();
    });

    return () => {
      live = false;
    };
  }, [invalidate]);

  useFrame(() => {
    const { fever, pw, typed } = anim;
    const key = `${pw}|${typed}|${Math.round(fever * 40)}`;
    if (key === painted.current) return;

    const ink = texture.current?.image.getContext('2d');
    if (!ink || !texture.current) return;

    painted.current = key;
    ink.fillStyle = '#0f1417';
    ink.fillRect(0, 0, W, H);
    ink.fillStyle = `rgb(${Math.round(125 + 130 * fever)},${Math.round(255 - 125 * fever)},${Math.round(178 - 60 * fever)})`;
    ink.font = '500 30px "IBM Plex Mono", monospace';
    ['dear-fly v1', '> password'].forEach((l, i) =>
      ink.fillText(l, 28, 60 + i * 46)
    );
    const rows = pw.slice(0, typed).match(/.{1,20}/g) || [''];
    ink.font = '500 34px "IBM Plex Mono", monospace';
    rows.forEach((r, i) =>
      ink.fillText(
        r + (i === rows.length - 1 && typed < pw.length ? '_' : ''),
        28,
        176 + i * 46
      )
    );
    texture.current.needsUpdate = true;
  });

  return (
    <group position={[-0.1, DESK_Y, 1.5]} rotation-y={-0.45}>
      <Prop
        data={data}
        name="screen"
        scale={S}
        position={[1.965 * S, 0, -0.52 * S]}
      />
      <mesh
        position={[0.002 * S, 1.713 * S, -0.004]}
        rotation={[0.141, Math.PI, 0]}
      >
        <planeGeometry args={[3.79 * S, 2.34 * S]} />
        <meshBasicMaterial>
          <canvasTexture
            ref={texture}
            attach="map"
            args={[canvas]}
            colorSpace={SRGBColorSpace}
          />
        </meshBasicMaterial>
      </mesh>
    </group>
  );
};
