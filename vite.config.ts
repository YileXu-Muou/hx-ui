import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: { entry: { index: 'src/library.ts', grid: 'src/grid.ts' }, formats: ['es'], cssFileName: 'style' },
    rollupOptions: { external: ['vue','element-plus','@element-plus/icons-vue','yb-grid','yb-grid/vue3'] }
  }
})
