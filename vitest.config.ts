import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // Vitest inherits Vite's env loading, so a developer's real `.env.local`
    // would otherwise leak in and point the suite at live Postgres — every
    // board test would try to reach the network and fail. Blanking these keeps
    // `hasSupabaseConfig` false so the tests always exercise the sandbox.
    env: {
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
    },
  },
})
