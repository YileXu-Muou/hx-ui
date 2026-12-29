import { ref } from 'vue'
import { HxMessage } from './feedback'

export function useCopy() {
  const copying=ref(false)
  async function copy(text:string) {
    if (copying.value || !text) return false
    copying.value=true
    try {
      await navigator.clipboard.writeText(text)
      HxMessage.success('已复制')
      return true
    } catch {
      HxMessage.warning('无法访问剪贴板，请选中文字手动复制')
      return false
    } finally { copying.value=false }
  }
  return { copy, copying }
}
