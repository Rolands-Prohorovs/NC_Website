/**
 * /sitemap.xml: every indexed page of every city in every language, with its language versions
 * (hreflang), for search engines. Login and register are left out (they are `noindex`).
 *
 * A sitemap needs absolute URLs, so it only exists when the site's address is known (`site` in
 * astro.config.mjs, from SITE_URL). That is why this is a dynamic route: without an address
 * getStaticPaths returns nothing and no file is built.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCities } from '../lib/content';
import { PAGES, isAuthPage, pageUrl, type Locale } from '../lib/pages';

export const getStaticPaths = (() =>
  import.meta.env.SITE ? [{ params: { file: 'sitemap' } }] : []) satisfies GetStaticPaths;

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async ({ site }) => {
  const abs = (path: string) => escape(new URL(path, site).href);
  const urls: string[] = [];
  for (const city of await getCities()) {
    for (const page of PAGES) {
      if (isAuthPage(page)) continue;
      const locs = city.languages.map((lang): Locale => ({ city: city.id, lang, languages: city.languages }));
      const alternates = locs
        .map((l) => `    <xhtml:link rel="alternate" hreflang="${l.lang}" href="${abs(pageUrl(l, page))}"/>`)
        .join('\n');
      for (const loc of locs) {
        urls.push(`  <url>\n    <loc>${abs(pageUrl(loc, page))}</loc>\n${alternates}\n  </url>`);
      }
    }
  }
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    `${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
