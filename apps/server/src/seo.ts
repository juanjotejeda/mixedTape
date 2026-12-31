import { ABOUT, FAQ, HOW, ORIGIN, PAGES } from '@mixedtape/shared';
import { withTags } from './tapes';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const org = { '@type': 'Organization', '@id': `${ORIGIN}/#org`, name: 'mymixtape.fun', url: `${ORIGIN}/`, logo: `${ORIGIN}/icon-512.png`, email: 'hello@mymixtape.fun' };

/** Facts for search engines, as schema.org data. */
function facts(path: string) {
  if (path === '/') return [org,
    { '@type': 'WebSite', '@id': `${ORIGIN}/#site`, name: 'mymixtape.fun', url: `${ORIGIN}/`, inLanguage: 'en', publisher: { '@id': org['@id'] } },
    { '@type': 'WebApplication', name: 'mymixtape.fun', url: `${ORIGIN}/`, description: ABOUT, applicationCategory: 'MultimediaApplication', operatingSystem: 'Any (web browser)',
      image: `${ORIGIN}/og.jpg`, isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, featureList: HOW.map(([n]) => n), publisher: { '@id': org['@id'] } }];
  if (path === '/how-it-works') return [{ '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
}

/** The page's words, for readers that don't run the app (most AI crawlers). The app replaces them as soon as it starts. */
function words(path: string) {
  const how = `<h2>How it works</h2><ol>${HOW.map(([n, t]) => `<li><b>${esc(n)}.</b> ${esc(t)}</li>`).join('')}</ol>`;
  const body = path === '/' ? `<h1>Mixtapes of songs your friends have never heard</h1><p>${esc(ABOUT)}</p>${how}`
    : path === '/how-it-works' ? `<h1>How to send a digital mixtape</h1><p>${esc(ABOUT)}</p>${how}<h2>Questions</h2>${FAQ.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}`
    : `<h1>${esc(PAGES[path].title.split(' | ')[0])}</h1><p>${esc(PAGES[path].description)}</p>`;
  return `<section class="wrap legal late">${body}<p><a href="/">Home</a> · <a href="/how-it-works">How it works</a> · <a href="/privacy">Privacy policy</a> · <a href="/terms">Terms</a> · <a href="/imprint">Imprint (Impressum)</a></p></section>`;
}

/** index.html with a public page's own title, description, address, facts and words. */
export function withPage(html: string, path: string) {
  const { title, description } = PAGES[path], url = ORIGIN + path, data = facts(path);
  const tags = `<meta name="description" content="${esc(description)}">
    <link rel="canonical" href="${url}">
    <meta property="og:title" content="${esc(title.replace(' | mymixtape.fun', ''))}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:image" content="${ORIGIN}/og.jpg">
    <meta property="og:site_name" content="mymixtape.fun">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:alt" content="A red cassette in a tape deck, next to the mymixtape.fun logo">
    <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
    <meta property="og:url" content="${url}"><meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">${data ? `
    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replace(/</g, '\\u003c')}</script>` : ''}`;
  return withTags(html, tags).replace(/<title>.*<\/title>/, () => `<title>${esc(title)}</title>`).replace('<div id="root"></div>', () => `<div id="root">${words(path)}</div>`);
}

export const robots = `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;
export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(PAGES).map((p) => `  <url><loc>${ORIGIN}${p}</loc></url>`).join('\n')}\n</urlset>\n`;
export const llms = `# mymixtape.fun

> ${ABOUT}

## How it works

${HOW.map(([n, t], i) => `${i + 1}. ${n}: ${t}`).join('\n')}

## Questions

${FAQ.map(([q, a]) => `### ${q}\n${a}`).join('\n\n')}

## Pages

${Object.entries(PAGES).map(([p, { title, description }]) => `- [${title.split(' | ')[0]}](${ORIGIN}${p}): ${description}`).join('\n')}
`;
