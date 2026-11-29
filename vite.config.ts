import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// `--mode fixture` serves the generated dev sketches; `--mode empty` an empty manifest (e2e only)
const PUBLIC: Record<string, string> = { fixture: 'fixture-public', empty: 'tests/fixtures/empty' };

// the link-preview image URL carries the manifest's time, so chat apps re-fetch it when the wall changes
const ogVersion = (dir: string) => {
  try { return JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8')).generated.replace(/\D/g, '').slice(0, 14); }
  catch { return '0'; }
};

export default defineConfig(({ mode }) => {
  const publicDir = PUBLIC[mode] ?? 'public';
  return {
    base: './',
    publicDir,
    build: { outDir: mode === 'empty' ? 'dist-empty' : 'dist', chunkSizeWarningLimit: 800 },
    define: { __TEST_HOOK__: JSON.stringify(mode !== 'production') },
    plugins: [{ name: 'og-version', transformIndexHtml: (html: string) => html.replace('%OG_V%', ogVersion(publicDir)) }],
  };
});
