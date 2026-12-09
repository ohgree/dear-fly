import type { ThreeElements } from '@react-three/fiber';
import { useMemo } from 'react';
import { shape } from '@/scene/models';
import type { SceneData } from '@/scene/models';

type Props = Omit<ThreeElements['mesh'], 'geometry'> & {
  data: SceneData;
  name: string;
};

export const Prop = ({ data, name, ...mesh }: Props) => {
  const geometry = useMemo(
    () => shape(data.k[name].p, data.k[name].c),
    [data, name]
  );

  return (
    <mesh geometry={geometry} castShadow receiveShadow {...mesh}>
      <meshLambertMaterial flatShading vertexColors />
    </mesh>
  );
};
