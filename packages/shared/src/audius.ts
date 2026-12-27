// What we ask Audius for. Shared, so the server can ask the browser for exactly the list the page will want.
export const API = 'https://api.audius.co/v1';
export const APP = 'mixedtape';
/** Our Audius API key: our own rate limit. Public by design (it ships in browser code); there is no secret. */
export const AUDIUS_KEY = '24b13eea092f6197de97e5864f6abb228164a740';

// Audius's own genre and mood lists (spoken-word and podcast genres left out: this is music).
export const GENRES = ['Acoustic','Alternative','Ambient','Blues','Classical','Country','Dancehall','Deep House','Devotional','Disco','Downtempo','Drum & Bass','Dubstep','Electro','Electronic','Experimental','Folk','Funk','Future Bass','Future House','Glitch Hop','Hardstyle','Hip-Hop/Rap','House','Hyperpop','Jazz','Jersey Club','Jungle','Latin','Lo-Fi','Metal','Moombahton','Pop','Progressive House','Punk','R&B/Soul','Reggae','Rock','Soundtrack','Tech House','Techno','Trance','Trap','Tropical House','Vaporwave','World'];
export const EMOJI: Record<string, string> = {Aggressive:'🤬',Brooding:'🤔',Cool:'😎',Defiant:'😈',Easygoing:'🙂',Empowering:'💪',Energizing:'🤩',Excited:'🎉',Fiery:'🔥',Gritty:'😤',Melancholy:'😢',Peaceful:'🕊️',Romantic:'💕',Rowdy:'🤘',Sentimental:'🥲',Serious:'😐',Sophisticated:'🍷',Stirring:'😮',Tender:'🥰',Upbeat:'😁',Yearning:'🥺'};
export const MOODS = Object.keys(EMOJI).sort((a, b) => a.localeCompare(b, 'en')); // Audius's moods, minus its catch-all "Other" and "Sensual" (it brings up adult audio)

/** Songs for an occasion: name -> [emoji, what we search for, what a title must say to count]. */
export const OCCASIONS: Record<string, readonly [emoji: string, search: string, title: RegExp]> = {
  'New Year': ['🎆', 'new year', /new\s?year/i],
  Birthday: ['🎂', 'happy birthday', /birth\s?day|bday/i],
  'I love you': ['💛', 'i love you', /love (you|u)\b/i],
  'Miss you': ['✉️', 'miss you', /miss(ing)? (you|u)\b/i],
  'Thank you': ['🙏', 'thank you', /thank/i],
  Sorry: ['🥺', 'sorry', /sorry/i],
  Congratulations: ['🏆', 'congratulations', /congrat/i],
  Wedding: ['💍', 'wedding', /wedding/i],
  'Good night': ['🌙', 'good night', /good\s?night/i],
};

/** How the person feels today: name -> [emoji, song moods that stay with the feeling, song moods that change it]. */
export const FEELINGS: Record<string, readonly [emoji: string, stay: readonly string[], change: readonly string[]]> = {
  Happy: ['😊', ['Upbeat', 'Excited'], ['Peaceful', 'Easygoing']],
  Sad: ['😢', ['Melancholy', 'Tender'], ['Upbeat', 'Empowering']],
  Angry: ['😤', ['Aggressive', 'Defiant'], ['Peaceful', 'Easygoing']],
  Stressed: ['😰', ['Brooding', 'Serious'], ['Peaceful', 'Easygoing']],
  Tired: ['😴', ['Peaceful', 'Tender'], ['Energizing', 'Excited']],
  'In love': ['🥰', ['Romantic', 'Tender'], ['Cool', 'Defiant']],
  Lonely: ['🫶', ['Yearning', 'Sentimental'], ['Romantic', 'Upbeat']],
  Nostalgic: ['🕰️', ['Sentimental', 'Yearning'], ['Energizing', 'Upbeat']],
};
/** The moods behind a list key's value, "Sad: stay with it" or "Sad: change it". */
export const feelMoods = (v: string) => { const [name, way] = v.split(': '); return FEELINGS[name][way === 'change it' ? 2 : 1]; };

const q = (o: Record<string, string | number>) =>
  new URLSearchParams({ ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])), app_name: APP, api_key: AUDIUS_KEY });

export function urlFor(key: string, limit = 100) {
  const [kind, v] = key.split(/:(.*)/);
  if (kind === 'q') return `${API}/tracks/search?${q({ query: v, limit })}`; // what you type, ranked by Audius as on its own search
  if (kind === 'trend') return `${API}/tracks/trending?${q({ time: 'week', limit })}`; // what's hot on Audius this week
  if (kind === 'feel') { const p = q({ sort_method: 'popular', limit }); for (const m of feelMoods(v)) p.append('mood', m); return `${API}/tracks/search?${p}`; } // Audius takes several moods at once
  if (kind === 'for') return `${API}/tracks/search?${q({ query: OCCASIONS[v][1], sort_method: 'popular', limit })}`;
  if (kind === 'xmas') return `${API}/tracks/search?${q({ query: 'christmas', sort_method: 'popular', limit })}`;
  return kind === 'genre'
    ? `${API}/tracks/trending?${q({ genre: v, time: 'allTime', limit })}`
    : `${API}/tracks/search?${q({ mood: v, sort_method: 'popular', limit })}`;
}

/** A random genre or mood to open on, as a list key ("genre:House"), never `not`. */
export function anyPile(not?: string): string {
  const all = [...GENRES.map((g) => `genre:${g}`), ...MOODS.map((m) => `mood:${m}`)].filter((k) => k !== not);
  return all[Math.floor(Math.random() * all.length)];
}
