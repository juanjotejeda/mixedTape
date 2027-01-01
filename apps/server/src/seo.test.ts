import { FAQ, PAGES } from '@mixedtape/shared';
import { expect, it } from 'vitest';
import { llms, sitemap, withMix, withPage } from './seo';

const index = '<head><title>x</title><!-- og: home --><meta property="og:title" content="old"><!-- /og --></head><body><div id="root"></div></body>';

it('gives every public page its own title, description, address and words', () => {
  const pages = Object.keys(PAGES).map((p) => withPage(index, p));
  expect(new Set(pages.map((h) => h.match(/<title>(.*)<\/title>/)![1])).size).toBe(pages.length);
  for (const h of pages) {
    expect(h.match(/rel="canonical"/g)).toHaveLength(1);
    expect(h).toContain('name="description"');
    expect(h).toContain('<h1>');
    expect(h).not.toContain('content="old"');
  }
});
it('carries facts that parse', () => {
  for (const p of ['/', '/how-it-works']) expect(JSON.parse(withPage(index, p).match(/ld\+json">(.*?)<\/script>/)![1])['@graph'].length).toBeGreaterThan(0);
});
it('lists public mixtapes, with a hostile title made harmless', () => {
  const m = { id: 'abc', title: '</script><b>"$&', by: 'Ana', songs: 1 };
  expect(sitemap([m])).toContain('/t/abc</loc>');
  expect(withPage(index, '/?see=mixtapes', [m])).toContain('<a href="/t/abc">&lt;/script>&lt;b>&quot;$&amp;</a>, by Ana, 1 song');
  const h = withMix(index, m);
  expect(h).not.toContain('<b>');
  expect(h.match(/<\/script>/g)).toHaveLength(1);
  expect(JSON.parse(h.match(/ld\+json">(.*?)<\/script>/)![1])['@graph'][0].name).toBe(m.title);
  expect(h).toContain('canonical" href="https://www.mymixtape.fun/t/abc"');
});
it('lists the public pages only, never private tapes or the admin', () => {
  expect(sitemap()).toContain('/how-it-works</loc>');
  expect(sitemap()).not.toMatch(/admin|\/t\/|\/make|sent/);
  expect(llms).toContain(FAQ[0][1]);
});
