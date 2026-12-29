<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { YbGrid } from 'yb-grid/vue3'
import type { ColDef, GridApi, GridOptions, SetFilterModel } from 'yb-grid'
import {
  usePreferences,
  type ColPrefItem,
  type DefaultSortPref,
  DENSITY_OPTIONS,
  type SetFilterPrefEntry,
} from './preferences'

export interface GridQueryPayload {
  gridFilters: string
  filterModel: SetFilterModel
  sortBy: string
  sortDir: '' | 'asc' | 'desc'
}

export interface PageFilterChip {
  key: string
  label: string
  valueText: string
}

export interface PageFilterBinding {
  getValues: () => Record<string, any>
  applyValues: (saved: Record<string, any>, opts: { reload: boolean }) => void
  resetValues?: () => void
  describe?: (values: Record<string, any>) => PageFilterChip[]
}

interface FilterRuleDraft {
  id: number
  field: string
  values: string[]
}

const BLANK_VALUE_TOKEN = '__YB_BLANK__'
const INTERNAL_COL_IDS = new Set(['_sel', '_actions', '_ops'])
function normalizeFilterModel(raw?: Record<string, SetFilterPrefEntry> | SetFilterModel | null): Record<string, SetFilterPrefEntry> {
  const out: Record<string, SetFilterPrefEntry> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, entry] of Object.entries(raw)) {
    if (!entry || (entry.filterType && entry.filterType !== 'set')) continue
    if (!Array.isArray(entry.values) || entry.values.length === 0) continue
    out[k] = {
      filterType: 'set',
      values: entry.values.map((v) => (v === null || v === undefined ? null : String(v))),
    }
  }
  return out
}

function stableStringify(val: unknown): string {
  if (val === null || val === undefined) return 'null'
  if (typeof val !== 'object') return JSON.stringify(val)
  if (Array.isArray(val)) return `[${val.map((item) => stableStringify(item)).join(',')}]`
  const obj = val as Record<string, unknown>
  const keys = Object.keys(obj).sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`
}

function summarizeValues(values: (string | null)[]): string {
  const displayVals = values.map((v) => (v === null || v === '' ? '空白' : String(v)))
  return displayVals.length > 3
    ? `${displayVals.slice(0, 3).join('、')} 等${displayVals.length}项`
    : displayVals.join('、')
}

function cleanPageFilterValues(raw?: Record<string, any> | null): Record<string, any> {
  const out: Record<string, any> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v) && v.length === 0) continue
    out[k] = Array.isArray(v) ? [...v] : v
  }
  return out
}

const props = withDefaults(defineProps<{
  columnDefs: ColDef[]
  rowData: any[]
  height?: string
  minHeight?: number
  reserveBottom?: number
  fillRatio?: number
  title?: string
  storageKey?: string
  loading?: boolean
  loadFailed?: boolean
  seamless?: boolean
  selectable?: boolean
  pagination?: boolean
  serverPagination?: boolean
  total?: number
  page?: number
  pageSize?: number
  pageSizes?: number[]
  totalTestId?: string
  gridOptions?: GridOptions
  pageFilters?: PageFilterBinding
}>(), {
  height: 'auto',
  minHeight: 320,
  reserveBottom: 22,
  fillRatio: 1,
  title: '',
  storageKey: '',
  loading: false,
  seamless: false,
  selectable: false,
  pagination: true,
  serverPagination: false,
  total: 0,
  page: 1,
  pageSize: 20,
  pageSizes: () => [20, 50, 100],
  totalTestId: '',
  gridOptions: () => ({}),
  pageFilters: undefined,
})

const emit = defineEmits<{
  (e: 'query-change', payload: GridQueryPayload): void
  (e: 'selection-change', rows: any[]): void
  (e: 'row-double-clicked', row: any): void
  (e: 'grid-ready', payload: { api: GridApi }): void
  (e: 'page-change', payload: { page: number; pageSize: number }): void
}>()

const gridPrefs = usePreferences()

const staffDisplayName = computed(() =>
  gridPrefs.account,
)

const localPage = ref(1)
const localPageSize = ref(props.pageSize || 20)

const displayTotal = computed(() =>
  props.serverPagination ? Number(props.total || 0) : (props.rowData || []).length,
)
const currentPage = computed(() =>
  props.serverPagination ? Math.max(1, Number(props.page || 1)) : localPage.value,
)
const currentPageSize = computed(() =>
  props.serverPagination ? Math.max(1, Number(props.pageSize || 20)) : localPageSize.value,
)
const displayRows = computed(() => {
  const rows = props.rowData || []
  if (!props.pagination || props.serverPagination) return rows
  const start = (localPage.value - 1) * localPageSize.value
  return rows.slice(start, start + localPageSize.value)
})

watch(
  () => (props.rowData || []).length,
  (len) => {
    if (props.serverPagination) return
    if ((localPage.value - 1) * localPageSize.value >= len) {
      localPage.value = Math.max(1, Math.ceil(len / localPageSize.value))
    }
  },
)

function onPageChange(nextPage: number) {
  if (props.serverPagination) {
    emit('page-change', { page: nextPage, pageSize: currentPageSize.value })
    return
  }
  localPage.value = nextPage
}

function onPageSizeChange(nextSize: number) {
  if (props.serverPagination) {
    emit('page-change', { page: 1, pageSize: nextSize })
    return
  }
  localPageSize.value = nextSize
  localPage.value = 1
}

const gridRef = ref<{ getApi: () => GridApi | null } | null>(null)
const frameRef = ref<HTMLElement | null>(null)
const pagerRef = ref<HTMLElement | null>(null)
const apiRef = ref<GridApi | null>(null)
const isAutoHeight = computed(() => !props.height || props.height === 'auto')
const autoHeightPx = ref(Math.max(props.minHeight, 440))
const resolvedFrameHeight = computed(() => (isAutoHeight.value ? `${autoHeightPx.value}px` : props.height))
let rafId = 0
let settleTimer: ReturnType<typeof setTimeout> | null = null
let containerObserver: ResizeObserver | null = null
let visibilityObserver: IntersectionObserver | null = null

function measureAutoHeight() {
  if (!isAutoHeight.value || !frameRef.value) return
  const rect = frameRef.value.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return
  const docTop = rect.top + window.scrollY
  const pagerH = props.pagination ? (pagerRef.value?.offsetHeight || 48) : 0
  const ratio = Math.min(1, Math.max(0.25, Number(props.fillRatio) || 1))
  const available = window.innerHeight - docTop - pagerH - props.reserveBottom
  const next = Math.max(props.minHeight, Math.floor(available * ratio))
  if (Math.abs(next - autoHeightPx.value) >= 2) {
    autoHeightPx.value = next
  }
}

function scheduleMeasure() {
  if (!isAutoHeight.value) return
  if (rafId) cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    rafId = 0
    measureAutoHeight()
  })
}

onMounted(() => {
  scheduleMeasure()
  settleTimer = setTimeout(() => {
    settleTimer = null
    scheduleMeasure()
  }, 120)
  window.addEventListener('resize', scheduleMeasure, { passive: true })
  if (typeof ResizeObserver !== 'undefined') {
    const observeTarget = frameRef.value?.closest('.ys-page')
      || frameRef.value?.closest('.workspace')
      || document.body
    if (observeTarget) {
      containerObserver = new ResizeObserver(() => scheduleMeasure())
      containerObserver.observe(observeTarget)
    }
  }
  if (typeof IntersectionObserver !== 'undefined' && frameRef.value) {
    visibilityObserver = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        scheduleMeasure()
      }
    })
    visibilityObserver.observe(frameRef.value)
  }
})

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
  if (settleTimer) clearTimeout(settleTimer)
  window.removeEventListener('resize', scheduleMeasure)
  containerObserver?.disconnect()
  containerObserver = null
  visibilityObserver?.disconnect()
  visibilityObserver = null
})

const activeModel = ref<SetFilterModel>({})
const sortBy = ref('')
const sortDir = ref<'' | 'asc' | 'desc'>('')

const colSettingsOpen = ref(false)
const dialogTab = ref<'cols' | 'filters'>('cols')
const colSearch = ref('')
const dragIndex = ref<number | null>(null)
const dragOverIndex = ref<number | null>(null)
const savingDefaultFilters = ref(false)
const includePageFilters = ref(true)
const draftFilterRules = ref<FilterRuleDraft[]>([])
const draftSort = reactive<{ sortBy: string; sortDir: '' | 'asc' | 'desc' }>({ sortBy: '', sortDir: '' })
let nextRuleId = 1

let userTouchedCols = false
let userTouchedFilters = false
let appliedDefaultForStamp = ''
let isApplyingProgrammaticState = false

function getColId(def: ColDef): string {
  return String(def.colId || def.field || '')
}

function isConfigurableDef(def: ColDef): boolean {
  const id = getColId(def)
  return Boolean(id) && !INTERNAL_COL_IDS.has(id)
}

function buildDefaultPrefs(defs: ColDef[]): ColPrefItem[] {
  return defs.filter(isConfigurableDef).map((d) => ({
    colId: getColId(d),
    visible: !d.hide,
    pinned: d.pinned === 'left' ? 'left' : null,
  }))
}

function loadColPrefs(defs: ColDef[]): ColPrefItem[] {
  const defaults = buildDefaultPrefs(defs)
  if (!props.storageKey) return defaults
  const saved = gridPrefs.getPref(props.storageKey)?.col_prefs
  if (!Array.isArray(saved) || saved.length === 0) return defaults
  const defaultMap = new Map(defaults.map((item) => [item.colId, item]))
  const result: ColPrefItem[] = []
  const seen = new Set<string>()
  for (const s of saved) {
    if (!s || !defaultMap.has(s.colId) || seen.has(s.colId)) continue
    seen.add(s.colId)
    result.push({
      colId: s.colId,
      visible: s.visible !== false,
      pinned: s.pinned === 'left' ? 'left' : null,
    })
  }
  for (const d of defaults) {
    if (!seen.has(d.colId)) result.push({ ...d })
  }
  if (!result.some((item) => item.visible) && result.length > 0) {
    result[0].visible = true
  }
  return result
}

function loadWidths(): Record<string, number> {
  if (!props.storageKey) return {}
  const saved = gridPrefs.getPref(props.storageKey)?.col_widths
  return saved && typeof saved === 'object' ? { ...saved } : {}
}

const colPrefs = ref<ColPrefItem[]>(loadColPrefs(props.columnDefs))
const colWidths = ref<Record<string, number>>(loadWidths())

function saveColPrefs() {
  if (!props.storageKey) return
  userTouchedCols = true
  gridPrefs.saveColPrefs(props.storageKey, colPrefs.value)
}

function saveWidths() {
  if (!props.storageKey) return
  userTouchedCols = true
  gridPrefs.saveColWidths(props.storageKey, colWidths.value)
}

const savedPref = computed(() => (props.storageKey ? gridPrefs.getPref(props.storageKey) : undefined))

const savedDefaultFilters = computed(() => normalizeFilterModel(savedPref.value?.default_filters))
const savedDefaultSort = computed<DefaultSortPref | null>(() => {
  const s = savedPref.value?.default_sort
  if (!s || !s.sortBy || (s.sortDir !== 'asc' && s.sortDir !== 'desc')) return null
  return { sortBy: s.sortBy, sortDir: s.sortDir }
})
const savedPageFilters = computed<Record<string, any>>(() => cleanPageFilterValues(savedPref.value?.page_filters))

const defaultFilterCount = computed(() => {
  let count = Object.keys(savedDefaultFilters.value).length
  if (savedDefaultSort.value) count += 1
  if (props.pageFilters) {
    const chips = props.pageFilters.describe
      ? props.pageFilters.describe(savedPageFilters.value)
      : Object.keys(savedPageFilters.value)
    count += chips.length
  }
  return count
})

const hasDefaultFilters = computed(() => defaultFilterCount.value > 0)

const currentMatchesSavedDefault = computed(() => {
  if (!hasDefaultFilters.value) return false
  const curModel = normalizeFilterModel(activeModel.value)
  const sameFilters = stableStringify(curModel) === stableStringify(savedDefaultFilters.value)
  const curSort = sortBy.value && sortDir.value ? { sortBy: sortBy.value, sortDir: sortDir.value } : null
  const sameSort = stableStringify(curSort) === stableStringify(savedDefaultSort.value)
  if (!sameFilters || !sameSort) return false
  if (props.pageFilters && Object.keys(savedPageFilters.value).length > 0) {
    const curPage = cleanPageFilterValues(props.pageFilters.getValues())
    return stableStringify(curPage) === stableStringify(savedPageFilters.value)
  }
  return true
})

watch(
  () => props.columnDefs.map((d) => getColId(d)).join('|'),
  () => {
    colPrefs.value = loadColPrefs(props.columnDefs)
  },
)

watch(
  () => [gridPrefs.account, props.storageKey] as const,
  ([sid, sk], prev) => {
    const prevSid = prev ? prev[0] : 0
    const prevSk = prev ? prev[1] : ''
    if (sid !== prevSid || sk !== prevSk) {
      userTouchedCols = false
      userTouchedFilters = false
      appliedDefaultForStamp = ''
    }
    colPrefs.value = loadColPrefs(props.columnDefs)
    colWidths.value = loadWidths()
    if (apiRef.value) {
      nextTick(() => applySavedDefaultsIfNeeded())
    }
  },
)

watch(
  () => gridPrefs.hydratedSeq,
  () => {
    if (!userTouchedCols) {
      colPrefs.value = loadColPrefs(props.columnDefs)
      colWidths.value = loadWidths()
    }
    const api = apiRef.value || gridRef.value?.getApi()
    if (!userTouchedFilters && api) {
      nextTick(() => applySavedDefaultsIfNeeded())
    }
  },
)

const defMap = computed(() => {
  const map = new Map<string, ColDef>()
  for (const d of props.columnDefs || []) {
    const id = getColId(d)
    if (id) map.set(id, d)
  }
  return map
})

const totalColCount = computed(() => colPrefs.value.length)
const visibleColCount = computed(() => colPrefs.value.filter((p) => p.visible).length)

const filteredColItems = computed(() => {
  const kw = colSearch.value.trim().toLowerCase()
  return colPrefs.value
    .map((pref, index) => {
      const def = defMap.value.get(pref.colId)
      const label = def?.headerName || pref.colId
      return { ...pref, index, label }
    })
    .filter((item) => !kw || item.label.toLowerCase().includes(kw) || item.colId.toLowerCase().includes(kw))
})

const fieldLabels = computed(() => {
  const map: Record<string, string> = {}
  const walk = (defs: ColDef[]) => {
    for (const d of defs || []) {
      const k = getColId(d)
      if (k && d.headerName) map[k] = d.headerName
      if (Array.isArray(d.children)) walk(d.children)
    }
  }
  walk(props.columnDefs)
  return map
})

const filterableColumns = computed(() =>
  colPrefs.value
    .map((pref) => {
      const def = defMap.value.get(pref.colId)
      if (!def || def.filter === false) return null
      return {
        colId: pref.colId,
        label: def.headerName || pref.colId,
        hidden: !pref.visible,
      }
    })
    .filter((item): item is { colId: string; label: string; hidden: boolean } => item !== null),
)

const sortableColumns = computed(() =>
  colPrefs.value
    .map((pref) => {
      const def = defMap.value.get(pref.colId)
      if (!def || def.sortable === false) return null
      return {
        colId: pref.colId,
        label: def.headerName || pref.colId,
        hidden: !pref.visible,
      }
    })
    .filter((item): item is { colId: string; label: string; hidden: boolean } => item !== null),
)

const activeChips = computed(() => {
  const out: { field: string; label: string; summary: string }[] = []
  for (const [field, entry] of Object.entries(activeModel.value || {})) {
    if (!entry || entry.filterType !== 'set' || !Array.isArray(entry.values)) continue
    out.push({
      field,
      label: fieldLabels.value[field] || field,
      summary: summarizeValues(entry.values),
    })
  }
  return out
})

const activeSortChip = computed(() => {
  if (!sortBy.value || !sortDir.value) return null
  return {
    field: sortBy.value,
    label: fieldLabels.value[sortBy.value] || sortBy.value,
    dirLabel: sortDir.value === 'desc' ? '降序' : '升序',
  }
})

const savedFilterChips = computed(() => {
  const out: { field: string; label: string; summary: string }[] = []
  for (const [field, entry] of Object.entries(savedDefaultFilters.value)) {
    out.push({
      field,
      label: fieldLabels.value[field] || field,
      summary: summarizeValues(entry.values),
    })
  }
  return out
})

const currentPageFilterChips = computed<PageFilterChip[]>(() => {
  if (!props.pageFilters) return []
  const vals = cleanPageFilterValues(props.pageFilters.getValues())
  if (props.pageFilters.describe) return props.pageFilters.describe(vals)
  return Object.entries(vals).map(([k, v]) => ({
    key: k,
    label: k,
    valueText: Array.isArray(v) ? v.join('、') : String(v),
  }))
})

const savedPageFilterChips = computed<PageFilterChip[]>(() => {
  if (!props.pageFilters) return []
  const vals = savedPageFilters.value
  if (Object.keys(vals).length === 0) return []
  if (props.pageFilters.describe) return props.pageFilters.describe(vals)
  return Object.entries(vals).map(([k, v]) => ({
    key: k,
    label: k,
    valueText: Array.isArray(v) ? v.join('、') : String(v),
  }))
})

function extractCellRawValue(row: any, colId: string): unknown {
  const def = defMap.value.get(colId)
  if (!def || !row) return undefined
  if (typeof def.valueGetter === 'function') {
    try {
      return def.valueGetter({
        data: row,
        colDef: def,
        column: {} as any,
        node: {} as any,
        api: (apiRef.value || {}) as any,
      })
    } catch {
      return undefined
    }
  }
  const field = def.field || colId
  if (!field) return undefined
  return row[field]
}

function getCandidateOptions(colId: string): { value: string; label: string }[] {
  const seen = new Set<string>()
  const out: { value: string; label: string }[] = []
  let hasBlank = false
  for (const row of props.rowData || []) {
    const raw = extractCellRawValue(row, colId)
    if (raw === null || raw === undefined || raw === '') {
      hasBlank = true
      continue
    }
    const str = String(raw)
    if (seen.has(str)) continue
    seen.add(str)
    out.push({ value: str, label: str })
    if (out.length >= 120) break
  }
  out.sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'))
  if (hasBlank) {
    out.unshift({ value: BLANK_VALUE_TOKEN, label: '空白' })
  }
  // Ensure existing draft values remain selectable
  for (const rule of draftFilterRules.value) {
    if (rule.field !== colId) continue
    for (const v of rule.values) {
      if (v === BLANK_VALUE_TOKEN || seen.has(v)) continue
      seen.add(v)
      out.push({ value: v, label: v })
    }
  }
  return out
}

const resolvedColumnDefs = computed<ColDef[]>(() => {
  const out: ColDef[] = []
  if (props.selectable) {
    out.push({
      colId: '_sel',
      headerName: '',
      width: 36,
      minWidth: 36,
      maxWidth: 36,
      pinned: 'left',
      checkboxSelection: true,
      headerCheckboxSelection: true,
      filter: false,
      sortable: false,
      resizable: false,
      suppressMovable: true,
      suppressSizeToFit: true,
    })
  }

  for (const pref of colPrefs.value) {
    if (!pref.visible) continue
    const raw = defMap.value.get(pref.colId)
    if (!raw) continue
    const cloned: ColDef = { ...raw }
    delete cloned.hide
    cloned.pinned = pref.pinned === 'left' ? 'left' : undefined
    cloned.sort = sortBy.value && sortDir.value && pref.colId === sortBy.value ? sortDir.value : null
    const savedW = colWidths.value[pref.colId]
    if (typeof savedW === 'number' && savedW >= 48) {
      cloned.width = savedW
      delete cloned.flex
    }
    out.push(cloned)
  }

  // Append right-pinned internal action columns (_actions / _ops)
  for (const d of props.columnDefs || []) {
    const id = getColId(d)
    if (id === '_actions' || id === '_ops') {
      out.push({ ...d })
    }
  }
  return out
})

const mergedOptions = computed<GridOptions>(() => ({
  headerHeight: 38,
  defaultColDef: {
    sortable: true,
    filter: true,
    resizable: true,
    minWidth: 72,
    ...(props.gridOptions?.defaultColDef || {}),
  },
  ...(props.selectable ? {
    rowSelection: 'multiple' as const,
    getRowId: ({ data }: { data: { id: number | string } }) => String(data.id),
  } : {}),
  overlayNoRowsTemplate: '暂无匹配记录',
  suppressRowClickSelection: true,
  ...props.gridOptions,
}))

function toggleColVisible(colId: string, val: boolean) {
  const target = colPrefs.value.find((p) => p.colId === colId)
  if (!target) return
  if (!val && visibleColCount.value <= 1) return
  target.visible = val
  saveColPrefs()
  if (val && activeModel.value[colId]) {
    nextTick(() => {
      const api = apiRef.value || gridRef.value?.getApi()
      if (api) api.setFilterModel(Object.keys(activeModel.value).length ? { ...activeModel.value } : null)
    })
  }
}

function toggleColPin(colId: string) {
  const target = colPrefs.value.find((p) => p.colId === colId)
  if (!target) return
  target.pinned = target.pinned === 'left' ? null : 'left'
  saveColPrefs()
}

function moveCol(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= colPrefs.value.length) return
  const next = [...colPrefs.value]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  colPrefs.value = next
  saveColPrefs()
}

function selectAllCols() {
  for (const item of colPrefs.value) {
    item.visible = true
  }
  saveColPrefs()
}

function onDragStart(index: number, ev: DragEvent) {
  dragIndex.value = index
  if (ev.dataTransfer) {
    ev.dataTransfer.effectAllowed = 'move'
    ev.dataTransfer.setData('text/plain', String(index))
  }
}

function onDragOver(index: number, ev: DragEvent) {
  if (dragIndex.value === null || dragIndex.value === index) return
  ev.preventDefault()
  dragOverIndex.value = index
}

function onDrop(index: number) {
  if (dragIndex.value === null || dragIndex.value === index) {
    dragIndex.value = null
    dragOverIndex.value = null
    return
  }
  const next = [...colPrefs.value]
  const [moved] = next.splice(dragIndex.value, 1)
  next.splice(index, 0, moved)
  colPrefs.value = next
  dragIndex.value = null
  dragOverIndex.value = null
  saveColPrefs()
}

function onDragEnd() {
  dragIndex.value = null
  dragOverIndex.value = null
}

function syncDraftFromSaved() {
  const rules: FilterRuleDraft[] = []
  for (const [field, entry] of Object.entries(savedDefaultFilters.value)) {
    rules.push({
      id: nextRuleId++,
      field,
      values: entry.values.map((v) => (v === null || v === '' ? BLANK_VALUE_TOKEN : String(v))),
    })
  }
  draftFilterRules.value = rules
  draftSort.sortBy = savedDefaultSort.value?.sortBy || ''
  draftSort.sortDir = savedDefaultSort.value?.sortDir || ''
  includePageFilters.value = Boolean(props.pageFilters)
}

function captureCurrentIntoDraft() {
  const rules: FilterRuleDraft[] = []
  for (const [field, entry] of Object.entries(normalizeFilterModel(activeModel.value))) {
    rules.push({
      id: nextRuleId++,
      field,
      values: entry.values.map((v) => (v === null || v === '' ? BLANK_VALUE_TOKEN : String(v))),
    })
  }
  draftFilterRules.value = rules
  draftSort.sortBy = sortBy.value
  draftSort.sortDir = sortDir.value
  ElMessage.success(rules.length > 0 || sortBy.value ? '已读取当前表格筛选与排序' : '当前表格暂无活跃筛选或排序')
}

function addDraftFilterRule() {
  const used = new Set(draftFilterRules.value.map((r) => r.field))
  const firstAvailable = filterableColumns.value.find((c) => !used.has(c.colId) && !c.hidden)
    || filterableColumns.value.find((c) => !used.has(c.colId))
    || filterableColumns.value[0]
  if (!firstAvailable) return
  draftFilterRules.value.push({
    id: nextRuleId++,
    field: firstAvailable.colId,
    values: [],
  })
}

function removeDraftFilterRule(idx: number) {
  draftFilterRules.value.splice(idx, 1)
}

function openColumnSettings() {
  colSearch.value = ''
  dialogTab.value = 'cols'
  syncDraftFromSaved()
  colSettingsOpen.value = true
}

function openDefaultFilters() {
  colSearch.value = ''
  dialogTab.value = 'filters'
  syncDraftFromSaved()
  colSettingsOpen.value = true
}

async function resetColumns() {
  userTouchedCols = true
  colWidths.value = {}
  colPrefs.value = buildDefaultPrefs(props.columnDefs)
  if (props.storageKey) {
    if (!gridPrefs.resetColumns(props.storageKey)) return
  }
  const api = apiRef.value || gridRef.value?.getApi()
  if (api && typeof api.resetColumnState === 'function') {
    api.resetColumnState()
  }
  ElMessage.success('已恢复默认列设置')
}

function applyFilterAndSortToGrid(
  filtersMap: Record<string, SetFilterPrefEntry>,
  sortPref: DefaultSortPref | null,
  emitQuery: boolean,
) {
  const api = apiRef.value || gridRef.value?.getApi()
  const visibleFilterable = new Set(
    colPrefs.value
      .filter((p) => p.visible && defMap.value.get(p.colId)?.filter !== false)
      .map((p) => p.colId),
  )
  const validFilters: SetFilterModel = {}
  for (const [k, v] of Object.entries(filtersMap)) {
    if (!visibleFilterable.has(k)) continue
    validFilters[k] = { filterType: 'set', values: [...v.values] }
  }

  const validSort = sortPref && sortPref.sortBy && defMap.value.get(sortPref.sortBy)?.sortable !== false
    ? sortPref
    : null

  isApplyingProgrammaticState = true
  try {
    activeModel.value = validFilters
    sortBy.value = validSort?.sortBy || ''
    sortDir.value = validSort?.sortDir || ''
    if (api) {
      api.setFilterModel(Object.keys(validFilters).length > 0 ? validFilters : null)
      if (typeof api.getColumnState === 'function' && typeof api.applyColumnState === 'function') {
        const states = api.getColumnState() || []
        const patched = states.map((s) => ({
          ...s,
          sort: validSort && s.colId === validSort.sortBy ? validSort.sortDir : null,
        }))
        api.applyColumnState({ state: patched })
      }
    }
  } finally {
    isApplyingProgrammaticState = false
  }
  if (emitQuery) {
    emit('query-change', buildPayload())
  }
}

function applySavedDefaultsIfNeeded() {
  if (!props.storageKey || userTouchedFilters) return
  const stamp = `${gridPrefs.account}|${props.storageKey}|${gridPrefs.hydratedSeq}`
  if (appliedDefaultForStamp === stamp) return

  const hasSavedFilters = Object.keys(savedDefaultFilters.value).length > 0
  const hasSavedSort = Boolean(savedDefaultSort.value)
  const hasSavedPage = Boolean(props.pageFilters && Object.keys(savedPageFilters.value).length > 0)
  if (!hasSavedFilters && !hasSavedSort && !hasSavedPage) {
    appliedDefaultForStamp = stamp
    return
  }
  const api = apiRef.value || gridRef.value?.getApi()
  if (!api) return

  appliedDefaultForStamp = stamp

  if (hasSavedPage && props.pageFilters) {
    props.pageFilters.applyValues({ ...savedPageFilters.value }, { reload: !(hasSavedFilters || hasSavedSort) })
  }
  if (hasSavedFilters || hasSavedSort) {
    applyFilterAndSortToGrid(savedDefaultFilters.value, savedDefaultSort.value, true)
  }
}

async function saveCurrentAsDefault(): Promise<boolean> {
  if (!props.storageKey) return false
  savingDefaultFilters.value = true
  try {
    const pageVals = props.pageFilters ? cleanPageFilterValues(props.pageFilters.getValues()) : undefined
    const ok = await gridPrefs.saveDefaultFilters(props.storageKey, {
      defaultFilters: normalizeFilterModel(activeModel.value),
      defaultSort: sortBy.value && sortDir.value ? { sortBy: sortBy.value, sortDir: sortDir.value } : null,
      pageFilters: pageVals,
    })
    if (ok) {
      appliedDefaultForStamp = `${gridPrefs.account}|${props.storageKey}|${gridPrefs.hydratedSeq}`
      ElMessage.success('已保存为我的默认筛选')
    } else {
      ElMessage.error('保存默认筛选失败，请稍后重试')
    }
    return ok
  } finally {
    savingDefaultFilters.value = false
  }
}

async function saveDraftDefaultFilters() {
  if (!props.storageKey) return
  const nextFilters: Record<string, SetFilterPrefEntry> = {}
  for (const rule of draftFilterRules.value) {
    if (!rule.field || rule.values.length === 0) continue
    nextFilters[rule.field] = {
      filterType: 'set',
      values: rule.values.map((v) => (v === BLANK_VALUE_TOKEN ? null : v)),
    }
  }
  const nextSort: DefaultSortPref | null =
    draftSort.sortBy && (draftSort.sortDir === 'asc' || draftSort.sortDir === 'desc')
      ? { sortBy: draftSort.sortBy, sortDir: draftSort.sortDir }
      : null
  const nextPageFilters = props.pageFilters && includePageFilters.value
    ? cleanPageFilterValues(props.pageFilters.getValues())
    : {}

  savingDefaultFilters.value = true
  try {
    const ok = await gridPrefs.saveDefaultFilters(props.storageKey, {
      defaultFilters: nextFilters,
      defaultSort: nextSort,
      pageFilters: nextPageFilters,
    })
    if (!ok) {
      ElMessage.error('保存默认筛选失败，请稍后重试')
      return
    }
    userTouchedFilters = true
    appliedDefaultForStamp = `${gridPrefs.account}|${props.storageKey}|${gridPrefs.hydratedSeq}`
    applyFilterAndSortToGrid(nextFilters, nextSort, true)
    colSettingsOpen.value = false
    ElMessage.success('已应用并保存为我的默认筛选')
  } finally {
    savingDefaultFilters.value = false
  }
}

async function clearDefaultFilters() {
  if (!props.storageKey) return
  savingDefaultFilters.value = true
  try {
    if (!gridPrefs.clearDefaultFilters(props.storageKey)) return
    draftFilterRules.value = []
    draftSort.sortBy = ''
    draftSort.sortDir = ''
    userTouchedFilters = true
    appliedDefaultForStamp = `${gridPrefs.account}|${props.storageKey}|${gridPrefs.hydratedSeq}`
    ElMessage.success('已清除我的默认筛选')
  } finally {
    savingDefaultFilters.value = false
  }
}

function onSelectionChanged(ev: { api: GridApi }) {
  const api = ev?.api || apiRef.value
  if (!api || typeof api.getSelectedRows !== 'function') return
  emit('selection-change', api.getSelectedRows() || [])
}

// yb-grid 只在勾选数量改变时通知。原行被替换后也要把最新版本传给批量操作。
watch(displayRows, async () => {
  if (!props.selectable) return
  await nextTick()
  const rows = getSelectedRows()
  if (rows.length) emit('selection-change', rows)
}, { flush: 'post' })

function getSelectedRows(): any[] {
  const api = apiRef.value || gridRef.value?.getApi()
  if (!api || typeof api.getSelectedRows !== 'function') return []
  return api.getSelectedRows() || []
}

function deselectAll() {
  const api = apiRef.value || gridRef.value?.getApi()
  if (api && typeof api.deselectAll === 'function') api.deselectAll()
  emit('selection-change', [])
}

function buildPayload(): GridQueryPayload {
  const cleanModel: SetFilterModel = {}
  for (const [k, v] of Object.entries(activeModel.value || {})) {
    if (v && v.filterType === 'set' && Array.isArray(v.values)) {
      cleanModel[k] = v
    }
  }
  return {
    gridFilters: Object.keys(cleanModel).length > 0 ? JSON.stringify(cleanModel) : '',
    filterModel: cleanModel,
    sortBy: sortBy.value,
    sortDir: sortDir.value,
  }
}

function onGridReady(ev: { api: GridApi }) {
  apiRef.value = ev.api
  emit('grid-ready', ev)
  nextTick(() => applySavedDefaultsIfNeeded())
}

function onFilterChanged(ev: { api: GridApi }) {
  if (isApplyingProgrammaticState) return
  const api = ev?.api || apiRef.value
  if (!api) return
  userTouchedFilters = true
  activeModel.value = (api.getFilterModel?.() || {}) as SetFilterModel
  emit('query-change', buildPayload())
}

function onSortChanged(ev: { api: GridApi }) {
  if (isApplyingProgrammaticState) return
  const api = ev?.api || apiRef.value
  if (!api) return
  userTouchedFilters = true
  const states = api.getColumnState?.() || []
  const sorted = states.find((s) => s.sort === 'asc' || s.sort === 'desc')
  if (sorted) {
    sortBy.value = sorted.colId
    sortDir.value = sorted.sort === 'desc' ? 'desc' : 'asc'
  } else {
    sortBy.value = ''
    sortDir.value = ''
  }
  emit('query-change', buildPayload())
}

function onColumnResized(ev: { api: GridApi; finished?: boolean }) {
  if (ev && ev.finished === false) return
  const api = ev?.api || apiRef.value
  if (!api || typeof api.getColumnState !== 'function') return
  const states = api.getColumnState() || []
  const next = { ...colWidths.value }
  for (const s of states) {
    if (INTERNAL_COL_IDS.has(s.colId)) continue
    if (typeof s.width === 'number' && s.width >= 48) {
      next[s.colId] = Math.round(s.width)
    }
  }
  colWidths.value = next
  saveWidths()
}

function removeFilter(field: string) {
  userTouchedFilters = true
  const next: SetFilterModel = { ...activeModel.value }
  delete next[field]
  activeModel.value = next
  const api = apiRef.value || gridRef.value?.getApi()
  if (api) api.setFilterModel(Object.keys(next).length ? next : null)
  emit('query-change', buildPayload())
}

function clearSort() {
  userTouchedFilters = true
  sortBy.value = ''
  sortDir.value = ''
  const api = apiRef.value || gridRef.value?.getApi()
  if (api && typeof api.getColumnState === 'function' && typeof api.applyColumnState === 'function') {
    const states = api.getColumnState() || []
    api.applyColumnState({ state: states.map((s) => ({ ...s, sort: null })) })
  }
  emit('query-change', buildPayload())
}

function clearFilters() {
  userTouchedFilters = true
  activeModel.value = {}
  sortBy.value = ''
  sortDir.value = ''
  const api = apiRef.value || gridRef.value?.getApi()
  if (api) {
    api.setFilterModel(null)
    if (typeof api.getColumnState === 'function' && typeof api.applyColumnState === 'function') {
      const states = api.getColumnState() || []
      api.applyColumnState({ state: states.map((s) => ({ ...s, sort: null })) })
    }
  }
  emit('query-change', buildPayload())
}

function setFilterValues(field: string, values: (string | null)[] | null) {
  userTouchedFilters = true
  const next: SetFilterModel = { ...activeModel.value }
  if (!values || values.length === 0) {
    delete next[field]
  } else {
    next[field] = { filterType: 'set', values }
  }
  activeModel.value = next
  const api = apiRef.value || gridRef.value?.getApi()
  if (api) api.setFilterModel(Object.keys(next).length ? next : null)
  emit('query-change', buildPayload())
}

watch(
  [
    () => activeChips.value.length,
    () => Boolean(activeSortChip.value),
    () => props.pagination,
    () => props.loading,
    () => props.height,
    () => props.minHeight,
    () => props.reserveBottom,
    () => props.fillRatio,
  ],
  () => {
    nextTick(scheduleMeasure)
  },
)

defineExpose({
  getApi: () => apiRef.value || gridRef.value?.getApi(),
  clearFilters,
  setFilterValues,
  openColumnSettings,
  openDefaultFilters,
  saveCurrentAsDefault,
  clearDefaultFilters,
  resetColumns,
  visibleColCount,
  totalColCount,
  defaultFilterCount,
  hasDefaultFilters,
  getSelectedRows,
  deselectAll,
  getQuery: buildPayload,
  recalcHeight: scheduleMeasure,
})
</script>

<template>
  <div class="server-yb-grid" :class="{ seamless }" data-testid="yb-grid-wrapper">
    <div
      v-if="activeChips.length > 0 || activeSortChip"
      class="yb-active-filters"
      data-testid="yb-active-filters"
    >
      <span class="yb-filter-prefix">已生效表头条件：</span>
      <el-tag
        v-for="chip in activeChips"
        :key="chip.field"
        size="small"
        closable
        disable-transitions
        @close="removeFilter(chip.field)"
      >
        {{ chip.label }}：{{ chip.summary }}
      </el-tag>
      <el-tag
        v-if="activeSortChip"
        size="small"
        type="info"
        closable
        disable-transitions
        @close="clearSort"
      >
        排序：{{ activeSortChip.label }}（{{ activeSortChip.dirLabel }}）
      </el-tag>
      <template v-if="storageKey">
        <span v-if="currentMatchesSavedDefault" class="yb-default-badge" data-testid="yb-default-filter-badge">已设为默认</span>
        <el-button
          v-else
          link
          type="primary"
          size="small"
          :loading="savingDefaultFilters"
          data-testid="yb-save-default-filter-btn"
          @click="saveCurrentAsDefault"
        >
          设为默认筛选
        </el-button>
        <el-button
          v-if="hasDefaultFilters"
          link
          type="info"
          size="small"
          :disabled="savingDefaultFilters"
          data-testid="yb-clear-default-filter-btn"
          @click="clearDefaultFilters"
        >
          清除默认
        </el-button>
      </template>
      <el-button link type="danger" size="small" data-testid="yb-clear-filters-btn" @click="clearFilters">
        清空表头筛选
      </el-button>
    </div>

    <div ref="frameRef" class="yb-grid-frame" :aria-busy="loading" :class="{ 'hide-empty': loading || loadFailed }" :style="{ height: resolvedFrameHeight }">
      <div v-if="loading" class="ys-top-progress" aria-hidden="true" />
      <YbGrid
        ref="gridRef"
        :title="title"
        :column-defs="resolvedColumnDefs"
        :row-data="displayRows"
        :row-height="gridPrefs.rowHeight"
        :grid-options="mergedOptions"
        height="100%"
        width="100%"
        @grid-ready="onGridReady"
        @filter-changed="onFilterChanged"
        @sort-changed="onSortChanged"
        @selection-changed="onSelectionChanged"
        @row-double-clicked="(ev: any) => { if (ev?.data) emit('row-double-clicked', ev.data) }"
        @column-resized="onColumnResized"
      />
      <div v-if="loading && (!rowData || rowData.length === 0)" class="ys-grid-skel-overlay" data-testid="grid-loading-skeleton" aria-busy="true" aria-label="正在加载列表数据">
        <div class="ys-grid-skel-head">
          <span class="ys-skel" style="width: 16px; height: 16px; border-radius: 4px" />
          <span class="ys-skel" style="width: 68%; height: 12px" />
          <span class="ys-skel" style="width: 60%; height: 12px" />
          <span class="ys-skel" style="width: 56%; height: 12px" />
          <span class="ys-skel" style="width: 52%; height: 12px" />
          <span class="ys-skel" style="width: 66%; height: 12px" />
          <span class="ys-skel" style="width: 72%; height: 12px" />
          <span class="ys-skel" style="width: 64%; height: 12px" />
        </div>
        <div v-for="n in 9" :key="n" class="ys-grid-skel-row" :style="{ height: gridPrefs.rowHeight + 'px' }">
          <span class="ys-skel" style="width: 15px; height: 15px; border-radius: 4px" />
          <span class="ys-skel" :style="{ width: `${52 + ((n * 17) % 34)}%`, height: '13px', animationDelay: `${n * 0.05}s` }" />
          <span class="ys-skel" :style="{ width: `${48 + ((n * 13) % 30)}%`, height: '18px', borderRadius: '99px', animationDelay: `${n * 0.05}s` }" />
          <span class="ys-skel" :style="{ width: `${45 + ((n * 11) % 30)}%`, height: '13px', animationDelay: `${n * 0.05}s` }" />
          <span class="ys-skel" :style="{ width: `${40 + ((n * 7) % 28)}%`, height: '13px', animationDelay: `${n * 0.05}s` }" />
          <span class="ys-skel" :style="{ width: `${50 + ((n * 19) % 28)}%`, height: '18px', borderRadius: '99px', animationDelay: `${n * 0.05}s` }" />
          <span class="ys-skel" :style="{ width: `${55 + ((n * 9) % 30)}%`, height: '13px', animationDelay: `${n * 0.05}s` }" />
          <span class="ys-skel" :style="{ width: `${58 + ((n * 15) % 28)}%`, height: '13px', animationDelay: `${n * 0.05}s` }" />
        </div>
      </div>
      <div v-else-if="loading" class="ys-grid-refresh-overlay" data-testid="grid-loading-overlay" aria-busy="true">
        <div class="ys-loading-pill">
          <span class="ys-spinner" aria-hidden="true" />
          <span>正在加载数据…</span>
        </div>
      </div>
    </div>

    <div v-if="pagination" ref="pagerRef" class="ys-pager" :class="{ standalone: !seamless }" data-testid="yb-grid-pager">
      <span class="p-sub" :data-testid="totalTestId || undefined">共 {{ (loading || loadFailed) && !displayTotal ? '—' : displayTotal }} 条</span>
      <el-pagination
        :current-page="currentPage"
        :page-size="currentPageSize"
        :page-sizes="pageSizes"
        :total="displayTotal"
        layout="sizes, prev, pager, next, jumper"
        background
        size="small"
        @current-change="onPageChange"
        @size-change="onPageSizeChange"
      />
    </div>

    <el-dialog
      v-model="colSettingsOpen"
      title="表格个性化设置"
      width="min(560px, 94vw)"
      append-to-body
      data-testid="col-settings-dialog"
    >
      <div class="ys-pref-meta">
        <span>当前账号：<strong>{{ staffDisplayName }}</strong></span>
        <span class="ys-pref-sync-tag">{{ gridPrefs.scopeLabel }}</span>
      </div>

      <div class="ys-pref-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="ys-pref-tab"
          :class="{ active: dialogTab === 'cols' }"
          data-testid="grid-pref-tab-cols"
          @click="dialogTab = 'cols'"
        >
          列展示与排序
        </button>
        <button
          v-if="storageKey"
          type="button"
          role="tab"
          class="ys-pref-tab"
          :class="{ active: dialogTab === 'filters' }"
          data-testid="grid-pref-tab-filters"
          @click="dialogTab = 'filters'"
        >
          默认筛选与排序
          <span v-if="defaultFilterCount > 0" class="ys-tool-badge">{{ defaultFilterCount }}</span>
        </button>
      </div>

      <template v-if="dialogTab === 'cols'">
        <div class="ys-col-head">
          <span class="ys-col-summary">已显示 <strong>{{ visibleColCount }}</strong> / {{ totalColCount }} 列</span>
          <el-input
            v-if="totalColCount > 6"
            v-model="colSearch"
            size="small"
            clearable
            placeholder="搜索列名…"
            style="width: 170px"
          />
          <el-button link type="primary" size="small" @click="selectAllCols">全选</el-button>
        </div>

        <div class="ys-col-list">
          <div
            v-for="item in filteredColItems"
            :key="item.colId"
            class="ys-col-row"
            :class="{
              dragging: dragIndex === item.index,
              'drag-over': dragOverIndex === item.index,
              muted: !item.visible,
            }"
            :draggable="!colSearch.trim()"
            @dragstart="onDragStart(item.index, $event)"
            @dragover="onDragOver(item.index, $event)"
            @drop="onDrop(item.index)"
            @dragend="onDragEnd"
          >
            <span class="ys-col-handle" title="拖拽排序" aria-hidden="true">⋮⋮</span>
            <el-checkbox
              :model-value="item.visible"
              :disabled="item.visible && visibleColCount <= 1"
              :data-testid="`col-toggle-${item.colId}`"
              @change="(val: any) => toggleColVisible(item.colId, Boolean(val))"
            >
              <span class="ys-col-name">{{ item.label }}</span>
            </el-checkbox>
            <span v-if="item.pinned === 'left'" class="ys-col-pin-tag">固定左侧</span>

            <div class="ys-col-row-actions">
              <button
                type="button"
                class="ys-col-icon-btn"
                :class="{ active: item.pinned === 'left' }"
                :title="item.pinned === 'left' ? '取消固定' : '固定到左侧'"
                @click="toggleColPin(item.colId)"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 17v5" />
                  <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
                </svg>
              </button>
              <button
                type="button"
                class="ys-col-icon-btn"
                :disabled="item.index === 0 || Boolean(colSearch.trim())"
                title="上移"
                @click="moveCol(item.index, -1)"
              >
                ↑
              </button>
              <button
                type="button"
                class="ys-col-icon-btn"
                :disabled="item.index === colPrefs.length - 1 || Boolean(colSearch.trim())"
                title="下移"
                @click="moveCol(item.index, 1)"
              >
                ↓
              </button>
            </div>
          </div>
          <div v-if="filteredColItems.length === 0" class="ys-col-empty">未找到匹配列名</div>
        </div>

        <div class="ys-density-bar">
          <span class="ys-density-label">表格密度（全部列表）</span>
          <div class="ys-density-pills">
            <button
              v-for="opt in DENSITY_OPTIONS"
              :key="opt.value"
              type="button"
              class="f-pill"
              :class="{ active: gridPrefs.globalDensity === opt.value }"
              :data-testid="`density-pill-${opt.value}`"
              :aria-pressed="gridPrefs.globalDensity === opt.value"
              @click="gridPrefs.saveDensity(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="ys-df-wrap">
          <div v-if="pageFilters" class="ys-df-card">
            <div class="ys-df-card-head">
              <span class="ys-df-title">页面工具栏筛选</span>
              <el-checkbox v-model="includePageFilters" size="small">
                保存时同时记住当前工具栏筛选
              </el-checkbox>
            </div>
            <div class="ys-df-chips-row">
              <span class="ys-df-label">当前已选：</span>
              <template v-if="currentPageFilterChips.length > 0">
                <el-tag v-for="c in currentPageFilterChips" :key="`cur-${c.key}`" size="small" disable-transitions>
                  {{ c.label }}：{{ c.valueText }}
                </el-tag>
              </template>
              <span v-else class="ys-df-empty-inline">全部默认（无筛选）</span>
            </div>
            <div v-if="savedPageFilterChips.length > 0" class="ys-df-chips-row">
              <span class="ys-df-label">已存默认：</span>
              <el-tag v-for="c in savedPageFilterChips" :key="`sav-${c.key}`" size="small" type="success" disable-transitions>
                {{ c.label }}：{{ c.valueText }}
              </el-tag>
            </div>
          </div>

          <div class="ys-df-card">
            <div class="ys-df-card-head">
              <span class="ys-df-title">表格列默认筛选</span>
              <div class="ys-df-card-actions">
                <el-button link type="primary" size="small" data-testid="default-filter-capture-btn" @click="captureCurrentIntoDraft">
                  读取当前表格筛选
                </el-button>
                <el-button link type="primary" size="small" data-testid="default-filter-add-btn" @click="addDraftFilterRule">
                  + 添加条件
                </el-button>
              </div>
            </div>

            <div v-if="draftFilterRules.length === 0" class="ys-df-empty">
              未设置默认列筛选。可点击“+ 添加条件”，或先在表格筛选好后点“读取当前表格筛选”。
            </div>
            <div v-else class="ys-df-rules">
              <div v-for="(rule, idx) in draftFilterRules" :key="rule.id" class="ys-df-rule-row">
                <el-select
                  v-model="rule.field"
                  filterable
                  size="small"
                  placeholder="选择列"
                  style="width: 170px; flex-shrink: 0"
                  :data-testid="`default-filter-field-${idx}`"
                  @change="rule.values = []"
                >
                  <el-option
                    v-for="col in filterableColumns"
                    :key="col.colId"
                    :value="col.colId"
                    :label="col.hidden ? `${col.label}（已隐藏）` : col.label"
                  />
                </el-select>
                <el-select
                  v-model="rule.values"
                  multiple
                  filterable
                  allow-create
                  default-first-option
                  collapse-tags
                  collapse-tags-tooltip
                  size="small"
                  placeholder="选择或输入包含值"
                  style="flex: 1; min-width: 0"
                  :data-testid="`default-filter-values-${idx}`"
                >
                  <el-option
                    v-for="opt in getCandidateOptions(rule.field)"
                    :key="opt.value"
                    :value="opt.value"
                    :label="opt.label"
                  />
                </el-select>
                <button
                  type="button"
                  class="ys-col-icon-btn"
                  title="移除此条件"
                  @click="removeDraftFilterRule(idx)"
                >
                  ×
                </button>
              </div>
            </div>
            <div v-if="savedFilterChips.length > 0" class="ys-df-chips-row" style="margin-top: 8px">
              <span class="ys-df-label">已存列筛选：</span>
              <el-tag v-for="c in savedFilterChips" :key="`df-${c.field}`" size="small" type="success" disable-transitions>
                {{ c.label }}：{{ c.summary }}
              </el-tag>
            </div>
          </div>

          <div class="ys-df-card">
            <div class="ys-df-card-head">
              <span class="ys-df-title">默认排序</span>
            </div>
            <div class="ys-df-rule-row">
              <el-select
                v-model="draftSort.sortBy"
                clearable
                filterable
                size="small"
                placeholder="不默认排序"
                style="flex: 1; min-width: 0"
                data-testid="default-sort-field"
                @change="(v: any) => { if (!v) draftSort.sortDir = ''; else if (!draftSort.sortDir) draftSort.sortDir = 'desc' }"
              >
                <el-option
                  v-for="col in sortableColumns"
                  :key="col.colId"
                  :value="col.colId"
                  :label="col.hidden ? `${col.label}（已隐藏）` : col.label"
                />
              </el-select>
              <el-select
                v-model="draftSort.sortDir"
                size="small"
                :disabled="!draftSort.sortBy"
                placeholder="方向"
                style="width: 120px; flex-shrink: 0"
                data-testid="default-sort-dir"
              >
                <el-option value="asc" label="升序 ↑" />
                <el-option value="desc" label="降序 ↓" />
              </el-select>
            </div>
          </div>
        </div>
      </template>

      <template #footer>
        <div class="ys-col-footer">
          <el-button
            v-if="dialogTab === 'cols'"
            data-testid="col-reset-btn"
            @click="resetColumns"
          >
            恢复默认
          </el-button>
          <el-button
            v-else
            :disabled="!hasDefaultFilters || savingDefaultFilters"
            data-testid="default-filter-clear-btn"
            @click="clearDefaultFilters"
          >
            清除默认筛选
          </el-button>

          <div class="ys-col-footer-right">
            <el-button
              v-if="dialogTab === 'filters'"
              type="primary"
              :loading="savingDefaultFilters"
              data-testid="default-filter-save-btn"
              @click="saveDraftDefaultFilters"
            >
              应用并保存为默认
            </el-button>
            <el-button
              :type="dialogTab === 'cols' ? 'primary' : 'default'"
              @click="colSettingsOpen = false"
            >
              完成
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.server-yb-grid {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.server-yb-grid.seamless {
  gap: 0;
}

.yb-active-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  background: var(--bg-ctrl);
  border: 1px solid var(--sep);
  border-radius: 7px;
}

.server-yb-grid.seamless .yb-active-filters {
  border: 0;
  border-bottom: 1px solid var(--sep);
  border-radius: 0;
}

.yb-filter-prefix {
  font-size: 12px;
  color: var(--t3);
}

.yb-default-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 99px;
  background: var(--blue-soft);
  color: var(--blue);
  font-size: 11px;
  font-weight: 600;
}

.yb-grid-frame.hide-empty :deep(.yb-list-empty-overlay) {
  display: none !important;
}

.yb-grid-frame {
  position: relative;
  width: 100%;
  border: 1px solid var(--sep);
  border-radius: 8px;
  overflow: hidden;
  background: var(--bg);
}

.server-yb-grid.seamless .yb-grid-frame {
  border: 0;
  border-radius: 0;
}

.ys-pager.standalone {
  border: 1px solid var(--sep);
  border-radius: 8px;
}
</style>
