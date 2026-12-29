import { reactive, type Ref } from 'vue'

type Read = (label: string, url: string, options: Pick<RequestInit, 'headers'>, page?: Ref<number>) => Promise<any>
type Query = (read: Read, current: () => boolean) => Promise<void>

// One instance per independently refreshed list or group of lists.
// A successful empty response is a result. A failed read never supplies replacement rows.
export function useListLoad(initialLoading = true) {
  let revision = 0
  const results = reactive(new Set<string>())
  const errors = reactive(new Map<string, string>())
  const state = reactive({
    loading: initialLoading,
    get error() { return [...errors.values()].join('，') },
    has(label: string) { return results.has(label) },
    failed(label: string) { return errors.has(label) || errors.has('') },
    async run(query: Query, { silent = false } = {}) {
      const ticket = ++revision
      const current = () => ticket === revision
      if (!silent || !results.size) state.loading = true
      errors.clear()
      const failures = new Map<string, string>()
      const received = new Set<string>()
      const read: Read = async (label, url, options, page) => {
        try {
          const response = await fetch(url, options)
          if (!response.ok) {
            const problem = await response.json().catch(() => null)
            const fields = Array.isArray(problem?.errors)
              ? problem.errors.map((item: { message?: string }) => item?.message).filter(Boolean).join('；')
              : ''
            const reason = fields || problem?.detail || problem?.message || `请求失败（HTTP ${response.status}）`
            failures.set(label, `${label}加载失败，${reason}`)
            return
          }
          const data = await response.json()
          if (!data || typeof data !== 'object') throw new SyntaxError()
          // 删除最后一行时先取得有效页，避免先渲染空页再触发分页器的普通翻页。
          if (silent && page && current() && page.value > 1 && !data.items?.length) {
            const [path, query] = url.split('?')
            const params = new URLSearchParams(query)
            const size = Number(params.get('page_size'))
            const last = Math.max(1, Math.ceil(Number(data.total) / size))
            if (size > 0 && last < Number(params.get('page'))) {
              params.set('page', String(last))
              const result = await read(label, path + '?' + params, options)
              if (current() && result) page.value = last
              return result
            }
          }
          received.add(label)
          return data
        } catch (error) {
          failures.set(label, label + (error instanceof SyntaxError ? '返回数据格式异常' : '网络异常，加载失败'))
        }
      }
      try {
        await query(read, current)
      } catch (error) {
        failures.set('', error instanceof Error ? error.message : '加载失败，请稍后重试')
      } finally {
        if (current()) {
          for (const label of received) results.add(label)
          for (const [label, reason] of failures) errors.set(label, silent ? '操作已成功，' + reason : reason)
          state.loading = false
        }
      }
    },
  })
  return state
}
