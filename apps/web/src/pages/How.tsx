import { ABOUT, FAQ, HOW, HOW_MIX } from '@mixedtape/shared';
import { Info } from '../home/Info';
import { Pill } from '../home/Shell';
import { usePhone } from '../phone';

const Steps = ({ steps }: { steps: typeof HOW }) => <ol className="info-steps">{steps.map(([name, text]) => <li key={name}><h3>{name}</h3><p>{text}</p></li>)}</ol>;

export function HowPage() {
  const phone = usePhone();
  return <Info at="/how-it-works" title="How it works" says="Pick, record, send" hue={205}>
    <p className="info-lead">{ABOUT}</p>
    <section><h2>Make a mixtape</h2><Steps steps={HOW_MIX} />
      {phone ? <p>Mixtapes are made on a computer. Open mymixtape.fun there to make one.</p> : <Pill href="/songs?make=1">Make a mixtape</Pill>}</section>
    <section><h2>Send one song</h2><Steps steps={HOW} /><Pill href="/songs?send=1">Send a song</Pill></section>
    <section><h2>Questions</h2><div className="info-faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
  </Info>;
}
