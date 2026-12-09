import { useSyncExternalStore } from 'react';
import { onMotionPreference, prefersReducedMotion } from '@/lib/motion';

export const useReducedMotion = () =>
  useSyncExternalStore(onMotionPreference, prefersReducedMotion);
