// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  // The site's public address, e.g. SITE_URL=https://example.fi npm run build. Needed for the
  // absolute URLs in canonical links, link previews (og:url) and sitemap.xml; while it is not
  // set (the domain isn't bought yet) those are left out and there is no sitemap.
  site: process.env.SITE_URL || undefined,
  integrations: [react()],
});
