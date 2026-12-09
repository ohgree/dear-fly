import { useTranslation } from 'react-i18next';
import { HOME, visit } from '@/lib/route';
import { CORR, SHARE } from '@/sim/network';
import { useAssets } from '@/stores/assets';
import { useRun } from '@/stores/run';

const box =
  'rounded-sm border-[3px] border-ink bg-deep p-[clamp(17px,2.4vw,28px)] text-bone shadow-hard-lg';

export const Details = () => {
  const net = useAssets((a) => a.net);
  const counts = useRun((r) => r.counts);
  const { t, i18n } = useTranslation();
  const fmt = (n: number) => n.toLocaleString(i18n.language);
  const steps = [
    t(($) => $.step1),
    t(($) => $.step2, { n: fmt(net?.n ?? 0), e: fmt(net?.pre.length ?? 0) }),
    t(($) => $.step3),
  ];
  const notes = [
    t(($) => $.note1),
    t(($) => $.note2, { share: SHARE, corr: CORR }),
  ];
  const byType = new Map<string, number>();
  let total = 0;
  let active = 0;
  counts?.forEach((c, i) => {
    total += c;
    if (!c || !net) return;
    active++;
    const type = net.t[i] || net.s[i] || t(($) => $.unclassified);
    byType.set(type, (byType.get(type) ?? 0) + c);
  });
  const top = [...byType].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = top[0]?.[1] ?? 1;

  return (
    <main className="mx-auto max-w-275 p-[clamp(16px,2.4vw,32px)]">
      <nav>
        <a className="link inline-block" href={HOME} onClick={visit}>
          {t(($) => $.back)}
        </a>
      </nav>
      <h1
        className={`type-display mt-6 mb-10 text-[clamp(36px,6.4vw,96px)] leading-[0.96] text-hi`}
      >
        {t(($) => $.didTitle)}
      </h1>
      <section className="grid items-start gap-5 desk:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className={`${box} rich text-[17px] leading-[1.55] font-semibold`}>
          <ol className="m-0 list-decimal pl-[1.3em] marker:font-mono marker:text-hi">
            {steps.map((s) => (
              <li
                key={s}
                className="mb-2.5 pl-1"
                dangerouslySetInnerHTML={{ __html: s }}
              />
            ))}
          </ol>
          {notes.map((s) => (
            <p key={s} className="mt-3.5 mb-0">
              {s}
            </p>
          ))}
        </div>
        <div className={box}>
          <h2 className={`type-display mt-0 mb-4 text-[22px] leading-none`}>
            {t(($) => $.statsTitle)}
          </h2>
          <dl className="m-0 grid grid-cols-2 gap-2.5">
            {[
              [t(($) => $.spikes), total],
              [t(($) => $.fired), active],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-sm border-[3px] border-ink bg-bone px-3.5 py-2.5 text-ink"
              >
                <dt className="font-mono text-[13px] leading-[1.4]">{label}</dt>
                <dd className="m-0 font-mono text-2xl leading-[1.3] font-semibold tabular-nums">
                  {fmt(Number(value))}
                </dd>
              </div>
            ))}
          </dl>
          <ul
            aria-label={t(($) => $.topLabel)}
            className="mt-3.5 mb-0 list-none p-0"
          >
            {top.map(([name, c]) => (
              <li
                key={name}
                className="grid grid-cols-[minmax(0,7em)_minmax(0,1fr)_max-content] items-center gap-2.5 py-0.75 text-sm font-semibold"
              >
                <b
                  title={name}
                  className="truncate font-mono text-sm font-semibold"
                >
                  {name}
                </b>
                <div>
                  <span
                    className="block h-2 rounded-full bg-hi"
                    style={{ width: `${(c / max) * 100}%` }}
                  />
                </div>
                <span className="tabular-nums">{fmt(c)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <footer
        className={`${box} rich mt-5 font-mono text-[13px] leading-normal font-normal`}
        dangerouslySetInnerHTML={{ __html: t(($) => $.footer) }}
      />
    </main>
  );
};
