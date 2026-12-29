import { watch, type Ref } from 'vue'
import { ElMessage } from 'element-plus'

// Only an explicit open may show the drawer or initialize its form. A writeback
// belongs to the currently displayed record and expires on close or navigation.
export function useDetailRead<T extends object>(config: {
  visible: Ref<boolean>
  record: Ref<T | null>
  fetch: (id: number) => Promise<Response>
  loading?: Ref<boolean>
  idOf?: (record: T) => number
  prepare?: (data: T, id: number) => T
  onOpen?: (data: T, id: number) => void
  onError?: (message: string) => void
}) {
  const { visible, record, loading } = config
  const idOf = config.idOf ?? ((row: T) => (row as { id?: number }).id)
  let revision = 0
  watch(visible, open => {
    if (!open) {
      revision++
      if (loading) loading.value = false
    }
  }, { flush: 'sync' })

  async function read(id: number, initial: boolean) {
    if (!initial && (!visible.value || !record.value || idOf(record.value) !== id)) return
    const ticket = ++revision
    if (initial && loading) {
      record.value = null
      loading.value = true
      visible.value = true
    }
    let denied = false
    try {
      const response = await config.fetch(id)
      denied = [401, 403, 404].includes(response.status)
      const data = await response.json().catch(() => null)
      if (ticket !== revision) return
      if (!response.ok || !data || idOf(data) !== id) {
        throw new Error(data?.detail || '读取详情失败，请重试')
      }
      const next = config.prepare ? config.prepare(data, id) : data
      if (!initial && (!visible.value || !record.value || idOf(record.value) !== id)) return
      record.value = next
      if (initial) {
        visible.value = true
        config.onOpen?.(next, id)
      }
    } catch (error) {
      if (ticket !== revision) return
      if (denied || initial) {
        record.value = null
        visible.value = false
      }
      const reason = error instanceof Error && !(error instanceof TypeError) ? error.message : '读取详情失败，请重试'
      const message = initial ? reason : '操作已成功，' + reason
      if (config.onError) config.onError(message)
      else ElMessage.error(message)
    } finally {
      if (ticket === revision && loading) loading.value = false
    }
  }
  return {
    open: (id: number) => read(id, true),
    refresh: (id: number) => read(id, false),
  }
}
