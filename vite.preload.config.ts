import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    outDir: '.vite/build',
    emptyOutDir: false,
    lib: {
      entry: 'src/electron/preload.ts',
      formats: ['cjs'],
      name: 'preload',
      fileName: 'preload',
    },
    rollupOptions: {
      external: ['electron'],
    },
  },
})

