// The pages about the site: how it works, wishes and the legal ones. The menu down the side, a dark box like the player with these pages listed on it, and beside it the text.
import type { ReactNode } from 'react';
import { PLAIN } from '@mixedtape/shared';
import { Cassette } from '../pile/Case';
import { Mark, Rail, You } from './Shell';

const PAGES = [['How it works', '/how-it-works'], ['For artists', '/artists'], ['Wishes', '/wishes'], ['Privacy', '/privacy'], ['Terms', '/terms'], ['Imprint', '/imprint']] as const;

/** `says`: on the display. `hue`: the cassette's colour, one for each page. */
export function Info({ at, title, says, hue, children }: { at?: (typeof PAGES)[number][1]; title: string; says: string; hue: number; children: ReactNode }) {
  const name = PAGES.find(([, href]) => href === at)?.[0] ?? 'Blank tape';
  return <div className="hm info-page"><div className="hm-page"><Mark /><Rail />
    <section className="door-box info-box">
      <p className="door-says" aria-hidden="true">{says}</p>
      <div className="door-tape" aria-hidden="true"><Cassette shell="cover" words={name} by="mymixtape.fun" hue={hue} dress={{ ...PLAIN, design: 'seventies' }} solo photo /></div>
      <nav aria-label="About mymixtape.fun"><ul>{PAGES.map(([text, href]) => <li key={href}><a href={href} aria-current={href === at ? 'page' : undefined}>{text}</a></li>)}</ul></nav>
    </section>
    <main className="hm-plain"><div className="hm-top"><h1>{title}</h1><div><You /></div></div><div className="info-text">{children}</div></main></div></div>;
}
