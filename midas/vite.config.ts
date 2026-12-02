import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  build: {
    // 페이지가 둘이다: index.html = 등잔주 게임, observe.html = React 관찰 모드
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        observe: resolve(import.meta.dirname, 'observe.html'),
      },
    },
  },
})
