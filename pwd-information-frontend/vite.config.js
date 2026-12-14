import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: process.env.VERCEL_ENV === 'preview' ? {
    'import.meta.env.VITE_SMS_PREVIEW': 'true',
    'import.meta.env.VITE_SERVER_AUTH': JSON.stringify('false'),
  } : {},
  server: {
    port: 5173,
    strictPort: true,
    host: true,
    proxy: {
      '/api': 'http://localhost:8081'
    }
  }
})
