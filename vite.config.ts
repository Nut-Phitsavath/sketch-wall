import { defineConfig } from 'vite';

// `--mode fixture` serves the generated dev sketches instead of the synced ones
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'fixture' ? 'fixture-public' : 'public',
  define: { __TEST_HOOK__: JSON.stringify(mode !== 'production') },
}));
