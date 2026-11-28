import { defineConfig } from 'vite';

// `--mode fixture` serves the generated dev sketches; `--mode empty` an empty manifest (e2e only)
const PUBLIC: Record<string, string> = { fixture: 'fixture-public', empty: 'tests/fixtures/empty' };

export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: PUBLIC[mode] ?? 'public',
  build: { outDir: mode === 'empty' ? 'dist-empty' : 'dist', chunkSizeWarningLimit: 800 },
  define: { __TEST_HOOK__: JSON.stringify(mode !== 'production') },
}));
