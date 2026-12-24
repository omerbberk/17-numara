import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core';
          if (id.endsWith('/three/build/three.module.js')) return 'three-renderer';
        }
      }
    }
  },
  plugins: [{
    name: 'local-art-catalog',
    transformIndexHtml() {
      let files = [];
      try {
        files = readdirSync(new URL('./public/art/', import.meta.url))
          .filter(file => /^[a-z][a-z0-9-]*\.webp$/.test(file));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      return [{
        tag: 'script',
        attrs: { type: 'application/json', id: 'art-catalog' },
        children: JSON.stringify(files),
        injectTo: 'head'
      }];
    }
  }]
});
