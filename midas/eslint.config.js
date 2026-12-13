import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['src/game/rules/**/*.ts', 'src/game/core/**/*.ts', 'src/game/map/{map,tiles,traces,crops,path}.ts', 'src/game/player/inventory.ts', 'src/game/units/body.ts', 'src/game/battle/{engine,autoplay,fighters}.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{
        group: ['phaser', 'phaser/**', '**/ui/**', '**/render/**', '**/world', '**/clock', '**/player/actions', '**/player/farming'],
        message: '규칙은 상태와 결과를 반환하고 입력과 화면은 호출자가 처리합니다.',
      }] }],
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'requestAnimationFrame', 'performance'],
    },
  },
])
