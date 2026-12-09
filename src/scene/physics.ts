import type * as Rapier from '@dimforge/rapier3d';

export type Engine = typeof Rapier;
export type Body = Rapier.RigidBody;
export type Pen = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floor: number;
  hang: { minX: number; maxX: number; minZ: number; maxZ: number };
};

const STEP = 1 / 60;
const MAX_STEPS = 4;
const THICK = 0.5;
const WALL = 8;
const INSET = 0.13;
const DROP = 3.6;
const LEDGE = 0.1;

export const loadEngine = (): Promise<Engine> => import('@dimforge/rapier3d');

export const createPile = (R: Engine, pen: Pen) => {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;
  const halfX = (pen.maxX - pen.minX) / 2;
  const halfZ = (pen.maxZ - pen.minZ) / 2;
  const midX = (pen.minX + pen.maxX) / 2;
  const midZ = (pen.minZ + pen.maxZ) / 2;
  const out = {
    minX: pen.minX - pen.hang.minX,
    maxX: pen.maxX + pen.hang.maxX,
    minZ: pen.minZ - pen.hang.minZ,
    maxZ: pen.maxZ + pen.hang.maxZ,
  };
  const outMidX = (out.minX + out.maxX) / 2;
  const outMidZ = (out.minZ + out.maxZ) / 2;
  const outHalfX = (out.maxX - out.minX) / 2;
  const outHalfZ = (out.maxZ - out.minZ) / 2;
  const slab = (
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number
  ) =>
    world.createCollider(
      R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.9)
    );
  const wallY = pen.floor + WALL / 2 - LEDGE;
  slab(midX, pen.floor - THICK / 2, midZ, halfX, THICK / 2, halfZ);
  slab(
    outMidX,
    pen.floor - LEDGE - THICK / 2,
    outMidZ,
    outHalfX + THICK,
    THICK / 2,
    outHalfZ + THICK
  );
  slab(out.minX - THICK / 2, wallY, outMidZ, THICK / 2, WALL / 2, outHalfZ);
  slab(out.maxX + THICK / 2, wallY, outMidZ, THICK / 2, WALL / 2, outHalfZ);
  slab(outMidX, wallY, out.minZ - THICK / 2, outHalfX, WALL / 2, THICK / 2);
  slab(outMidX, wallY, out.maxZ + THICK / 2, outHalfX, WALL / 2, THICK / 2);
  let owed = 0;

  return {
    add: (points: Float32Array): Body | null => {
      const shape = R.ColliderDesc.convexHull(points);
      if (!shape) return null;
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setCcdEnabled(true)
          .setAngularDamping(0.8)
          .setEnabled(false)
      );
      world.createCollider(shape.setFriction(0.9).setRestitution(0.12), body);
      return body;
    },
    drop: (body: Body) => {
      const yaw = Math.random() * Math.PI * 2;
      const tilt = (Math.random() - 0.5) * 0.5;
      body.setEnabled(true);
      body.setTranslation(
        {
          x: pen.minX + INSET + Math.random() * (halfX * 2 - INSET * 2),
          y: pen.floor + DROP + Math.random() * 0.6,
          z: pen.minZ + INSET + Math.random() * (halfZ * 2 - INSET * 2),
        },
        true
      );
      body.setRotation(
        {
          x: Math.sin(tilt / 2) * Math.cos(yaw / 2),
          y: Math.cos(tilt / 2) * Math.sin(yaw / 2),
          z: -Math.sin(tilt / 2) * Math.sin(yaw / 2),
          w: Math.cos(tilt / 2) * Math.cos(yaw / 2),
        },
        true
      );
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel(
        {
          x: Math.random() - 0.5,
          y: Math.random() - 0.5,
          z: Math.random() - 0.5,
        },
        true
      );
    },
    step: (dt: number) => {
      owed += dt;
      let steps = 0;
      while (owed >= STEP && steps < MAX_STEPS) {
        world.step();
        owed -= STEP;
        steps++;
      }
      if (steps === MAX_STEPS) owed = 0;
    },
  };
};

export type Pile = ReturnType<typeof createPile>;
