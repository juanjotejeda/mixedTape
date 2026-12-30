import { useEffect, useState, type ReactNode } from 'react';
import { Footer } from './Footer';
import { START } from './pile/audius';
import retro from './pile/logo-retro.webp';

type Status = { locked: boolean; back: string };

/** Asks the server whether new tapes are paused (Audius budget used up) before the pile loads any music.
 *  If the server can't say, the site just opens. */
export function Break({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Status | null | undefined>(START !== undefined ? null : undefined); // START: the server already said it's open
  useEffect(() => {
    if (START !== undefined) return;
    fetch('/api/status', { signal: AbortSignal.timeout?.(3000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then(setS);
  }, []);
  if (s === undefined) return null; // a blink: one small request
  if (!s?.locked) return <>{children}</>;
  const back = new Date(`${s.back}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  return (
    <>
      <section className="wrap break">
        <img src={retro} alt="mymixtape.fun" />
        <h1>We’re taking a short break</h1>
        <p className="lede">So many tapes were made this month that we’ve used up our music for now. New tapes are back on {back}.</p>
        <p className="lede">Got a tape from a friend? Open its link: it still plays.</p>
      </section>
      <Footer page />
    </>
  );
}
