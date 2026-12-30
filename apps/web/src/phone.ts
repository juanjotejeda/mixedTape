import { useSyncExternalStore } from 'react';

export const PHONE = '(max-width:600px)';
const onChange = (cb: () => void) => { const m = matchMedia(PHONE); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
export const usePhone = () => useSyncExternalStore(onChange, () => matchMedia(PHONE).matches);
