import { DESK_Y, S, STOOL } from '@/scene/models';
import type { SceneData } from '@/scene/models';
import { Monitor } from '@/scene/Monitor';
import { Prop } from '@/scene/Prop';

export const Desk = ({ data }: { data: SceneData }) => (
  <>
    <Prop data={data} name="desk" scale={S} position={[3.57 * S, 0, 0.72]} />
    <Prop
      data={data}
      name="keyboard"
      scale={S}
      position={[1.41 * S, DESK_Y, 0.98]}
    />
    <Monitor data={data} />
    <Prop data={data} name="plant" scale={0.2} position={[-1.25, 0, 1.3]} />
    <Prop
      data={data}
      name="stool"
      scale={STOOL}
      position={[1.325 * STOOL, 0, 0.2 - 1.15 * STOOL]}
    />
  </>
);
