import type { VNodeChild } from 'vue'
import type { SetFilterPrefEntry } from './preferences'

export type SetFilterModel = Record<string, SetFilterPrefEntry>

export interface HxColumn {
  field?: string
  colId?: string
  headerName?: string
  width?: number
  minWidth?: number
  pinned?: 'left' | 'right'
  hide?: boolean
  filter?: boolean
  sortable?: boolean
  resizable?: boolean
  align?: 'left' | 'center' | 'right'
  valueGetter?: (params: { data: any; colDef: HxColumn }) => unknown
  cellRenderer?: (params: { data: any; value: any; colDef: HxColumn }) => VNodeChild
}

export interface HxGridOptions {
  headerHeight?: number
  defaultColDef?: Partial<HxColumn>
  getRowId?: (params: { data: any }) => number | string
  overlayNoRowsTemplate?: string
}

export function getColId(def: HxColumn): string {
  return def.colId || def.field || ''
}

export function cellValue(row: any, def: HxColumn) {
  return def.valueGetter ? def.valueGetter({ data: row, colDef: def }) : row[def.field || getColId(def)]
}

export function filterValue(value: unknown) {
  return value == null || value === '' ? null : String(value)
}

// Apply local queries to the full result before slicing the requested page.
export function queryRows(
  rows: any[], columns: Map<string, HxColumn>, model: SetFilterModel,
  sortBy: string, direction: 'asc' | 'desc' | '',
) {
  const filters = Object.entries(model).flatMap(([key, entry]) => {
    const column = columns.get(key)
    if (!column || column.filter === false || !entry.values.length) return []
    const values = new Set(entry.values.map(filterValue))
    return [(row: any) => values.has(filterValue(cellValue(row, column)))]
  })
  const result = filters.length ? rows.filter(row => filters.every(match => match(row))) : rows
  const sort = columns.get(sortBy)
  if (!sort || sort.sortable === false || !direction) return result
  const collator = new Intl.Collator('zh-CN', { numeric: true })
  return [...result].sort((a, b) => {
    const left = cellValue(a, sort)
    const right = cellValue(b, sort)
    const order = typeof left === 'number' && typeof right === 'number'
      ? left - right : collator.compare(String(left ?? ''), String(right ?? ''))
    return direction === 'asc' ? order : -order
  })
}
