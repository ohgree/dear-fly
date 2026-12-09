import type { CSSProperties } from 'react';

const RINGS = [
  { blur: 2, clear: 52, full: 78 },
  { blur: 5, clear: 66, full: 92 },
  { blur: 10, clear: 82, full: 112 },
];

export const EdgeBlur = () =>
  RINGS.map(({ blur, clear, full }) => (
    <div
      key={blur}
      className="edge-blur"
      style={
        {
          '--blur': `${blur}px`,
          '--clear': `${clear}%`,
          '--full': `${full}%`,
        } as CSSProperties
      }
    />
  ));
