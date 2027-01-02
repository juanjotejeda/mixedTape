// Legal pages (PRD I-7). Not legal advice: have a privacy lawyer review before public launch (Part 5).
// The operator's details below are shown publicly, as the law requires for the imprint.
import { ContactForm } from './Contact';
import { Coffee } from '../Footer';
import { Info } from '../home/Info';

const OWNER = {
  name: 'Juan Tejeda',
  business: 'AdaptiveFrame',
  address: ['Winsstr. 14', '10405 Berlin', 'Germany'],
  email: 'hello@mymixtape.fun',
  vat: 'DE466374206',
};
const UPDATED = '1 January 2027';

const Mail = () => <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>;
const Page = ({ children, ...page }: Parameters<typeof Info>[0]) => <Info {...page}>{children}<p className="small">Last updated {UPDATED}.</p></Info>;

export const ImprintPage = () => (
  <Page at="/imprint" title="Imprint (Impressum)" says="Who we are" hue={140}>
    <p>Information according to § 5 DDG</p>
    <p>{OWNER.name}<br />{OWNER.business}<br />{OWNER.address.map((l) => <span key={l}>{l}<br /></span>)}</p>
    <p>Email: <Mail /></p>
    <p>VAT identification number (USt-IdNr.)<br />{OWNER.vat}</p>
    <p>Responsible for the content: {OWNER.name}, address as above.</p>
    <Coffee />
    <h2>Write to us</h2>
    <ContactForm />
  </Page>
);

export const PrivacyPage = () => (
  <Page at="/privacy" title="Privacy policy" says="As little as we can" hue={268}>
    <p className="info-lead">mymixtape.fun keeps as little as it can: no ads, and an account only if you make mixtapes. Analytics cookies only if you allow them.</p>

    <h2>Who is responsible</h2>
    <p>{OWNER.name} ({OWNER.business}), {OWNER.address.join(', ')}. Email: <Mail />.</p>

    <h2>When you make a tape</h2>
    <p>We store the song’s Audius id, the colours, the label, the handwriting you choose, anything you draw on the label, the words on the case, your note, your first name, your friend’s first name and the time.
      We need these so the link works. Legal basis: you asked us to make the tape (Art. 6(1)(b) GDPR).
      We keep a tape until you ask us to delete it, or until we remove it.</p>
    <p>For a mixtape we store the ids of its songs, its title, your nickname and the look of the cassette, and a friend’s first name and a note if you add them.
      If you make it public, everyone can see the title, the nickname, the songs and the cassette on our home page, and search engines like Google can list it with its title and the nickname. If you make it private or delete it, we ask them to take it out; that can take them a few weeks. While it is public, nobody else gets to see its friend’s name or note, or to hear its voice messages. We keep them in case you make it private again.
      You make it private again or delete it under “Your tapes” in your account. While you make it, your browser keeps a copy of it.
      If you like artists or songs, your browser keeps their Audius ids, so the hearts are still there next time. We don’t know what you like, only how many likes a song or artist got. When you send on a public mixtape from the home page, we store a private copy of it with your nickname, your friend’s name, your note and your voice message, and count on the original that it was sent, without who or to whom.</p>

    <h2>Voice messages</h2>
    <p>If you record a voice message for a tape, we store the recording with the tape so your friend can hear it. We only record after you press Record,
      and only up to 1 minute at a time. A mixtape can have several messages: they are saved in your account as soon as you stop recording, and one you take off the unfinished tape is deleted. Legal basis: your consent (Art. 6(1)(a) GDPR), which you can withdraw at any time by asking us to delete it.
      We keep it with the tape until you delete it in your account under “Your tapes”, or ask us to, which works without an account too. Messages recorded before 1 January 2027 are deleted 60 days after they were recorded, as we said then. Copies in our host’s database backups disappear when those backups expire.
      We don’t use the recording to identify you.</p>

    <h2>If you have an account</h2>
    <p>You only need one to make mixtapes. If you create one, we store your email address, your nickname, whether you want an email when a tape is played, and when you joined. We don’t ask for your name.
      Your nickname is shown on your mixtapes; your email address is never shown to anyone. In the account we also keep the mixtapes you haven’t finished, and which tapes are yours.
      We need this to give you the account. Legal basis: the agreement with you when you create it (Art. 6(1)(b) GDPR).</p>
    <p>To log in we send you a link by email. We store the address and a scrambled copy of the link for one day. A cookie then keeps you logged in for 90 days, or until you log out. It is needed for that and does nothing else (§ 25(2) TDDDG).
      The emails are sent for us by Amazon SES (Amazon Web Services EMEA SARL, Luxembourg, from its data centres in Stockholm, Sweden), which receives your email address and the text of the email.</p>
    <p>News by email: only if you tick the box when you create your account, turn it on under “Your account”, or enter your address at the bottom of a page and confirm it from the email we send you. An address nobody confirms is deleted after about a week. We then send you news about mymixtape.fun now and then, and keep when you said yes and the words you said yes to, so we can show it.
      Legal basis: your consent (Art. 6(1)(a) GDPR, § 7 UWG). You can withdraw it at any time by turning it off under “Your account”, opening the link in the confirmation email again, or writing to us; we then delete that record. Amazon SES sends these emails too.</p>
    <p>You can delete your account yourself under “Your account”. That deletes your email address, your nickname, your unfinished mixtapes and your tapes at once. A copy of a public mixtape that someone sent on to a friend stays, with the nickname of its maker; ask us to delete it.</p>

    <h2>When a tape is opened</h2>
    <p>For each tape we count when it was opened, played and answered with a tape back, with the time.
      We store no IP address, no device id and no cookie with these counts. The person who made the tape sees whether it was played.
      Legal basis: our legitimate interest in knowing whether mymixtape.fun works (Art. 6(1)(f) GDPR).</p>

    <h2>How often songs are played and liked</h2>
    <p>For each song we count per day how often it was played and liked, for each artist how often they were liked, and for each public mixtape how often someone listened to 30 seconds of it.
      These are only numbers: no name, no account, no IP address, no device id, no cookie. Nobody can tell from them who listened to what.
      Legal basis: our legitimate interest in knowing which music people enjoy here (Art. 6(1)(f) GDPR).</p>

    <h2>Tapes sent without an account</h2>
    <p>If you send a song without an account, your browser keeps a list of the last 50 tapes sent from it, so they can join your account if you create one: each tape’s id,
      the two first names and the day. The list stays in your browser; we don’t receive it. It is needed so your tapes aren’t lost when you create an account (§ 25(2) TDDDG).
      If you log in, the tapes made in this browser move to your account and leave this list.</p>

    <h2>Reports</h2>
    <p>If you report a tape, we store what you wrote and the time, to review the tape.</p>

    <h2>Wishes</h2>
    <p>If you send a wish on the Wishes page, we store your first name (if you give one), what you wrote, the device you picked and the time,
      to plan new features. Legal basis: our legitimate interest in improving mymixtape.fun (Art. 6(1)(f) GDPR). Email us to delete yours.</p>

    <h2>Free videos for artists</h2>
    <p>On the page for artists, your browser makes the video on your own device. Your song file, what you type and the finished video aren’t sent to us. We only count how many videos were made for a song, and how often a link from a video was opened, without storing who it was.</p>
    <p>If you offer us the video for our own channels, we store it with your email address, the name, title and city you typed, the song’s Audius number, and the exact words you said yes to with the time. To check that the song is yours, we look for a code in your public Audius profile. We email you once, through Amazon SES (see “If you have an account”), with a link to take your yes back at any time.
      Videos we don’t use and offers you don’t finish are deleted after 30 days at the latest, and every stored video after 30 days. We keep your yes for as long as the video is online and we may need to prove it. Legal basis: your agreement with us (Art. 6(1)(b) GDPR) and our legitimate interest in proving it (Art. 6(1)(f) GDPR).</p>
    <h2>Artists we write to</h2>
    <p>If we like a song, we may make a tape for its artist and ask whether we can use a short part of it in a video about mymixtape.fun. We then keep which song it is, why we like it, when we wrote, and the artist’s answer with its date and where it came from. Legal basis: our legitimate interest in asking and in being able to prove a permission (Art. 6(1)(f) GDPR).
      After a no, or without an answer, we delete all of it after six months, except the song’s Audius number, so we don’t ask again. We keep a yes for as long as we use the song and may need to prove it. Artists can object at any time by writing to us.</p>
    <h2>Contact form</h2>
    <p>If you write to us with the form on the imprint page, we store your name (if you give one), your email address, your message and the time, to answer you.
      A copy reaches us by email through Amazon SES (see “If you have an account”). We delete the stored message after six months at the latest.
      Legal basis: our legitimate interest in answering you (Art. 6(1)(f) GDPR), or Art. 6(1)(b) GDPR if it is about your account or your tapes.</p>

    <h2>Hosting and security</h2>
    <p>The site and its database run on Railway (Railway Corporation, USA) in its EU region. To keep the service safe, our host keeps
      short technical logs that include IP addresses, and we keep IP addresses in memory for up to one hour to limit abuse.
      Legal basis: our legitimate interest in a secure service (Art. 6(1)(f) GDPR).</p>

    <h2>Music from Audius</h2>
    <p>Songs, titles and artwork come straight from Audius. When you look through the songs or play a tape, your browser connects to
      Audius in the USA, which sees your IP address. We don’t store any of it. See the{' '}
      <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Audius Privacy Policy</a> and{' '}
      <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">Audius API Terms</a>.</p>

    <h2>Analytics (only with your consent)</h2>
    <p>If you click Accept in the cookie banner, we load Google Tag Manager and Google Analytics (Google Ireland Limited, Gordon House,
      Barrow Street, Dublin 4, Ireland). They set cookies and send Google how you use the site (pages viewed, clicks, device and
      browser details, a shortened IP address). Google may process this data in the USA; Google is certified under the EU-US Data
      Privacy Framework. Legal basis: your consent (Art. 6(1)(a) GDPR, § 25(1) TDDDG). If you click Decline, nothing is loaded.
      You can change your mind at any time with “Cookie settings” at the bottom of every page. See the{' '}
      <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a>.</p>
    <h2>Visit counts without cookies</h2>
    <p>We count visits with Umami, which we run ourselves on our host Railway in its EU region. It sets no cookies and stores
      no IP address or device id: it records the page, the referring site, the browser, the device type and the country, and
      cannot recognise you on a later visit. Legal basis: our legitimate interest in knowing how mymixtape.fun is used
      (Art. 6(1)(f) GDPR).</p>
    <p>We use no ads. Fonts are served from our own server.</p>
    <p>“Buy me a coffee” is a plain link: nothing is sent to that service until you click it. After that, the privacy policy of Buy Me a Coffee applies. They handle the payment and show us your name, your message and the amount.</p>

    <h2>Age</h2>
    <p>You must be 16 or older to make a tape.</p>

    <h2>Your rights</h2>
    <p>You can ask us what we store about you, and ask us to correct or delete it, limit its use, or object to it. You can also ask
      for a copy. To delete a tape, email <Mail /> with its link. You can complain to a data protection authority, for example
      the one where you live. Ours is the Berlin Commissioner for Data Protection and Freedom of Information.</p>
  </Page>
);

export const TermsPage = () => (
  <Page at="/terms" title="Terms" says="Play nice" hue={24}>
    <h2>What mymixtape.fun is</h2>
    <p>A free website to send one song with a note to a friend as a link, or to make a mixtape with several songs. Anyone who has the link can open the tape.
      Everyone can find a mixtape you make public.</p>

    <h2>Your part</h2>
    <p>You must be 16 or older to make a tape. Don’t write anything unlawful, hateful or harassing, and don’t send tapes to people who
      don’t want them. Use first names only, or a nickname for a mixtape. Don’t put anyone’s personal details in a title.</p>

    <h2>Our part</h2>
    <p>We may switch off or delete a tape that breaks these terms or is reported. mymixtape.fun is free and comes without a guarantee:
      it may change, pause or stop. A song can disappear if it is removed from Audius.</p>

    <h2>The music</h2>
    <p>The songs belong to their artists. They stream from Audius under the{' '}
      <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">Audius API Terms</a>. mymixtape.fun doesn’t copy or store them.</p>

    <h2>Contact</h2>
    <p><Mail /> · <a href="/privacy">Privacy policy</a> · <a href="/imprint">Imprint</a></p>
  </Page>
);
