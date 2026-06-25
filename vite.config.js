import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5182,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3019',
        changeOrigin: true
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          lucide: ['lucide-react'],
          utils: ['./src/utils/api.js', './src/utils/helpers.js']
        }
      }
    },
    minify: 'terser',
    sourcemap: false,
    chunkSizeWarningLimit: 500
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
})