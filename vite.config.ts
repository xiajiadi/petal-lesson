import { defineConfig } from 'vite'
import { cpSync, mkdirSync, readFileSync } from 'node:fs'
export default defineConfig({
  base: './',
  // Keep the text available even if a separate Pages request stalls.
  define: {
    __USER_GUIDE__: JSON.stringify(
      readFileSync(new URL('./public/guide/index.html', import.meta.url), 'utf8'),
    ),
  },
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
