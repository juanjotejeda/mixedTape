import home from './home.svg';

/** The four steps from the board, written like a tracklist on a J-card. Shown on the home page (step 1) and the make page. */
const STEPS = ['pick a song', 'record a message on the tape', 'customize the look of your tape', 'write a note & send'];

export function Steps({ now }: { now: number }) {
  return (<>
    <a className="home-ic" href="/" aria-label="Home"><img src={home} alt="" /></a>
    <ol className="steps" aria-label="Making a tape">
      {STEPS.map((name, i) => {
        const n = i + 1;
        const done = n < now;
        const label = <><b>{done ? '✓' : `${n}.`}</b> <span className="lbl">{name}</span></>;
        return (
          <li key={name} className={done ? 'st-done' : n === now ? 'st-now' : ''} aria-current={n === now ? 'step' : undefined}>
            {n === 1 && done ? <a href="/">{label}</a> : label}
          </li>
        );
      })}
    </ol>
  </>);
}
