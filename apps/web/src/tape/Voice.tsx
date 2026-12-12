import { useEffect, useRef, useState } from 'react';

export type VoiceTake = { blob: Blob; secs: number };
const MAX = 30;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Record up to 30 seconds from the microphone, listen back, record again or remove. */
export function VoiceRecorder({ take, onTake }: { take: VoiceTake | null; onTake: (t: VoiceTake | null) => void }) {
  const [agree, setAgree] = useState(false);
  const [secs, setSecs] = useState(0);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [err, setErr] = useState('');
  const [level, setLevel] = useState(0); // 0–1, how loud the microphone is right now
  const [mic, setMic] = useState(''); // the microphone's name, so a wrong one is easy to spot
  const url = useRef('');
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = take ? URL.createObjectURL(take.blob) : '';
    setSrc(url.current);
  }, [take]);
  useEffect(() => () => { rec?.stream.getTracks().forEach((t) => t.stop()); }, [rec]);

  async function start() {
    setErr('');
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { setErr('The browser didn’t let us use the microphone. Allow it in the address bar and try again.'); return; }
    setMic(stream.getAudioTracks()[0]?.label ?? '');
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
      if (s >= MAX) r.stop(); // the timer ends the take at 0:30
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

  return (
    <div className="voice-rec">
      {!take && !rec && (
        <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          I agree that my voice message is kept with the tape and deleted after 90 days.</label>
      )}
      {rec ? (
        <div className="rec-on">
          <button type="button" className="btn solid" onClick={() => rec.stop()}>■ Stop</button>
          <span className="rec-time" aria-live="off"><i className="rec-dot" />{mmss(secs)} / {mmss(MAX)}</span>
          <span className="vu" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} className={i < Math.round(level * 14) ? 'lit' : ''} />)}</span>
          <span className="rec-bar"><i style={{ width: `${(secs / MAX) * 100}%` }} /></span>
          {mic && <span className="hint">🎙 {mic}</span>}
        </div>
      ) : take ? (
        <div className="rec-done">
          <audio controls src={src} />
          <span className="hint">{mmss(take.secs)} · plays at the start of the tape, before the song</span>
          <div className="row-btns">
            <button type="button" className="btn ghost" onClick={() => { onTake(null); void start(); }}>● Record again</button>
            <button type="button" className="btn ghost" onClick={() => onTake(null)}>Remove</button>
          </div>
        </div>
      ) : (
        <>
          <button type="button" className="btn ghost rec-start" disabled={!agree} onClick={start}>● Record</button>
          <span className="hint">When you press Record, your browser asks to use your microphone. Choose “Allow” so we can hear you.</span>
        </>
      )}
      {err === 'silent' ? (
        <div className="err" role="alert">
          <b>Hmm, we didn’t hear a thing.</b> {mic ? <>Your browser used “{mic}”. </> : null}Try this, then record again:
          <ul>
            <li>Click the microphone icon in the address bar and pick the right microphone.</li>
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
