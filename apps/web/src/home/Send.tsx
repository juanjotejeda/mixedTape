// Sending what's in the player, without leaving it: the same tape in the same deck, REC for a message, a note, then the link.
import { useEffect, useRef, useState } from 'react';
import type { Track } from '../pile/audius';
import { Ask, Opened } from '../pile/Pile';
import type { Reply } from '../pile/Finish';
import type { Mix } from './data';

/** `mix`: a public mixtape, sent on as its maker made it (so no step 3, customizing). Each step is a place in the browser's history, as when picking a song. */
export function Send({ t, hue, mix, reply = null, onSent, onClose }: { t: Track; hue?: number; mix?: Mix; reply?: Reply | null; onSent?: () => void; onClose: () => void }) {
  const [step, setStep] = useState(2), [asking, setAsking] = useState(false), dirty = useRef(false), thrown = useRef(false);
  const deep = (n: number) => (mix && n > 2 ? n - 2 : n - 1); // how many entries in the history
  const shut = () => { if (dirty.current) setAsking(true); else history.go(-deep(step)); };
  const go = (n: number) => { if (n < 2) shut(); else if (n > step) { history.pushState({ send: n }, ''); setStep(n); } else if (n < step) history.go(deep(n) - deep(step)); };
  const back = (e: PopStateEvent) => {
    if (e.state?.send) return setStep(e.state.send);
    if (dirty.current && !thrown.current) { history.pushState({ send: 2 }, ''); setStep(2); return setAsking(true); }
    onClose();
  };
  // Listened to once, for good: the page behind also hears "back" and redraws, and a listener renewed in that moment would miss it.
  const act = useRef({ back, esc: shut }); act.current = { back, esc: () => { if (!asking) shut(); } };
  useEffect(() => {
    const pop = (e: PopStateEvent) => act.current.back(e);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') act.current.esc(); };
    const leave = (e: BeforeUnloadEvent) => { if (dirty.current && !thrown.current) e.preventDefault(); };
    addEventListener('popstate', pop); addEventListener('keydown', key); addEventListener('beforeunload', leave);
    return () => { removeEventListener('popstate', pop); removeEventListener('keydown', key); removeEventListener('beforeunload', leave); };
  }, []);
  const none = () => {};
  return <div className="hm-over">
    <Opened trouble={null} t={t} hue={hue} on={mix} shot={null} playing={false} sounding={false} wind={null} onToggle={none} onSkip={none} onQuiet={none} onSent={onSent ?? none} onShut={shut} step={step} setStep={go} reply={reply} dirty={dirty} />
    {asking && <Ask onKeep={() => setAsking(false)} onThrow={() => { thrown.current = true; history.go(-deep(step)); }} />}
  </div>;
}
