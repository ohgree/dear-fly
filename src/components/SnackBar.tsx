import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SNACK_KEYS, groupsOf } from '@/sim/network';
import type { Snack } from '@/sim/network';
import { useAssets } from '@/stores/assets';
import { useSession } from '@/stores/session';

const FLASH_MS = 2500;
const EDGE = 3;

export const SnackBar = () => {
  const picked = useSession((s) => s.picked);
  const toggle = useSession((s) => s.toggle);
  const thumbs = useAssets((a) => a.thumbs);
  const { t } = useTranslation();
  const [peek, setPeek] = useState<Snack | null>(null);
  const [flash, setFlash] = useState<Snack | null>(null);
  const shown = peek ?? flash;

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(id);
  }, [flash]);

  return (
    <fieldset
      id="snacks"
      className={`m-0 flex gap-1 border-0 p-0 pr-1 pb-1 desk:gap-1.5 ${thumbs ? '' : 'flex-wrap'}`}
    >
      <legend className="sr-only">{t(($) => $.tasteLegend)}</legend>
      {SNACK_KEYS.map((key, i) => {
        const on = picked.includes(key);
        const name = t(($) => $[key]);
        const side =
          i < EDGE
            ? 'left-0'
            : i >= SNACK_KEYS.length - EDGE
              ? 'right-0'
              : 'left-1/2 -translate-x-1/2';
        return (
          <label
            key={key}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setPeek(key)}
            onPointerLeave={() => setPeek(null)}
            className={`relative flex cursor-pointer items-center justify-center rounded-sm border-[3px] border-ink text-[13px] font-bold tracking-wider text-black uppercase transition-[translate,box-shadow] duration-75 has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-bone ${thumbs ? 'aspect-square max-w-11 min-w-0 flex-1' : 'min-h-11 px-3 py-2'} ${on ? 'translate-0.5 bg-hi shadow-pressed' : 'bg-bone shadow-hard-sm'}`}
          >
            <input
              type="checkbox"
              name="snack"
              value={key}
              checked={on}
              aria-describedby={`snack-${key}`}
              onChange={() => {
                toggle(key);
                setFlash(on ? null : key);
              }}
              onFocus={(e) =>
                e.target.matches(':focus-visible') && setPeek(key)
              }
              onBlur={() => setPeek(null)}
              className="absolute inset-0 m-0 cursor-pointer opacity-0"
            />
            {thumbs && (
              <img
                src={thumbs[key]}
                alt=""
                className="pointer-events-none size-full object-contain"
              />
            )}
            <span className={thumbs ? 'sr-only' : ''}>{name}</span>
            <span
              id={`snack-${key}`}
              className={`pointer-events-none absolute bottom-full z-10 mb-3 w-max max-w-[min(70vw,300px)] rounded-sm border-[3px] border-ink bg-bone px-2.5 py-1.5 font-mono text-xs leading-[1.4] font-semibold tracking-normal text-black normal-case shadow-hard-sm ${side} ${shown === key ? '' : 'invisible'}`}
            >
              {t(($) => $.hint, {
                snacks: name,
                names: groupsOf([key]).map((g) => t(($) => $[`g_${g}`])),
              })}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
};
