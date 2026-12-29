import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { ElMessageBox } from 'element-plus'

export interface HxFormGuardOptions {
  active?: Ref<boolean>
  confirmDiscard?: () => boolean | Promise<boolean>
  beforeUnload?: boolean
}

/** For JSON form data. Call markClean after loading a different record. */
export function useFormGuard<T extends object>(model: Ref<T>, options: HxFormGuardOptions = {}) {
  const snapshot = () => JSON.stringify(model.value)
  const original = ref(snapshot())
  const dirty = computed(()=>snapshot() !== original.value)
  const saving = ref(false), error = ref(''), confirming = ref(false)
  const active = () => options.active?.value ?? true
  let revision = 0
  function invalidate() {
    revision++
    saving.value = confirming.value = false
    error.value = ''
  }
  if (options.active) watch(options.active, invalidate, { flush:'sync' })
  onScopeDispose(invalidate)
  if (typeof window !== 'undefined' && options.beforeUnload !== false) {
    const prevent = (e:BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true }
    watch(()=>active() && (dirty.value || saving.value), (protect,_,cleanup)=>{
      if (protect) {
        window.addEventListener('beforeunload',prevent)
        cleanup(()=>window.removeEventListener('beforeunload',prevent))
      }
    }, {immediate:true})
  }
  function markClean() {
    invalidate()
    original.value = snapshot()
  }
  function restore() {
    if (saving.value) return
    model.value = JSON.parse(original.value)
    error.value = ''
  }
  async function beforeClose() {
    if (saving.value || confirming.value) return false
    if (!dirty.value) return true
    const token = revision
    const captured = snapshot()
    confirming.value = true
    try {
      const discard = options.confirmDiscard
        ? await options.confirmDiscard()
        : await ElMessageBox.confirm('关闭后将丢弃尚未保存的修改。','放弃修改？',{
          type:'warning',confirmButtonText:'放弃修改',cancelButtonText:'继续编辑',
        }).then(()=>true)
      if (!discard || token !== revision || snapshot() !== captured) return false
      restore()
      return true
    } catch { return false }
    finally { if (token === revision) confirming.value = false }
  }
  async function save(write:(data:T)=>Promise<unknown>) {
    if (saving.value || confirming.value || !active()) return false
    const token = revision, captured = snapshot()
    saving.value = true
    error.value = ''
    try {
      const result = await write(JSON.parse(captured))
      if (token !== revision) return false
      if (result === false) throw new Error('保存失败，请重试')
      original.value = captured
      if (dirty.value) error.value = '保存期间又有修改，请再次保存。'
      return !dirty.value
    } catch (e) {
      if (token === revision) error.value = e instanceof Error && e.message ? e.message : '保存失败，请重试'
      return false
    } finally { if (token === revision) saving.value = false }
  }
  return { dirty, saving, error, save, markClean, restore, beforeClose }
}
