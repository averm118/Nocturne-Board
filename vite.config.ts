import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        // Split the two heavy vendors out so a board-only edit doesn't
        // invalidate the whole cached bundle.
        manualChunks(id) {
          if (id.includes('@supabase')) return 'supabase'
          if (id.includes('@dnd-kit')) return 'dnd'
        },
      },
    },
  },
})
