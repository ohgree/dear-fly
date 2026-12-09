import type { MouseEvent } from 'react';

export const HOME = './';
export const DETAILS = '#details';
export const REPO = 'https://github.com/ohgree/dear-fly';

export const inDetails = () => location.hash === DETAILS;
export const onRoute = (sync: () => void) => {
  addEventListener('popstate', sync);
  addEventListener('hashchange', sync);
  return () => {
    removeEventListener('popstate', sync);
    removeEventListener('hashchange', sync);
  };
};

export const visit = (e: MouseEvent<HTMLAnchorElement>) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;

  e.preventDefault();
  history.pushState(null, '', e.currentTarget.href);
  dispatchEvent(new PopStateEvent('popstate'));
};
