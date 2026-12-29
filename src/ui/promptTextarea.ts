import { h, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import HxTextarea from './HxTextarea.vue'

/** 非空原因弹窗。取消沿用 MessageBox 的拒绝语义，确认时保留原始换行。 */
export async function promptTextarea(message: string, title: string, options: {
  inputValue?: string
  inputErrorMessage: string
  confirmButtonText?: string
}) {
  const value = ref(options.inputValue ?? '')
  const invalid = ref(false)
  await ElMessageBox.confirm(() => h('div', [
    h('div', message),
    h(HxTextarea, {
      modelValue: value.value,
      ariaLabel: title,
      'onUpdate:modelValue': (text: string) => {
        value.value = text
        if (text.trim()) invalid.value = false
      },
    }),
    invalid.value && h('div', { role: 'alert', style: { color: 'var(--red)' } }, options.inputErrorMessage),
  ]), title, {
    confirmButtonText: options.confirmButtonText ?? '确定',
    beforeClose(action, _instance, done) {
      if (action === 'confirm' && !value.value.trim()) invalid.value = true
      else done()
    },
  })
  return { value: value.value }
}
