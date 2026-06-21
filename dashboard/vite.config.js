import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Proxy /auth, /applications, /profile to the backend
    // so in dev you never hit CORS issues
    proxy: {
      '/auth':         'http://localhost:5000',
      '/applications': 'http://localhost:5000',
      '/profile':      'http://localhost:5000',
      '/health':       'http://localhost:5000',
    },
  },
})
