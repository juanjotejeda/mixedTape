type Net = { saveData?: boolean; effectiveType?: string };
/** Slow: the browser says so, or our main script took over 2 s to arrive (Safari and Firefox don't say). */
export const isSlow = (net: Net | undefined, scriptMs: number) => !!net?.saveData || (!!net?.effectiveType && net.effectiveType !== '4g') || scriptMs > 2000;

/** Decided once, when the page starts: on a slow connection computers get the light stack of tapes too, no 3D boxes and no covers. */
export const SLOW = typeof document !== 'undefined' && isSlow((navigator as { connection?: Net }).connection, performance.getEntriesByName(import.meta.url)[0]?.duration ?? 0);
