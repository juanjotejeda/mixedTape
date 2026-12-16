import { useEffect, useRef, useState, type ReactNode } from 'react';

export type VoiceTake = { blob: Blob; secs: number };
export const MAX = 60;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The microphone side of recording, shared by the deck (step 2) and the make page: start, level, time, the take or what went wrong. */
export function useRecorder(onTake: (t: VoiceTake) => void) {
  const [secs, setSecs] = useState(0);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [err, setErr] = useState('');
  const [level, setLevel] = useState(0); // 0–1, how loud the microphone is right now
  const [mic, setMic] = useState(''); // the microphone's name, so a wrong one is easy to spot
  // The browser's default microphone can be the wrong one (a Mac may default to a nearby iPhone): let the sender pick, and remember it.
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [micId, setMicId] = useState(() => localStorage.getItem('mic') ?? '');
  const listMics = () => navigator.mediaDevices?.enumerateDevices().then((all) => setMics(all.filter((d) => d.kind === 'audioinput' && d.label && d.deviceId !== 'default' && d.deviceId !== 'communications')), () => {});
  useEffect(() => { void listMics(); }, []);
  const pick = (id: string) => { setMicId(id); localStorage.setItem('mic', id); };
  useEffect(() => () => { rec?.stream.getTracks().forEach((t) => t.stop()); }, [rec]);
  async function start() {
    setErr('');
    let stream: MediaStream;
    const ask = (id?: string) => navigator.mediaDevices.getUserMedia({ audio: id ? { deviceId: { exact: id } } : true });
    try {
      // The microphone picked in the menu, and no other. If it's gone (unplugged), fall back to the browser's choice.
      stream = micId ? await ask(micId).catch(() => { pick(''); return ask(); }) : await ask();
    } catch { setErr('The browser didn’t let us use the microphone. Allow it in the address bar and try again.'); return; }
    // A Mac can hand over a nearby iPhone's microphone as the default. Unless the sender picked it, use the computer's own instead.
    if (!micId && /iphone|ipad/i.test(stream.getAudioTracks()[0]?.label ?? '')) {
      const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.label && !/iphone|ipad/i.test(d.label) && d.deviceId !== 'default' && d.deviceId !== 'communications');
      const own = all.find((d) => /built-in|macbook|internal/i.test(d.label)) ?? all[0]; // the computer's own mic first, not a virtual one
      if (own) {
        stream.getTracks().forEach((t) => t.stop());
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: own.deviceId } } }); pick(own.deviceId); }
        catch { setErr('The browser didn’t let us use the microphone. Allow it in the address bar and try again.'); return; }
      }
    }
    setMic(stream.getAudioTracks()[0]?.label ?? '');
    void listMics(); // names are only readable once the browser allowed the microphone
    // Listen along while recording: the meter moves with your voice, and a take with no sound at all is caught.
    const ac = new AudioContext();
    const an = ac.createAnalyser(); an.fftSize = 1024;
    ac.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    let loudest = 0;
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 48000 });
    const chunks: Blob[] = [];
    const t0 = performance.now();
    const tick = setInterval(() => {
      const s = (performance.now() - t0) / 1000;
      setSecs(s);
      an.getFloatTimeDomainData(buf);
      let sum = 0; for (const v of buf) sum += v * v;
      const rms = Math.sqrt(sum / buf.length);
      loudest = Math.max(loudest, rms);
      setLevel(Math.min(1, rms * 8));
      if (s >= MAX) r.stop(); // the timer ends the take at 1:00
    }, 100);
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => {
      clearInterval(tick);
      stream.getTracks().forEach((t) => t.stop());
      void ac.close();
      setLevel(0);
      const s = Math.min(MAX, (performance.now() - t0) / 1000);
      setRec(null);
      if (loudest < 0.004) setErr('silent');
      else if (s >= 1) onTake({ blob: new Blob(chunks, { type: r.mimeType }), secs: s });
      else setErr('That was too short. Hold on a little longer.');
    };
    r.start(250);
    setSecs(0);
    setRec(r);
  }

  return { start, stop: () => rec?.stop(), recording: !!rec, secs, level, err, setErr, mic, mics, micId, pick };
}

/** Record up to a minute from the microphone, listen back, record again or remove. */
export function VoiceRecorder({ take, onTake, skip }: { take: VoiceTake | null; onTake: (t: VoiceTake | null) => void; skip?: ReactNode }) {
  const [agree, setAgree] = useState(false);
  const { start, stop, recording: rec, secs, level, err, mic, mics, micId, pick } = useRecorder(onTake);
  const url = useRef('');
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = take ? URL.createObjectURL(take.blob) : '';
    setSrc(url.current);
  }, [take]);

  return (
    <div className="voice-rec">
      {!take && !rec && (
        <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          I agree that my voice message is kept with the tape and deleted after 60 days. Check the box to continue.</label>
      )}
      {!rec && mics.length > 1 && (
        <label className="f mic-pick">Pick your microphone (don’t forget to accept if the pop-up comes up)
          <select value={mics.some((d) => d.deviceId === micId) ? micId : ''} onChange={(e) => pick(e.target.value)}>
            <option value="">Browser’s choice</option>
            {mics.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
          </select>
        </label>
      )}
      {rec ? (
        <div className="rec-on">
          <button type="button" className="btn solid" onClick={stop}>OK, I am done</button>
          <span className="rec-time" aria-live="off"><i className="rec-dot" />{mmss(secs)} / {mmss(MAX)}</span>
          <span className="vu" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} className={i < Math.round(level * 14) ? 'lit' : ''} />)}</span>
          <span className="rec-bar"><i style={{ width: `${(secs / MAX) * 100}%` }} /></span>
          {mic && <span className="hint">🎙 {mic}</span>}
        </div>
      ) : take ? (
        <div className="rec-done">
          <ListenBack src={src} secs={take.secs} />
          <span className="hint">{mmss(take.secs)} · plays at the start of the tape, before the song</span>
          <div className="row-btns">
            <button type="button" className="btn ghost" onClick={() => { onTake(null); void start(); }}>● Record again</button>
            <button type="button" className="btn ghost" onClick={() => onTake(null)}>Remove</button>
          </div>
        </div>
      ) : (
        <>
          <div className="row-btns">
            <button type="button" className="btn ghost rec-start" disabled={!agree} onClick={start}>● Record</button>
            {skip && <><span className="or">or</span>{skip}</>}
            <span className="mic-tip">When you press Record, your browser asks to use your microphone. Choose “Allow” to record.</span>
          </div>
        </>
      )}
      {err === 'silent' ? (
        <div className="err" role="alert">
          <b>Hmm, we didn’t hear a thing.</b> {mic ? <>Your browser used “{mic}”. </> : null}Try this, then record again:
          <ul>
            <li>{mics.length > 1 ? 'Pick another microphone in the list above.' : 'Click the microphone icon in the address bar and pick the right microphone.'}</li>
            <li>On a Mac: System Settings → Privacy &amp; Security → Microphone, and switch your browser on.</li>
            <li>Check the microphone isn’t muted, and talk while the bars move.</li>
          </ul>
        </div>
      ) : err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

export const toBase64 = (b: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.onerror = () => no(r.error);
  r.readAsDataURL(b);
});

/** Listen back to the take. Chrome saves recordings without their length, so its own player can't show progress: we know it from the recording. */
function ListenBack({ src, secs }: { src: string; secs: number }) {
  const a = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [t, setT] = useState(0);
  return (
    <div className="listen">
      <audio ref={a} src={src} onPlay={() => setOn(true)} onPause={() => setOn(false)}
        onEnded={() => { setOn(false); setT(0); }} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} />
      <button type="button" className="btn ghost" aria-label={on ? 'Pause' : 'Play'}
        onClick={() => { const el = a.current!; if (el.paused) void el.play(); else el.pause(); }}>{on ? '❚❚' : '▶'}</button>
      <span className="rec-bar"><i style={{ width: `${Math.min(100, (t / secs) * 100)}%` }} /></span>
      <span className="rec-time">{mmss(t)} / {mmss(secs)}</span>
    </div>
  );
}

/** The deck (step 2) hands its take to the make page: kept in this tab only, read once. */
export async function handOver(take: VoiceTake | null) {
  if (take) sessionStorage.setItem('voice', JSON.stringify({ data: await toBase64(take.blob), type: take.blob.type, secs: take.secs }));
  else sessionStorage.removeItem('voice');
}
let handed: VoiceTake | null | undefined; // read once per page load (React may ask twice)
export function takeOver(): VoiceTake | null {
  if (handed !== undefined) return handed;
  const raw = sessionStorage.getItem('voice');
  sessionStorage.removeItem('voice');
  try {
    const { data, type, secs } = JSON.parse(raw ?? '');
    handed = { blob: new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type }), secs };
  } catch { handed = null; }
  return handed;
}
