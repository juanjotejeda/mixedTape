import { ORIGIN } from '@mixedtape/shared';
import { AwsClient } from 'aws4fetch';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export type Mail = { to: string; subject: string; lines: string[]; button: [text: string, href: string]; end: string };
export type Post = (m: Mail) => Promise<void>;

/** Sends one email through Amazon SES. The key may do nothing but that. Throws when Amazon doesn't take it. */
export const ses = (accessKeyId: string, secretAccessKey: string, region = 'eu-north-1', from = 'hello@mymixtape.fun'): Post => {
  const aws = new AwsClient({ accessKeyId, secretAccessKey, region, service: 'ses' });
  return async ({ to, subject, lines, button: [text, href], end }) => {
    const p = (s: string) => `<p style="margin:0 0 16px">${s}</p>`, utf8 = (Data: string) => ({ Data, Charset: 'UTF-8' });
    const r = await fetch(await aws.sign(`https://email.${region}.amazonaws.com/v2/email/outbound-emails`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        FromEmailAddress: `mymixtape.fun <${from}>`, Destination: { ToAddresses: [to] },
        Content: { Simple: { Subject: utf8(subject), Body: {
          Text: utf8([...lines, `${text}: ${href}`, end, ORIGIN].join('\n\n')),
          Html: utf8(`<div style="font:16px/1.5 Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:480px">${lines.map((l) => p(esc(l))).join('')}${p(`<a href="${esc(href)}" style="display:inline-block;padding:12px 22px;border-radius:24px;background:#ff4400;color:#fff;text-decoration:none">${esc(text)}</a>`)}<p style="margin:24px 0 0;font-size:14px;color:#636363">${esc(end)}</p></div>`),
        } } },
      }),
    }), { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`Amazon SES said ${r.status}`); // never its body: it can repeat the address
  };
};
