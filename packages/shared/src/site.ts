// What the site says about itself: used by the pages, the tags search engines read, and llms.txt for AI assistants.
export const ORIGIN = 'https://www.mymixtape.fun';

/** The pages search engines should list. Public mixtapes are listed too; everything else (private tapes above all: they carry people's names) stays out. */
export const PAGES: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'Mixtapes of songs your friends have never heard | mymixtape.fun',
    description: 'Play mixtapes full of independent artists in a real cassette player, make your own and send it to a friend. Free, and no app needed.',
  },
  '/?see=mixtapes': {
    title: 'Listen to mixtapes by music lovers | mymixtape.fun',
    description: 'All public mixtapes on mymixtape.fun: songs by independent artists, put together by people who love music. Press Play and listen for free.',
  },
  '/songs': {
    title: 'Send a song to a friend on a digital mixtape | mymixtape.fun',
    description: 'Pick a song, record a voice message, decorate the cassette and send it to a friend as a link. Free, no account and no app needed.',
  },
  '/how-it-works': {
    title: 'How to send a digital mixtape | mymixtape.fun',
    description: 'How mymixtape.fun works: pick a song, record a message, customize your cassette and send the link. Free, on phone and computer.',
  },
  '/artists': { title: 'Free music video for your song, for TikTok, Reels and Shorts | mymixtape.fun', description: 'For independent artists: get a free 15-second vertical video of your song playing in a real cassette player. Made in your browser, no account needed.' },
  '/wishes': { title: 'Wishes: tell us what to build next | mymixtape.fun', description: 'What should mymixtape.fun do next? Tell us which features you would like to see.' },
  '/privacy': { title: 'Privacy policy | mymixtape.fun', description: 'What mymixtape.fun stores when you make or open a tape, and how to have it deleted. No ads.' },
  '/terms': { title: 'Terms | mymixtape.fun', description: 'The terms for sending a song with mymixtape.fun, a free website.' },
  '/imprint': { title: 'Imprint (Impressum) | mymixtape.fun', description: 'Who runs mymixtape.fun and how to contact us.' },
};

/** What an artist says yes to, so we may post their video. We keep the words with each yes, so changing them here changes only later ones. */
export const CLIP_YES = [
  'I own this song and its recording.',
  'Nobody else has to agree, like a co-writer, a label, GEMA or another collecting society.',
  'mymixtape.fun may post this video on its Instagram, TikTok and YouTube to promote the site, with my name and a link. I get no payment for it.',
  'If the song is registered with YouTube Content ID, I release claims on this video.',
] as const;

export const ABOUT = 'mymixtape.fun is a free website for digital mixtapes: cassettes full of songs by independent artists that your friends have never heard. You play them in a cassette player in your browser. Make your own with up to 120 minutes of songs and your own voice messages, then send it to a friend as a link or share it with everyone. You can also send a single song on a tape. Listening and sending a song need no account; making a mixtape needs a free one. There is no app to install.';

/** Making a mixtape. */
export const HOW_MIX: [name: string, text: string][] = [
  ['Say how you feel', 'Happy, sad, in love? Choose music that stays with the feeling or changes it.'],
  ['Pick your songs', 'Up to 120 minutes. Put them in order and record messages between them.'],
  ['Design the tape', 'Give it a title, a label and a colour. Write or draw on it.'],
  ['Choose who can hear it', 'Send the link to a friend, or put the tape on the homepage for everyone.'],
];

/** Sending one song. */
export const HOW: [name: string, text: string][] = [
  ['Pick a song you like', 'Browse songs by genre, mood, occasion or how you feel, or search for one. Listen to it in the player first.'],
  ['Record a message', 'Say something to your friend, up to 1 minute. You can skip this step.'],
  ['Customize your tape', 'Choose the look of the cassette, write on its label and add stickers.'],
  ['Write a note & send', 'Add a few words, then copy the link and paste it in any messaging app.'],
];

export const FAQ: [question: string, answer: string][] = [
  ['Is mymixtape.fun free?', 'Yes. Making, sending and opening a tape is free, and there are no ads. If you like the site, you can buy its maker a coffee. That money goes to mymixtape.fun, not to the artists.'],
  ['Do I need an account or an app?', 'You don’t need an app: mymixtape.fun runs in the browser on phones and computers. Listening and sending a song need no account. To make a mixtape you need a free account: only your email and a nickname, no password. Your friend never needs one: they open the link and press Play.'],
  ['How many songs fit on a tape?', 'You choose. Send one song to one person, or make a mixtape with up to 120 minutes of music. Mixtapes are made on a computer for now and play on phones too.'],
  ['Can other people hear my mixtape?', 'Only if you want. Keep it to people who have the link, or make it public so everyone can find it on the homepage and in search engines like Google. You can switch between the two whenever you want in “Your tapes”. The note and the voice messages of a mixtape are never public.'],
  ['Can I change a mixtape later?', 'Yes. Until you get its link or put it on the homepage, you can change everything: it waits for you in “Your tapes”. After that you can still change its look and its title whenever you want. The songs and voice messages stay as they are, so your friend keeps the tape you gave. To change them, make a copy.'],
  ['Where does the music come from?', 'The songs stream from Audius, a music platform where artists share their own music. mymixtape.fun doesn’t copy or store them.'],
  ['Can I send a Christmas song?', 'Yes. Search for Christmas or any other occasion, record your wishes and send the tape as a musical greeting card.'],
  ['Can I find a song for how I feel?', 'Yes. Open Filter and tap how you feel today, such as sad, stressed or in love. Then choose songs that stay with the feeling or songs that change it. We don’t save what you tap.'],
  ['Which occasions can I send a song for?', 'Birthdays, weddings, a thank you, a sorry, a good night or just “miss you”. Open Filter and look under “Say it with a song”.'],
  ['How do I know my friend played the tape?', 'With a free account you see it in “Your tapes”, and you get an email the first time a tape is played. A song you sent before you had an account joins it when you create one in the same browser.'],
  ['Can my friend send a tape back?', 'Yes. After opening your tape they can make one for you.'],
  ['Who can open my tape?', 'Anyone who has its link. A public mixtape is also on our home page, and search engines like Google can list it. We ask them not to list any other tape.'],
  ['How long does a tape last?', 'For good, with its voice message, until you delete it in your account or ask us to.'],
  ['How old do I have to be?', 'You must be 16 or older to make a tape.'],
];

/** What people agree to when they want news by email. Saved with their yes, so a new wording never changes an old one. */
export const NEWS = 'Email me news about mymixtape.fun';
