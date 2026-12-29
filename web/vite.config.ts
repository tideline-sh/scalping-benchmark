import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function fendiveCollectorPlugin(publishableKey: string, baseUrl: string): Plugin {
  const key = publishableKey.trim();
  const endpoint = (baseUrl.trim() || 'https://fendive.com').replace(/\/+$/, '');

  return {
    name: 'scalpbench-fendive-collector',
    transformIndexHtml() {
      if (!key) return [];
      return [
        {
          tag: 'script',
          attrs: {
            async: true,
            src: `${endpoint}/_fendive/sdk.js`,
            'data-key': key,
          },
          injectTo: 'head',
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const fendiveKey =
    env.VITE_FENDIVE_PUBLISHABLE_KEY ||
    env.FENDIVE_PUBLISHABLE_KEY ||
    process.env.VITE_FENDIVE_PUBLISHABLE_KEY ||
    process.env.FENDIVE_PUBLISHABLE_KEY ||
    '';
  const fendiveBaseUrl =
    env.VITE_FENDIVE_BASE_URL ||
    env.FENDIVE_BASE_URL ||
    process.env.VITE_FENDIVE_BASE_URL ||
    process.env.FENDIVE_BASE_URL ||
    'https://fendive.com';

  return {
    base: '/',
    plugins: [react(), fendiveCollectorPlugin(fendiveKey, fendiveBaseUrl)],
    build: {
      outDir: 'dist',
      sourcemap: false,
      target: 'es2020',
      rollupOptions: {
        output: {
          manualChunks: {
            charts: ['lightweight-charts'],
          },
        },
      },
    },
  };
});
