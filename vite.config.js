import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

const clientRoutes = [
  /^\/admin\/?$/,
  /^\/ask\/?$/,
  /^\/question\/[^/]+\/?$/,
  /^\/user\/[^/]+\/?$/,
]

const clientRouteFallback = {
  name: 'client-route-fallback',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const pathname = new URL(request.url, 'http://localhost').pathname
      if (clientRoutes.some(pattern => pattern.test(pathname))) request.url = '/'
      next()
    })
  },
}

export default defineConfig({
  plugins: [clientRouteFallback, react()],
  server: {
    port: 5182,
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:3019',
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
          utils: ['./clientApi.js', './helpers.js']
        }
      }
    },
    minify: 'terser',
    sourcemap: false,
    chunkSizeWarningLimit: 500
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.')
    }
  }
})
