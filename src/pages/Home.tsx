import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { BrainMap } from '@/components/BrainMap';
import { EdgeBlur } from '@/components/EdgeBlur';
import { PasswordCard } from '@/components/PasswordCard';
import { Title } from '@/components/Title';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { currentLanguage, saveLanguage } from '@/i18n';
import { DETAILS, REPO, visit } from '@/lib/route';
import { Stage } from '@/scene/Stage';
import { isShown, isStaged, useAssets } from '@/stores/assets';
import { useSession } from '@/stores/session';

const stageCreated = () => useAssets.setState({ stageReady: true });

export const Home = ({ hidden }: { hidden: boolean }) => {
  const reduce = useReducedMotion();
  const { t, i18n } = useTranslation();
  const lang = currentLanguage();
  const otherLang = lang === 'en' ? 'ko' : 'en';
  const scene = useAssets((a) => a.scene);
  const engine = useAssets((a) => a.engine);
  const failed = useAssets((a) => a.failed);
  const staged = useAssets(isStaged);
  const shown = useAssets(isShown);
  const picked = useSession((s) => s.picked);
  const hinting = useSession((s) => s.hinting);
  const stale = useSession((s) => s.stale);
  const unfed = useSession((s) => s.unfed);
  const toggle = useSession((s) => s.toggle);
  const work = useSession((s) => s.work);
  const guideHost = useRef<HTMLDivElement>(null);
  const switchLang = () => {
    saveLanguage(otherLang);
    void i18n.changeLanguage(otherLang);
  };

  return (
    <div
      hidden={hidden}
      className={`relative isolate h-svh min-h-145 overflow-hidden transition-opacity duration-300 motion-reduce:transition-none desk:min-h-160 ${shown ? 'opacity-100' : 'invisible opacity-0'}`}
    >
      <div className="absolute inset-0 touch-pan-y">
        {staged && scene && (
          <Stage
            data={scene}
            snacks={picked}
            reduce={reduce}
            guide={
              unfed ? t(($) => $.unfed) : hinting ? t(($) => $.guide) : null
            }
            guideHost={guideHost}
            nudge={hinting || stale}
            onTap={work}
            onRemove={toggle}
            onReady={stageCreated}
            engine={engine}
          />
        )}
      </div>

      <EdgeBlur />
      <main className="pointer-events-none relative z-20 grid h-full grid-cols-1 grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-2 p-3 *:pointer-events-auto desk:grid-cols-[minmax(0,500px)_minmax(0,1fr)_minmax(0,320px)] desk:grid-rows-[auto_minmax(0,1fr)_auto] desk:gap-5 desk:p-[clamp(16px,2.4vw,32px)]">
        <nav className="row-start-1 flex items-start justify-between gap-5 desk:col-start-3 desk:justify-end">
          <a className="link" href={DETAILS} onClick={visit}>
            {t(($) => $.how)}
          </a>
          <div className="flex gap-5">
            <button type="button" className="link" onClick={switchLang}>
              {t(($) => $.other)}
            </button>
            <a className="link" href={REPO}>
              GitHub
            </a>
          </div>
        </nav>
        <Title
          text={t(($) => $.title)}
          lang={lang}
          reduce={reduce}
          play={shown}
        />
        <BrainMap label={t(($) => $.canvas)} />
        <div
          id="dock"
          className="row-start-4 grid gap-2 self-end desk:col-start-1 desk:row-start-3 desk:gap-3"
        >
          <div className={staged ? 'sr-only focus-within:not-sr-only' : ''}>
            <button type="button" className="btn" onClick={work}>
              {t(($) => $.feed)}
            </button>
            <p role="status" className={`type-micro mt-2 font-semibold`}>
              {unfed ? t(($) => $.unfed) : ''}
            </p>
          </div>
          {failed ? (
            <p
              role="alert"
              className={`type-micro rounded-sm border-[3px] border-danger bg-bone p-3 font-semibold text-danger`}
            >
              {t(($) => $.loadFailed)}
            </p>
          ) : (
            <PasswordCard />
          )}
        </div>
      </main>
      <div
        ref={guideHost}
        className="pointer-events-none absolute inset-0 z-25"
      />
    </div>
  );
};
