import pkg from './package.json' with { type: 'json' }
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { buildInfo, contentSecurityPolicy } from '@travellingkorrigan/kit/vite'

export default defineConfig({
  define: buildInfo(pkg.version),
  base: './',
  plugins: [
    contentSecurityPolicy(),
    VitePWA({
      manifest: {
        name: 'Scoundrel Korrigan',
        short_name: 'Scoundrel Korrigan',
        lang: 'fr',
        background_color: '#142331',
        theme_color: '#142331',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon.png', sizes: '512x512', type: 'image/png' }
        ]
      },
      workbox: { globPatterns: ['**/*.{html,js,css,woff,woff2,webp,png,mp3}'] }
    })
  ]
})
