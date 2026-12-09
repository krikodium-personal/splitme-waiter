import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const native = mode === 'native';
  const env = loadEnv(native ? 'production' : mode, '.', 'VITE_');
  return {
    base: native ? './' : '/waiter/',
    server: {
      port: 3000,
      host: '0.0.0.0',
      strictPort: true, // OBLIGATORIO: este proyecto siempre usa puerto 3000
    },
    plugins: [
      react(),
      tailwindcss(),
      // En la app nativa no hay service worker: el push va por el sistema (APNs/FCM)
      ...(native ? [] : [VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
      })]),
    ],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(env.VITE_SUPABASE_URL),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(env.VITE_SUPABASE_ANON_KEY),
    },
    resolve: {
      alias: { '@': path.resolve(__dirname, './src') },
    },
  };
});
