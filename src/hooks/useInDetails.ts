import { useSyncExternalStore } from 'react';
import { inDetails, onRoute } from '@/lib/route';

export const useInDetails = () => useSyncExternalStore(onRoute, inDetails);
