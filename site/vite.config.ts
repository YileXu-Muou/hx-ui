import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath } from 'node:url'
const local = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  plugins: [vue(), viteSingleFile()],
  resolve: { alias: [
    { find: '@hx/ui/icons', replacement: local('../src/icons.ts') },
    { find: '@hx/ui/grid', replacement: local('../src/grid.ts') },
    { find: '@hx/ui', replacement: local('../src/index.ts') }
  ] },
  build: {outDir:local('../showcase'),emptyOutDir:true},
  server: { fs:{ allow:[local('../')] } }
})
