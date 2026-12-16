import { defineConfig } from 'astro/config';

// Deployed to https://alinascott.github.io/BelizeBib/ (GitHub Pages project site).
// For local preview (npm run dev) the base is '/'. Override with SITE / BASE env vars if the address changes.
const isBuild = process.argv.includes('build');
export default defineConfig({
  site: process.env.SITE || 'https://alinascott.github.io',
  base: process.env.BASE ?? (isBuild ? '/BelizeBib' : '/'),
  trailingSlash: 'always',
});
