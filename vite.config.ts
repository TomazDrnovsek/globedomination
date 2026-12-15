import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/action/land.generated.ts')) return 'action-atlas'
          if (id.includes('node_modules/three/build/three.core')) return 'core'
          if (id.includes('node_modules/three/')) return 'webgl'
        },
      },
    },
  },
})
