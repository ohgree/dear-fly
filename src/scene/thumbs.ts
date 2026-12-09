import * as T3 from 'three';
import { snackModel } from '@/scene/models';
import type { SceneData } from '@/scene/models';
import { SNACK_KEYS } from '@/sim/network';
import type { Snack } from '@/sim/network';

export type Thumbs = Record<Snack, string>;

const SIZE = 112;
const FILL = 0.92;

export const renderThumbs = (data: SceneData): Thumbs | null => {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  let gl: T3.WebGLRenderer;
  try {
    gl = new T3.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return null;
  }
  gl.toneMapping = T3.NoToneMapping;
  const scene = new T3.Scene();
  scene.add(new T3.HemisphereLight(0xf3efff, 0x61609a, 1.7));
  const sun = new T3.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const camera = new T3.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  const box = new T3.Box3();
  const ball = new T3.Sphere();

  const thumbs = Object.fromEntries(
    SNACK_KEYS.map((key) => {
      const model = snackModel(data, key);
      scene.add(model);
      box.setFromObject(model).getBoundingSphere(ball);
      const reach = ball.radius / FILL;
      camera.left = -reach;
      camera.right = reach;
      camera.top = reach;
      camera.bottom = -reach;
      camera.position.copy(ball.center).add({ x: 3, y: 2.6, z: 3 });
      camera.lookAt(ball.center);
      camera.updateProjectionMatrix();
      gl.render(scene, camera);
      const url = canvas.toDataURL();
      scene.remove(model);
      model.geometry.dispose();
      model.material.dispose();
      return [key, url];
    })
  ) as Thumbs;
  gl.dispose();
  gl.forceContextLoss();
  return thumbs;
};
