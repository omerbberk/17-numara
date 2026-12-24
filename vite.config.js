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
      return [
        ['art', /^[a-z][a-z0-9-]*\.webp$/],
        ['models', /^dolmus-ic\.glb$/]
      ].map(([folder, pattern]) => {
        let files = [];
        try {
          files = readdirSync(new URL('./public/' + folder, import.meta.url)).filter(file => pattern.test(file));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
        return {
          tag: 'script',
          attrs: { type: 'application/json', id: folder === 'art' ? 'art-catalog' : 'model-catalog' },
          children: JSON.stringify(files),
          injectTo: 'head'
        };
      });
    }
  }]
});
