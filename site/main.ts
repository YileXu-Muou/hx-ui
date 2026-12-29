import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import { createPreferences, preferencesKey } from '@hx/ui'
import '../src/theme.css'
import App from './App.vue'
import { createApp, ref, watchEffect } from 'vue'
import './site.css'

let storage: Storage | undefined
try { storage = window.localStorage } catch { /* private browsing */ }
const preferences = createPreferences({ storage, account: '演示用户', namespace: 'hx-showcase' })
const scheme = matchMedia('(prefers-color-scheme: dark)')
const dark = ref(scheme.matches)
scheme.addEventListener('change', () => { dark.value = scheme.matches })
watchEffect(() => {
  document.documentElement.dataset.hxMotion=preferences.motion
  const mode = preferences.colorMode
  document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && dark.value))
})
createApp(App).use(ElementPlus, { locale: zhCn }).provide(preferencesKey, preferences).mount('#app')
