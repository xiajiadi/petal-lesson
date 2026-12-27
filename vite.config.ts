import { defineConfig } from 'vite'
import { cpSync, mkdirSync } from 'node:fs'
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'pdf-cjk',
      apply: 'build',
      writeBundle() {
        mkdirSync('dist/cmaps', { recursive: true })
        cpSync('node_modules/pdfjs-dist/cmaps', 'dist/cmaps', { recursive: true })
      },
    },
  ],
})
