import { ABOUT, FAQ, HOW } from '@mixedtape/shared';

export const HowPage = () => (
  <section className="wrap legal">
    <h1>How to send a digital mixtape</h1>
    <p>{ABOUT}</p>
    <h2>How it works</h2>
    <ol>{HOW.map(([name, text]) => <li key={name}><b>{name}.</b> {text}</li>)}</ol>
    <div className="actions"><a className="btn solid" href="/songs?send=1">Pick a song</a></div>
    <h2>Questions</h2>
    {FAQ.map(([q, a]) => <div key={q}><h3>{q}</h3><p>{a}</p></div>)}
  </section>
);
