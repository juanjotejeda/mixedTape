import type { Track } from '../pile/audius';

/** Free to use: CC BY and nothing stricter. Anything else, or nothing stated: ask first. */
export const isFree = (t: Pick<Track, 'license'>) => /^Attribution CC BY$/i.test(t.license?.trim() ?? '');
/** A cover or a remix: someone else has rights in it too. */
export const isCopy = (t: Pick<Track, 'copy' | 'title'>) => !!t.copy || /\b(remix|rmx|cover|bootleg|mash-?up|flip|rework)\b|(?<!original |extended |radio )\bmix\b/i.test(t.title);
/** audius.co/artist/song → audius.co/artist */
export const profileOf = (t: Pick<Track, 'url'>) => t.url.split('/').slice(0, 4).join('/');

type About = { artist: string; title: string; link: string; free: boolean };
/** What we send by hand. Up to 60 words each. */
export const messages = ({ artist, title, link, free }: About) => ({
  first: free ? `Hi ${artist}, I love “${title}”, so I put it on a tape for you: ${link}\n\nI’d like to use 15 seconds of it in a video that promotes mymixtape.fun, with your name, a link and your CC BY license. Could you send me the song file? Or make it yourself for free: mymixtape.fun/artists\n\nThanks, Juan`
    : `Hi ${artist}, I love “${title}”, so I put it on a tape for you: ${link}\n\nIs it OK to use 15 seconds in a video that promotes mymixtape.fun on Instagram, TikTok and YouTube, with your name and profile link? If yes, please send me the song file, or make the video yourself: mymixtape.fun/artists\n\nThanks, Juan`,
  second: `Thank you! Before I make the video, can you confirm three things?\n\n1. You own the song and the recording.\n2. Nobody else has to agree, like a co-writer, a label or GEMA.\n3. If the song is registered with YouTube Content ID, you release the claim on this video.`,
  file: `Hi ${artist}, could you send me the song file of “${title}”? Then I can make the video. Or make it yourself, it’s free: mymixtape.fun/artists\n\nThanks, Juan`,
});
