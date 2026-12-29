import type { VNodeChild } from 'vue'
import type { SetFilterPrefEntry } from './preferences'

export type SetFilterModel = Record<string, SetFilterPrefEntry>

export interface GridQueryPayload {
  gridFilters: string
  filterModel: SetFilterModel
  sortBy: string
  sortDir: '' | 'asc' | 'desc'
}

export interface ColumnState {
  colId: string
  hide?: boolean
  width?: number
  flex?: number | null
  pinned?: 'left' | 'right' | null
  sort?: 'asc' | 'desc' | null
}

export interface GridColumn {
  def: HxColumn
  groups: HxColumn[]
  state: ColumnState
  getColId(): string
  getColDef(): HxColumn
  getActualWidth(): number
  getPinned(): 'left' | 'right' | null | undefined
  isVisible(): boolean
  isCellEditable(node: RowNode): boolean
}

export interface RowNode<TData = any> {
  data: TData
  rowIndex: number | null
  id: string
  rowPinned: 'top' | 'bottom' | null
  setSelected(selected: boolean): void
  isSelected(): boolean
  setDataValue(colKey: string, value: any): boolean
}

export interface CellEvent<TData = any> {
  api: HxGridApi<TData>
  event?: Event | null
  data: TData
  column: GridColumn
  colDef: HxColumn<TData>
  node: RowNode<TData>
  rowIndex: number
  value: any
}

export interface CellValueChangedEvent<TData = any> {
  api: HxGridApi<TData>
  data: TData
  column: GridColumn
  colDef: HxColumn<TData>
  oldValue: any
  newValue: any
  node: RowNode<TData>
}

export interface HxColumn<TData = any> {
  field?: string
  colId?: string
  headerName?: string
  headerTooltip?: string
  headerClass?: string | string[]
  width?: number
  minWidth?: number
  maxWidth?: number
  flex?: number | null
  hide?: boolean
  pinned?: 'left' | 'right' | null
  sort?: 'asc' | 'desc' | null
  type?: 'rightAligned' | string
  children?: HxColumn<TData>[]
  editable?: boolean | ((params: { data: TData; colDef: HxColumn<TData>; column: GridColumn; api: HxGridApi<TData> }) => boolean)
  suppressClickEdit?: boolean
  sortable?: boolean
  comparator?: (a: any, b: any, nodeA?: RowNode<TData>, nodeB?: RowNode<TData>, isDescending?: boolean) => number
  filter?: boolean | string
  filterParams?: Record<string, any>
  suppressHeaderFilterButton?: boolean
  resizable?: boolean
  suppressMovable?: boolean
  suppressSizeToFit?: boolean
  checkboxSelection?: boolean
  headerCheckboxSelection?: boolean
  rowDrag?: boolean
  cellDataType?: 'number' | 'text' | 'boolean' | string | false
  cellEditor?: 'agTextCellEditor' | 'agNumberCellEditor' | 'agRichSelectCellEditor' | 'agSelectCellEditor' | 'agCheckboxCellEditor' | 'agLargeTextCellEditor' | string
  cellEditorParams?: {
    values?: Array<any>
    allowTyping?: boolean
    min?: number
    max?: number
    precision?: number
    maxLength?: number
    [key: string]: any
  }
  valueGetter?: (params: { data: TData; colDef: HxColumn<TData>; column: GridColumn; node: RowNode<TData>; api: HxGridApi<TData> }) => any
  valueFormatter?: (params: { value: any; data: TData; colDef: HxColumn<TData>; column: GridColumn; node?: RowNode<TData>; api: HxGridApi<TData> }) => any
  valueParser?: (params: { newValue: any; oldValue: any; data: TData; colDef: HxColumn<TData>; column: GridColumn; api: HxGridApi<TData> }) => any
  valueSetter?: (params: { data: TData; oldValue: any; newValue: any; colDef: HxColumn<TData>; column: GridColumn; node: RowNode<TData>; api: HxGridApi<TData> }) => boolean
  align?: 'left' | 'center' | 'right'
  cellRenderer?: ((params: { data: TData; value: any; colDef: HxColumn<TData>; column: GridColumn; api: HxGridApi<TData>; node: RowNode<TData>; valueFormatted: any; context: any }) => HTMLElement | VNodeChild) | (new () => { init(params: any): void; getGui(): HTMLElement | string; destroy?(): void })
  cellStyle?: Record<string, any> | ((params: any) => Record<string, any> | null | undefined)
  cellClass?: string | string[] | ((params: any) => string | string[] | null | undefined)
  cellClassRules?: Record<string, (params: any) => boolean>
  colSpan?: (params: any) => number
  labelTone?: (row: TData) => string
  context?: {
    enumOptions?: Array<{ label: string; value: any }>
    htmlType?: string
    maxlength?: number
    displayFormat?: string
    [key: string]: any
  }
  [key: string]: any
}

export interface HxGridOptions<TData = any> {
  title?: string
  columnDefs?: HxColumn<TData>[]
  defaultColDef?: HxColumn<TData>
  rowData?: TData[]
  pinnedTopRowData?: TData[]
  pinnedBottomRowData?: TData[]
  rowHeight?: number
  headerHeight?: number
  theme?: { params?: Record<string, any>; [key: string]: any }
  compactDetail?: boolean
  singleClickEdit?: boolean
  multiRange?: boolean
  rowDragManaged?: boolean
  undoRedoCellEditing?: boolean
  undoRedoCellEditingLimit?: number
  suppressContextMenu?: boolean
  suppressFieldDotNotation?: boolean
  suppressRowClickSelection?: boolean
  rowMultiSelectWithClick?: boolean
  overlayNoRowsTemplate?: string
  rowSelection?: 'single' | 'multiple' | {
    mode?: 'singleRow' | 'multiRow'
    checkboxes?: boolean
    headerCheckbox?: boolean
    enableClickSelection?: boolean
    isRowSelectable?: (node: RowNode<TData>) => boolean
  }
  isRowSelectable?: (node: RowNode<TData>) => boolean
  cellSelection?: boolean | { handle?: { mode?: 'fill' | 'range' } }
  getRowId?: (params: { data: TData; rowIndex?: number }) => string | number
  getRowStyle?: (params: { data: TData; node: RowNode<TData>; api: HxGridApi<TData> }) => Record<string, any> | null | undefined
  getRowClass?: (params: { data: TData; node: RowNode<TData>; api: HxGridApi<TData> }) => string | string[] | null | undefined
  getContextMenuItems?: (params: any) => Array<string | { name: string; action: () => void; disabled?: boolean }>
  canEdit?: () => boolean
  createPasteRow?: () => TData
  processDataFromClipboard?: (params: { data: string[][]; api: HxGridApi<TData> }) => string[][] | null | undefined
  processCellFromClipboard?: (params: { value: any; node: RowNode<TData>; column: GridColumn; api: HxGridApi<TData> }) => any
  context?: Record<string, any>
  onGridReady?: (event: { api: HxGridApi<TData> }) => void
  onNotice?: (message: string) => void
  onCellValueChanged?: (event: CellValueChangedEvent<TData>) => void
  onCellsChanged?: (events: CellValueChangedEvent<TData>[]) => void
  onSelectionChanged?: (event: { api: HxGridApi<TData> }) => void
  onRowClicked?: (event: { api: HxGridApi<TData>; event: Event; data: TData; node: RowNode<TData>; rowIndex: number }) => void
  onRowDoubleClicked?: (event: { api: HxGridApi<TData>; event: Event; data: TData; node: RowNode<TData> }) => void
  onCellClicked?: (event: CellEvent<TData>) => void
  onCellDoubleClicked?: (event: CellEvent<TData>) => void
  onCellMouseDown?: (event: CellEvent<TData>) => void
  onCellEditingStarted?: (event: CellEvent<TData>) => void
  onCellSelectionChanged?: (event: { api: HxGridApi<TData> }) => void
  onFilterChanged?: (event: { api: HxGridApi<TData> }) => void
  onFilterOpened?: (event: { api: HxGridApi<TData>; column: GridColumn; eGui: HTMLElement | null }) => void
  onSortChanged?: (event: { api: HxGridApi<TData> }) => void
  onColumnResized?: (event: { api: HxGridApi<TData>; column?: GridColumn; source: string; finished: boolean }) => void
  onColumnMoved?: (event: { api: HxGridApi<TData>; column?: GridColumn; source: string; finished: boolean }) => void
  onColumnVisible?: (event: { api: HxGridApi<TData>; source: string }) => void
  onColumnPinned?: (event: { api: HxGridApi<TData>; source: string }) => void
  onRowDragEnd?: (event: { api: HxGridApi<TData>; node: RowNode<TData> }) => void
  onGridSizeChanged?: (event: { api: HxGridApi<TData> }) => void
  onPasteStart?: (event: { api: HxGridApi<TData>; source: string }) => void
  onPasteEnd?: (event: { api: HxGridApi<TData>; source: string }) => void
  [key: string]: any
}

export interface HxGridApi<TData = any> {
  setGridOption<K extends keyof HxGridOptions<TData>>(key: K, value: HxGridOptions<TData>[K]): void
  getGridOption<K extends keyof HxGridOptions<TData>>(key: K): HxGridOptions<TData>[K]
  getQuery(): GridQueryPayload
  setFilterValues(field: string, values: (string | null)[] | null): void
  clearFilters(): void
  isDestroyed(): boolean
  addEventListener(eventName: string, listener: (event: any) => void): void
  removeEventListener(eventName: string, listener: (event: any) => void): void
  getColumn(colKey: string): GridColumn | null
  getColumns(): GridColumn[]
  getAllDisplayedColumns(): GridColumn[]
  getColumnDefs(): HxColumn<TData>[]
  getColumnState(): ColumnState[]
  applyColumnState(params: { state?: ColumnState[]; applyOrder?: boolean }): boolean
  resetColumnState(): void
  setColumnsPinned(keys: string[], side: 'left' | 'right' | null): void
  setColumnsVisible(keys: string[], visible: boolean): void
  moveColumns(keys: string[], index: number): void
  autoSizeColumns(keys: string[]): void
  autoSizeAllColumns(): void
  sizeColumnsToFit(): void
  getSelectedRows(): TData[]
  getSelectedNodes(): RowNode<TData>[]
  selectAll(): void
  deselectAll(): void
  getDisplayedRowCount(): number
  getDisplayedRowAtIndex(index: number): RowNode<TData> | undefined
  getRowNode(id: string): RowNode<TData> | undefined
  getCellValue(params: { rowNode: Pick<RowNode<TData>, 'data' | 'rowIndex'>; colKey: string }): any
  getCellRanges(): Array<{ startRow: { rowIndex: number }; endRow: { rowIndex: number }; columns: GridColumn[] }>
  getFocusedCell(): { rowIndex: number; column: GridColumn; rowPinned: null } | null
  setFocusedCell(rowIndex: number, colKey: string | GridColumn): void
  getEditingCells(): Array<{ rowIndex: number; column: GridColumn; rowPinned: null }>
  startEditingCell(params: { rowIndex: number; colKey: string }): void
  stopEditing(cancel?: boolean, value?: any): void
  undoCellEditing(): boolean
  redoCellEditing(): boolean
  getCurrentUndoSize(): number
  getCurrentRedoSize(): number
  applyCellValues(entries: Array<{ data: TData; colId: string; value: any }>): boolean
  applyTransaction(tx: { add?: TData[]; remove?: TData[]; update?: TData[] }): { add: RowNode<TData>[]; remove: RowNode<TData>[]; update: RowNode<TData>[] }
  forEachNode(callback: (node: RowNode<TData>) => void): void
  forEachNodeAfterFilter(callback: (node: RowNode<TData>) => void): void
  forEachNodeAfterFilterAndSort(callback: (node: RowNode<TData>) => void): void
  ensureIndexVisible(index: number): void
  ensureNodeVisible(node: RowNode<TData>): void
  flashCells(params: { rowNodes: RowNode<TData>[] }): void
  getFilterModel(): SetFilterModel
  setFilterModel(model: SetFilterModel | null): void
  onFilterChanged(): void
  showColumnFilter(colOrKey: string | GridColumn): void
  showColumnMenu(colOrKey: string | GridColumn): void
  showColumnMenuAfterButtonClick(colOrKey: string | GridColumn): void
  hideColumnFilter(): void
  hidePopupMenu(): void
  refreshHeader(): void
  refreshCells(): void
  redrawRows(): void
  exportDataAsExcel(): void
  exportDataAsCsv(): void
  destroy(): void
}

export function getColId(def: HxColumn): string {
  return def.colId || def.field || (def.children?.length ? def.headerName || def.children.map(getColId).join('|') : '')
}

export interface HxRowError { row:number; field:string; message:string }
