import { defineConfig } from 'vite';
// base './' => laeuft in jedem Unterordner, z. B. https://name.github.io/repo/
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1500 } });
