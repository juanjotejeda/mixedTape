// The filters: feelings, quick picks, occasions, genres, moods. The home page and the page with the boxes show the same ones.
import { useState } from 'react';
import { EMOJI, FEELINGS, feelMoods, GENRES, inSeason, MOODS, newYear, OCCASIONS } from './audius';

export const MIXES = 'mixes:Mixtapes'; // the public mixtapes, as a list like any other

/** Is this a list the filters can show? Addresses can say anything. */
export const isPick = (key: string) => {
  const [kind, v = ''] = key.split(/:(.*)/);
  const [name, way] = v.split(': ');
  return kind === 'genre' ? GENRES.includes(v) : kind === 'mood' ? MOODS.includes(v) : kind === 'for' ? Object.hasOwn(OCCASIONS, v)
    : kind === 'feel' ? Object.hasOwn(FEELINGS, name) && (way === 'stay with it' || way === 'change it') : key === 'trend:Trending' || key === 'xmas:Xmas songs';
};

/** `view`: the list showing now. `pick` gets the list tapped, `random` is the surprise. */
export function Filters({ view, mixes, pick, random }: { view: string; mixes: boolean; pick: (key: string) => void; random: () => void }) {
  const [feel, setFeel] = useState(() => (view.startsWith('feel:') ? view.slice(5).split(': ')[0] : '')); // the feeling tapped, waiting for "stay with it" or "change it"
  const chip = (key: string, text: string, big = false) => <button key={key} type="button" className={`chip ${big ? 'big ' : ''}${view === key ? 'sel' : ''}`} aria-pressed={view === key} onClick={() => pick(key)}>{text}</button>;
  return (
    <>
      <p className="flabel">How do you feel today?</p>
      <div className="chips">{Object.entries(FEELINGS).map(([v, [emoji]]) => <button key={v} type="button" className={`chip ${feel === v ? 'sel' : ''}`} aria-expanded={feel === v} onClick={() => setFeel(feel === v ? '' : v)}>{emoji} {v}</button>)}</div>
      {feel && <div className="feel" role="group" aria-label={`You feel ${feel.toLowerCase()}`}>
        {(['Stay with it', 'Change it'] as const).map((way) => {
          const v = `${feel}: ${way.toLowerCase()}`, key = `feel:${v}`;
          return <button key={v} type="button" className={view === key ? 'sel' : ''} aria-pressed={view === key} onClick={() => pick(key)}><b>{way}</b>{feelMoods(v).join(' and ').toLowerCase()} songs</button>;
        })}
      </div>}
      <p className="flabel">Quick picks</p>
      <div className="chips">
        {mixes && chip(MIXES, '📼 Mixtapes', true)}
        {chip('trend:Trending', '🔥 Trending', true)}
        {inSeason() && chip('xmas:Xmas songs', '🎄 Christmas', true)}
        <button type="button" className="chip big" onClick={random}>🎲 Random</button>
      </div>
      <p className="flabel">Say it with a song</p>
      <div className="chips">{Object.entries(OCCASIONS).filter(([v]) => v !== 'New Year' || newYear()).map(([v, [emoji]]) => chip(`for:${v}`, `${emoji} ${v}`))}</div>
      <p className="flabel">Genre</p>
      <div className="chips">{GENRES.map((v) => chip(`genre:${v}`, v))}</div>
      <p className="flabel">Song mood</p>
      <div className="chips">{MOODS.map((v) => chip(`mood:${v}`, `${EMOJI[v]} ${v}`))}</div>
    </>
  );
}
