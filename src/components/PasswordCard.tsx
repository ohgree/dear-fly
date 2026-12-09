import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { SnackBar } from '@/components/SnackBar';
import { useRun } from '@/stores/run';
import { useSession } from '@/stores/session';

const MIN = 12;
const MAX = 40;
const LINES = [
  'plead',
  'bribe',
  'wake',
  'read',
  'soothe',
  'wave',
  'pester',
  'beg',
  'think',
  'neurons',
  'wings',
  'exit',
] as const;
type Line = (typeof LINES)[number];
const type =
  'col-start-1 row-start-1 font-mono text-base font-semibold desk:text-[clamp(19px,1.7vw,24px)]';
const cell = `${type} leading-[1.3] [line-break:anywhere] wrap-anywhere`;

const copyText = (text: string) =>
  navigator.clipboard.writeText(text).then(
    () => true,
    () => false
  );

const Asking = ({
  avoid,
  onPick,
}: {
  avoid: Line | null;
  onPick: (line: Line) => void;
}) => {
  const { t } = useTranslation();
  const [line] = useState(() => {
    const pool = LINES.filter((k) => k !== avoid);
    return pool[Math.floor(Math.random() * pool.length)];
  });

  useEffect(() => {
    onPick(line);
  }, [onPick, line]);

  return (
    <div
      role="status"
      className={`${type} animate-late-in leading-[1.15] wrap-anywhere text-balance break-keep`}
    >
      <span className="shimmer">
        {t(($) => $.asking[line])}
        <span aria-hidden="true">...</span>
      </span>
    </div>
  );
};

export const PasswordCard = () => {
  const pw = useRun((r) => r.pw);
  const phase = useRun((r) => r.phase);
  const churn = useRun((r) => r.churn);
  const length = useSession((s) => s.length);
  const symbols = useSession((s) => s.symbols);
  const setLength = useSession((s) => s.setLength);
  const setSymbols = useSession((s) => s.setSymbols);
  const stale = useSession((s) => s.stale);
  const work = useSession((s) => s.work);
  const { t } = useTranslation();
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const timer = useRef(0);
  const [asked, setAsked] = useState<Line | null>(null);
  const [flips, setFlips] = useState(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    if (!pw || phase !== 'done') return;
    const result = (await copyText(pw)) ? 'ok' : 'failed';
    setFlips((n) => n + 1);
    setCopied(result);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 2000);
  };

  const pending = stale && phase === 'done' && !copied;
  const churning = phase === 'churn';
  const waiting = phase === 'idle' || (phase === 'busy' && !pw);
  const message =
    copied === 'ok'
      ? t(($) => $.copied)
      : copied === 'failed'
        ? t(($) => $.copyFailed)
        : '';

  return (
    <div
      id="card"
      className={`rounded-sm border-[3px] border-ink bg-deep shadow-hard desk:shadow-hard-lg grid p-2.5 desk:p-5`}
    >
      <div className="mb-2 desk:mb-3">
        <SnackBar />
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-sm border-[3px] border-ink bg-bone p-2.5 text-ink desk:gap-3 desk:p-5">
        <div className="grid flex-[1_1_0] items-center desk:flex-[1_1_180px]">
          <div
            id="pw"
            aria-live="polite"
            aria-busy={phase === 'busy'}
            className={`${cell} ${churning ? 'invisible' : ''} ${phase === 'busy' ? 'animate-late-out text-[#5d5a66]' : ''}`}
          >
            {waiting ? '\u00a0' : pw}
          </div>
          {phase === 'busy' && <Asking avoid={asked} onPick={setAsked} />}
          {churning && (
            <div aria-hidden="true" className={`${cell} whitespace-pre-wrap`}>
              {churn.locked}
              <span className="text-magenta">{churn.hot}</span>
            </div>
          )}
        </div>
        <button
          type="button"
          id="copyBtn"
          onClick={pending ? work : copy}
          className={`btn mr-1.25 mb-1.25 grid place-items-center outline-magenta ${copied === 'ok' || pending ? 'bg-hi' : ''} ${copied === 'failed' ? 'border-danger text-danger' : ''}`}
        >
          <span
            className={`col-start-1 row-start-1 ${copied || pending ? 'invisible' : ''}`}
          >
            {t(($) => $.copy)}
          </span>
          <span
            className={`col-start-1 row-start-1 ${pending ? '' : 'invisible'}`}
          >
            {t(($) => $.work)}
          </span>
          {copied && <span className="col-start-1 row-start-1">{message}</span>}
        </button>
        <span role="status" className="sr-only">
          {message && message + (flips % 2 ? ' ' : '')}
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-x-3 text-sm font-semibold whitespace-nowrap desk:mt-3 desk:justify-start desk:gap-x-5 desk:text-[15px]">
        <label className="flex min-w-0 flex-1 items-center gap-2 desk:flex-none desk:gap-2.5">
          <span>{t(($) => $.length)}</span>
          <input
            type="range"
            id="len"
            className="range w-auto min-w-12 flex-1 desk:w-35 desk:flex-none"
            min={MIN}
            max={MAX}
            value={length}
            style={
              {
                '--p': `${((length - MIN) / (MAX - MIN)) * 100}%`,
              } as CSSProperties
            }
            onChange={(e) => setLength(Number(e.target.value))}
          />
          <output
            htmlFor="len"
            className="w-[2.2ch] text-right font-mono text-base font-semibold"
          >
            {length}
          </output>
        </label>
        <label className="flex min-h-11 flex-none cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            id="sym"
            className="check"
            checked={symbols}
            onChange={(e) => setSymbols(e.target.checked)}
          />
          <span>{t(($) => $.symbols)}</span>
        </label>
      </div>
      <p className={`type-micro text-xs`}>{t(($) => $.disclaimer)}</p>
    </div>
  );
};
