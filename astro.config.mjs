import { defineConfig } from 'astro/config';

const site = process.env.PUBLIC_SITE_URL || 'https://tu-usuario.github.io';
const rawBase = process.env.PUBLIC_BASE_PATH || '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  output: 'static',
  site,
  base,
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
});

