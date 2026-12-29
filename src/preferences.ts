import type { HxViewSet } from './ui/gridViews'
import { getCurrentInstance, inject, reactive, type App, type InjectionKey } from 'vue'
import { ElMessage } from 'element-plus'

export const DENSITY_OPTIONS = [
  { value: 'compact', label: '紧凑', height: 32 },
  { value: 'normal', label: '正常', height: 38 },
  { value: 'comfortable', label: '稀疏', height: 44 },
] as const
export type GridDensity = typeof DENSITY_OPTIONS[number]['value']
export const MOTION_OPTIONS = [
  {value:'system',label:'跟随系统'}, {value:'standard',label:'标准'},
  {value:'reduced',label:'减少'}, {value:'off',label:'关闭'},
] as const
export type MotionMode = typeof MOTION_OPTIONS[number]['value']
export type ColorMode = 'light' | 'dark' | 'system'

export interface ColPrefItem {
  colId: string
  visible: boolean
  pinned?: 'left' | null
}

export interface SetFilterPrefEntry {
  filterType: 'set'
  values: (string | null)[]
}

export interface DefaultSortPref {
  sortBy: string
  sortDir: 'asc' | 'desc'
}

export interface UserGridPref {
  view_key: string
  views?: HxViewSet
  col_prefs?: ColPrefItem[]
  col_widths?: Record<string, number>
  density?: string
  default_filters?: Record<string, SetFilterPrefEntry>
  default_sort?: DefaultSortPref | null
  page_filters?: Record<string, any>
  updated_at?: string
}

// A synchronous adapter keeps changes atomic. Mount a new provider on account change.
export interface PreferenceStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}
export function createPreferences(options: {
  account?: string
  namespace?: string
  storage?: PreferenceStorage
  onError?: (error: unknown) => void
} = {}) {
  const { storage, account = '访客', namespace = 'hx-ui' } = options
  if (storage && !options.account?.trim()) throw new Error('持久化偏好需要指定账号')
  const prefix = JSON.stringify([namespace, account]) + ':'
  const cache = reactive(new Map<string, UserGridPref>())
  function report(e: unknown) {
    if (options.onError) options.onError(e)
    else ElMessage.error('偏好设置读写失败，请检查存储权限')
  }
  function getPref(key: string): UserGridPref {
    if (!cache.has(key)) {
      let data: UserGridPref = { view_key: key }
      try {
        const raw = storage?.getItem(prefix + key)
        if (raw) {
          const value = JSON.parse(raw)
          if (value?.view_key !== key || (value.col_prefs && !Array.isArray(value.col_prefs))) throw Error('无效的偏好数据')
          data = value
        }
      } catch (e) { report(e) }
      cache.set(key, data)
    }
    return cache.get(key)!
  }
  function update(key: string, patch: Partial<UserGridPref>) {
    try {
      const data = JSON.stringify({ ...getPref(key), ...patch })
      storage?.setItem(prefix + key, data)
      cache.set(key, JSON.parse(data))
      return true
    } catch (e) { report(e); return false }
  }
  const display = '__appearance__'
  return {
    account, scopeLabel: storage ? '按账号保存' : '本次使用', hydratedSeq: 0,
    getPref,
    get globalDensity(): GridDensity {
      const density = getPref(display).density
      return DENSITY_OPTIONS.find(o => o.value === density)?.value ?? 'normal'
    },
    get rowHeight() { return DENSITY_OPTIONS.find(o => o.value === this.globalDensity)!.height },
    get colorMode(): ColorMode {
      const mode = getPref(display).page_filters?.mode
      return mode === 'dark' || mode === 'system' ? mode : 'light'
    },
    get motion(): MotionMode {
      const value = getPref(display).page_filters?.motion
      return MOTION_OPTIONS.find(option=>option.value===value)?.value ?? 'system'
    },
    saveMotion: (motion: MotionMode) => update(display,{page_filters:{...getPref(display).page_filters,motion}}),
    saveDensity: (density: GridDensity) => update(display, { density }),
    saveColorMode: (mode: ColorMode) => update(display, { page_filters: { ...getPref(display).page_filters, mode } }),
    saveColPrefs: (key: string, col_prefs: ColPrefItem[]) => update(key, { col_prefs }),
    saveColWidths: (key: string, col_widths: Record<string, number>) => update(key, { col_widths }),
    resetColumns: (key: string) => update(key, { col_prefs: undefined, col_widths: undefined }),
    saveGridViews: (key:string, views:HxViewSet) => update(key,{views}),
    saveFormLayout: (key: string, page_filters: Record<string, unknown>) => update(key, { page_filters }),
    saveDefaultFilters: (key: string, data: {
      defaultFilters: Record<string, SetFilterPrefEntry>
      defaultSort: DefaultSortPref | null
      pageFilters?: Record<string, unknown>
    }) => update(key, { default_filters: data.defaultFilters, default_sort: data.defaultSort, page_filters: data.pageFilters }),
    clearDefaultFilters: (key: string) => update(key, { default_filters: {}, default_sort: null, page_filters: {} })
  }
}

export type Preferences = ReturnType<typeof createPreferences>
export const preferencesKey: InjectionKey<Preferences> = Symbol('hx-preferences')
const defaults = new WeakMap<App, Preferences>()
export function usePreferences(): Preferences {
  const provided = inject(preferencesKey, null)
  if (provided) return provided
  const app = getCurrentInstance()!.appContext.app
  if (!defaults.has(app)) defaults.set(app, createPreferences())
  return defaults.get(app)!
}
