const query = matchMedia('(prefers-reduced-motion: reduce)');

export const prefersReducedMotion = () => query.matches;
export const onMotionPreference = (notify: () => void) => {
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
