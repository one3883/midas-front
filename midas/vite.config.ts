import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { codexSave } from './scripts/codex-save.ts'

// https://vite.dev/config/
export default defineConfig({
  // 개발 도구의 떠 있는 버튼이 모바일 게임의 메뉴 터치를 가린다.
  devtools: false,
  // 도감 화면(codex.html)은 개발 서버에서만 연다. 유료 아이콘이 배포되지 않게 아래 input에 넣지 않는다
  plugins: [react(), codexSave(resolve(import.meta.dirname, 'data/codex'))],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        observe: resolve(import.meta.dirname, 'observe.html'),
        ferry: resolve(import.meta.dirname, 'ferry.html'),
        battleDd: resolve(import.meta.dirname, 'battle-dd.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) return 'phaser';
          if (id.includes('/art/portraits/') || id.includes('\\art\\portraits\\')) return 'portraits';
        },
      },
    },
  },
})
