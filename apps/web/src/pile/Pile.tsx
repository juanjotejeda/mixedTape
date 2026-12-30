import { caseLook, spineLook } from './spines';
import { layFloor } from './floor';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { anyPile, belongs, EMOJI, FEELINGS, feelMoods, GENRES, getJSON, getTracks, inSeason, labelOf, MOODS, newList, newYear, OCCASIONS, START, store, streamUrl, urlFor, type List, type Track } from './audius';
import { Case, Cassette } from './Case';
import logo from './logo.svg';
import retro from './logo-retro.webp';
import retroAvif from './logo-retro.avif';
import loaderMoving from './loader.avif';
import loaderStill from './loader-still.webp';
import { SLOW } from './slow';
import { watchLoad, watchSound, whenReady } from './sound';
import { whirr } from '../tape/Player';
import { MAX, useRecorder, type VoiceTake } from '../tape/Voice';
import { useFinish, type MixOut, type Reply } from './Finish';
import { clearDraft, fits, getDraft, mins, moved, secsOf, setDraft, songCount, useDraft, useTracks } from './mix';
import { Songs } from './Songs';
import deckImg from './deck.webp';
import { TAPE } from './tapeLayers';
import insertSound from './cassette-in.m4a?url'; // the user's 'Vhs Player Inserting Cassette Starting2'
import caseSound from './case-open.m4a?url'; // Stormwave Audio, 'Closing Plastic Cassette Box 2'
import { Footer } from '../Footer';
import { Shelf } from './Shelf';
import type { CratesHandle } from './Crates';
import type { Flight, From } from './flight3d';
import { glide, releaseSpeed } from './fling';
import xIcon from './x.svg';
import { intoBoxes, PER_BOX } from './boxes';
import { MIX_SECS, MIX_SONGS } from '@mixedtape/shared';
import { bounds, grid as gridOf, ITEM_H, layout, place } from './layout';
import { lookOf } from './looks';
import { labelFor, paletteFor, useCoverPalette } from './palette';

// Phones get their own opened-song layout: big cover on top, cassette over it, buttons below.
const PHONE = '(max-width:600px)';
const onPhoneChange = (cb: () => void) => { const m = matchMedia(PHONE); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
export const usePhone = () => useSyncExternalStore(onPhoneChange, () => matchMedia(PHONE).matches);

const lists: Record<string, List> = {};
const MAX_K = 2;
const MIXES = 'mixes:Mixtapes'; // the public mixtapes, as a list like any other
/** The public mixtapes, each wearing the cover of its first song. Null: no answer. */
async function loadMixes(): Promise<Track[] | null> {
  const rows = await fetch('/api/mixtapes').then((r) => (r.ok ? r.json() : null), () => null) as { id: string; title: string; by: string; trackId: string }[] | null;
  if (!rows || !(await getTracks(store, rows.map((m) => m.trackId)))) return null;
  return rows.flatMap((m) => { const t = store.byId.get(m.trackId); return t ? [{ ...t, id: m.id, mix: m.id, i: store.counter++, title: m.title, artist: m.by, genre: 'Mixtapes', mood: undefined }] : []; });
}
const cratesLib = () => import('./Crates'); // the 3D library is big: fetched on its own, after the page
const Crates = lazy(cratesLib);
/** A tape on its way from its place to the player, in 3D: where it was, and how to put it back. */
type Shot = { flight: Flight; from: From; back: () => void };
/** Three different genres or moods to open on, the first one given. */
const trioOf = (first: string) => { const t = [first]; while (t.length < 3) { const k = anyPile(); if (!t.includes(k)) t.push(k); } return t; };

export function PilePage() {
  // The pile you land on is a random genre or mood; "Clear filter" and Reset come back to it.
  const [HOME] = useState(() => START ?? anyPile());
  const [hk, hv] = HOME.split(/:(.*)/);
  const [view, setView] = useState(HOME);
  const [, bump] = useState(0); // re-render when a list finishes loading
  const [msg, setMsg] = useState('');
  const [menu, setMenu] = useState<'genre' | 'mood' | 'filter' | null>(null);
  const [filter, setFilter] = useState<{ genre?: string; mood?: string }>({ [hk]: hv });
  const [feel, setFeel] = useState(''); // the feeling tapped in the filter, waiting for "stay with it" or "change it"
  const [open, setOpen] = useState<Track | null>(null);
  const [openHue, setOpenHue] = useState<number>(); // the tape's own colour, so the cassette matches its case
  const flight = useRef<Flight | null>(null), shot = useRef<Shot | null>(null);
  const [intro, setIntro] = useState(() => !new URLSearchParams(location.search).has('make')); // the welcome (logo, steps, button) over the dimmed pile; any click puts it away
  const [look, setLook] = useState<'crates' | 'pile' | 'grid'>('crates'); // the tapes in boxes, scattered, or in tidy rows (computers; phones and slow connections always have the stack)
  const phone = usePhone();
  const stack = phone || SLOW; // the lightest view: no covers, no 3D
  const gridView = look === 'grid', crates = !stack && look === 'crates';
  const [trio, setTrio] = useState(() => trioOf(HOME)); // the home's three boxes, each its own genre or mood
  const [mixed, setMixed] = useState(true); // showing the trio; a filter or search fills the boxes with its one list instead
  const crates3d = useRef<CratesHandle>(null);
  // The zoom clue stays until someone zooms with their fingers or the wheel (the + and − buttons don't teach it).
  const [knowsZoom, setKnowsZoom] = useState(false);
  useEffect(() => {
    if (stack || knowsZoom) return;
    const wheel = (e: WheelEvent) => { if (e.target instanceof Element && e.target.closest('.crates-3d') || e.ctrlKey || e.metaKey) setKnowsZoom(true); };
    const touch = (e: TouchEvent) => { if (e.touches.length > 1) setKnowsZoom(true); };
    addEventListener('wheel', wheel, { passive: true }); addEventListener('touchmove', touch, { passive: true });
    return () => { removeEventListener('wheel', wheel); removeEventListener('touchmove', touch); };
  }, [stack, knowsZoom]);
  // "Send one back" opens the pile with the tape being answered. Its names come from the server, so they never sit in an address.
  const [reply, setReply] = useState<Reply | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('reply');
    if (id) fetch(`/api/tapes/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).then((t) => t && setReply({ id: t.id, to: t.fromName, from: t.toName })).catch(() => {}); // unknown tape: a normal visit
  }, []);
  // A mixtape in the making (computers only for now): its songs, whether the player shows it, and which song is in.
  const draft = useDraft(), mixTracks = useTracks(draft.songs);
  const mixSongs = mixTracks.songs.filter((t) => !!t);
  const [mixing, setMixing] = useState(false), [nowId, setNow] = useState<string>();
  const now = mixSongs.find((t) => t.id === nowId) ?? mixSongs[0];
  const mixSent = useRef(false); // finished: closing it starts a new one
  useEffect(() => { if (new URLSearchParams(location.search).has('make')) { setDraft({ on: true }); history.replaceState(history.state, '', '/'); } }, []);
  const answered = () => { setReply(null); history.replaceState(history.state, '', '/'); };
  const [playing, setPlaying] = useState(false);
  const [sounding, setSounding] = useState(false); // audio actually coming out: drives the reels
  useEffect(() => watchSound(audio.current!, setSounding), []);
  // Once the pile has settled, fetch what opening a tape needs (deck pictures, display font, both sounds), so the first open is instant.
  useEffect(() => {
    let id = 0;
    const later = () => { id = window.setTimeout(() => {
      for (const u of [deckImg, ...Object.values(TAPE).filter((u) => u !== TAPE.solid && u !== TAPE.glass)]) { const i = new Image(); i.fetchPriority = 'low'; i.src = u; } // after the covers
      void document.fonts?.load("700 12px 'Doto'", 'A').catch(() => {});
      primeSounds();
    }, 1500); };
    if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true }); // after everything on screen
    return () => { clearTimeout(id); removeEventListener('load', later); };
  }, []);

  const vp = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null), zl = useRef<HTMLOutputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const viewRef = useRef(view); viewRef.current = view;

  const tracks = lists[view]?.tracks;
  // What the boxes hold, once every list in them has answered. Null: still waiting.
  const inBoxes = mixed ? [...trio, MIXES] : [view];
  const settled = inBoxes.every((k) => lists[k]?.failed || lists[k]?.done);
  const boxes = useMemo(() => {
    if (!crates || !settled) return null;
    return mixed ? (lists[MIXES].tracks.length ? [MIXES, ...trio.slice(0, 2)] : trio).filter((k) => lists[k].tracks.length).map((k) => ({ name: labelOf(k), tracks: lists[k].tracks.slice(0, PER_BOX) })) : intoBoxes(labelOf(view), lists[view].tracks);
  }, [crates, settled, mixed, trio, view]);
  useEffect(() => { if (crates && mixed) for (const k of [...trio, MIXES]) if (!lists[k] || lists[k].failed) void loadList(k, k !== HOME); }, [crates, mixed, trio]); // eslint-disable-line react-hooks/exhaustive-deps
  const piles = useMemo(() => (tracks?.length ? layout(tracks) : []), [tracks, tracks?.length]);
  const rows = useMemo(() => (gridView && tracks?.length ? gridOf(piles) : null), [gridView, piles, tracks]);

  // ---- Loading ----
  useEffect(() => { pick(HOME); if (!stack) void cratesLib().catch(() => setLook('pile')); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** `part`: only enough to fill a box (a few spare: some songs can't play). Picking that list fetches the rest. */
  async function loadList(key: string, part = false) {
    const L = (lists[key] = newList()); L.part = part;
    if (key === MIXES) {
      const all = await loadMixes();
      if (all) { L.tracks = all; L.done = true; } else L.failed = true;
      if (viewRef.current === key) setMsg(L.failed ? 'The mixtapes didn’t load.' : all!.length ? '' : 'No public mixtapes yet.');
      return bump((n) => n + 1);
    }
    const data = await getJSON(urlFor(key, part ? PER_BOX + 8 : undefined));
    if (data === null) L.failed = true; else { store.shape(data.filter((t) => belongs(key, t.title)), L); L.done = true; }
    if (viewRef.current === key) setMsg(L.failed ? 'Audius didn’t answer.' : L.tracks.length ? '' : `Audius has no songs for “${labelOf(key)}”.`);
    bump((n) => n + 1);
  }
  function pick(key: string, mix = key === HOME) {
    setView(key); setMixed(mix); if (mix && !trio.includes(key)) setTrio(trioOf(key)); setMenu(null);
    if (lists[key]?.tracks.length && !lists[key].part) { setMsg(''); return; }
    setMsg(key === MIXES ? 'Pulling the mixtapes…' : `Pulling ${labelOf(key)} from Audius…`);
    if (!lists[key] || lists[key].failed || lists[key].part) loadList(key);
  }
  /** A surprise: any genre or mood, never the one already showing. */
  function random() {
    const key = anyPile(view), [k, v] = key.split(/:(.*)/);
    setFilter({ [k]: v }); pick(key, true);
  }
  const xmas = () => { setFilter({}); pick('xmas:Xmas songs'); };
  const trending = () => { setFilter({}); pick('trend:Trending'); };
  const search = (text: string) => { const t = text.trim(); if (t) { setFilter({}); pick(`q:${t}`); } };
  const clearAll = () => { setFilter({ [hk]: hv }); pick(HOME); };

  // ---- Camera: drag or scroll to move; pinch, ⌘/Ctrl + scroll or the buttons to zoom ----
  const cam = useRef({ x: 0, y: 0, k: 1, minK: 0.05 }).current;
  const pilesRef = useRef(piles); pilesRef.current = piles;
  const rowsRef = useRef(rows); rowsRef.current = rows;
  // Piles are framed between the top of the screen and the bar near the bottom.
  const topEdge = () => 16;
  const bottomEdge = () => (bar.current?.getBoundingClientRect().top ?? innerHeight) - 16;

  useEffect(layFloor, []);
  const apply = useCallback(() => {
    const w = world.current; if (!w) return;
    // The middle of the screen never leaves the tapes, so nobody gets lost on an empty table.
    if (pilesRef.current.length) {
      const b = rowsRef.current?.box ?? bounds(pilesRef.current), keep = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
      cam.x = innerWidth / 2 - keep((innerWidth / 2 - cam.x) / cam.k, b.l, b.r) * cam.k;
      cam.y = innerHeight / 2 - keep((innerHeight / 2 - cam.y) / cam.k, b.t, b.b) * cam.k;
    }
    w.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.k})`;
    w.style.setProperty('--k', String(cam.k));
    // The floor moves and grows with the tapes; a repeat is as big beside a tape as it is in the boxes.
    if (vp.current) { vp.current.style.setProperty('--floor-at', `${cam.x}px ${cam.y}px`); vp.current.style.setProperty('--floor-size', `${1940 * cam.k}px`); }
    w.classList.toggle('far', cam.k < 0.3);
    if (zl.current) zl.current.textContent = `${Math.round(cam.k * 100)}%`;
  }, [cam]);

  // Fit every pile below the bar. On a fresh pile, start a bit closer so there's somewhere to zoom out to.
  const frame = useCallback((fresh: boolean) => {
    const ps = pilesRef.current, g = rowsRef.current; if (!ps.length) return;
    const b = g?.box ?? bounds(ps), top = topEdge(), h = bottomEdge() - top;
    const fit = Math.min(innerWidth / (b.r - b.l), h / (b.b - b.t), MAX_K);
    cam.minK = Math.min(fit * 0.6, 0.5);
    const k = fresh ? (innerWidth < 600 ? 0.6 : 1) : fit; // a fresh pile opens at 100%; phones start further out
    const near = fresh && k > fit;
    // Up close, a pile opens on its first heap; the grid on its top rows, centred across.
    const fx = near && !g ? ps[0].cx : (b.l + b.r) / 2, fy = !near ? (b.t + b.b) / 2 : g ? b.t + h / 2 / k : ps[0].cy;
    cam.k = k; cam.x = innerWidth / 2 - fx * k; cam.y = top + h / 2 - fy * k;
    apply();
  }, [apply, cam]);

  const zoomAt = useCallback((f: number, sx: number, sy: number) => {
    const k = Math.min(MAX_K, Math.max(cam.minK, cam.k * f));
    cam.x = sx - ((sx - cam.x) * k) / cam.k; cam.y = sy - ((sy - cam.y) * k) / cam.k; cam.k = k;
    apply();
  }, [apply, cam]);

  useLayoutEffect(() => frame(true), [piles, rows, frame]);

  useEffect(() => {
    const el = vp.current!;
    let drag: { x: number; y: number; cx: number; cy: number } | null = null, dragged = false;
    // Momentum: track the drag's speed (px/ms); on release the table keeps gliding and eases to a stop.
    let vx = 0, vy = 0, lastT = 0, lastX = 0, lastY = 0, raf = 0;
    const halt = () => { cancelAnimationFrame(raf); raf = 0; };
    const fling = (sx: number, sy: number) => {
      let t = performance.now();
      const step = (now: number) => {
        const dt = Math.min(now - t, 50); t = now;
        const gx = glide(sx, dt), gy = glide(sy, dt);
        cam.x += gx.d; cam.y += gy.d; sx = gx.v; sy = gy.v; apply();
        raf = sx || sy ? requestAnimationFrame(step) : 0;
      };
      if (sx || sy) raf = requestAnimationFrame(step);
    };
    // Two fingers on a touch screen: pinch to zoom around the point between them.
    const fingers = new Map<number, { x: number; y: number }>();
    let pinch = 0; // last distance between the two fingers
    const spread = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); halt();
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY); // trackpad pinch arrives as ctrl + wheel
      else { cam.x -= e.deltaX; cam.y -= e.deltaY; apply(); }
    };
    const down = (e: PointerEvent) => {
      halt();
      if (e.pointerType === 'touch') fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) { drag = null; dragged = true; pinch = spread().d; return; }
      if (e.button === 0) { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; dragged = false; vx = vy = 0; lastT = e.timeStamp; lastX = e.clientX; lastY = e.clientY; }
    };
    const move = (e: PointerEvent) => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2 && pinch) { const s = spread(); zoomAt(s.d / pinch, s.x, s.y); pinch = s.d; return; }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!dragged && Math.hypot(dx, dy) < 5) return;
      dragged = true; el.classList.add('grabbing');
      cam.x = drag.cx + dx; cam.y = drag.cy + dy; apply();
      const dt = e.timeStamp - lastT;
      if (dt > 0) { const a = Math.min(1, dt / 40); vx += ((e.clientX - lastX) / dt - vx) * a; vy += ((e.clientY - lastY) / dt - vy) * a; } // smoothed over ~40ms
      lastT = e.timeStamp; lastX = e.clientX; lastY = e.clientY;
    };
    const up = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      if (fingers.size < 2) pinch = 0;
      if (drag && dragged) { const since = e.timeStamp - lastT; fling(releaseSpeed(vx, since), releaseSpeed(vy, since)); }
      drag = null; el.classList.remove('grabbing');
    };
    // A drag that ends on a case shouldn't open it.
    const click = (e: MouseEvent) => { if (dragged) { e.stopPropagation(); dragged = false; } };
    // A case that's partly hidden gets brought into view. Tabbing: right away. Clicking: only after the
    // click lands (moving it under the pointer mid-click used to swallow the click), behind the opened case.
    const focus = (e: FocusEvent) => {
      el.scrollTo(0, 0);
      const b = e.target as HTMLElement;
      const centre = () => {
        const r = b.getBoundingClientRect(), top = topEdge(), bottom = bottomEdge();
        if (r.top < top || r.bottom > bottom || r.left < 0 || r.right > innerWidth) {
          cam.x += innerWidth / 2 - (r.left + r.width / 2); cam.y += (top + bottom) / 2 - (r.top + r.height / 2); apply();
        }
      };
      if (b.matches(':focus-visible')) centre();
      else addEventListener('pointerup', () => { const d = dragged; setTimeout(() => { if (!d) centre(); }); }, { once: true });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    el.addEventListener('focusin', focus);
    return () => {
      halt(); el.removeEventListener('wheel', wheel); el.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true); el.removeEventListener('focusin', focus);
    };
  }, [apply, cam, zoomAt]);

  const zoomBtn = (f: number) => zoomAt(f, innerWidth / 2, (topEdge() + bottomEdge()) / 2);

  // ---- Listening. The click that opens a case counts as the go-ahead, so the browser lets it play. ----
  // PLAY lights up at once. A song that is slow or fails to load says so and is tried again (watchLoad), instead of falling silent.
  const wanted = useRef(false);
  wanted.current = playing;
  const [trouble, setTrouble] = useState<'slow' | 'failed' | null>(null);
  useEffect(() => {
    if (!playing) return;
    setTrouble(null);
    return watchLoad(audio.current!, (on) => setTrouble((was) => (on ? 'slow' : was === 'slow' ? null : was)), (failed) => { audio.current!.pause(); setPlaying(false); if (failed) setTrouble('failed'); });
  }, [playing]);
  function start() {
    setPlaying(true); wanted.current = true;
    void audio.current!.play().catch((e) => { if (e?.name === 'NotAllowedError') setPlaying(false); });
  }
  function play(t: Track) {
    const a = audio.current!;
    a.src = streamUrl(t.id);
    start();
  }
  function stop() { resume.current = false; const a = audio.current!; a.pause(); a.removeAttribute('src'); setPlaying(false); setTrouble(null); }
  // Play/pause keeps the place in the song; +15 s skips ahead (to the end at most).
  function toggle(t: Track) {
    hold();
    const a = audio.current!;
    if (playing) { resume.current = false; a.pause(); setPlaying(false); }
    else if (a.getAttribute('src') && !a.error) start();
    else play(t);
  }
  // FF / REW skip 15 s like a deck: the music stops, the tape whirrs and the reels race, then the music carries on.
  const [wind, setWind] = useState<Wind>(null);
  const windTimer = useRef(0);
  const resume = useRef(false);
  function skip(dir: 'ff' | 'rw') {
    const a = audio.current!;
    if (!a.paused) { resume.current = true; a.pause(); }
    if (mixing) { // a mixtape winds to the next or the previous song
      const to = mixSongs[mixSongs.indexOf(now) + (dir === 'ff' ? 1 : -1)] ?? (dir === 'rw' ? now : undefined);
      if (to) { setNow(to.id); a.src = streamUrl(to.id); }
    } else a.currentTime = dir === 'ff' ? Math.min(a.currentTime + 15, a.duration || a.currentTime + 15) : Math.max(0, a.currentTime - 15);
    try { whirr(dir === 'ff'); } catch { /* no Web Audio: skip silently */ }
    setWind(dir); clearTimeout(windTimer.current);
    windTimer.current = window.setTimeout(() => {
      setWind(null);
      if (resume.current && a.getAttribute('src')) { resume.current = false; start(); }
    }, 700);
  }
  // The music waits until the cassette is in the deck. `wait` holds that pending start, so closing or pressing PLAY ends it.
  // iPhones only let sound start inside the tap, and only one <audio> at a time: the song is started and paused in the tap,
  // which lets it start later; the insert sound goes through Web Audio, timed from the tap.
  const wait = useRef<(() => void) | null>(null);
  function hold() {
    if (!wait.current) return false;
    wait.current(); wait.current = null;
    return true;
  }
  // Each step is a place in the browser's history: Back goes one step back, and from the first step closes the song.
  const [step, setStep] = useState(1);
  const visit = useRef(0); // which opened song the history entries belong to
  const dirty = useRef(false); // a message, stickers or words that closing would lose
  const [asking, setAsking] = useState(false);
  const openedFrom = useRef<HTMLElement | null>(null);
  const goStep = (n: number) => { if (n > step) { history.pushState({ step: n, visit: visit.current }, ''); setStep(n); } else if (n < step) history.go(n - step); };
  // The 3D shot from click to playing is made ready once the tapes are in. Phones, slow connections, reduced motion and browsers without 3D keep the flat one.
  const ready3d = !stack && !!tracks;
  useEffect(() => {
    if (!ready3d || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let gone = false;
    const id = setTimeout(() => void import('./flight3d').then((m) => m.makeFlight()).then((f) => { if (gone) f.dispose(); else flight.current = f; }).catch(() => { /* the flat one */ }), 1200);
    return () => { gone = true; clearTimeout(id); flight.current?.dispose(); flight.current = null; };
  }, [ready3d]);
  /** Lifts tape t out of its box, or off the floor (`el`, its button there). */
  const takeOff = (t: Track, el?: HTMLElement): Shot | null => {
    const f = flight.current; if (!f || f.slow || matchMedia(PHONE).matches) return null;
    if (!el) { const x = crates3d.current?.take(t); return x ? { flight: f, ...x } : null; }
    const img = el.querySelector<HTMLImageElement>('.box img')!, r = el.querySelector('.box')!.getBoundingClientRect(), turn = (parseFloat(el.style.rotate || '0') * Math.PI) / 180;
    const width = r.width / (Math.abs(Math.cos(turn)) + (262 / 166) * Math.abs(Math.sin(turn))), height = (width * 262) / 166;
    const from = f.fromPage({ left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) / 2, width, height }, -turn);
    el.style.visibility = 'hidden';
    return { flight: f, from: { ...from, art: img.complete && img.naturalWidth ? img : undefined }, back: () => { el.style.visibility = ''; } };
  };
  /** Opens the mixtape in the player with its songs beside it; from a song that's open, in its place. Nothing plays until PLAY or a song is clicked. */
  const openMix = () => {
    if (!mixSongs.length) return mixTracks.retry();
    hold(); stop(); shot.current?.back(); shot.current = null;
    if (!open) { visit.current = Date.now(); history.pushState({ step: 1, visit: visit.current }, ''); }
    dirty.current = false; setStep(1); setNow(mixSongs[0].id); setOpen(mixSongs[0]); setMixing(true);
  };
  const playSong = (t: Track) => { hold(); setNow(t.id); play(t); };
  const offTape = (id: string) => {
    const songs = draft.songs.filter((s) => s !== id);
    if (mixing && id === now?.id) stop();
    setDraft({ songs });
    if (mixing && !mixSongs.some((t) => t.id !== id)) { dirty.current = false; history.go(-step); }
  };
  const onEnded = () => { const next = mixing && mixSongs[mixSongs.indexOf(now) + 1]; if (next) playSong(next); else setPlaying(false); };
  const openCase = (t: Track, hue?: number, tile?: HTMLElement) => {
    if (t.mix) { location.assign(`/t/${t.mix}`); return; } // someone's mixtape: its own page plays it, with their cassette
    const el = document.activeElement as HTMLElement | null;
    openedFrom.current = el?.matches(':focus-visible') ? el : null; // keyboards come back to the same tape
    visit.current = Date.now(); dirty.current = false; setStep(1);
    history.pushState({ step: 1, visit: visit.current }, '');
    shot.current?.back(); shot.current = takeOff(t, tile);
    hold(); setOpen(t); setOpenHue(hue ?? spineLook(t.i).colours.h);
    const phone = matchMedia(PHONE).matches;
    const a = audio.current!;
    a.src = streamUrl(t.id); void a.play().catch(() => {}); a.pause(); // started inside the tap (iPhones then allow the later start), held until the cassette lands
    // The cassette lands in the deck (pile.css: desktop todeck 1.6s after .55s, phone deck-up .9s after .25s; at once with reduced motion): the insert sound, then the music.
    const landed = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : phone ? 1150 : 2150;
    const go = () => {
      if (!wait.current) return;
      wait.current(); wait.current = null;
      const src = a.src;
      setPlaying(true); wanted.current = true;
      void whenReady(a).then(() => { if (wanted.current && a.src === src) start(); }); // not if it was stopped, closed or changed meanwhile
    };
    const fx = insertAfter(landed, go, true);
    const backup = window.setTimeout(go, landed + 2500); // the insert sound never ended (no Web Audio): start the music anyway
    wait.current = () => { fx(); clearTimeout(backup); };
  };
  const put = () => {
    if (!reply && location.search.includes('reply=')) history.replaceState(null, '', '/'); // answered: a reload starts fresh
    shot.current?.back(); shot.current = null;
    if (mixSent.current) { mixSent.current = false; clearDraft(); }
    hold(); stop(); setOpen(null); setMixing(false); setAsking(false); dirty.current = false; setTimeout(() => openedFrom.current?.focus());
  };
  /** The X, Escape or a click outside. Asks first when there's something to lose. */
  const shut = () => { if (dirty.current) setAsking(true); else history.go(-step); };
  const throwAway = () => { dirty.current = false; history.go(-step); };
  useEffect(() => {
    if (history.state?.step) history.go(-history.state.step); // reloaded with a song open: it's closed now, so are its steps
    const leave = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    addEventListener('beforeunload', leave);
    return () => removeEventListener('beforeunload', leave);
  }, []);
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      if (!open) return;
      if (e.state?.visit === visit.current) { setStep(e.state.step); return; }
      if (dirty.current) { history.pushState({ step: 1, visit: visit.current }, ''); setStep(1); setAsking(true); return; } // Back past the first step
      put();
    };
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  });

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; if (intro) setIntro(false); else if (menu) setMenu(null); else if (open && !asking) shut(); };
    const outside = (e: MouseEvent) => { if (menu && !(e.target as Element).closest('.dd-wrap')) setMenu(null); };
    addEventListener('keydown', key); addEventListener('click', outside);
    return () => { removeEventListener('keydown', key); removeEventListener('click', outside); };
  });

  /** Back to how the page opens: the home pile at its starting zoom. */
  const reset = () => { if (view === HOME && !crates) frame(true); else clearAll(); };

  /** The filters: search, quick picks, genres, moods. Desktop shows them in the Filter panel, phones on a white screen; `done` closes either. */
  const filterBody = (done: () => void, focus = true) => (
    <>
      <form className="fsearch" role="search" autoComplete="off" onSubmit={(e) => { e.preventDefault(); const t = String(new FormData(e.currentTarget).get('tapesearch') ?? '').trim(); if (t) { done(); search(t); } }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
        <input name="tapesearch" type="search" autoComplete="off" autoFocus={focus} placeholder="Search songs or artists" aria-label="Search songs or artists on Audius" defaultValue={view.startsWith('q:') ? view.slice(2) : ''} />
      </form>
      <p className="flabel">How do you feel today?</p>
      <div className="chips">{Object.entries(FEELINGS).map(([v, [emoji]]) => <button key={v} type="button" className={`chip ${feel === v ? 'sel' : ''}`} aria-expanded={feel === v} onClick={() => setFeel(feel === v ? '' : v)}>{emoji} {v}</button>)}</div>
      {feel && <div className="feel" role="group" aria-label={`You feel ${feel.toLowerCase()}`}>
        {(['Stay with it', 'Change it'] as const).map((way) => {
          const v = `${feel}: ${way.toLowerCase()}`;
          return <button key={v} type="button" className={view === `feel:${v}` ? 'sel' : ''} aria-pressed={view === `feel:${v}`} onClick={() => { done(); setFilter({}); pick(`feel:${v}`); }}><b>{way}</b>{feelMoods(v).join(' and ').toLowerCase()} songs</button>;
        })}
      </div>}
      <p className="flabel">Quick picks</p>
      <div className="chips">
        {!!lists[MIXES]?.tracks.length && <button type="button" className={`chip big ${view === MIXES ? 'sel' : ''}`} onClick={() => { done(); setFilter({}); pick(MIXES); }}>📼 Mixtapes</button>}
        <button type="button" className={`chip big ${view === 'trend:Trending' ? 'sel' : ''}`} onClick={() => { done(); trending(); }}>🔥 Trending</button>
        {inSeason() && <button type="button" className={`chip big ${view.startsWith('xmas:') ? 'sel' : ''}`} onClick={() => { done(); xmas(); }}>🎄 Christmas</button>}
        <button type="button" className="chip big" onClick={() => { done(); random(); }}>🎲 Random</button>
      </div>
      <p className="flabel">Say it with a song</p>
      <div className="chips">{Object.entries(OCCASIONS).filter(([v]) => v !== 'New Year' || newYear()).map(([v, [emoji]]) => <button key={v} type="button" className={`chip ${view === `for:${v}` ? 'sel' : ''}`} aria-pressed={view === `for:${v}`} onClick={() => { done(); setFilter({}); pick(`for:${v}`); }}>{emoji} {v}</button>)}</div>
      <p className="flabel">Genre</p>
      <div className="chips">{GENRES.map((v) => <button key={v} type="button" className={`chip ${view === `genre:${v}` ? 'sel' : ''}`} aria-pressed={view === `genre:${v}`} onClick={() => { done(); setFilter({ genre: v }); pick(`genre:${v}`); }}>{v}</button>)}</div>
      <p className="flabel">Song mood</p>
      <div className="chips">{MOODS.map((v) => <button key={v} type="button" className={`chip ${view === `mood:${v}` ? 'sel' : ''}`} aria-pressed={view === `mood:${v}`} onClick={() => { done(); setFilter({ mood: v }); pick(`mood:${v}`); }}>{EMOJI[v]} {v}</button>)}</div>
    </>
  );

  const theBoxes = boxes?.length ? <Suspense fallback={null}><Crates ref={crates3d} boxes={boxes} locked={intro || !!open} onPick={(t) => openCase(t)} onFail={() => setLook('pile')} /></Suspense> : null;
  const said = msg || (crates && !boxes ? 'Pulling the tapes from Audius…' : '');

  return (
    <>
      <h1 className="sr">Send a song to a friend on a digital mixtape</h1>
      <div className="vp" ref={vp} inert={intro || !!open}>
        <div className="world" ref={world}>{!stack && !crates && <>
          {rows && rows.heads.map((h) => <div key={`gh:${h.name}`} className="plabel left" style={{ left: h.x, top: h.y, width: h.w }}>{h.name} <span>{h.n}</span></div>)}
          {rows && rows.items.map(({ t, k, x, y }, i) => (
            <button key={`g:${k}`} type="button" className="item case-btn" aria-label={`${t.title} by ${t.artist}. Open`}
              style={{ left: x, top: y, zIndex: rows.items.length - i, animationDelay: `${Math.min(i, 40) * 20}ms`, '--dx': '0px', '--dy': '40px', '--from': '0deg' } as React.CSSProperties} onClick={(e) => openCase(t, undefined, e.currentTarget)}>
              <Case t={t} />
            </button>
          ))}
          {!rows && piles.map((p, pi) => (
            <div key={`${view}:${p.name}`} className="pile" style={{ animationDelay: `${pi * 120}ms` }}>
              <div className="blob" style={{ left: p.cx, top: p.cy, width: Math.round(p.r * 2 + 500), height: Math.round(p.r * 2 + 500) }} />
              <div className="plabel" style={{ left: p.cx, top: Math.round(p.cy - p.r - ITEM_H / 2 - 30) }}>{p.name} <span>{p.ts.length}</span></div>
              {place(p, pi).map(({ t, k, x, y, rot, scale, z, delay, dx, dy, spin }) => {
                const style = { left: x, top: y, rotate: `${rot}deg`, scale: String(scale), zIndex: z, animationDelay: `${delay}ms`, '--dx': `${dx}px`, '--dy': `${dy}px`, '--from': `${rot + spin}deg` } as React.CSSProperties;
                return (
                  <button key={k} type="button" className="item case-btn" aria-label={`${t.title} by ${t.artist}. Open`} style={style} onClick={(e) => openCase(t, undefined, e.currentTarget)}>
                    <Case t={t} />
                  </button>
                );
              })}
            </div>
          ))}
        </>}</div>
      </div>
      {theBoxes}
      {stack && tracks && <Shelf label={labelOf(view)} tracks={tracks} onOpen={openCase} filters={(close) => filterBody(close, false)} xmas={view.startsWith('xmas:')} locked={intro || !!open} />}
      {intro && (
        <div className="intro" onClick={() => setIntro(false)}>
          <div className="in">
            <picture><source srcSet={retroAvif} type="image/avif" /><img className="big-logo" src={retro} alt="mymixtape.fun" /></picture>
            <ol className="m-steps" aria-label="Making a tape">
              {M_STEPS.map((name, i) => <li key={name} aria-current={i === 0 ? 'step' : undefined}><b>{i + 1}</b>{name}</li>)}
            </ol>
            {phone || reply ? <button type="button" className="go" autoFocus onClick={() => setIntro(false)}>{reply ? `Pick a song for ${reply.to}` : 'Pick a song'}</button>
              : <div className="ways">
                <button type="button" className="go" autoFocus onClick={() => setIntro(false)}>Send one song</button>
                <button type="button" className="go alt" onClick={(e) => { e.stopPropagation(); setDraft({ on: true }); setIntro(false); }}>Make a mixtape</button>
              </div>}
          </div>
        </div>
      )}
      {!stack && <div className={`dock${intro ? ' welcome' : ''}${open ? ' behind' : ''}`} inert={intro || !!open}>
        <div className="bar" ref={bar}>
          <img className="logo" src={logo} alt="mymixtape.fun" />
          <div className="views" role="group" aria-label="Show the tapes">
            <button type="button" aria-label="Boxes" aria-pressed={crates} onClick={() => setLook('crates')}>{BOXES}</button>
            <button type="button" aria-label="Scattered" aria-pressed={look === 'pile'} onClick={() => setLook('pile')}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="4" width="4" height="4" rx="1" transform="rotate(-12 5 6)" /><rect x="11" y="3" width="4" height="4" rx="1" transform="rotate(10 13 5)" /><rect x="17" y="8" width="4" height="4" rx="1" transform="rotate(-8 19 10)" /><rect x="6" y="11" width="4" height="4" rx="1" transform="rotate(14 8 13)" /><rect x="13" y="13" width="4" height="4" rx="1" transform="rotate(-16 15 15)" /><rect x="4" y="18" width="4" height="4" rx="1" transform="rotate(8 6 20)" /><rect x="15" y="19" width="3.5" height="3.5" rx="1" transform="rotate(-10 17 21)" /></svg>
            </button>
            <button type="button" aria-label="Grid" aria-pressed={gridView} onClick={() => setLook('grid')}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{[3, 10, 17].flatMap((y) => [3, 10, 17].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="5" height="5" rx="1.2" />))}</svg>
            </button>
          </div>
          {(
            <div className="dd-wrap">
              <button type="button" className="fbtn" aria-expanded={menu === 'filter'} onClick={() => setMenu(menu === 'filter' ? null : 'filter')}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5Z" /></svg>Filter
              </button>
              {menu === 'filter' && (
                <div className="fpanel" role="dialog" aria-label="Filter the tapes">
                  {filterBody(() => setMenu(null))}
                </div>
              )}
            </div>
          )}
          <span className="count"><span className="narrow">Pinch to zoom</span></span>
          <div className="zoom" role="group" aria-label="Zoom">
            <button type="button" aria-label="Zoom out" onClick={() => (crates ? crates3d.current?.zoom(-0.5) : zoomBtn(1 / 1.4))}>−</button>
            <output ref={zl} hidden={crates}>100%</output>
            <button type="button" aria-label="Zoom in" onClick={() => (crates ? crates3d.current?.zoom(0.5) : zoomBtn(1.4))}>+</button>
            <button type="button" className="all" onClick={reset}>Reset</button>
          </div>
          <Footer />
        </div>
      </div>}
      {!stack && !said && (crates || !knowsZoom) && <p className="crates-say">
        {crates && <span>Click a tape to play it</span>}
        {!knowsZoom && <span className="pinch">
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><g><path d="M15 11l7-7M17 4h5v5" /></g><g><path d="M11 15l-7 7M4 17v5h5" /></g></svg>
          {crates ? 'Pinch or scroll to zoom in and out' : 'Pinch to zoom in and out'}</span>}
      </p>}
      <div className="msg" aria-live="polite">
        {said.startsWith('Pulling') && <picture className="loader">{/* tape spills out as a heart, a pencil winds it back; a still for slow connections, old browsers and reduced motion */}
          {!SLOW && <source media="(prefers-reduced-motion: no-preference)" type="image/avif" srcSet={loaderMoving} />}<img src={loaderStill} alt="" width="320" height="320" /></picture>}
        {said}
        {msg && !msg.startsWith('Pulling') && <div className="msg-btns">
          {lists[view]?.failed && <button type="button" className="chip big sel" onClick={() => pick(view)}>Try again</button>}
          <button type="button" className="chip big" onClick={random}>🎲 Surprise me</button>
          <button type="button" className="chip big" onClick={trending}>🔥 Trending</button>
        </div>}
      </div>
      {!phone && !intro && !reply && draft.on && !mixing && (!open || step === 1) && (draft.songs.length
        ? <button type="button" className="mixbar" onClick={openMix}>
          <b>{draft.title || 'My mixtape'}</b>
          <span aria-live="polite">{songCount(draft.songs.length)}{mixTracks.state === 'ok' ? `, ${mins(secsOf(mixSongs))} of 120 min` : mixTracks.state === 'down' ? '. Click to load them again' : ''}</span>
          <i style={{ '--full': secsOf(mixSongs) / MIX_SECS } as React.CSSProperties} />
        </button>
        : <p className="mixbar none"><b>My mixtape</b><span>Click a tape to add your first song</span><button type="button" onClick={clearDraft} aria-label="Stop making a mixtape"><img src={xIcon} alt="" /></button></p>)}
      {open && <Opened trouble={trouble} key={mixing ? 'mix' : open.id} t={mixing ? mixSongs[0] ?? open : open} shot={shot.current} hue={mixing ? spineLook((mixSongs[0] ?? open).i).colours.h : openHue}
        mix={mixing && now ? { ids: mixSongs.map((t) => t.id), songs: mixSongs, title: draft.title.trim(), nick: draft.nick.trim(), now, secs: secsOf(mixSongs), panel: (
          <section className="mixlist" aria-label="Your mixtape">
            <input type="text" maxLength={30} value={draft.title} placeholder="Title of your mixtape" aria-label="Title of your mixtape" autoComplete="off" onChange={(e) => setDraft({ title: e.target.value })} />
            <Songs ids={draft.songs} songs={mixTracks.songs} now={now.id} playing={playing} down={mixTracks.state === 'down'} onPick={playSong} onMove={(a, b) => setDraft({ songs: moved(draft.songs, a, b) })} onRemove={(i) => offTape(draft.songs[i])} />
            <p>{songCount(mixSongs.length)}, {mins(secsOf(mixSongs))} of 120 min</p>
            <i className="full" style={{ '--full': secsOf(mixSongs) / MIX_SECS } as React.CSSProperties} />
            <button type="button" className="lnk" onClick={shut}>+ Add another song</button>
          </section>) } : undefined}
        add={phone || reply || mixing ? undefined : { making: draft.on, on: draft.songs.includes(open.id), room: mixTracks.state === 'ok' && fits(mixSongs, open) && draft.songs.length < MIX_SONGS, busy: mixTracks.state !== 'ok',
          put: () => { if (!getDraft().songs.includes(open.id)) setDraft({ on: true, songs: [...getDraft().songs, open.id] }); }, off: () => offTape(open.id), open: openMix }} playing={playing} sounding={sounding} wind={wind} onToggle={() => toggle(mixing && now ? now : open)} onSkip={skip} onShut={shut} onQuiet={() => { hold(); stop(); }} step={step} setStep={goStep} reply={reply} onSent={mixing ? () => { mixSent.current = true; } : answered} dirty={dirty} />}
      {asking && <Ask mix={mixing} onKeep={() => setAsking(false)} onThrow={throwAway} />}
      <audio ref={audio} crossOrigin="anonymous" preload="auto" onEnded={onEnded} />
    </>
  );
}

const line = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.1, strokeLinejoin: 'round', strokeLinecap: 'round', 'aria-hidden': true } as const;
const BOXES = <svg {...line}><path d="M3 9h18v10H3zM5.5 9V5.5h3V9M10.5 9V4.5h3V9M15.500 9V5.500h3V9" /></svg>;

let fx: AudioContext | undefined;
const bufs = new Map<string, Promise<AudioBuffer>>();
function load(c: AudioContext, url: string) {
  let b = bufs.get(url);
  if (!b) { bufs.set(url, b = fetch(url).then((r) => r.arrayBuffer()).then((d) => c.decodeAudioData(d))); b.catch(() => bufs.delete(url)); }
  return b;
}
/** Fetches and decodes both sounds ahead of the first tap. The context starts paused; the tap resumes it. */
export function primeSounds() {
  try { fx ??= new AudioContext(); void load(fx, insertSound); void load(fx, caseSound); } catch { /* no Web Audio */ }
}
/** An iPhone on silent plays songs but mutes Web Audio, unless the page says it's playing media. Only while the sounds
 *  last: left on 'playback', the microphone is refused. */
const session = (type: 'playback' | 'auto') => { const n = navigator as { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = type; };

/** Plays the insert sound `ms` after now and calls `done` when it ends; returns a cancel. With `click`, the plastic case clicks
 *  open first (0.1 s in). Call it inside the tap, so iPhones let the audio start. */
export function insertAfter(ms: number, done: () => void, click = false): () => void {
  const srcs: AudioBufferSourceNode[] = [];
  let off = false;
  const end = () => { if (!off) { off = true; session('auto'); done(); } };
  try {
    session('playback');
    fx ??= new AudioContext(); void fx.resume();
    const c = fx, t0 = c.currentTime;
    const at = (url: string, s: number, vol: number, ended?: () => void) => load(c, url).then((buf) => {
      if (off) return;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; g.gain.value = vol; src.connect(g).connect(c.destination);
      if (ended) src.onended = ended;
      src.start(Math.max(t0 + s, c.currentTime)); srcs.push(src);
    });
    if (click) at(caseSound, 0.1, 0.7).catch(() => { /* no click */ });
    at(insertSound, ms / 1000, 1, end).catch(() => setTimeout(end, ms));
  } catch { setTimeout(end, ms); }
  return () => { if (off) return; off = true; session('auto'); srcs.forEach((s) => s.stop()); };
}

export type Wind = 'ff' | 'rw' | null; // which way the tape is winding
const MIX_STEPS = ['Pick your songs', 'Record a message', 'Customize your tape', 'Name it & share'];
const M_STEPS = ['Pick a song you like', 'Record a message', 'Customize your tape', 'Write a note & send'];

// The ring round the key in focus is for people on a keyboard: opening a tape with a click focuses PLAY too, without the ring.
if (typeof document !== 'undefined') for (const [e, by] of [['keydown', 'keys'], ['pointerdown', 'pointer']]) addEventListener(e, () => { document.documentElement.dataset.by = by; }, true);

/** The cassette player (deck3d/, seen straight on): the song on its ticker; the light behind a key's icon is on while the key is down.
 *  `children` go over the deck's window (the phone's cassette). */
const light = (d: string) => <svg viewBox="-14 -14 28 28" aria-hidden="true"><path d={d} /></svg>;
const LIGHT = { play: light('M-4.6-5.4 4.6 0-4.6 5.4Z'), rw: light('M-.4-5.4-9.6 0-.4 5.4ZM9.6-5.4.4 0 9.6 5.4Z'), ff: light('M.4-5.4 9.6 0 .4 5.4ZM-9.6-5.4-.4 0-9.6 5.4Z'), stop: light('M-5-5H5V5H-5Z'), rec: light('M-5.8 0a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0-11.6 0') };
/** Step 2: the deck records. REC records, STOP stops, PLAY plays the message back; the display says what's happening. */
type Rec2 = { phase: 'ready' | 'rec' | 'done'; secs: number; level: number; take: number; heard: number; listening: boolean; onRec: () => void; onStop: () => void; onPlay: () => void };
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** The display's line. Text too long for it runs past like a ticker: a short hold, then it scrolls left and comes round again. */
function Ticker({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [secs, setSecs] = useState(0); // 0: it fits, no scrolling
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => {
      const one = el.querySelector<HTMLElement>('.track > span')!, cs = getComputedStyle(one);
      const w = one.scrollWidth - (parseFloat(cs.paddingRight) || 0), fs = parseFloat(cs.fontSize) || 10;
      setSecs(w > el.clientWidth + 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.max(4, (w + fs * 2) / (fs * 3.2)) : 0);
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    void document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [text]);
  return (
    <span ref={box} className={`tick${secs ? ' on' : ''}`} style={secs ? ({ '--secs': `${secs}s` } as React.CSSProperties) : undefined}>
      <span className="track"><span>{text}</span>{secs > 0 && <span aria-hidden="true">{text}</span>}</span>
    </span>
  );
}
function lcd2(r: Rec2) {
  if (r.phase === 'rec') return <><span className="r"><span className="blink">●</span> REC</span><span>{clock(r.secs)}</span>
    <span className="vu">{'▮'.repeat(Math.round(r.level * 10))}<i>{'▮'.repeat(10 - Math.round(r.level * 10))}</i></span><span className="end">/ {clock(MAX)}</span></>;
  if (r.phase === 'done') return r.listening ? <><span>▶ MESSAGE {clock(r.heard)}</span><span className="end">/ {clock(r.take)}</span></>
    : <><span>MESSAGE {clock(r.take)}</span><span className="end">PRESS PLAY TO LISTEN</span></>;
  return <><span>● READY</span><span>PRESS REC &amp; SAY HI</span><span className="end">MAX {clock(MAX).slice(1)}</span></>;
}
/** The deck. `say` replaces the song on the display; `recTip` is what a tap on the (idle) REC key says. */
export function TapeDeck({ t, playing, wind, onToggle, onSkip, first, rec2, say, songs, recTip = 'Record your message on the next step', className = '', children }: { t: Track; playing: boolean; wind: Wind; onToggle: () => void; onSkip: (dir: 'ff' | 'rw') => void; first: React.Ref<HTMLButtonElement>; rec2?: Rec2; say?: string; songs?: boolean; recTip?: string; className?: string; children?: React.ReactNode }) {
  // REC comes later in the flow: a tap only says so (and no longer falls through to the backdrop, which closed the song).
  const [rec, setRec] = useState(false);
  const recTimer = useRef(0);
  useEffect(() => () => clearTimeout(recTimer.current), []);
  const sayRec = () => { setRec(true); clearTimeout(recTimer.current); recTimer.current = window.setTimeout(() => setRec(false), 2500); };
  return (
    <div className={`deck ${className}`}>
      <img className="body" src={deckImg} alt="" draggable={false} />
      {children}
      <p className={`lcd${rec2 ? ' two' : ''}`} aria-live={rec2 ? 'off' : undefined}>{rec2 ? lcd2(rec2) : <Ticker text={say ?? `${t.title} – ${t.artist}`} />}</p>
      {rec2 ? (<>
        <button type="button" className="key play" aria-label="Play your message" aria-pressed={rec2.listening} aria-disabled={rec2.phase !== 'done'} onClick={rec2.onPlay}>{LIGHT.play}</button>
        <button type="button" className="key rw" aria-label="Back 15 seconds" aria-disabled="true">{LIGHT.rw}</button>
        <button type="button" className="key ff" aria-label="Skip ahead 15 seconds" aria-disabled="true">{LIGHT.ff}</button>
        <button type="button" className="key stop" aria-label="Stop" onClick={rec2.onStop}>{LIGHT.stop}</button>
        <button ref={first} type="button" className={`key rec on${rec2.phase === 'ready' ? ' glow' : ''}`} aria-label="Record your message" aria-pressed={rec2.phase === 'rec'} onClick={rec2.onRec}>{LIGHT.rec}</button>
        {rec2.phase === 'ready' && <span className="rec-tip">Press REC and say hi</span>}
      </>) : (<>
      <button ref={first} type="button" className="key play" aria-label="Play" aria-pressed={playing} onClick={() => !playing && onToggle()}>{LIGHT.play}</button>
      <button type="button" className="key rw" aria-label={songs ? 'Previous song' : 'Back 15 seconds'} aria-pressed={wind === 'rw'} onClick={() => onSkip('rw')}>{LIGHT.rw}</button>
      <button type="button" className="key ff" aria-label={songs ? 'Next song' : 'Skip ahead 15 seconds'} aria-pressed={wind === 'ff'} onClick={() => onSkip('ff')}>{LIGHT.ff}</button>
      <button type="button" className="key stop" aria-label="Stop" onClick={() => playing && onToggle()}>{LIGHT.stop}</button>
      <button type="button" className="key rec" aria-label="Record" aria-disabled="true" aria-describedby={rec ? 'rec-tip' : undefined} onClick={sayRec}>{LIGHT.rec}</button>
      {rec && <span id="rec-tip" className="rec-tip" role="status">{recTip}</span>}
      </>)}
    </div>
  );
}

/** Closing would lose a message or a design: ask first. The browser's own dialog, so focus stays in it and Escape keeps the tape. */
function Ask({ onKeep, onThrow, mix }: { mix: boolean; onKeep: () => void; onThrow: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="ask" aria-labelledby="ask-h" onCancel={(e) => { e.preventDefault(); onKeep(); }}>
      <h2 id="ask-h">{mix ? 'Close your mixtape?' : 'Throw this tape away?'}</h2>
      <p>Your message and your design will be gone.{mix && ' Your songs stay on the tape.'}</p>
      <div><button type="button" className="btn solid" autoFocus onClick={onKeep}>Keep working on it</button><button type="button" className="lnk" onClick={onThrow}>{mix ? 'Close it' : 'Throw it away'}</button></div>
    </dialog>
  );
}

type InMix = MixOut & { now: Track; secs: number; panel: React.ReactNode };
type Add = { making: boolean; on: boolean; room: boolean; busy: boolean; put: () => void; off: () => void; open: () => void };
function Opened({ trouble, t, shot, hue, mix, add, playing, sounding, wind, onToggle, onSkip, onShut, onQuiet, step, setStep, reply, onSent, dirty }: { trouble: 'slow' | 'failed' | null; mix?: InMix; add?: Add; shot: Shot | null; step: number; setStep: (n: number) => void; reply: Reply | null; onSent: () => void; dirty: React.RefObject<boolean>; t: Track; hue?: number; playing: boolean; sounding: boolean; wind: Wind; onToggle: () => void; onSkip: (dir: 'ff' | 'rw') => void; onShut: () => void; onQuiet: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  // Step 1 listens to the song; step 2 records a message on the deck (the song stops, so the microphone doesn't hear it).
  const [take, setTake] = useState<VoiceTake | null>(null);
  const r = useRecorder(setTake);
  const live = useRef(r); live.current = r;
  const ear = useRef<HTMLAudioElement>(null);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState(0);
  const src = useMemo(() => (take ? URL.createObjectURL(take.blob) : ''), [take]);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  const box = useRef<HTMLDivElement>(null);
  // In 3D (flight3d.ts) the case and the cassette here only show once theirs have landed exactly on them.
  const lift = useRef<HTMLDivElement>(null), [by3d] = useState(!!shot), [flying, setFlying] = useState(by3d);
  useLayoutEffect(() => {
    const el = lift.current; if (!shot || !el) { setFlying(false); return; }
    const own = caseLook(t.i, t.title);
    try { return shot.flight.fly(shot.from, { box: el.querySelector('.box')!, img: el.querySelector('.box img')!, cass: el.querySelector('.cass')!, card: own.card, hue: own.h }, () => setFlying(false)); } catch { setFlying(false); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Phones: every step starts at its top. Leaving a step (also with the browser's Back) ends a recording or listening back.
  useEffect(() => { box.current?.scrollTo(0, 0); first.current?.focus(); return () => { live.current.stop(); ear.current?.pause(); }; }, [step]);
  const record = () => { if (r.recording) return; ear.current?.pause(); setTake(null); void r.start(); };
  const listen = () => { const a = ear.current; if (!a || !take) return; if (a.paused) void a.play(); else a.pause(); };
  const rec2: Rec2 | undefined = step === 2 ? {
    phase: r.recording ? 'rec' : take ? 'done' : 'ready', secs: r.secs, level: r.level, take: take?.secs ?? 0, heard, listening,
    onRec: record, onStop: () => (r.recording ? r.stop() : ear.current?.pause()), onPlay: () => { if (take && !listening) listen(); },
  } : undefined;
  const m = t.secs ? `${Math.floor(t.secs / 60)}:${String(t.secs % 60).padStart(2, '0')}` : '';
  const pal = useCoverPalette(t.art), l = lookOf(t), phone = usePhone();
  // Steps 3 and 4 and the link take the deck's place; past step 2 a stray click outside doesn't throw the tape away (the X still does).
  const later = step > 2;
  const fin = useFinish(t, l.label ?? labelFor(pal), pal, take, step, setStep, onShut, hue, reply, onSent, mix);
  dirty.current = step < 5 && (!!take || r.recording || fin.touched);
  const shut = later ? undefined : onShut;
  const reels = rec2 ? `reels${r.recording || listening ? ' on' : ''}` : `reels${sounding ? ' on' : ''}${wind ? ` ${wind}` : ''}`;
  const deck = { t: mix?.now ?? t, playing, wind, onToggle, onSkip, first, rec2, songs: !!mix, say: trouble === 'slow' ? 'LOADING…' : trouble ? 'THIS SONG WON’T LOAD. PRESS PLAY TO TRY AGAIN, OR PICK ANOTHER' : mix && `${mix.ids.indexOf(mix.now.id) + 1}/${mix.ids.length} ${mix.now.title} – ${mix.now.artist}` };
  const toSend = () => { onQuiet(); setStep(2); };
  const send = later ? fin.button
    : !rec2 && mix ? <button type="button" className="btn solid send under-case" onClick={mix.ids.length > 1 ? toSend : onShut}>{mix.ids.length > 1 ? 'Finish my mixtape →' : 'Add another song'}</button>
    : !rec2 && add?.on ? <button type="button" className="btn solid send under-case" onClick={onShut}>✓ Added. Pick another</button>
    : !rec2 && add?.making ? <button type="button" className="btn solid send under-case" disabled={!add.room} onClick={add.put}>{add.room || add.busy ? 'Add to my mixtape' : 'Doesn’t fit: tape full'}</button>
    : !rec2 ? <button type="button" className="btn solid send under-case" onClick={toSend}>Send this song to{reply && reply.to.length < 9 ? ` ${reply.to}` : '…'}</button>
    : rec2.phase === 'rec' ? <button type="button" className="btn solid send under-case stop" onClick={r.stop}><i className="sq" aria-hidden="true" />Stop recording · {clock(r.secs).slice(1)}</button>
    : rec2.phase === 'done' ? <button type="button" className="btn solid send under-case" onClick={() => setStep(3)}>Customize your tape →</button>
    : <button type="button" className="btn solid send under-case" onClick={record}><i className="rd" aria-hidden="true" />Record a message</button>;
  const links = later ? fin.links : !rec2 ? add && (
    <div className="rec-links">
      {add.on ? <><button type="button" className="lnk" onClick={add.open}>Open my mixtape</button> · <button type="button" className="lnk" onClick={add.off}>Take it off</button></>
        : add.making ? <button type="button" className="lnk" onClick={toSend}>Send only this song to a friend</button>
        : <button type="button" className="lnk" onClick={add.put}>Or start a mixtape with it</button>}
    </div>
  ) : (
    <div className="rec-links">
      {rec2.phase === 'ready' && <>
        <button type="button" className="lnk" onClick={() => { setTake(null); setStep(3); }}>Skip, no message</button>
        <small>By pressing REC you agree your message is kept with the tape for 60 days. We’ll ask to use your microphone. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></small>
      </>}
      {rec2.phase === 'rec' && <span className="dim">Stops by itself at {clock(MAX).slice(1)}</span>}
      {rec2.phase === 'done' && <><button type="button" className="lnk" onClick={listen}>{listening ? '❚❚ Pause' : '▶ Listen back'}</button> · <button type="button" className="lnk" onClick={record}>↺ Record again</button></>}
      {r.err && <span className="err" role="alert">{r.err === 'silent' ? 'We didn’t hear anything. Check your microphone isn’t muted, then press REC again.' : r.err}</span>}
      {src && <audio ref={ear} src={src} onPlay={() => setListening(true)} onPause={() => setListening(false)} onEnded={() => { setListening(false); setHeard(0); }} onTimeUpdate={(e) => setHeard(e.currentTarget.currentTime)} />}
    </div>
  );
  const note = rec2?.phase === 'done' && <p className="msg-label" aria-hidden="true">+ a message for you</p>;
  // A done step can be clicked to go back to it, even from the link (sending again makes a new link).
  const back = setStep;
  const now = step - 1; // the steps done get a tick, the line is yellow up to this one (5, the link: all four done)
  const steps = (
    <ol className="m-steps" aria-label="Making a tape" style={{ '--at': now } as React.CSSProperties}>
      {(mix ? MIX_STEPS : M_STEPS).map((name, i) => <li key={name} className={i < now ? 'done' : undefined} aria-current={i === now ? 'step' : undefined}>
        {i < now ? <button type="button" className="back-to" onClick={() => back(i + 1)} aria-label={`Back to: ${name}`}><b>✓</b>{name}</button> : <><b>{i < now ? '✓' : i + 1}</b>{name}</>}
      </li>)}
    </ol>
  );
  const sub = mix ? <span className="sub">{songCount(mix.ids.length)} · {mins(mix.secs)} of 120 min · Music from Audius</span> : (
    <span className="sub">
      <a href={t.url} target="_blank" rel="noopener">View on Audius</a> · {m} · {t.genre}
      {t.mood ? ` · ${EMOJI[t.mood] || ''} ${t.mood}` : ''}
    </span>
  );
  // Phone: the deck edge to edge at the top (the cassette comes up into it from the bottom), then on black: the four steps, send, close.
  if (phone) return (
    <div ref={box} className={`overlay m-open m-deck${later ? ' later' : ''}`} role="dialog" aria-modal="true" aria-label={t.title}>
      <button type="button" className="backdrop" aria-label="Put the tape back" onClick={shut} tabIndex={later ? -1 : undefined} />
      {later ? <div className="fin">{fin.panel}</div> : (
      <TapeDeck {...deck} className={reels}>
        <div className="slot"><Cassette shell={l.sh} colours={pal} art={t.art} words={l.tape} decor={l.decor} label={l.label ?? labelFor(pal)} hue={hue} solo photo />{note}</div>
        <span className="dshade" aria-hidden="true" />
      </TapeDeck>)}
      <div className="m-foot">
        {steps}
        {send}
        {links}
        <button type="button" className="close mx" onClick={onShut} aria-label="Close"><img src={xIcon} alt="" /></button>
        {sub}
      </div>
    </div>
  );
  // Desktop: the case beside the deck; the cassette leaves the case for the deck's window.
  // Sizes in deck units: case 166 wide, 34 gap, deck 340 x 340, then the steps and the Audius line under the deck (66 units + 42 px, pile.css).
  // As big as fits.
  const k = Math.max(0.6, Math.min(1.6, (innerHeight - 176) / 406, (innerWidth - (mix ? 600 : 64)) / 540)).toFixed(2);
  return (
    <div className={`overlay${by3d ? ' by3d' : ''}${flying ? ' flying' : ''}`} role="dialog" aria-modal="true" aria-label={t.title}>
      <button type="button" className="backdrop" aria-label="Put the tape back" onClick={shut} tabIndex={later ? -1 : undefined} />
      <div className={`stage deckview ${reels}${later ? ' later' : ''}${mix && step === 1 ? ' mixing' : ''}`} style={{ '--k': k } as React.CSSProperties}>
        <div className="lift" ref={lift}>
          {!later && <TapeDeck {...deck} />}
          <Case t={mix ? { ...t, title: mix.title || 'My mixtape', artist: mix.nick || 'me' } : t} out />
          {!later && <span className="dshade" aria-hidden="true" />}
          {note}
        </div>
        {later && <div className="fin">{fin.panel}</div>}
        {step === 1 && mix?.panel}
        <button type="button" className="close" onClick={onShut} aria-label="Close"><img src={xIcon} alt="" /></button>
        {send}
        {links}
        <div className="info">{steps}{sub}</div>
      </div>
    </div>
  );
}
