import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: { entry: { index: 'src/library.ts', grid: 'src/grid.ts', icons: 'src/icons.ts' }, formats: ['es'], cssFileName: 'style' },
    rollupOptions: { external: ['@lucide/vue','fflate','vue','element-plus','@element-plus/icons-vue'] }
  }
})
