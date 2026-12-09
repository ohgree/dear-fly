import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/i18n/locales/en.json';
import ko from '@/i18n/locales/ko.json';

const LANGUAGE_KEY = 'fly-lang';

export type Lang = 'en' | 'ko';

const isLang = (value: string | null): value is Lang =>
  value === 'en' || value === 'ko';

const savedLanguage = () => {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
};

const preferredLanguage = (): Lang => {
  const saved = savedLanguage();
  if (isLang(saved)) return saved;

  return navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en';
};

export const saveLanguage = (lang: Lang) => {
  try {
    localStorage.setItem(LANGUAGE_KEY, lang);
  } catch {
    return;
  }
};

export const currentLanguage = (): Lang =>
  isLang(i18n.language) ? i18n.language : 'en';

const describe = () => {
  document.documentElement.lang = currentLanguage();
  document.title = i18n.t(($) => $.title).replace('\n', ' ');
};

i18n.on('languageChanged', describe);
void i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ko: { translation: ko },
    },
    lng: preferredLanguage(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  })
  .then(describe);

i18n.services.formatter?.add('join', (value: string[]) => value.join(', '));

export { i18n };
