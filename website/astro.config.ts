import { fileURLToPath } from 'node:url';

import { defineConfig } from 'astro/config';

// Minimal placeholder site for this fork. Publishing is intentionally disabled; there is no deployment config.
export default defineConfig({
  trailingSlash: 'never',
  vite: {
    resolve: { tsconfigPaths: false },
    build: { rolldownOptions: { tsconfig: fileURLToPath(new URL('tsconfig.json', import.meta.url)) } },
  },
});
