/**
 * /robots.txt. Everything may be crawled except the static data files the pages load (daily
 * task pools). Login and register are not blocked here: they carry `noindex`, which crawlers
 * only see if they may fetch the page. The Sitemap line needs the site's address (`site` in
 * astro.config.mjs).
 */
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const lines = ['User-agent: *', 'Disallow: /data/'];
  if (site) lines.push('', `Sitemap: ${new URL('/sitemap.xml', site).href}`);
  return new Response(`${lines.join('\n')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
