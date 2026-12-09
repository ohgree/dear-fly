import { useEffect, useRef } from 'react';
import type { Lang } from '@/i18n';

const SWAP_MS = 40;
const SPAN_MS = 900;
const LATIN = 'ACDEFNORSUY';
const HANGUL = '초파리님계정좀지켜주세요';

const mix = (ch: string) => {
  if (/[a-z]/i.test(ch)) {
    const c = LATIN[Math.floor(Math.random() * LATIN.length)];
    return ch === ch.toLowerCase() ? c.toLowerCase() : c;
  }
  return /[가-힣]/.test(ch)
    ? HANGUL[Math.floor(Math.random() * HANGUL.length)]
    : ch;
};

type Props = { text: string; lang: Lang; reduce: boolean; play: boolean };

export const Title = ({ text, lang, reduce, play }: Props) => {
  const box = useRef<HTMLHeadingElement>(null);
  const out = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const h1 = box.current;
    const span = out.current;
    if (!h1 || !span) return;
    span.textContent = text;
    if (reduce || !play) return;
    let raf = 0;
    let live = true;
    void document.fonts.ready.then(() => {
      if (!live) return;
      h1.style.height = `${h1.offsetHeight}px`;
      const t0 = performance.now();
      let lastSwap = -1;
      const step = (now: number) => {
        const elapsed = now - t0;
        if (elapsed >= SPAN_MS) {
          span.textContent = text;
          h1.style.height = '';
          return;
        }
        const swap = Math.floor(elapsed / SWAP_MS);
        if (swap !== lastSwap) {
          lastSwap = swap;
          const locked = Math.floor((text.length * elapsed) / SPAN_MS);
          span.textContent =
            text.slice(0, locked) +
            Array.from(text.slice(locked), mix).join('');
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      h1.style.height = '';
    };
  }, [text, reduce, play]);

  return (
    <h1
      ref={box}
      id="title"
      aria-label={text.replace('\n', ' ')}
      className={`type-display pointer-events-none! row-start-2 m-0 max-w-[8.8em] leading-[0.96] text-balance whitespace-pre-line text-hi desk:col-span-2 desk:row-start-1 desk:text-[clamp(40px,min(5.6vw,10.5vh),112px)] ${lang === 'ko' ? 'text-[clamp(30px,9.4vw,72px)]' : 'text-[clamp(34px,11.5vw,72px)]'}`}
    >
      <span ref={out} aria-hidden="true" />
    </h1>
  );
};
