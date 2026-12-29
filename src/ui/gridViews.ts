import type { ColumnState } from '../gridModel'
import type { ColPrefItem, DefaultSortPref, SetFilterPrefEntry } from '../preferences'

export interface HxGridView {
  columns: ColumnState[]
  groups?: ColPrefItem[]
  filters: Record<string,SetFilterPrefEntry>
  sort: DefaultSortPref|null
  pageSize: number
  values?: Record<string,unknown>
}
export interface HxViewSet {
  items: {name:string;view:HxGridView}[]
  preferred?: string
}
