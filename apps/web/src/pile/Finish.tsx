import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CLEAR, NOTE_MAX, PLAIN, type DecorItem, type ShellColors, type Style } from '@mixedtape/shared';
import { copyText } from '../copy';
import { myNick, useMe } from '../account';
import { getDraft, sentDraft, setDraft, songCount } from './mix';
import { rememberTape, sentTapes } from '../sentTapes';
import type { Track } from './audius';
import { Cassette, photoHue } from './Case';
import { Deck } from '../tape/Deck';
import { CaseBack, Songs } from './Songs';
import { toBase64, type VoiceTake } from '../tape/Voice';
import type { Mix } from '../home/data';

/** The tape being answered, with its names already swapped. */
export type Reply = { id: string; to: string; from: string };

/** A mixtape on its way out: its songs, title and nickname. */
export type MixOut = { ids: string[]; songs: Track[]; title: string; nick: string };

/** A mixtape's cassette as its maker dressed it. */
export const Dressed = ({ m, art, pal }: { m: Mix; art?: string; pal?: ShellColors }) =>
  <Cassette shell={m.shell} art={art} colours={pal} hue={m.hue ?? undefined} clear={m.clear} sticker={m.sticker} dress={m.style} by={m.by} words={m.title} decor={m.decor} label={m.label} solo photo />;

/** Steps 3 (customize) and 4 (note & send), then the link, in the opened song's dark view.
 *  `on`: someone's public mixtape sent on to a friend, as it is (no step 3).
 *  `panel` takes the deck's place; `button` and `links` go under the case (desktop) or under the steps (phone). */
export function useFinish(t: Track, label: string, pal: ShellColors | undefined, take: VoiceTake | null, step: number, go: (n: number) => void, onDone: () => void, base?: number, reply?: Reply | null, onSent?: () => void, mix?: MixOut, on?: Mix) {
  // A mixtape opens the way it was left: its look and its note are saved with it as they change.
  const [was] = useState(() => (mix ? getDraft() : undefined)), mine = was?.look;
  const [own, setD] = useState({ words: '', note: was?.note ?? '', decor: (mine?.decor ?? []) as DecorItem[], fromName: null as string | null, toName: (was?.toName ?? null) as string | null, ageConfirmed: false });
  // Until they're typed: answering a tape swaps its names; else "From" is the name used last time in this browser.
  const d = { ...own, fromName: own.fromName ?? reply?.from ?? sentTapes().find((s) => !s.title)?.from ?? (on || !/\s/.test(myNick()) ? myNick() : ''), toName: own.toName ?? reply?.to ?? '' };
  const phone = matchMedia('(max-width:600px)').matches;
  const [hue, setHue] = useState<number | null>(mine?.hue ?? null); // null: the cover's colour, until the slider moves
  const [clear, setClear] = useState(mine?.clear ?? CLEAR); // how see-through the plastic is
  const [sticker, setSticker] = useState(mine?.sticker ?? true); // the printed label
  const [style, setStyle] = useState<Style | null>(mine?.style ?? null); // label design, handwriting, drawing, paper; null: the classic one
  const [look, setLook] = useState<string>(); // the one-click look it was last given
  const given = useRef<DecorItem[] | null>(null); // and that look's stickers: the next look may swap them, never the sender's own
  const [open, setOpen] = useState(was?.open ?? false); // a mixtape everyone can find on the home page
  const [id, setId] = useState('');
  const [copied, setCopied] = useState(false);
  const [refused, setRefused] = useState(false); // the browser wouldn't copy
  const box = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const link = `${location.origin}/t/${id}`;
  const now = JSON.stringify({ look: { hue, clear, sticker, style, decor: d.decor }, toName: d.toName, note: d.note, open }), last = useRef(now);
  const me = useMe();
  useEffect(() => { if (mix && !id && now !== last.current) { last.current = now; setDraft(JSON.parse(now)); } }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  const [msg, setMsg] = useState<string | null>(null); // null: the ready-made message, until it's edited
  const text = msg ?? (mix ? `${d.toName && !open ? `Hey ${d.toName}, ` : ''}I made a mixtape: “${mix.title}”. Listen to it here: ${link}` : `Hey ${d.toName}, I’m sending you this tape. Check it out: ${link}`);
  const withLink = text.includes(link) ? text : `${text.trim()} ${link}`; // the link always goes along
  const set = (k: 'words' | 'note' | 'fromName' | 'toName') => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });

  async function send(e: FormEvent) {
    e.preventDefault();
    // No browser pop-up for a missing field: the red outline shows it, and the first one gets the cursor.
    const f = e.currentTarget as HTMLFormElement;
    if (!f.checkValidity()) { f.classList.add('tried'); (f.querySelector(':invalid') as HTMLElement | null)?.focus(); return; }
    setBusy(true); setErr('');
    const look = { sleeve: 'kraft', shell: 'cover', decor: d.decor, label: label || 'white', hue: hue ?? base ?? photoHue(t.art), clear, sticker, style: style ?? undefined, ageConfirmed: d.ageConfirmed, voice: take && !(mix && open) ? { data: await toBase64(take.blob), secs: take.secs } : undefined };
    const r = await fetch(on ? `/api/mixtapes/${on.id}/send` : mix ? '/api/mixtapes' : '/api/tapes', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(on ? { fromName: d.fromName, toName: d.toName, note: d.note, ageConfirmed: d.ageConfirmed, voice: look.voice } : mix ? { ...look, tracks: mix.ids, words: mix.title, fromName: mix.nick, public: open, toName: open ? '' : d.toName, note: open ? '' : d.note } : { ...look, ...d, trackId: t.id, replyTo: reply?.id }) }).catch(() => null);
    const body = await r?.json().catch(() => null);
    setBusy(false);
    if (r?.ok && body?.id) {
      setD(d); // the names stay on the page once the reply is over
      rememberTape(mix ? { id: body.id, to: open ? '' : d.toName, from: mix.nick, at: Date.now(), title: mix.title, key: body.key } : on ? { id: body.id, to: d.toName, from: d.fromName, at: Date.now(), title: on.title, key: body.key } : { id: body.id, to: d.toName, from: d.fromName, at: Date.now(), key: body.key });
      if (mix) sentDraft();
      setId(body.id); setMsg(null); setCopied(false); setRefused(false); onSent?.(); go(5); return;
    }
    setErr(r?.status === 429 ? 'You’ve made a lot of tapes. Try again in an hour.' : body?.error || 'Couldn’t save your tape. Check your connection and try again.');
  }
  const copy = async () => { const ok = await copyText(withLink); setCopied(ok); setRefused(!ok); if (!ok) box.current?.select(); };
  // The phone's own share sheet (messaging apps); a browser without one copies the link instead.
  const share = () => (navigator.share ? navigator.share({ text: withLink }).then(() => setCopied(true), () => {}) : copy());

  const name = mix ? mix.title || 'My mixtape' : d.words || t.title;
  const first = { maxLength: 30, pattern: '[^\\s]+', title: 'First name only, no last name', required: true, autoComplete: 'off' };
  const panel = step === 3 ? (
    <Deck shell="cover" art={t.art} colours={pal} hue={hue ?? base ?? photoHue(t.art)} onHue={setHue} clear={clear} onClear={setClear} sticker={sticker} onSticker={setSticker} dress={style} by={mix?.nick} words={name}
      rich={phone ? undefined : { style: style ?? PLAIN, onStyle: setStyle, look,
        onLook: (l) => { setLook(l.name); setHue(l.hue); setClear(l.clear); setSticker(true); setStyle({ ...(style ?? PLAIN), ...l.style }); if (!d.decor.length || d.decor === given.current) { given.current = l.decor; setD({ ...d, decor: l.decor }); } },
        back: mix && <CaseBack look={style ?? PLAIN} title={name} sub={mix.nick ? `by ${mix.nick}` : songCount(mix.ids.length)}><Songs ids={mix.ids} songs={mix.songs} playing={false} /></CaseBack> }} photo labelColour={label} decor={d.decor} onChange={(decor) => setD({ ...d, decor })} />
  ) : step === 4 && mix ? (
    <form id="tape-form" className="note-form" onSubmit={send} autoComplete="off" noValidate>
      <div className="row">
        <label className="f">Title of your mixtape<input name="words" type="text" maxLength={30} required pattern=".*\S.*" autoComplete="off" value={mix.title} onChange={(e) => setDraft({ title: e.target.value })} /></label>
        <label className="f">Your nickname<input name="nick" type="text" maxLength={30} required pattern=".*\S.*" autoComplete="off" value={mix.nick} onChange={(e) => setDraft({ nick: e.target.value })} /></label>
      </div>
      <fieldset className="who"><legend className="f">Who can hear it?</legend>
        <label><input type="radio" name="who" checked={!open} onChange={() => setOpen(false)} /><span><b>Anyone with the link</b>You choose who gets it.</span></label>
        <label><input type="radio" name="who" checked={open} onChange={() => setOpen(true)} /><span><b>Everyone</b>It also goes in the Mixtapes box on our home page.</span></label>
      </fieldset>
      {open ? <p className="fine">Everyone will see the title, your nickname, the songs and the cassette.{take ? ' Your voice message stays off: it’s only for tapes you send yourself.' : ''} You can take it off the home page later.</p>
        : <div className="row for">
          <label className="f">For someone? (optional)<input name="toName" {...first} required={false} placeholder="Their first name" value={d.toName} onChange={set('toName')} /></label>
          <label className="f">A note (optional)<textarea name="note" rows={2} maxLength={NOTE_MAX} value={d.note} onChange={set('note')} /></label>
        </div>}
      <label className="check"><input type="checkbox" required checked={d.ageConfirmed} onChange={(e) => setD({ ...d, ageConfirmed: e.target.checked })} /> I’m 16 or older.</label>
      <p className="fine">Once you get the link, your mixtape can’t be changed anymore. You can still make a copy and change that. We keep what you see here so the link works. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></p>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  ) : step === 4 ? (
    <form id="tape-form" className="note-form" onSubmit={send} autoComplete="off" noValidate>
      {on ? <p className="made">“{on.title}”, a mixtape by {on.by}. {songCount(on.tracks.length)}.</p> : <label className="f">Name your tape<input name="words" type="text" maxLength={30} autoComplete="off" placeholder={t.title.slice(0, 30)} value={d.words} onChange={set('words')} /></label>}
      <div className="row">
        <label className="f">From<input name="fromName" {...first} {...(on && { maxLength: 30, pattern: '.*\\S.*', title: undefined })} placeholder={on ? 'Your nickname' : 'Your first name'} value={d.fromName} onChange={set('fromName')} /></label>
        <label className="f">To<input name="toName" {...first} placeholder={on ? 'Their nickname' : 'Their first name'} value={d.toName} onChange={set('toName')} /></label>
      </div>
      <label className="f">Write something (optional)<textarea name="note" rows={3} maxLength={NOTE_MAX} value={d.note} onChange={set('note')} placeholder={`Hi ${d.toName || 'there'},`} /><span className="count">{d.note.length} / {NOTE_MAX}</span></label>
      <label className="check"><input type="checkbox" required checked={d.ageConfirmed} onChange={(e) => setD({ ...d, ageConfirmed: e.target.checked })} /> I’m 16 or older.</label>
      <p className="fine">We keep {on ? 'the tape' : 'the song, your cassette'}, your note{take ? ', your voice message' : ''} and the two names so the link works. No account needed. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></p>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  ) : (
    <div className="ready">
      <div className="done-cass">{on ? <Dressed m={on} art={t.art} pal={pal} /> : <Cassette shell="cover" art={t.art} colours={pal} hue={hue ?? base} clear={clear} sticker={sticker} dress={style} by={mix?.nick} words={name} decor={d.decor} label={label} solo photo />}</div>
      <h2>{mix ? `“${mix.title}” is ready` : `Your tape for ${d.toName} is ready`}</h2>
      {mix && <p className="made">{songCount(mix.ids.length)} by {mix.nick}{open ? '. It’s in the Mixtapes box on the home page too.' : ''}</p>}
      <div className="link-row">
        <textarea ref={box} className="link-in msg-in" rows={4} value={text} aria-label="Message with the link to your tape" onChange={(e) => setMsg(e.target.value)} />
        <button type="button" className="ico" onClick={copy} aria-label="Copy message" title="Copy message">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
        </button>
        <button type="button" className="ico" onClick={share} aria-label="Share link" title="Share">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
        </button>
      </div>
    </div>
  );
  const button = step === 3 ? <button type="button" className="btn solid send under-case" onClick={() => go(4)}>{mix ? 'Name it →' : 'Write a note →'}</button>
    : step === 4 ? <button type="submit" form="tape-form" className="btn solid send under-case" disabled={busy}>{busy ? 'Wrapping…' : 'Get the link →'}</button>
    : copied ? <button type="button" className="btn solid send under-case" onClick={onDone}>{mix ? 'Make another one' : 'Send another one'}</button>
    : <button type="button" className="btn solid send under-case" onClick={phone ? share : copy}>{phone ? 'Send it' : 'Copy message'}</button>;
  const links = (
    <div className="rec-links">
      {step < 5 ? <button type="button" className="lnk" onClick={() => go(on && step === 4 ? 2 : step - 1)}>← Back</button>
        : <>
          {refused ? <span className="err" role="alert">Your browser blocked copying. The message is selected: copy it from there.</span>
            : copied ? <span role="status">{phone ? 'Done!' : 'Copied! Paste it in your favorite messaging app.'}{(!mix || (d.toName && !open)) && ` ${d.toName} is going to love it.`}</span>
            : <span className="dim">Anyone with the link can play the tape.</span>}
          <span className="more">Send with <a className="lnk" href={`https://wa.me/?text=${encodeURIComponent(withLink)}`} target="_blank" rel="noopener">WhatsApp</a> or <a className="lnk" href={`mailto:?subject=${encodeURIComponent(mix ? mix.title : `A tape for ${d.toName}`)}&body=${encodeURIComponent(withLink)}`}>email</a></span>
          <span className="more">{me ? <>{mix ? 'Find it again in ' : `See when ${d.toName} plays it in `}<a className="lnk" href="/tapes">Your tapes</a></> : <>Want to know when {d.toName} plays it? <a className="lnk" href="/signup">Create a free account</a></>}</span>
        </>}
    </div>
  );
  const touched = !mix && !!(d.words || d.note || d.decor.length || hue !== null || clear !== CLEAR || !sticker || style); // something to lose
  return { panel, button, links, touched };
}
