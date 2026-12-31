import { ORIGIN } from '@mixedtape/shared';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export type Mail = { to: string; subject: string; lines: string[]; button: [text: string, href: string]; end: string };
export type Post = (m: Mail) => Promise<void>;

/** Sends one email through Brevo (EU). Throws when Brevo doesn't take it. */
export const brevo = (key: string, from = 'hello@mymixtape.fun'): Post => async ({ to, subject, lines, button: [text, href], end }) => {
  const p = (s: string) => `<p style="margin:0 0 16px">${s}</p>`;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': key, 'content-type': 'application/json' }, signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      sender: { name: 'mymixtape.fun', email: from }, to: [{ email: to }], subject,
      textContent: [...lines, `${text}: ${href}`, end, ORIGIN].join('\n\n'),
      htmlContent: `<div style="font:16px/1.5 Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:480px">${lines.map((l) => p(esc(l))).join('')}${p(`<a href="${esc(href)}" style="display:inline-block;padding:12px 22px;border-radius:24px;background:#ff4400;color:#fff;text-decoration:none">${esc(text)}</a>`)}<p style="margin:24px 0 0;font-size:14px;color:#636363">${esc(end)}</p></div>`,
    }),
  });
  if (!r.ok) throw new Error(`Brevo said ${r.status}`); // never its body: it can repeat the address
};
