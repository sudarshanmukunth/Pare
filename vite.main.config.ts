import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    outDir: '.vite/build',
    emptyOutDir: false,
    lib: {
      entry: 'src/electron/main.ts',
      formats: ['cjs'],
      name: 'main',
      fileName: 'main',
    },
    rollupOptions: {
      // Native modules must not be bundled, or .node bindings won't resolve.
      external: ['electron', 'better-sqlite3', 'bindings'],
    },
  },
})

