import { FAQ, PAGES } from '@mixedtape/shared';
import { expect, it } from 'vitest';
import { llms, sitemap, withPage } from './seo';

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
it('lists the public pages only, never tapes or the admin', () => {
  expect(sitemap).toContain('/how-it-works</loc>');
  expect(sitemap).not.toMatch(/admin|\/t\/|make|sent/);
  expect(llms).toContain(FAQ[0][1]);
});
