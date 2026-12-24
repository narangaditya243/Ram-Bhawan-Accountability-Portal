import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Port 8787 because that is the localhost callback registered with the Google client.
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  server: { port: 8787, strictPort: true },
});
