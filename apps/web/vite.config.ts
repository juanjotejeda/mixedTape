import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';

/** A brotli copy beside each script, style and drawing: about 15% smaller than the gzip the host makes. The server sends it (app.ts). */
const brotli = { name: 'brotli', apply: 'build' as const, writeBundle({ dir }: { dir?: string }) {
  for (const f of readdirSync(`${dir}/assets`)) if (/\.(js|css|svg)$/.test(f)) writeFileSync(`${dir}/assets/${f}.br`, brotliCompressSync(readFileSync(`${dir}/assets/${f}`)));
} };

export default defineConfig({
  plugins: [react(), brotli],
  server: { proxy: { '/api': 'http://localhost:3000' } },
  // Fonts stay files: the CSP allows fonts only from 'self', not inlined data: URLs.
  build: { assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined) },
});
