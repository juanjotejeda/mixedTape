import { describe, expect, it } from 'vitest';
import { route } from './routes';

describe('route', () => {
  it('finds each page', () => {
    expect(route('/songs').title).toBe('The pile');
    expect(route('/artist/WgjyZZk').name).toBe('/'); // the home page's component shows it
    expect(route('/make/').title).toBe('Make the tape');
  });
  it('reads the tape id from a smart link', () => {
    expect(route('/t/Ab3_x-9')).toMatchObject({ name: 'tape', tapeId: 'Ab3_x-9' });
  });
  it('refuses odd tape ids and unknown paths', () => {
    expect(route('/t/<script>').name).toBe('notfound');
    expect(route('/nope').name).toBe('notfound');
  });
});
