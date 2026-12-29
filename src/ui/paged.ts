import { onScopeDispose, ref, shallowRef } from 'vue'

export type HxKey = string | number
export interface HxPageParams {
  keyword: string
  page: number
  pageSize: number
  signal: AbortSignal
}
export type HxPageRequest<T = any> = (params: HxPageParams) => Promise<{ rows: T[]; total: number }>
export interface HxRemoteOption {
  value: HxKey
  label: string
  disabled?: boolean
}

/** Invalidate the old request on input, before the debounce timer runs. */
export function usePaged<T>(request: HxPageRequest<T>, size: () => number, key: (row:T) => HxKey) {
  const rows = shallowRef<T[]>([])
  const total = ref(0), page = ref(1), keyword = ref(''), error = ref(''), loading = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  function cancel() {
    clearTimeout(timer)
    controller?.abort()
    loading.value = false
  }
  function load(next = 1, text = keyword.value, delay = 0) {
    cancel()
    const { signal } = controller = new AbortController()
    page.value = next
    keyword.value = text
    loading.value = true
    error.value = ''
    rows.value = []
    if (next === 1) total.value = 0
    const run = async () => {
      try {
        const pageSize = size()
        if (!Number.isSafeInteger(pageSize) || pageSize < 1) throw new Error('每页条数必须是正整数')
        const result = await request({keyword:text.trim(),page:next,pageSize,signal})
        if (signal.aborted) return
        if (!Array.isArray(result?.rows) || !Number.isInteger(result.total) || result.total < result.rows.length)
          throw new Error('分页结果需要 rows 和有效的 total')
        const keys = result.rows.map(key)
        if (keys.some(id => typeof id === 'string' ? !id.trim() : !Number.isFinite(id)) || new Set(keys.map(String)).size !== keys.length)
          throw new Error('选项标识不能为空或重复')
        total.value = result.total
        rows.value = result.rows
      } catch (e) {
        if (!signal.aborted) error.value = e instanceof Error && e.message ? e.message : '加载失败，请重试'
      } finally {
        if (!signal.aborted) loading.value = false
      }
    }
    if (delay > 0) timer = setTimeout(run,delay)
    else void run()
  }
  onScopeDispose(cancel)
  return { rows, total, page, keyword, loading, error, load, cancel }
}
