import { useEffect, useRef } from 'react';
import { BRAIN_SHIFT, VIEW, createXray, projector } from '@/lib/xray';
import type { Part, Turn } from '@/lib/xray';
import { anim } from '@/sim/anim';
import { useAssets } from '@/stores/assets';

const REST: Turn = { yaw: 0.2, pitch: 0.15 };
const PITCH_MAX = 1.2;
const DRAG = 0.012;
const KEY_STEP = 0.2;
const POSE_MS = 33;

export const BrainMap = ({ label }: { label: string }) => {
  const net = useAssets((a) => a.net);
  const scene = useAssets((a) => a.scene);
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx || !net) return;

    const still: Part[] | null =
      scene?.fly.map(({ k, p }) => ({ k, p, m: null })) ?? null;
    const turn = { ...REST };
    const dots = document.createElement('canvas');
    const dctx = dots.getContext('2d') as CanvasRenderingContext2D;
    const at = new Float32Array(2);
    const px = new Float32Array(net.n);
    const py = new Float32Array(net.n);
    let raf = 0;
    let seen = -1;
    let posed = -1;
    let posedAt = 0;
    let stale = true;
    let size = { w: 0, h: 0, s: 1, dpr: 1 };
    let xray: ReturnType<typeof createXray> | null = null;
    let grab: { x: number; y: number } | null = null;

    const fit = () => {
      const r = cv.getBoundingClientRect();
      const dpr = devicePixelRatio || 1;
      cv.width = Math.round(r.width * dpr);
      cv.height = Math.round(r.height * dpr);
      dots.width = cv.width;
      dots.height = cv.height;
      size = {
        w: r.width,
        h: r.height,
        s: Math.min(r.width / VIEW.w, r.height / VIEW.h),
        dpr,
      };
      xray = cv.width && cv.height ? createXray(cv.width, cv.height) : null;
      stale = true;
    };

    const layout = () => {
      const { w, h, s, dpr } = size;
      const u = Math.min(1, Math.max(0.5, w / 300));
      const project = projector(turn, s, w / 2, h / 2 - BRAIN_SHIFT * s, at);
      const [mx, my, mz] = [net.w_ / 2, net.h_ / 2, net.d_ / 2];

      dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dctx.clearRect(0, 0, w, h);
      dctx.fillStyle = 'rgba(133,132,189,0.5)';
      for (let i = 0; i < net.bx.length; i++) {
        project(mx - net.bx[i], my - net.by[i], mz - net.bz[i]);
        dctx.fillRect(at[0] - 0.7 * u, at[1] - 0.7 * u, 1.4 * u, 1.4 * u);
      }
      dctx.fillStyle = '#b9b8e6';
      for (let i = 0; i < net.n; i++) {
        project(mx - net.x[i], my - net.y[i], mz - net.z[i]);
        px[i] = at[0];
        py[i] = at[1];
        dctx.beginPath();
        dctx.arc(at[0], at[1], 1.5 * u, 0, 6.2832);
        dctx.fill();
      }
    };

    const scan = () => {
      const parts = anim.pose ?? still;
      if (!xray || !parts) return;
      const { w, h, s, dpr } = size;
      xray.draw(
        parts,
        projector(
          turn,
          s * dpr,
          (w / 2) * dpr,
          (h / 2 - BRAIN_SHIFT * s) * dpr,
          xray.at
        )
      );
    };

    const draw = () => {
      const { w, dpr } = size;
      const { level, heat } = anim;
      const u = Math.min(1, Math.max(0.5, w / 300));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (xray && (anim.pose ?? still)) ctx.drawImage(xray.canvas, 0, 0);
      ctx.drawImage(dots, 0, 0);
      if (!level) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rgb = `${Math.round(244 + 11 * heat)},${Math.round(237 + 18 * heat)},${Math.round(54 + 186 * heat)}`;
      for (let i = 0; i < net.n; i++) {
        const a = Math.min(1, level[i]);
        if (a <= 0.02) continue;
        ctx.fillStyle = `rgba(${rgb},${a * (0.22 + 0.18 * heat)})`;
        ctx.beginPath();
        ctx.arc(px[i], py[i], (3 + (4 + 3 * heat) * a) * u, 0, 6.2832);
        ctx.fill();
        ctx.fillStyle = `rgba(${rgb},${a})`;
        ctx.beginPath();
        ctx.arc(px[i], py[i], 2.2 * u, 0, 6.2832);
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!cv.width || !cv.height) return;

      const moved = posed !== anim.poseTick && now - posedAt >= POSE_MS;
      if (stale) layout();
      if (stale || moved) {
        posed = anim.poseTick;
        posedAt = now;
        scan();
      }
      if (stale || moved || seen !== anim.tick) {
        seen = anim.tick;
        stale = false;
        draw();
      }
    };

    const rotate = (yaw: number, pitch: number) => {
      turn.yaw = yaw;
      turn.pitch = Math.min(PITCH_MAX, Math.max(-PITCH_MAX, pitch));
      stale = true;
    };
    const down = (e: PointerEvent) => {
      grab = { x: e.clientX, y: e.clientY };
      cv.setPointerCapture(e.pointerId);
      cv.style.cursor = 'grabbing';
    };
    const move = (e: PointerEvent) => {
      if (!grab) return;
      rotate(
        turn.yaw - (e.clientX - grab.x) * DRAG,
        turn.pitch + (e.clientY - grab.y) * DRAG
      );
      grab = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      grab = null;
      cv.style.cursor = 'grab';
    };
    const reset = () => rotate(REST.yaw, REST.pitch);
    const key = (e: KeyboardEvent) => {
      const step: Record<string, [number, number]> = {
        ArrowLeft: [KEY_STEP, 0],
        ArrowRight: [-KEY_STEP, 0],
        ArrowUp: [0, -KEY_STEP],
        ArrowDown: [0, KEY_STEP],
      };
      if (e.key === 'Home') reset();
      else if (step[e.key])
        rotate(turn.yaw + step[e.key][0], turn.pitch + step[e.key][1]);
      else return;
      e.preventDefault();
    };

    const observer = new ResizeObserver(fit);
    observer.observe(cv);
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('dblclick', reset);
    cv.addEventListener('keydown', key);
    fit();
    raf = requestAnimationFrame(loop);

    return () => {
      observer.disconnect();
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', up);
      cv.removeEventListener('dblclick', reset);
      cv.removeEventListener('keydown', key);
      cancelAnimationFrame(raf);
    };
  }, [net, scene]);

  return (
    <figure
      id="brain"
      className="row-start-3 m-0 w-[min(34vw,150px)] self-start justify-self-end rounded-sm border-[3px] border-ink bg-night p-1 shadow-[4px_4px_0_var(--color-ink)] desk:col-start-3 desk:w-auto desk:self-end desk:justify-self-stretch desk:p-3 desk:shadow-hard-lg"
    >
      <canvas
        ref={ref}
        role="img"
        tabIndex={0}
        aria-label={label}
        className="block aspect-[1.3] w-full cursor-grab touch-none"
      />
    </figure>
  );
};
