import { expect, it } from 'vitest';
import { FEELINGS, feelMoods, MOODS, urlFor } from './audius';

it('asks Audius for the moods behind each feeling, all of them real ones', () => {
  expect(new URL(urlFor('feel:Sad: stay with it')).searchParams.getAll('mood')).toEqual(['Melancholy', 'Tender']);
  expect(new URL(urlFor('feel:Sad: change it')).searchParams.getAll('mood')).toEqual(['Upbeat', 'Empowering']);
  for (const f of Object.keys(FEELINGS)) for (const w of ['stay with it', 'change it']) for (const m of feelMoods(`${f}: ${w}`)) expect(MOODS).toContain(m);
});
