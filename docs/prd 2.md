# mixedTape MVP — Product Requirements

> Status: draft v2, 2026-12-10. Updated to match the clickable prototype (`prototypes/pile/index.html`).
> Repo: `github.com/juanjotejeda/mixedTape` · Hosting: Railway project `ingenious-renewal` · Domain: `mymixedtape.fun`.
> v1 (a full two-sided mixtape with accounts) is kept as "Later" below; the prototype narrowed the MVP to **one song**.

## 1. TL;DR

A web app where you pick **one song** from a big pile of cassettes, dress up its case, write a short note, and send it to a friend as a link: on WhatsApp, copied anywhere, or by email. The friend opens the link and the song plays on a cassette, no install, no account.

**The one question the MVP must answer:** *do people who get a tape send one back?*

## 2. Goals and success metrics

| Metric | What it tells us | First-guess target |
|---|---|---|
| Open rate | Share of sent tapes whose link is opened | ≥ 60% |
| Play rate | Share of opened tapes where the song is played | ≥ 70% |
| Send-back rate | Share of recipients who send a tape | ≥ 15% |
| Tapes per sender | How often people send | ≥ 2 in the first month |

## 3. Target users

- **Gen Z (16–29):** cassette look, self-expression, sending to friends and crushes.
- **Millennials (30–45):** mixtape nostalgia, small gifts.
- **Minimum age: 16.**
- **Devices:** the pile is designed for desktop first (as the prototype). The **received tape page must work on phones**, since most links are opened there. A phone version of the pile comes after the MVP.

## 4. Decisions

| Topic | Decision | Source |
|---|---|---|
| Music | **Audius only**, real tracks, played in the browser | v1, prototype |
| What you send | **One song** per tape | prototype |
| Finding the song | An **infinite canvas of cassette piles, one pile per genre**, zoomable | prototype |
| Accounts | **None in the MVP.** Sender gives first name + email; friend gets first name + email | prototype |
| Names | **First names only** (one word, max 30 characters) | prototype |
| Delivery | Every tape gets a **smart link** (shows the case as a preview in chats). The sender can **share it on WhatsApp**, copy it, or have us **email it** to the friend | owner, 2026-12-10 |
| Domain | **mymixedtape.fun** (registered at Strato; CNAME pointed to Railway) | owner, 2026-12-10 |
| Privacy | GDPR by design: EU hosting, minimal data, no trackers, no ad cookies | v1 |
| Money | None | v1 |

## 5. Scope

**In the MVP**
1. **Pick a song** on the pile canvas: browse, zoom, filter by genre or mood, open a case, hear the song.
2. **Make the tape:** sleeve colour, cassette colour, words on the case, a note.
3. **Send:** first names for both people; a smart link with a cassette preview; buttons for WhatsApp, Copy link, and Email it (needs both emails and a sender confirm).
4. **Receive:** open the link on any device, see the case and note, play the song.
5. **Send one back:** a button at the end that starts the same flow with the names swapped.
6. **Sender status:** the sender gets one email when the tape is first played (can be turned off in the make step).
7. **Admin page** with the funnel numbers.
8. **Privacy:** privacy policy, legal notice, "delete my data" link in every email, Audius attribution and links.

**Later (only if the loop works)**
Accounts and sign-in, music taste and recommendations, full mixtapes (C46/C60/C90, Side A/B), stickers and drawing, J-card tracklist, "Pass it on", My tapes, phone layout for the pile, payments, Spotify/Apple Music.

## 6. User flows

**A. Sender**
Pile → (optional) filter by genre or mood → click a case → it slides out and plays → "Choose this song" → Make the tape (colours, words, note, names) → "Finish tape" → smart link page → WhatsApp / Copy link / Email it. Email only: "Check your email to confirm" → click → "Sent to Sam".

**B. Friend (no account)**
WhatsApp message or email "Juan sent you a tape" → open link → case and note, "Tap to play" → song plays on the cassette → "Send one back to Juan" → pile, with names and emails pre-filled and swapped.

**C. Sender follow-up**
Email "Sam played your tape" (once). Nothing else.

---

# PART I — INTERFACE

The cassette carries the feeling; everything else stays quiet. Desktop first for the pile; phone first for the received tape.

## I-0. Foundations

- Tokens from the prototype: paper background, ink, accent orange `#b4531a`.
- Fonts **self-hosted** (the prototype loads Google Fonts, which must change): a bold sans for labels, *Permanent Marker* for the handwritten case words.
- **Sleeve colours:** Kraft `#e2dccf`, Chalk `#f6f5f1`, Ink `#2a2a2c`, Rose `#efc7cc`, Sky `#c4dbef`, Moss `#cbd4b6`.
- **Cassette shells:** Smoke, Clear, Black, Cherry, Ocean, Lime (see-through).
- **The case:** kraft-style sleeve, square cover art, white label with the song title in bold and "by artist", the cassette sticking out on the right. Same component on the pile, in the make step and on the received page.
- Accessibility: every case is a keyboard-focusable button; visible focus; contrast ≥ 4.5:1; reduced motion stops the reel spin and slide animations.

## I-1. The pile (pick a song)

- **Canvas:** drag to pan, scroll to pan, pinch or ⌘/Ctrl + scroll to zoom around the pointer, plus − / + / "Show all" buttons and a zoom %.
- **Piles:** one per genre, sized by how many tapes it has; each has a genre label that stays readable at any zoom.
- **Zoomed out:** cases simplify and each pile gets a warm glow, so you see where tapes concentrate.
- **Hover/focus:** the case lifts, grows slightly and comes to the top of the pile.
- **Filters (top bar):** Genre menu (46 Audius genres) and Mood menu (Audius moods). Genre → one big pile of that genre's top 100. Mood → that mood's top 100, split into genre piles. "Clear filter" returns the mix. A count shows "549 tapes in 46 piles".
- **Sticky top bar:** the heading fades out when cassettes pass under it and comes back when the area is clear.
- **Open a case:** it enlarges in the centre, the cassette slides out and the song plays. Buttons: "Choose this song", close.
- **Footer (always visible):** zoom hint, "Tracks and artwork live from Audius", links to Audius API Terms and Privacy Policy.
- States: loading message while tapes arrive, "Music service is not responding, try again".

## I-2. Make the tape

- **Live preview** of the case at the top: cassette label reads "For {friend}".
- **Sleeve** colour swatches, **cassette** colour swatches.
- **Words on the case:** max 40 characters, handwritten font.
- **Note:** max 500 characters with a characters-left counter.
- **From:** first name. **To:** first name. A two-word name is refused with "First name only, no last name". Emails are asked only if the sender picks "Email it".
- Optional: your email, "to hear when {friend} plays it".
- Checkbox: "I'm 16 or older."
- Line under the button: *"We use these emails only to deliver this tape. Nothing else."*
- "Pick a different song" goes back to the pile with the view kept.

## I-3. Send

- **Smart link page:** the finished case, the link (`mymixedtape.fun/t/…`), buttons **WhatsApp** (opens WhatsApp with "I made you a tape 📼" + link), **Copy link**, **Email it**. On phones also the system Share sheet.
- **Smart link preview:** WhatsApp, iMessage etc. show the case image and "A tape for Sam, from Juan".
- **Check your email:** "We sent a link to {your email}. Click it to send your tape to {friend}." Resend after 60 s.
- **Sent:** the finished case, "Your tape is on its way to {friend}." "Send another".
- **Link expired / already used:** clear message, "start again".

## I-4. Receive and play (phone first)

- **Gift screen:** the case and the note: "Hi Sam, … — Juan". "Tap to play".
- **Playing:** the cassette with reels that turn **only while the sound actually plays**; play/pause; progress.
- **Credits:** title, artist, "© artist", "on Audius" link, a line that the music is used under the Audius Open Music License.
- **Song removed from Audius:** "This song is no longer available"; the note still shows.
- **End:** "Send one back to Juan" · "Play again".
- Notice: *"Juan will get one email when you first play this."* · small "Report this tape" link.

## I-5. Emails

- **Confirm (to sender):** one button "Send my tape to Sam". Expires in 24 h.
- **Tape (to friend):** "Juan sent you a tape", the case as an image, the button. No song title or artwork in the email (Audius content isn't copied).
- **Played (to sender):** "Sam played your tape."
- Every email: who sent it, why you got it, "delete my data" link.

## I-6. Admin (desktop only)

Funnel per day/week (confirmed → delivered → opened → played → sent back), latest reports with "disable tape". Plain tables.

## I-7. Legal pages

Privacy policy, terms, legal notice (Impressum, if run from Germany), plus Audius Privacy Policy and API Terms links.

---

# PART II — TECH

## T-0. Architecture

```
Browser ──► mixedTape service (Node, Railway EU) ──► Postgres (Railway EU)
   │                 └──► EU email provider
   └──► Audius API (lists, artwork, streaming — straight from the browser)
```

| Part | Choice | Why |
|---|---|---|
| Web | React + Vite + TypeScript | Same as the Cassette Deck; the prototype ports in as components |
| Server | Node + TypeScript + Fastify, **also serves the built web app** | One Railway service (the existing `mixedTape` one) |
| Database | Postgres on Railway, EU region | GDPR |
| DB access | Drizzle with migrations | Typed, versioned |
| Validation | Zod schemas shared by web and server | One definition of a tape |
| Email | EU provider (Brevo or Mailjet) | GDPR, signed data processing agreement |
| Repo | `apps/web`, `apps/server`, `packages/shared` | Shared types |

## T-1. Data (and nothing more)

| Table | Holds | Notes |
|---|---|---|
| tapes | public id (random), status (finished / disabled), Audius track id, sleeve, shell, words, note, from name, to name, from email (optional), to email (only if emailed), emailed (yes/no), notify sender (yes/no), reply to (tape id), created, confirmed, first played | Track **id only**, no title or artwork (Audius caching rule) |
| confirm_tokens | hash of token, tape, expires, used | Only for "Email it"; 24 h, single use |
| tape_events | tape, type (delivered, opened, played, replied), time | No IP, no device id |
| reports | tape, reason, time, handled | |

**Email retention:** emails are erased 30 days after the tape is sent (names and note stay so the link keeps working). Unconfirmed email sends are dropped after 24 h.

## T-2. Server routes

- Create tape (returns the smart link) · request email send (sends the confirm email) · confirm (sends the friend email) · preview image · get public tape · record event · report · delete my data (from email link) · admin funnel, reports, disable · health check.
- Audius lists, search and streaming are **not** proxied; the browser calls Audius directly.

## T-3. Audius

- **Pile data, as in the prototype:** the mix = trending all-time, 12 per genre × 46 genres (≈ 549), fetched 4 at a time with a retry on "too many requests". Genre filter = trending in that genre, top 100. Mood filter = search by mood, popular, top 100. Each list loaded once per visit; nothing fetched while zooming.
- The prototype only sends `app_name`, no API key. That works but shares the anonymous rate limits. Before launch, get an **Audius API key** (safe in browser code; free plan 10 requests/second, 500,000/month).
- **Session-only caching:** titles, artwork and audio live in memory only; nothing copied, stored or uploaded. The tape keeps only the track id.
- **Attribution** (Open Music License): artist, "© artist", Audius link, license line.
- Not allowed: scraping, benchmarking, AI training on the music.
- Keep Audius behind one module in case a second source is needed.
- Usage: opening the pile ≈ 46 requests + artwork; a received tape ≈ 2. Watch the monthly count on the admin page.

## T-4. Smart link and case image

- `mymixedtape.fun/t/{random id}` serves preview tags (title, description, image) so chat apps show the case.
- The server draws a PNG of the case from the tape's own design (sleeve, shell, words, "For Sam"), **without** Audius artwork or song title, for the link preview and the email.
- WhatsApp sharing uses the public `wa.me/?text=` link: no WhatsApp account or API needed.

## T-5. Analytics without tracking

Events counted per tape only. No cookies at all for visitors → no cookie banner.

---

# PART III — SECURITY AND PRIVACY

> Not legal advice. Have a privacy lawyer review before public launch.

## Security

- HTTPS, strict security headers (content security policy, HSTS, no framing).
- **Email abuse is the main risk** (strangers using us to email people): the sender must confirm their own email first; rate limits per sender email, per recipient email and per IP; a recipient can block all future tapes from the "delete my data" link.
- Confirm tokens: 32 random bytes, only the hash stored, single use, 24 h.
- Tape ids random and unguessable.
- All user text shown as plain text, never HTML; links in notes not clickable.
- Input checked with the shared Zod schemas (name one word ≤ 30, words ≤ 40, note ≤ 500, valid email).
- Secrets only in Railway variables. **The repo is public**: nothing secret is ever committed.
- Dependabot alerts on; daily Postgres backups, one restore tested before launch.
- Report button; admin can disable a tape.

## GDPR

| Requirement | How |
|---|---|
| Minimization | First names, two emails, the note. No accounts, no IP logs beyond short security logs. |
| Legal basis | Sending the tape: the sender's request (contract). The friend's email: legitimate interest, limited to delivering this one tape; erased after 30 days. |
| Transparency | Notice under the form and in every email. |
| Location | Railway EU, EU email provider; processing agreements signed with both. |
| Third parties | Audius (USA) sees the listener's IP when songs stream; stated in the privacy policy with Audius's own links. |
| No tracking | No analytics or ad cookies, no third-party scripts, self-hosted fonts. |
| Erasure | "Delete my data" link in every email removes that person's emails and, for the sender, the tape. |
| Age | "I'm 16 or older" checkbox on the make step. |
| Breaches | Written 72-hour notification plan. |

---

# PART IV — BUILD PLAN

## Part 0 — Scaffold (first)

- Repo layout, TypeScript, lint, tests, GitHub Actions running them on every push.
- Railway (owner sets it up): EU region, Postgres, a `staging` environment next to `production`, deploy on push to `main`.
- Server with health check and security headers; migrations for T-1; shared Zod schema.
- Web app shell with the routes: `/` pile, `/make`, `/sent`, `/t/:id` received tape, `/admin`, legal pages.
- Domain: `mymixedtape.fun` CNAME at Strato → Railway custom domain.
- **Done when:** `main` deploys to Railway and the health check and empty pages load on mymixedtape.fun.

## Part 1 — The pile

Port the prototype's canvas, case, filters, sticky bar and overlay into React. **Done when** it matches the prototype on desktop, with self-hosted fonts.

## Part 2 — Make and send

Make step, create tape, smart link with preview, WhatsApp and Copy buttons, then Email it with confirm. **Done when** a link pasted into WhatsApp shows the case and opens the tape, and an emailed tape arrives.

## Part 3 — Receive and reply

Received page (phone first), player, events, "Send one back", played email, report. **Done when** a friend opens the link on a phone, plays it, and sends one back.

## Part 4 — Admin and privacy

Admin funnel and reports, delete-my-data, email erasure job, legal pages. **Done when** the four metrics show per day/week and deletion works.

## Part 5 — Launch checklist

Lawyer review, processing agreements, backups tested, rate limits tested, emails tested in Gmail/Outlook/iCloud, 10–20 real people.

---

# Open questions

1. **Sender confirm step** for "Email it": needed to stop abuse. OK? (WhatsApp and Copy link need no confirm.)
2. **Email provider** (Brevo or Mailjet) and the sending address on mymixedtape.fun.
3. **Where you operate from** (legal notice, supervisory authority).
4. **Repo visibility:** public now; fine as long as no secrets are committed. Keep it public?
5. **Abuse via links:** anyone with a link can play the tape. Fine for one song and a note?
