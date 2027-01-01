import { afterEach, expect, it, vi } from 'vitest';
import { ses } from './mail';

const mail = { to: 'a@example.com', subject: 'Your link', lines: ['Hi <b>'], button: ['Log in', 'https://x.test/l#t'] as [string, string], end: 'Bye' };
afterEach(() => vi.unstubAllGlobals());

it('sends a signed email to Amazon and never repeats its answer', async () => {
  const net = vi.fn(async (_r: Request) => new Response('{}'));
  vi.stubGlobal('fetch', net);
  await ses('AKIDTEST', 'secret')(mail);
  const r = net.mock.calls[0][0], b = await r.clone().json();
  expect(r.url).toBe('https://email.eu-north-1.amazonaws.com/v2/email/outbound-emails');
  expect(r.headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDTEST\/\d{8}\/eu-north-1\/ses\/aws4_request/);
  expect(b.FromEmailAddress).toBe('mymixtape.fun <hello@mymixtape.fun>');
  expect(b.Destination.ToAddresses).toEqual(['a@example.com']);
  expect(b.Content.Simple.Body.Html.Data).toContain('Hi &lt;b&gt;');
  net.mockResolvedValue(new Response('no: a@example.com', { status: 400 }));
  await expect(ses('AKIDTEST', 'secret')(mail)).rejects.toThrow(/^Amazon SES said 400$/);
});
