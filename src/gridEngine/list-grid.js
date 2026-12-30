import { Fragment, h, isVNode, render as renderVue } from 'vue'
import { queryRows } from './core/grid-query.js'
import { setChildren } from './core/dom.js'
import { createSetFilters } from './core/grid-filters.js'
import { createGridMenus, menuPoint } from './core/grid-menus.js'
import { delimited, downloadGrid } from './core/grid-export.js'
import { createEditHistory, HISTORY_SKIP } from './core/grid-history.js'
import { captureRowChanges, resolveRowField } from './core/grid-data.js'
import { nextGridCell, parseNumericValue, parseTsv, selectionBounds } from './core/grid-utils.js'
import { disjointRanges, fillTarget, fillValues, subtractRange } from './core/grid-interactions.js'
import { applyGridColumnState, columnHeaderRecords, flattenGridDefinitions, groupHeaderRows } from './core/grid-columns.js'
import { openEnumEditor } from './enum-editor.js'

const VIRTUAL_ROW_THRESHOLD = 80
const VIRTUAL_OVERSCAN = 10

export const UNHANDLED_BATCH = Symbol('unhandled cell changes')

function element(tag, text = '') {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  return node
}

const sameSequence = (previous, next) => previous.length === next.length &&
  previous.every((item, index) => item === next[index])

const clamp = (value, low, high) => Math.max(low, Math.min(value, high))

function isClassRenderer(renderer) {
  return typeof renderer === 'function' && renderer.prototype && typeof renderer.prototype.init === 'function'
}

function isNumericColumn(def, previous) {
  if (!def) return false
  if (def.cellDataType === 'number' || def.cellEditor === 'agNumberCellEditor') return true
  if (def.context && def.context.htmlType === 'number') return true
  return typeof previous === 'number' && !def.context?.enumOptions?.length
}

function resolveEnumOptions(def) {
  if (def.context?.enumOptions?.length) return def.context.enumOptions
  const raw = def.cellEditorParams?.values
  if (Array.isArray(raw) && raw.length) {
    return raw.map(item => (item && typeof item === 'object' ? item : { label: String(item ?? ''), value: item }))
  }
  return null
}

function extractThemeParams(theme) {
  if (!theme || typeof theme !== 'object') return null
  if (theme.params && typeof theme.params === 'object') return theme.params
  if (theme._params && typeof theme._params === 'object') return theme._params
  return theme
}

export function createHxGrid(host, choices) {
  const options = { ...choices }
  if (Array.isArray(options.rowData)) options.rowData = options.rowData.slice()
  const filters = createSetFilters()
  const menus = createGridMenus(host)
  const history = createEditHistory(options.undoRedoCellEditingLimit || 20)
  const selected = new Set()
  const temporaryIds = new WeakMap()
  const listeners = new Map()
  const mountedRenderers = new Map()

  const viewport = element('div')
  viewport.className = 'hx-list-viewport'
  const table = element('table')
  table.tabIndex = 0
  table.setAttribute('aria-label', options.title || '业务列表')
  table.setAttribute('role', 'grid')
  const colgroup = element('colgroup')
  const headers = table.createTHead()
  const pinnedTopBody = table.createTBody()
  pinnedTopBody.className = 'hx-list-pinned-top'
  const body = table.createTBody()
  const footer = table.createTFoot()
  table.prepend(colgroup)
  viewport.append(table)
  host.classList.add('hx-list-grid')
  host.classList.toggle('hx-list-detail', !!options.compactDetail)
  host.append(viewport)
  const emptyOverlay = element('div')
  emptyOverlay.className = 'hx-list-empty-overlay'
  emptyOverlay.hidden = true
  host.append(emptyOverlay)

  let columns = []
  let initialColumnStates = []
  let shown = []
  let visible = []
  let anchor = null
  let cursor = null
  let additionalRanges = []
  let selecting = false
  let gesture = null
  let pointerState = null
  let activateOnRelease = null
  let skipClick = false
  let suppressLinkClick = false
  let suppressLinkClickTimer = 0
  let suppressHeaderClick = false

  function clearSuppressLinkClick() {
    suppressLinkClick = false
    if (suppressLinkClickTimer) {
      clearTimeout(suppressLinkClickTimer)
      suppressLinkClickTimer = 0
    }
  }

  function armSuppressLinkClick() {
    clearSuppressLinkClick()
    suppressLinkClick = true
    suppressLinkClickTimer = setTimeout(() => {
      suppressLinkClick = false
      suppressLinkClickTimer = 0
    }, 0)
  }

  function isDedicatedCheckColumn(column) {
    const { def, state } = column
    return state.colId === '_check' ||
      state.colId === '_sel' ||
      Boolean((def.checkboxSelection || def.headerCheckboxSelection) && !def.headerName && !def.field)
  }
  let columnDrag = null
  let destroyed = false
  let nextRowId = 1
  let editor = null
  let scrollFrame = 0
  let paintFrame = 0
  let dragFrame = 0
  let resizeFrame = 0
  let renderedWindow = { start: 0, end: 0 }

  const fillHandle = element('button')
  fillHandle.type = 'button'
  fillHandle.tabIndex = -1
  fillHandle.className = 'hx-list-fill-handle'
  fillHandle.setAttribute('aria-label', '拖动填充')
  fillHandle.title = '拖动填充'

  const getRows = () => options.rowData || []
  const rowHeightPx = () => Number(options.rowHeight) || 36
  const isVirtualized = () => visible.length > VIRTUAL_ROW_THRESHOLD
  const isSingleSelection = () => options.rowSelection === 'single' || options.rowSelection?.mode === 'singleRow'

  function emit(eventName, payload) {
    const callbackName = 'on' + eventName.charAt(0).toUpperCase() + eventName.slice(1)
    if (typeof options[callbackName] === 'function') options[callbackName](payload)
    const set = listeners.get(eventName)
    if (!set || !set.size) return
    Array.from(set).forEach(fn => {
      try { fn(payload) } catch (e) { /* keep remaining listeners alive */ }
    })
  }

  function applyThemeVars() {
    const params = extractThemeParams(options.theme)
    const fontSize = Number(options.fontSize || params?.fontSize)
    const headerFontSize = Number(options.headerFontSize || params?.headerFontSize || fontSize)
    const cellPadding = params?.cellHorizontalPadding
    if (Number.isFinite(fontSize) && fontSize > 0) {
      host.style.setProperty('--hx-grid-font-size', fontSize + 'px')
    }
    if (Number.isFinite(headerFontSize) && headerFontSize > 0) {
      host.style.setProperty('--hx-grid-header-font-size', headerFontSize + 'px')
    }
    if (Number.isFinite(Number(cellPadding)) && Number(cellPadding) >= 0) {
      host.style.setProperty('--hx-grid-cell-padding', Number(cellPadding) + 'px')
    }
  }

  function idOf(data, rowIndex) {
    if (!data) return ''
    const id = options.getRowId ? options.getRowId({ data, rowIndex: rowIndex ?? getRows().indexOf(data) }) : data.id
    if (id !== '' && id != null) return String(id)
    if (!temporaryIds.has(data)) temporaryIds.set(data, 'new-row-' + nextRowId++)
    return temporaryIds.get(data)
  }

  function isRowSelectable(row, rowIndex = -1) {
    if (!row || row.__total || row.__rangeTotal) return false
    const fn = typeof options.isRowSelectable === 'function'
      ? options.isRowSelectable
      : (typeof options.rowSelection?.isRowSelectable === 'function' ? options.rowSelection.isRowSelectable : null)
    if (!fn) return true
    const idx = rowIndex >= 0 ? rowIndex : visible.indexOf(row)
    try {
      return !!fn(makeNode(row, idx))
    } catch {
      return false
    }
  }

  const getColumn = key => columns.find(column => column.getColId() === key) || null
  const getColumnState = () => columns.map(column => ({
    colId: column.state.colId,
    hide: column.state.hide,
    width: column.state.width,
    flex: column.state.flex,
    pinned: column.state.pinned,
    sort: column.state.sort
  }))
  const getSelectedRows = () => getRows().filter((row, index) => selected.has(idOf(row, index)))
  const getSelectedNodes = () => getSelectedRows().map(row => {
    const idx = visible.indexOf(row)
    return makeNode(row, idx < 0 ? null : idx)
  })

  function makeNode(data, rowIndex, rowPinned = null) {
    return {
      data,
      rowIndex,
      id: idOf(data, rowIndex),
      rowPinned,
      setSelected: checked => setSelection([data], checked),
      isSelected: () => selected.has(idOf(data)),
      setDataValue(key, value) {
        const col = shown.indexOf(getColumn(key))
        const index = visible.indexOf(data)
        if (col < 0 || index < 0 || rowPinned) return false
        return writeCells(index, col, [[value]])
      }
    }
  }

  function resolveFlexWidths(targetColumns) {
    const totalAvailable = viewport.clientWidth
    if (!totalAvailable) return
    const flexCols = targetColumns.filter(column =>
      !column.state.hide && Number(column.state.flex) > 0 && column.def.width == null && !column.userResized
    )
    if (!flexCols.length) return
    const fixedWidth = targetColumns
      .filter(column => !column.state.hide && !flexCols.includes(column))
      .reduce((sum, column) => sum + column.state.width, 0)
    const remaining = Math.max(0, totalAvailable - fixedWidth)
    const totalFlex = flexCols.reduce((sum, column) => sum + Number(column.state.flex), 0)
    if (!totalFlex || !remaining) return
    flexCols.forEach(column => {
      const { def, state } = column
      const minW = Number(def.minWidth) || 28
      const maxW = Number(def.maxWidth) || Infinity
      const computed = Math.round(remaining * Number(state.flex) / totalFlex)
      state.width = Math.min(maxW, Math.max(minW, computed))
    })
  }

  function setDefinitions(definitions) {
    const withRowSelection = options.rowSelection?.checkboxes === true ? [
      { colId: '_check', headerName: '选择', width: 33, minWidth: 28, maxWidth: 36, filter: false, sortable: false, suppressMovable: true, suppressSizeToFit: true },
      ...definitions
    ] : definitions
    columns = flattenGridDefinitions(withRowSelection).map(({ definition, groups }) => {
      const def = { ...(options.defaultColDef || {}), ...definition }
      const state = {
        colId: def.colId || def.field,
        hide: !!def.hide,
        width: Math.min(def.maxWidth || Infinity, Math.max(def.minWidth || 28, Number(def.width) || 120)),
        flex: def.flex ?? null,
        pinned: def.pinned || null,
        sort: def.sort || null
      }
      return {
        def,
        groups,
        state,
        userResized: false,
        getColId: () => state.colId,
        getColDef: () => def,
        getActualWidth: () => state.width,
        getPinned: () => state.pinned,
        isVisible: () => !state.hide,
        isCellEditable: node => isEditable(getColumn(state.colId), node.data)
      }
    })
    resolveFlexWidths(columns)
    initialColumnStates = columns.map(column => ({
      colId: column.state.colId,
      hide: column.state.hide,
      width: column.state.width,
      flex: column.state.flex ?? null,
      pinned: column.state.pinned || null,
      sort: column.state.sort || null
    }))
    filters.retainFields(columns.filter(column => column.def.filter !== false).map(column => column.getColId()))
  }

  function setSelection(rows, checked) {
    const single = isSingleSelection()
    for (const row of rows) {
      if (!row) continue
      if (checked) {
        if (!isRowSelectable(row)) continue
        if (single) selected.clear()
        selected.add(idOf(row))
        if (single) break
      } else {
        selected.delete(idOf(row))
      }
    }
    paintSelection()
    emit('selectionChanged', { api })
  }

  // Restore only displayed rows in one pass, without feeding a page change back as a user edit.
  function restorePageSelection() {
    selected.clear()
    visible.forEach((row,index) => {
      if (options.selectedOnPage(row) && isRowSelectable(row,index)) selected.add(idOf(row,index))
    })
  }

  function paintSelection() {
    body.querySelectorAll('tr[data-row]').forEach(tr => {
      const rowData = visible[Number(tr.dataset.row)]
      if (!rowData) return
      const active = selected.has(idOf(rowData))
      tr.classList.toggle('hx-list-selected', active)
      tr.setAttribute('aria-selected', String(active))
      tr.querySelectorAll('input[data-row-checkbox]').forEach(checkbox => { checkbox.checked = active })
    })
    updateHeaderSelection()
  }

  function setGridOption(key, value) {
    if (destroyed) return
    const nextRowArray = key === 'rowData' && Array.isArray(value) ? value.slice() : value
    const unchangedRows = key === 'rowData' && Array.isArray(nextRowArray) &&
      sameSequence(getRows(), nextRowArray)
    if (key === 'columnDefs' || (key === 'rowData' && !unchangedRows)) stopEditing(true)
    options[key] = nextRowArray
    if (key === 'popupParent' || unchangedRows) return
    if (key === 'theme' || key === 'fontSize' || key === 'headerFontSize') {
      applyThemeVars()
      render()
      return
    }
    if (key === 'pinnedBottomRowData') {
      renderFooter()
      const existingGap = body.querySelector('.hx-list-footer-gap')
      if (hasPinnedFooter()) {
        if (!existingGap) body.append(createFooterGap())
        syncFooterPin()
      } else if (existingGap) {
        existingGap.remove()
      }
      syncEmptyOverlay()
      return
    }
    if (key === 'pinnedTopRowData') {
      renderPinnedTop()
      return
    }
    if (key === 'columnDefs') {
      history.clear()
      setDefinitions(value || [])
      clearRanges()
    }
    let selectionChanged = false
    if (key === 'rowData' && !unchangedRows) {
      history.clear()
      menus.close()
      const previousCount = selected.size
      if (previousCount && options.getRowId) {
        const retained = new Set()
        getRows().forEach((row, index) => {
          const id = idOf(row, index)
          if (selected.has(id) && isRowSelectable(row, index)) retained.add(id)
        })
        for (const id of selected) {
          if (!retained.has(id)) selected.delete(id)
        }
      } else {
        selected.clear()
      }
      selectionChanged = selected.size !== previousCount
      clearRanges()
    }
    render()
    if (selectionChanged && !options.selectedOnPage) emit('selectionChanged', { api })
  }

  function applyColumnState({ state = [], applyOrder }) {
    stopEditing()
    const prevVisible = new Map(columns.map(c => [c.getColId(), !c.state.hide]))
    const prevPinned = new Map(columns.map(c => [c.getColId(), c.state.pinned || null]))
    const layout = applyGridColumnState(columns, state, applyOrder)
    columns = layout.columns
    state.forEach(entry => {
      const col = getColumn(entry?.colId)
      if (col && Number(entry?.width) > 0) col.userResized = true
    })
    render()
    const visChanged = columns.some(c => prevVisible.get(c.getColId()) !== !c.state.hide)
    const pinChanged = columns.some(c => prevPinned.get(c.getColId()) !== (c.state.pinned || null))
    if (visChanged) emit('columnVisible', { api, source: 'api' })
    if (pinChanged) emit('columnPinned', { api, source: 'api' })
    return layout.complete
  }

  function getValue(row, key, rowIndex = -1) {
    const column = getColumn(key)
    if (!column || !row) return undefined
    const { def } = column
    if (!def.valueGetter) {
      const field = resolveRowField(row, def.field, options.suppressFieldDotNotation)
      return field?.target[field.key]
    }
    const idx = rowIndex >= 0 ? rowIndex : visible.indexOf(row)
    const node = row.__total || row.__rangeTotal ? makeNode(row, -1, 'bottom') : makeNode(row, idx < 0 ? 0 : idx)
    return def.valueGetter({ data: row, colDef: def, column, node, api })
  }

  function display(column, raw, row, node) {
    const { def } = column
    if (!def.valueFormatter) return raw
    try {
      return def.valueFormatter({ value: raw, data: row || {}, colDef: def, column, node, api })
    } catch {
      return raw
    }
  }

  function displayRows() {
    if (options.serverPagination) return getRows()
    return options.pageRows(queryRows(getRows(), columns, filters, getValue, makeNode))
  }

  function sort(column, extend) {
    const next = column.state.sort === 'asc' ? 'desc' : column.state.sort === 'desc' ? null : 'asc'
    if (!extend) columns.forEach(other => { other.state.sort = null })
    column.state.sort = next
    clearRanges()
    render()
    emit('sortChanged', { api })
  }

  function updateHeaderSelection() {
    const controls = headers.querySelectorAll('input[data-header-checkbox]')
    if (!controls.length) return
    const selectableRows = visible.filter((row, index) => isRowSelectable(row, index))
    const checked = selectableRows.filter(row => selected.has(idOf(row))).length
    controls.forEach(input => {
      input.checked = selectableRows.length > 0 && checked === selectableRows.length
      input.indeterminate = checked > 0 && checked < selectableRows.length
      input.disabled = selectableRows.length === 0
    })
  }

  function computePinnedOffsets() {
    const leftOffsets = new Map()
    const rightOffsets = new Map()
    let leftAcc = 0
    for (let i = 0; i < shown.length; i++) {
      const col = shown[i]
      if (col.state.pinned === 'left') {
        leftOffsets.set(col.getColId(), leftAcc)
        leftAcc += col.state.width
      }
    }
    let rightAcc = 0
    for (let i = shown.length - 1; i >= 0; i--) {
      const col = shown[i]
      if (col.state.pinned === 'right') {
        rightOffsets.set(col.getColId(), rightAcc)
        rightAcc += col.state.width
      }
    }
    return { leftOffsets, rightOffsets }
  }

  function pinCell(cell, column, isHeader = false, cachedOffsets = null) {
    const side = column?.state?.pinned
    cell.classList.toggle('hx-pin-left', side === 'left')
    cell.classList.toggle('hx-pin-right', side === 'right')
    if (side !== 'left' && side !== 'right') {
      cell.style.position = ''
      cell.style.left = ''
      cell.style.right = ''
      cell.style.zIndex = ''
      return
    }
    const { leftOffsets, rightOffsets } = cachedOffsets || computePinnedOffsets()
    const offset = (side === 'left' ? leftOffsets : rightOffsets).get(column.getColId()) || 0
    cell.style.position = 'sticky'
    cell.style[side] = offset + 'px'
    cell.style[side === 'left' ? 'right' : 'left'] = ''
    cell.style.zIndex = isHeader ? 3 : 2
  }

  function refreshPinnedOffsets() {
    const offsets = computePinnedOffsets()
    table.querySelectorAll('[data-pin-col]').forEach(cell => {
      const col = getColumn(cell.dataset.pinCol)
      if (!col) return
      pinCell(cell, col, cell.tagName === 'TH', offsets)
    })
  }

  function leafHeaderCells() {
    const rows = headers.querySelectorAll('tr')
    const leaf = rows[rows.length - 1]
    return leaf ? Array.from(leaf.children) : []
  }

  function sameMoveRegion(a, b) {
    return (a.state.pinned || null) === (b.state.pinned || null) &&
      a.groups.length === b.groups.length &&
      a.groups.every((g, i) => g === b.groups[i])
  }

  /** 用其他列的中线判断落点，被拖的那一列不参与，避免列一让开就来回跳。 */
  function columnInsertAt(clientX, source) {
    const cells = leafHeaderCells()
    let insertAt = shown.indexOf(source)
    for (let i = 0; i < shown.length; i++) {
      const col = shown[i]
      if (col === source || !sameMoveRegion(col, source)) continue
      if (col.def.suppressMovable) continue
      const cell = cells[i]
      if (!cell) continue
      const rect = cell.getBoundingClientRect()
      if (clientX < rect.left + rect.width / 2) return i
      insertAt = i + 1
    }
    return insertAt
  }

  function applyColumnOrder(source, insertAt) {
    const fromShown = shown.indexOf(source)
    if (fromShown < 0 || insertAt === fromShown || insertAt === fromShown + 1) return false
    const region = shown.filter(col => sameMoveRegion(col, source))
    const current = region.indexOf(source)
    if (current < 0) return false
    let regionInsert
    if (insertAt >= shown.length) regionInsert = region.length
    else {
      let anchor = shown[insertAt]
      if (anchor === source) anchor = shown[insertAt + 1]
      if (!anchor || !sameMoveRegion(anchor, source)) regionInsert = region.length
      else regionInsert = region.indexOf(anchor)
    }
    if (regionInsert < 0) regionInsert = region.length
    if (regionInsert === current || regionInsert === current + 1) return false
    const next = region.slice()
    next.splice(current, 1)
    next.splice(regionInsert > current ? regionInsert - 1 : regionInsert, 0, source)
    const slots = []
    columns.forEach((col, i) => {
      if (!col.state.hide && sameMoveRegion(col, source)) slots.push(i)
    })
    if (slots.length !== next.length) return false
    next.forEach((col, i) => { columns[slots[i]] = col })
    return true
  }

  /** 只挪已有的表头和单元格，不整表重画。 */
  function reorderColumnDom() {
    const eligible = columns.filter(column => !column.state.hide)
    shown = ['left', null, 'right'].flatMap(side => eligible.filter(column => (column.state.pinned || null) === side))
    const order = shown.map(col => col.getColId())
    const moveKids = parent => {
      if (!parent) return
      const byId = new Map()
      Array.from(parent.children).forEach(node => {
        const id = node.dataset.column || node.dataset.pinCol
        if (id) byId.set(id, node)
      })
      if (order.some(id => !byId.has(id))) return
      order.forEach((id, index) => {
        const node = byId.get(id)
        if (node.dataset.col != null) node.dataset.col = String(index)
        parent.appendChild(node)
      })
    }
    moveKids(colgroup)
    moveKids(headers.querySelector('tr:last-child'))
    table.querySelectorAll('tbody tr, tfoot tr').forEach(tr => {
      if (tr.classList.contains('hx-list-spacer') || tr.classList.contains('hx-list-footer-gap') || tr.classList.contains('hx-list-detail-spacer')) return
      moveKids(tr)
    })
    refreshPinnedOffsets()
  }

  function placeColumnDragChrome() {
    if (!columnDrag) return
    const { source, clientX, ghost, marker, grabX } = columnDrag
    const head = headers.getBoundingClientRect()
    const width = Math.max(36, source.state.width || 80)
    ghost.style.width = Math.round(width) + 'px'
    ghost.style.height = Math.round(head.height) + 'px'
    ghost.style.top = Math.round(head.top) + 'px'
    ghost.style.left = Math.round(clientX - grabX) + 'px'
    const insertAt = columnInsertAt(clientX, source)
    const cells = leafHeaderCells()
    let x = null
    if (insertAt < shown.length && cells[insertAt] && sameMoveRegion(shown[insertAt], source)) {
      x = cells[insertAt].getBoundingClientRect().left
    } else {
      for (let i = shown.length - 1; i >= 0; i--) {
        if (!sameMoveRegion(shown[i], source) || !cells[i]) continue
        x = cells[i].getBoundingClientRect().right
        break
      }
    }
    if (x == null) {
      marker.hidden = true
      return
    }
    marker.hidden = false
    marker.style.left = Math.round(x) + 'px'
    marker.style.top = Math.round(head.top) + 'px'
    marker.style.height = Math.round(head.height) + 'px'
  }

  function nudgeColumnDragScroll() {
    if (!columnDrag) return
    columnDrag.scrollFrame = 0
    const rect = viewport.getBoundingClientRect()
    const x = columnDrag.clientX
    let delta = 0
    if (x > rect.right - 32) delta = 16
    else if (x < rect.left + 32) delta = -16
    if (!delta) return
    viewport.scrollLeft += delta
    if (applyColumnOrder(columnDrag.source, columnInsertAt(columnDrag.clientX, columnDrag.source))) reorderColumnDom()
    placeColumnDragChrome()
    columnDrag.scrollFrame = requestAnimationFrame(nudgeColumnDragScroll)
  }

  function endColumnDrag() {
    if (!columnDrag) return
    const source = columnDrag.source
    const startKey = columnDrag.startKey
    if (applyColumnOrder(source, columnInsertAt(columnDrag.clientX, source))) reorderColumnDom()
    const moved = startKey !== shown.map(col => col.getColId()).join('|')
    if (columnDrag.scrollFrame) cancelAnimationFrame(columnDrag.scrollFrame)
    window.removeEventListener('pointermove', columnDrag.onMove)
    window.removeEventListener('pointerup', columnDrag.onEnd)
    window.removeEventListener('pointercancel', columnDrag.onEnd)
    columnDrag.ghost.remove()
    columnDrag.marker.remove()
    document.body.style.cursor = columnDrag.cursor
    columnDrag = null
    if (destroyed) return
    suppressHeaderClick = true
    setTimeout(() => { suppressHeaderClick = false }, 0)
    if (moved) clearRanges()
    render()
    if (moved) emit('columnMoved', { api, column: source, source: 'uiColumnMoved', finished: true })
  }

  function bindHeaderColumnDrag(cell, column) {
    cell.classList.add('hx-col-movable')
    cell.addEventListener('pointerdown', event => {
      if (event.button !== 0 || columnDrag) return
      if (event.target.closest('.hx-list-divider, .hx-list-filter-toggle, input, a')) return
      const startX = event.clientX
      const startY = event.clientY
      let active = false
      const onMove = move => {
        if (move.pointerId !== event.pointerId) return
        if (!active) {
          const dx = move.clientX - startX
          const dy = move.clientY - startY
          if (dx * dx + dy * dy < 16) return
          active = true
          stopEditing()
          const ghost = element('div', column.def.headerName || column.state.colId)
          ghost.className = 'hx-col-move-ghost'
          const marker = element('div')
          marker.className = 'hx-col-move-marker'
          document.body.append(ghost, marker)
          const headRect = cell.getBoundingClientRect()
          columnDrag = {
            source: column,
            startKey: shown.map(col => col.getColId()).join('|'),
            clientX: move.clientX,
            clientY: move.clientY,
            grabX: move.clientX - headRect.left,
            ghost,
            marker,
            cursor: document.body.style.cursor,
            scrollFrame: 0,
            onMove,
            onEnd
          }
          document.body.style.cursor = 'grabbing'
          cell.classList.add('hx-col-moving')
        }
        move.preventDefault()
        columnDrag.clientX = move.clientX
        columnDrag.clientY = move.clientY
        if (applyColumnOrder(column, columnInsertAt(move.clientX, column))) reorderColumnDom()
        placeColumnDragChrome()
        if (!columnDrag.scrollFrame) columnDrag.scrollFrame = requestAnimationFrame(nudgeColumnDragScroll)
      }
      const onEnd = endEvent => {
        if (endEvent.pointerId != null && endEvent.pointerId !== event.pointerId) return
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onEnd)
        window.removeEventListener('pointercancel', onEnd)
        if (active) endColumnDrag()
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onEnd)
      window.addEventListener('pointercancel', onEnd)
    })
  }

  function sortMark(direction) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'hx-list-sort')
    svg.setAttribute('viewBox', '0 0 12 12')
    svg.setAttribute('aria-hidden', 'true')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', 'currentColor')
    path.setAttribute('stroke-width', '1.6')
    path.setAttribute('stroke-linecap', 'round')
    path.setAttribute('stroke-linejoin', 'round')
    path.setAttribute('d', direction === 'asc' ? 'M6 9.5V2.8M3.3 5.2L6 2.5l2.7 2.7' : 'M6 2.5v6.7M3.3 6.8L6 9.5l2.7-2.7')
    svg.append(path)
    return svg
  }

  function renderHeaders() {
    const row = element('tr')
    const widths = shown.map(column => column.state.width)
    const offsets = computePinnedOffsets()
    setChildren(colgroup, widths.map((width, index) => {
      const col = element('col')
      col.style.width = width + 'px'
      col.dataset.column = shown[index].getColId()
      return col
    }))
    table.style.width = widths.reduce((sum, width) => sum + width, 0) + 'px'
    shown.forEach((column, index) => {
      const { def, state } = column
      const cell = element('th')
      cell.scope = 'col'
      cell.dataset.column = state.colId
      cell.dataset.pinCol = state.colId
      if (isDedicatedCheckColumn(column)) cell.classList.add('hx-list-check-col')
      cell.style.height = (options.headerHeight || options.rowHeight || 36) + 'px'
      cell.style.textAlign = def.align || (def.type === 'rightAligned' ? 'right' : 'left')
      if (typeof def.headerClass === 'string') cell.classList.add(...def.headerClass.split(/\s+/).filter(Boolean))
      else if (Array.isArray(def.headerClass)) cell.classList.add(...def.headerClass.filter(Boolean))
      if (state.sort) cell.setAttribute('aria-sort', state.sort === 'asc' ? 'ascending' : 'descending')
      const hasHeaderCheckbox = !isSingleSelection() && !!(def.headerCheckboxSelection ||
        (state.colId === '_check' && options.rowSelection?.headerCheckbox))
      if (hasHeaderCheckbox) {
        const input = element('input')
        input.type = 'checkbox'
        input.dataset.headerCheckbox = ''
        input.setAttribute('aria-label', '全选当前页')
        input.addEventListener('change', () => setSelection(visible, input.checked))
        cell.append(input)
      }
      const compact = options.compactDetail
      const dedicated = ['_check', '_drag'].includes(state.colId) || (hasHeaderCheckbox && !def.headerName)
      const label = def.headerName || state.colId
      const title = element('button', label)
      title.type = 'button'
      title.className = 'hx-list-title'
      title.title = def.headerTooltip || label
      if (def.sortable !== false) title.setAttribute('aria-label', '排序 ' + label)
      if (def.sortable === false) title.classList.add('is-static')
      title.addEventListener('click', event => {
        if (def.sortable === false || suppressHeaderClick) {
          event.preventDefault()
          event.stopPropagation()
          return
        }
        sort(column, event.shiftKey)
      })
      if (!dedicated) cell.append(title)
      if (state.sort && !dedicated) cell.append(sortMark(state.sort))
      if (def.filter !== false) {
        const filtered = filters.has(state.colId)
        const showFilterBtn = filtered || (!compact && !def.suppressHeaderFilterButton)
        const filter = element('button', filtered ? '▾●' : '▾')
        filter.type = 'button'
        filter.className = 'hx-list-filter-toggle'
        filter.setAttribute('aria-label', '筛选 ' + label)
        filter.setAttribute('aria-pressed', String(filtered))
        filter.addEventListener('click', event => openFilter(column, event, filter))
        const openHeaderFilter = event => {
          event.preventDefault()
          openFilter(column, event, title)
        }
        cell.addEventListener('contextmenu', openHeaderFilter)
        title.addEventListener('keydown', event => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) openHeaderFilter(event)
        })
        if (showFilterBtn) {
          cell.append(filter)
          cell.classList.add('hx-list-th-has-filter')
        }
        if (filtered) cell.classList.add('hx-list-filtered-header')
      } else {
        cell.addEventListener('contextmenu', event => {
          event.preventDefault()
          columnMenu(column, event, cell)
        })
      }
      if (!def.suppressMovable) bindHeaderColumnDrag(cell, column)
      if (columnDrag && columnDrag.source === column) cell.classList.add('hx-col-moving')
      if (def.resizable !== false) {
        const divider = element('span')
        divider.className = 'hx-list-divider'
        divider.addEventListener('pointerdown', event => {
          event.preventDefault()
          const initial = state.width
          const x = event.clientX
          const minimum = def.minWidth || 28
          const maximum = def.maxWidth || Infinity
          try { divider.setPointerCapture(event.pointerId) } catch { /* ignore */ }
          const onMove = move => {
            if (move.pointerId !== event.pointerId) return
            state.width = Math.min(maximum, Math.round(Math.max(minimum, initial + move.clientX - x)))
            column.userResized = true
            colgroup.children[index].style.width = state.width + 'px'
            table.style.width = shown.reduce((sum, col) => sum + col.state.width, 0) + 'px'
            refreshPinnedOffsets()
          }
          const onEnd = endEvent => {
            if (endEvent && endEvent.pointerId != null && endEvent.pointerId !== event.pointerId) return
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointerup', onEnd)
            window.removeEventListener('pointercancel', onEnd)
            divider.onlostpointercapture = null
            refreshPinnedOffsets()
            if (initial !== state.width) {
              emit('columnResized', { api, column, source: 'uiColumnResized', finished: true })
            }
          }
          window.addEventListener('pointermove', onMove)
          window.addEventListener('pointerup', onEnd)
          window.addEventListener('pointercancel', onEnd)
          divider.onlostpointercapture = onEnd
        })
        cell.append(divider)
      }
      pinCell(cell, column, true, offsets)
      row.append(cell)
    })
    const groupRows = groupHeaderRows(shown, true).map(segments => {
      const groupRow = element('tr')
      groupRow.className = 'hx-list-column-groups'
      segments.forEach(({ start, span, pinned, title }) => {
        const cell = element('th', title)
        if (!title) cell.setAttribute('aria-hidden', 'true')
        else cell.title = title
        cell.colSpan = span
        cell.style.height = (options.headerHeight || options.rowHeight || 36) + 'px'
        const anchorCol = shown[pinned === 'right' ? start + span - 1 : start]
        if (anchorCol) cell.dataset.pinCol = anchorCol.getColId()
        pinCell(cell, anchorCol, true, offsets)
        groupRow.append(cell)
      })
      return groupRow
    })
    setChildren(headers, [...groupRows, row])
    updateHeaderSelection()
  }

  function autoSizeColumns(fields) {
    const targets = fields.filter(field => field && field.def.resizable !== false)
    if (!targets.length) return
    const sampleRows = visible.slice(0, 200)
    targets.forEach(field => {
      const text = sampleRows.map((row, idx) => String(display(field, getValue(row, field.getColId(), idx), row) ?? ''))
      text.push(field.def.headerName || field.getColId())
      const length = text.reduce((max, value) => Math.max(max, value.length), 0)
      field.state.width = Math.max(field.def.minWidth || 28, Math.min(field.def.maxWidth || 420, length * 12 + 40))
      field.userResized = true
    })
    render()
    emit('columnResized', { api, source: 'uiColumnResized', finished: true })
  }

  function resetColumnState() {
    if (!initialColumnStates.length) return
    stopEditing()
    columns.forEach(column => { column.userResized = false })
    const layout = applyGridColumnState(columns, initialColumnStates, true)
    columns = layout.columns
    resolveFlexWidths(columns)
    clearRanges()
    render()
    emit('columnVisible', { api, source: 'uiColumnReset' })
    emit('columnPinned', { api, source: 'uiColumnReset' })
    emit('columnMoved', { api, source: 'uiColumnReset', finished: true })
    emit('columnResized', { api, source: 'uiColumnReset', finished: true })
  }

  function setColumnsVisible(keys, isVisible, source = 'api') {
    const keySet = new Set(keys || [])
    let changed = false
    columns.forEach(column => {
      if (!keySet.has(column.getColId())) return
      const nextHide = !isVisible
      if (column.state.hide !== nextHide) {
        column.state.hide = nextHide
        changed = true
      }
    })
    if (!changed) return
    render()
    emit('columnVisible', { api, source })
  }

  function openColumnChooser(event, control) {
    const chooserItems = columns
      .filter(column => !['_check', '_drag'].includes(column.getColId()))
      .map(column => ({
        colId: column.getColId(),
        label: column.def.headerName || column.getColId(),
        visible: !column.state.hide
      }))
    menus.columns({
      point: menuPoint(event, control),
      focus: table,
      items: chooserItems,
      onToggle: (colId, isVisible) => setColumnsVisible([colId], isVisible, 'uiColumnVisible'),
      onToggleAll: (colIds, isVisible) => setColumnsVisible(colIds, isVisible, 'uiColumnVisible'),
      onReset: () => resetColumnState()
    })
  }

  function columnMenu(column, event, control) {
    menus.menu([
      { label: '固定在左侧', run: () => api.setColumnsPinned([column.getColId()], 'left') },
      { label: '固定在右侧', run: () => api.setColumnsPinned([column.getColId()], 'right') },
      { label: '取消固定', disabled: !column.state.pinned, run: () => api.setColumnsPinned([column.getColId()], null) },
      'separator',
      { label: '自动调整此列宽度', disabled: column.def.resizable === false, run: () => autoSizeColumns([column]) },
      { label: '自动调整所有列宽', run: () => autoSizeColumns(shown) },
      'separator',
      { label: '选择显示列…', run: () => openColumnChooser(event, control) },
      { label: '重置列布局', run: () => resetColumnState() }
    ], menuPoint(event, control), table)
  }

  function openFilter(column, event, control) {
    const field = column.getColId()
    menus.filter({
      point: menuPoint(event, control),
      focus: table,
      field,
      label: column.def.headerName || field,
      rows: getRows(),
      filters,
      getValue,
      getLabel: (value, row) => {
        const valueFormatted = display(column, value, row)
        const renderer = column.def.filterParams?.cellRenderer
        if (typeof renderer !== 'function') return valueFormatted
        try {
          const result = renderer({ value, valueFormatted, data: row || {}, colDef: column.def, api })
          return result instanceof HTMLElement ? result.textContent : result
        } catch {
          return valueFormatted
        }
      },
      onColumnActions: () => columnMenu(column, event, control),
      onChange() {
        clearRanges()
        render()
        emit('filterChanged', { api })
      }
    })
    emit('filterOpened', { api, column, eGui: host.querySelector('.hx-grid-filter') })
  }

  function destroyMountedRenderer(content) {
    const instance = mountedRenderers.get(content)
    if (!instance) return
    mountedRenderers.delete(content)
    try {
      if (typeof instance.destroy === 'function') instance.destroy()
    } catch { /* ignore */ }
  }

  function cleanupMountedRenderers(section) {
    for (const content of mountedRenderers.keys()) {
      if (!section || section.contains(content)) destroyMountedRenderer(content)
    }
  }

  function createSpacerRow(height) {
    const tr = element('tr')
    tr.className = 'hx-list-spacer'
    tr.setAttribute('aria-hidden', 'true')
    const td = tr.insertCell()
    td.colSpan = Math.max(shown.length, 1)
    td.style.height = height + 'px'
    return tr
  }

  function hasPinnedFooter() {
    return !!(options.pinnedBottomRowData && options.pinnedBottomRowData.length)
  }

  function createFooterGap() {
    const tr = element('tr')
    tr.className = 'hx-list-footer-gap'
    tr.setAttribute('aria-hidden', 'true')
    const td = tr.insertCell()
    td.colSpan = Math.max(shown.length, 1)
    td.style.height = '0px'
    return tr
  }

  /** 行不够高时把合计行顶到网格底部；行超出时高度为 0，仍靠 sticky 贴在底部。 */
  function syncFooterPin() {
    const cell = body.querySelector('.hx-list-footer-gap td')
    if (!cell || !viewport.clientHeight) return
    const current = cell.offsetHeight
    const slack = viewport.clientHeight - (table.offsetHeight - current)
    const next = Math.max(0, slack)
    if (Math.abs(next - current) > 1) cell.style.height = next + 'px'
  }

  function syncEmptyOverlay() {
    if (visible.length) {
      emptyOverlay.hidden = true
      return
    }
    const emptyText = options.overlayNoRowsTemplate
      ? String(options.overlayNoRowsTemplate).replace(/<[^>]+>/g, '').trim()
      : ''
    emptyOverlay.textContent = emptyText || '无显示行'
    emptyOverlay.style.top = (headers.offsetHeight || 0) + 'px'
    emptyOverlay.style.bottom = (footer.offsetHeight || 0) + 'px'
    emptyOverlay.hidden = false
  }

  function renderCellContent(column, row, node, pinned) {
    const { def } = column
    const raw = getValue(row, column.getColId(), node.rowIndex)
    const value = display(column, raw, row, node)
    const params = { value: raw, valueFormatted: value, colDef: def, context: options.context, column, data: row, node, api }
    let content = null

    if (def.cellRenderer && !def.labelTone) {
      if (isClassRenderer(def.cellRenderer)) {
        const Renderer = def.cellRenderer
        const instance = new Renderer()
        instance.init(params)
        const gui = typeof instance.getGui === 'function' ? instance.getGui() : null
        content = gui instanceof HTMLElement ? gui : element('span', String(gui ?? ''))
        mountedRenderers.set(content, instance)
      } else if (typeof def.cellRenderer === 'function') {
        const rendered = def.cellRenderer(params)
        if (rendered instanceof HTMLElement) {
          content = rendered
        } else if (isVNode(rendered) || Array.isArray(rendered)) {
          content = element('span')
          renderVue(Array.isArray(rendered) ? h(Fragment, rendered) : rendered, content)
          mountedRenderers.set(content, { destroy: () => renderVue(null, content) })
        } else {
          content = element('span', rendered == null ? String(value ?? '') : String(rendered))
        }
      }
    }

    if (!content) {
      content = element('span', String(value ?? ''))
    }
    if (!content.title && content.textContent) content.title = content.textContent
    content.classList.add('hx-list-value')
    const tone = !pinned && def.labelTone ? def.labelTone(row) : ''
    if (tone) content.classList.add('hx-list-tag', 'hx-list-tag-' + tone)
    return { content, params }
  }

  function applyCellDecorations(cell, column, params) {
    const { def } = column
    if (typeof def.cellStyle === 'function') Object.assign(cell.style, def.cellStyle(params) || {})
    else if (def.cellStyle && typeof def.cellStyle === 'object') Object.assign(cell.style, def.cellStyle)
    if (typeof def.cellClass === 'string') cell.classList.add(...def.cellClass.split(/\s+/).filter(Boolean))
    else if (Array.isArray(def.cellClass)) cell.classList.add(...def.cellClass.filter(Boolean))
    else if (typeof def.cellClass === 'function') {
      const cls = def.cellClass(params)
      if (typeof cls === 'string') cell.classList.add(...cls.split(/\s+/).filter(Boolean))
      else if (Array.isArray(cls)) cell.classList.add(...cls.filter(Boolean))
    }
    Object.entries(def.cellClassRules || {}).forEach(([name, match]) => {
      if (typeof match === 'function') cell.classList.toggle(name, !!match(params))
    })
  }

  function renderRow(row, index, pinned, offsets) {
    const rowPinned = pinned === true ? 'bottom' : (pinned || null)
    const isPinned = !!rowPinned
    const tr = element('tr')
    const node = makeNode(row, index, rowPinned)
    const rowSelected = !isPinned && node.isSelected()
    const rowStyle = options.getRowStyle && options.getRowStyle({ data: row, node, api })
    if (rowStyle) {
      if (rowStyle.backgroundColor) tr.style.setProperty('--hx-row-background', rowStyle.backgroundColor)
      if (rowStyle.background) tr.style.setProperty('--hx-row-background', rowStyle.background)
      if (rowStyle.fontWeight) tr.style.fontWeight = rowStyle.fontWeight
      if (rowStyle.color) tr.style.color = rowStyle.color
    }
    if (typeof options.getRowClass === 'function') {
      const cls = options.getRowClass({ data: row, node, api })
      if (typeof cls === 'string') tr.classList.add(...cls.split(/\s+/).filter(Boolean))
      else if (Array.isArray(cls)) tr.classList.add(...cls.filter(Boolean))
    }
    if (rowPinned === 'bottom') tr.classList.add('hx-list-total')
    else if (rowPinned === 'top') tr.classList.add('hx-list-pinned-top-row')
    else {
      tr.dataset.row = index
      tr.classList.toggle('hx-list-odd', index % 2 === 1)
      tr.classList.toggle('hx-list-selected', rowSelected)
      tr.setAttribute('aria-selected', String(rowSelected))
      if (options.onRowDoubleClicked || listeners.get('rowDoubleClicked')?.size) {
        tr.addEventListener('dblclick', event => {
          if (!event.target.closest('input, button, a')) emit('rowDoubleClicked', { data: row, node, api, event })
        })
      }
    }
    const rowCanSelect = !isPinned && isRowSelectable(row, index)
    for (let col = 0; col < shown.length; col++) {
      const column = shown[col]
      const { def } = column
      const cell = tr.insertCell()
      cell.style.height = rowHeightPx() + 'px'
      cell.style.textAlign = def.align || (def.type === 'rightAligned' ? 'right' : 'left')
      cell.dataset.pinCol = column.getColId()
      if (isDedicatedCheckColumn(column)) cell.classList.add('hx-list-check-col')
      if (!isPinned) {
        cell.dataset.col = col
        cell.dataset.column = column.getColId()
        cell.setAttribute('aria-readonly', String(!isEditable(column, row)))
      }
      if (!isPinned && (def.checkboxSelection || column.getColId() === '_check')) {
        const input = element('input')
        input.type = 'checkbox'
        input.dataset.rowCheckbox = ''
        input.checked = rowSelected
        input.disabled = !rowCanSelect
        input.setAttribute('aria-label', '选择行 ' + idOf(row, index))
        input.addEventListener('change', () => setSelection([row], input.checked))
        cell.append(input)
      }
      if (!isPinned && def.rowDrag && mayDragRows()) {
        const handle = element('button', '⠿')
        handle.type = 'button'
        handle.tabIndex = -1
        handle.className = 'hx-list-row-handle'
        handle.setAttribute('aria-label', '拖动第 ' + (index + 1) + ' 行')
        handle.title = handle.getAttribute('aria-label')
        cell.append(handle)
      }
      const { content, params } = renderCellContent(column, row, node, isPinned)
      applyCellDecorations(cell, column, params)
      cell.append(content)
      pinCell(cell, column, false, offsets)
      if (typeof def.colSpan === 'function') {
        const span = Math.max(1, Math.min(shown.length - col, Number(def.colSpan(params)) || 1))
        if (span > 1) {
          cell.colSpan = span
          col += span - 1
        }
      }
    }
    return tr
  }

  function updateRenderedRowsInPlace(targetRowSet) {
    const offsets = computePinnedOffsets()
    body.querySelectorAll('tr[data-row]').forEach(tr => {
      const index = Number(tr.dataset.row)
      const row = visible[index]
      if (!row || (targetRowSet && !targetRowSet.has(row))) return
      const node = makeNode(row, index, null)
      shown.forEach((column, col) => {
        const cell = tr.querySelector('td[data-col="' + col + '"]')
        if (!cell) return
        cell.setAttribute('aria-readonly', String(!isEditable(column, row)))
        const previous = cell.querySelector('.hx-list-value')
        if (previous) destroyMountedRenderer(previous)
        const { content, params } = renderCellContent(column, row, node, false)
        if (previous) previous.replaceWith(content)
        else cell.append(content)
        applyCellDecorations(cell, column, params)
        pinCell(cell, column, false, offsets)
      })
    })
  }

  function renderBodyWindow() {
    if (destroyed) return
    cleanupMountedRenderers(body)
    const offsets = computePinnedOffsets()
    if (!visible.length) {
      renderedWindow = { start: 0, end: 0 }
      setChildren(body, hasPinnedFooter() ? [createFooterGap()] : [])
      syncEmptyOverlay()
      paintRange()
      return
    }
    syncEmptyOverlay()

    const rowH = rowHeightPx()
    const virtualized = isVirtualized()
    let start = 0
    let end = visible.length
    if (virtualized) {
      const viewHeight = viewport.clientHeight || 480
      const headerH = headers.offsetHeight || (options.headerHeight || options.rowHeight || 36)
      const footerH = footer.offsetHeight || 0
      const visibleH = Math.max(rowH, viewHeight - headerH - footerH)
      const firstVisible = Math.floor(viewport.scrollTop / rowH)
      start = Math.max(0, firstVisible - VIRTUAL_OVERSCAN)
      end = Math.min(visible.length, firstVisible + Math.ceil(visibleH / rowH) + VIRTUAL_OVERSCAN)
    }
    renderedWindow = { start, end }
    const nodes = []
    if (virtualized && start > 0) nodes.push(createSpacerRow(start * rowH))
    for (let i = start; i < end; i++) {
      nodes.push(renderRow(visible[i], i, false, offsets))
    }
    if (virtualized && end < visible.length) nodes.push(createSpacerRow((visible.length - end) * rowH))
    if (options.compactDetail && !virtualized) {
      const spacer = element('tr')
      spacer.className = 'hx-list-detail-spacer'
      spacer.setAttribute('aria-hidden', 'true')
      spacer.insertCell().colSpan = Math.max(shown.length, 1)
      nodes.push(spacer)
    }
    if (hasPinnedFooter()) nodes.push(createFooterGap())
    setChildren(body, nodes)
    paintRange()
  }

  function renderPinnedTop() {
    cleanupMountedRenderers(pinnedTopBody)
    const topRows = options.pinnedTopRowData || []
    if (!topRows.length) {
      setChildren(pinnedTopBody, [])
      pinnedTopBody.style.display = 'none'
      return
    }
    pinnedTopBody.style.display = ''
    pinnedTopBody.style.top = (headers.offsetHeight || (options.headerHeight || options.rowHeight || 36)) + 'px'
    const offsets = computePinnedOffsets()
    setChildren(pinnedTopBody, topRows.map((row, idx) => renderRow(row, idx, 'top', offsets)))
  }

  function renderRows() {
    if (destroyed) return
    renderPinnedTop()
    renderFooter()
    renderBodyWindow()
    syncFooterPin()
  }

  function renderFooter() {
    cleanupMountedRenderers(footer)
    const offsets = computePinnedOffsets()
    setChildren(footer, (options.pinnedBottomRowData || []).map(row => renderRow(row, -1, 'bottom', offsets)))
  }

  function position(target) {
    const td = target?.closest?.('td[data-col]')
    if (!td || !body.contains(td)) return null
    return { row: Number(td.parentElement.dataset.row), col: Number(td.dataset.col) }
  }

  function locateFromPoint(clientX, clientY) {
    const box = viewport.getBoundingClientRect()
    const headerH = headers.offsetHeight || 0
    const footerH = footer.offsetHeight || 0
    const cx = clamp(clientX, box.left + 2, Math.max(box.left + 2, box.right - 16))
    const cy = clamp(clientY, box.top + headerH + 2, Math.max(box.top + headerH + 2, box.bottom - footerH - 4))
    const hit = document.elementFromPoint(cx, cy)
    const direct = position(hit)
    if (direct) return direct
    if (hit && body.contains(hit)) {
      const row = hit.closest('tr[data-row]')
      if (row) return { row: Number(row.dataset.row), col: cursor ? cursor.col : 0 }
    }
    return null
  }

  function range() {
    return anchor && cursor ? selectionBounds(anchor, cursor) : null
  }

  function ranges() {
    if (gesture?.kind === 'subtract') {
      return subtractRange(gesture.original, selectionBounds(gesture.from, gesture.to))
    }
    const current = range()
    return current ? [...additionalRanges, current] : []
  }

  function clearRanges() {
    anchor = cursor = null
    additionalRanges = []
    gesture = null
    pointerState = null
    selecting = false
    activateOnRelease = null
  }

  function includes(location, bounds) {
    return bounds && location.row >= bounds.top && location.row <= bounds.bottom &&
      location.col >= bounds.left && location.col <= bounds.right
  }

  function paintRangeNow() {
    if (destroyed) return
    const all = options.cellSelection === false ? [] : ranges()
    fillHandle.remove()
    body.querySelectorAll('tr[data-row]').forEach(tr => {
      const row = Number(tr.dataset.row)
      tr.classList.toggle('hx-list-row-target', gesture?.kind === 'row' && gesture.target === row)
      tr.querySelectorAll('td[data-col]').forEach(cell => {
        const col = Number(cell.dataset.col)
        const location = { row, col }
        const active = all.some(bounds => includes(location, bounds))
        cell.classList.toggle('hx-list-range', active)
        cell.setAttribute('aria-selected', String(active))
        const fill = gesture?.kind === 'fill' && gesture.fill
        cell.classList.toggle('hx-list-fill-preview', !!fill && (fill.vertical
          ? row >= fill.start && row <= fill.end && col >= fill.crossStart && col <= fill.crossEnd
          : col >= fill.start && col <= fill.end && row >= fill.crossStart && row <= fill.crossEnd))
      })
    })
    if (!selecting && !gesture && !editor && all.length === 1 && options.cellSelection?.handle?.mode === 'fill' && canEditRange(all[0])) {
      cellAt({ row: all[0].bottom, col: all[0].right })?.append(fillHandle)
    }
    emit('cellSelectionChanged', { api })
    emit('rangeSelectionChanged', { api, started: selecting, finished: !selecting })
  }

  function paintRange(throttled = false) {
    if (!throttled) {
      if (paintFrame) {
        cancelAnimationFrame(paintFrame)
        paintFrame = 0
      }
      paintRangeNow()
      return
    }
    if (paintFrame) return
    paintFrame = requestAnimationFrame(() => {
      paintFrame = 0
      paintRangeNow()
    })
  }

  function exportData(format) {
    const exportedRows = visible.concat(options.pinnedBottomRowData || [])
    const groups = groupHeaderRows(shown)
    downloadGrid([...columnHeaderRecords(shown, true),
      ...exportedRows.map((row, idx) => shown.map(column => {
        const value = getValue(row, column.getColId(), idx)
        return typeof value === 'number' && !column.def.valueFormatter ? value : display(column, value, row)
      }))], options.title || '业务列表', format, shown.map(column => column.state.width), groups)
  }

  function clipboardRecords(withHeads) {
    const all = ranges()
    if (!all.length) return []
    const first = all[0]
    const sameRows = all.every(({ top, bottom }) => top === first.top && bottom === first.bottom)
    const sameColumns = all.every(({ left, right }) => left === first.left && right === first.right)
    if (!sameRows && !sameColumns) return null
    const rowIndexes = new Set()
    const colIndexes = new Set()
    all.forEach(({ top, bottom, left, right }) => {
      for (let r = top; r <= bottom; r++) rowIndexes.add(r)
      for (let c = left; c <= right; c++) colIndexes.add(c)
    })
    const fields = shown.filter((_, index) => colIndexes.has(index))
    const records = visible.filter((_, index) => rowIndexes.has(index)).map((row, idx) =>
      fields.map(column => display(column, getValue(row, column.getColId(), idx), row)))
    if (withHeads) records.unshift(...columnHeaderRecords(fields, withHeads === 'groups'))
    return records
  }

  function copy(withHeads) {
    const records = clipboardRecords(withHeads)
    if (!records) {
      if (options.onNotice) options.onNotice('请选中相同的行或相同的列后复制。')
      return
    }
    const text = delimited(records, '\t')
    if (!navigator.clipboard) {
      if (options.onNotice) options.onNotice('请按 Ctrl/⌘+C 复制。')
      return
    }
    navigator.clipboard.writeText(text).catch(() => {
      if (options.onNotice) options.onNotice('浏览器未允许访问剪贴板，请按 Ctrl/⌘+C。')
    })
  }

  function isEditable(column, row) {
    if (!row || row.__total || row.__rangeTotal || !column?.def.field || (options.canEdit && !options.canEdit())) return false
    const { def } = column
    return typeof def.editable === 'function' ? def.editable({ data: row, colDef: def, column, api }) : !!def.editable
  }

  function applyCellValues(entries, appendRows = [], { recordHistory = true, removeRows } = {}) {
    const rowsChanged = appendRows.length > 0 || !!removeRows?.size
    const changes = []
    try {
      entries.forEach(({ row, column, value }) => {
        if (!isEditable(column, row)) return
        const { def } = column
        const previous = getValue(row, column.getColId())
        let next = value
        if (def.valueParser) {
          next = def.valueParser({ newValue: value, oldValue: previous, data: row, colDef: def, column, api })
        } else if (isNumericColumn(def, previous)) {
          next = parseNumericValue(value)
          if (Number.isNaN(next)) throw new Error((def.headerName || def.field) + '请输入有效数字')
          const editorParams = def.cellEditorParams || {}
          if (next !== null) {
            if (editorParams.min != null && next < Number(editorParams.min)) {
              throw new Error((def.headerName || def.field) + '不能小于 ' + editorParams.min)
            }
            if (editorParams.max != null && next > Number(editorParams.max)) {
              throw new Error((def.headerName || def.field) + '不能大于 ' + editorParams.max)
            }
            if (Number.isInteger(editorParams.precision) && editorParams.precision >= 0) {
              next = Number(next.toFixed(editorParams.precision))
            }
          }
        }
        if (!Object.is(previous, next)) changes.push({ row, column, previous, next })
      })
    } catch (error) {
      if (options.onNotice) options.onNotice(error.message)
      return false
    }
    if (!changes.length && !rowsChanged) return true
    const previousRowData = options.rowData
    const touchedRows = new Set()
    const events = []
    let removedIds = []
    const hasCustomSetter = changes.some(({ column }) => typeof column.def.valueSetter === 'function')
    const writtenFields = []
    let restoreRows
    try {
      if (hasCustomSetter) restoreRows = captureRowChanges(changes.map(({ row }) => row))
      if (appendRows.length) options.rowData = getRows().concat(appendRows)
      for (const { row, column, previous, next } of changes) {
        const rowIndex = visible.indexOf(row)
        const node = makeNode(row, rowIndex < 0 ? getRows().indexOf(row) : rowIndex)
        if (typeof column.def.valueSetter === 'function') {
          const result = column.def.valueSetter({ data: row, oldValue: previous, newValue: next, colDef: column.def, column, node, api })
          if (result === false) continue
        } else {
          const field = resolveRowField(row, column.def.field, options.suppressFieldDotNotation)
          if (!field) continue
          if (!hasCustomSetter) {
            const hadOwn = Object.prototype.hasOwnProperty.call(field.target, field.key)
            writtenFields.push({ target: field.target, key: field.key, hadOwn, prev: field.target[field.key] })
          }
          field.target[field.key] = next
        }
        touchedRows.add(row)
        events.push({ api, data: row, column, colDef: column.def, oldValue: previous, newValue: next, node })
      }
      if (removeRows?.size) {
        removedIds = Array.from(removeRows, row => idOf(row))
        options.rowData = getRows().filter(row => !removeRows.has(row))
      }
    } catch (error) {
      options.rowData = previousRowData
      if (restoreRows) {
        restoreRows()
      } else {
        for (let i = writtenFields.length - 1; i >= 0; i--) {
          const { target, key, hadOwn, prev } = writtenFields[i]
          if (hadOwn) {
            if (!Object.is(target[key], prev)) Reflect.set(target, key, prev)
          } else {
            Reflect.deleteProperty(target, key)
          }
        }
      }
      if (options.onNotice) options.onNotice(error?.message ?? String(error))
      return false
    }
    if (!events.length && !rowsChanged) return false
    const previousSelectedCount = selected.size
    removedIds.forEach(id => selected.delete(id))
    const selectionChanged = selected.size !== previousSelectedCount
    if (options.undoRedoCellEditing && recordHistory) {
      const cellChanges = events.map(ev => ({
        row: ev.data,
        colId: ev.column.getColId(),
        oldValue: ev.oldValue,
        newValue: ev.newValue
      }))
      const rowAdditions = appendRows.map(row => ({ row, added: true }))
      history.record(cellChanges.concat(rowAdditions))
    }
    const batchHandled = typeof options.onCellsChanged === 'function' && options.onCellsChanged(events) !== UNHANDLED_BATCH
    if (!batchHandled) events.forEach(ev => emit('cellValueChanged', ev))

    const nextRows = displayRows()
    if (!rowsChanged && sameSequence(visible, nextRows)) {
      // 原地刷新受影响行，避免重建整个 tbody 吞掉正在点击的复选框/按钮事件
      updateRenderedRowsInPlace(touchedRows)
      paintRange()
    } else {
      if (removeRows?.size) clearRanges()
      visible = nextRows
      renderBodyWindow()
      updateHeaderSelection()
    }
    if (selectionChanged) emit('selectionChanged', { api })
    return true
  }

  function applyHistoryBatch(batch, useOldValue) {
    const liveRows = new Set(getRows())
    const additions = batch.filter(item => item.added).map(item => item.row)
    const appendRows = useOldValue ? [] : additions.filter(row => !liveRows.has(row))
    const removeRows = new Set(useOldValue ? additions.filter(row => liveRows.has(row)) : [])
    appendRows.forEach(row => liveRows.add(row))
    const entries = batch.flatMap(item => {
      if (item.added || !liveRows.has(item.row)) return []
      const column = getColumn(item.colId)
      return column ? [{ row: item.row, column, value: useOldValue ? item.oldValue : item.newValue }] : []
    })
    if (!entries.length && !appendRows.length && !removeRows.size) return HISTORY_SKIP
    return applyCellValues(entries, appendRows, { recordHistory: false, removeRows })
  }

  function undoCellEditing() {
    if (!options.undoRedoCellEditing) return false
    stopEditing(false, editor?.enumEditor?.current())
    return !!history.undo(batch => applyHistoryBatch(batch, true))
  }

  function redoCellEditing() {
    if (!options.undoRedoCellEditing) return false
    stopEditing(false, editor?.enumEditor?.current())
    return !!history.redo(batch => applyHistoryBatch(batch, false))
  }

  function writeCells(top, left, matrix, appendRows = []) {
    const rows = visible.concat(appendRows)
    const entries = matrix.flatMap((values, r) => values.map((value, c) => ({
      row: rows[top + r], column: shown[left + c], value
    })))
    return applyCellValues(entries, appendRows)
  }

  function paste(text, bounds) {
    emit('pasteStart', { api, source: 'clipboard' })
    try {
      let matrix = parseTsv(text)
      if (!matrix.length) return
      if (typeof options.processDataFromClipboard === 'function') {
        const processed = options.processDataFromClipboard({ data: matrix, api })
        if (!Array.isArray(processed) || !processed.length) return
        matrix = processed
      }
      const widest = matrix.reduce((max, row) => Math.max(max, row.length), 0)
      if (bounds.left + widest > shown.length) {
        if (options.onNotice) options.onNotice('粘贴内容超出表格列数，请选择更靠左的起始格。')
        return
      }
      const missing = Math.max(0, bounds.top + matrix.length - visible.length)
      if (missing && options.createPasteRow && !isNaturalOrder()) {
        if (options.onNotice) options.onNotice('请先清除排序和筛选，再粘贴需要新增行的数据。')
        return
      }
      const added = options.createPasteRow && isNaturalOrder()
        ? Array.from({ length: missing }, () => options.createPasteRow()) : []
      if (typeof options.processCellFromClipboard === 'function') {
        const rows = visible.concat(added)
        matrix = matrix.map((values, r) => values.map((val, c) => {
          const row = rows[bounds.top + r]
          const col = shown[bounds.left + c]
          if (!row || !col) return val
          return options.processCellFromClipboard({
            value: val,
            node: makeNode(row, bounds.top + r),
            column: col,
            api
          })
        }))
      }
      writeCells(bounds.top, bounds.left, matrix, added)
    } catch (error) {
      if (options.onNotice) options.onNotice(error.message)
    } finally {
      emit('pasteEnd', { api, source: 'clipboard' })
    }
  }

  function blankRange(bounds) {
    const matrix = Array.from({ length: bounds.bottom - bounds.top + 1 },
      () => Array(bounds.right - bounds.left + 1).fill(''))
    return writeCells(bounds.top, bounds.left, matrix)
  }

  function canEditRange(bounds) {
    return visible.slice(bounds.top, bounds.bottom + 1).some(row =>
      shown.slice(bounds.left, bounds.right + 1).some(column => isEditable(column, row)))
  }

  async function clipboardCommand(action, bounds) {
    const source = visible
    try {
      if (action === 'paste') {
        const text = await navigator.clipboard.readText()
        if (source === visible) paste(text, bounds)
      } else {
        await navigator.clipboard.writeText(delimited(clipboardRecords(false), '\t'))
        if (source === visible) blankRange(bounds)
      }
    } catch {
      if (options.onNotice) options.onNotice('浏览器未允许访问剪贴板，请使用键盘快捷键。')
    }
  }

  function context(event) {
    if (editor || options.suppressContextMenu) return
    const location = position(event.target)
    if (!location) return
    event.preventDefault()
    if (!ranges().some(bounds => includes(location, bounds))) {
      clearRanges()
      anchor = cursor = location
    }
    paintRange()
    const data = visible[location.row]
    const column = shown[location.col]
    const bounds = range()
    const mayEdit = ranges().length === 1 && canEditRange(bounds)
    const defaults = ['cut', 'copy', 'copyWithHeaders', 'copyWithGroupHeaders', 'paste', 'separator', 'export']
    const items = options.getContextMenuItems
      ? options.getContextMenuItems({ api, node: makeNode(data, location.row), column, value: getValue(data, column.getColId(), location.row), defaultItems: defaults })
      : defaults
    const menuItems = {
      cut: { label: '剪切 Ctrl+X', disabled: !mayEdit, run: () => clipboardCommand('cut', bounds) },
      copy: { label: '复制 Ctrl+C', run: () => copy(false) },
      copyWithHeaders: { label: '复制包含标题', run: () => copy(true) },
      copyWithGroupHeaders: { label: '复制包含组标题', run: () => copy('groups') },
      paste: { label: '粘贴 Ctrl+V', disabled: !mayEdit, run: () => clipboardCommand('paste', bounds) },
      separator: 'separator',
      export: { label: '导出', items: [
        { label: 'CSV 导出', run: () => exportData('csv') },
        { label: 'Excel 导出', run: () => exportData('xlsx') }
      ] }
    }
    menus.menu(items.map(item => typeof item === 'string' ? menuItems[item]
      : { label: item.name, run: item.action, disabled: !!item.disabled }).filter(Boolean),
    menuPoint(event, event.target), table)
  }

  function updateDragTarget(location) {
    if (!location) return
    if (pointerState) pointerState.lastLocation = location
    if (gesture?.kind === 'fill') {
      gesture.fill = fillTarget(gesture.source, location)
    } else if (gesture?.kind === 'row') {
      gesture.target = location.row
    } else if (gesture?.kind === 'subtract') {
      gesture.to = location
    } else {
      if (activateOnRelease && (activateOnRelease.row !== location.row || activateOnRelease.col !== location.col)) {
        activateOnRelease = null
      }
      cursor = location
    }
    paintRange(true)
  }

  function autoScrollDrag() {
    dragFrame = 0
    if (!pointerState?.moved || (!selecting && !gesture)) return
    const box = viewport.getBoundingClientRect()
    const headerH = headers.offsetHeight || 0
    const footerH = footer.offsetHeight || 0
    const dy = pointerState.y < box.top + headerH + 18 ? -18
      : pointerState.y > box.bottom - footerH - 18 ? 18 : 0
    const dx = pointerState.x < box.left + 18 ? -20
      : pointerState.x > box.right - 22 ? 20 : 0
    if (dy || dx) {
      const prevTop = viewport.scrollTop
      const prevLeft = viewport.scrollLeft
      viewport.scrollTop += dy
      viewport.scrollLeft += dx
      if (prevTop !== viewport.scrollTop || prevLeft !== viewport.scrollLeft) {
        if (prevTop !== viewport.scrollTop && isVirtualized()) renderBodyWindow()
        const hit = locateFromPoint(pointerState.x, pointerState.y)
        if (hit) updateDragTarget(hit)
        dragFrame = requestAnimationFrame(autoScrollDrag)
      }
    }
  }

  function selectStart(event) {
    if (event.button !== 0) return
    skipClick = false
    clearSuppressLinkClick()
    const location = position(event.target)
    if (!location) return
    emit('cellMouseDown', cellEvent(event, location))
    if (event.target === fillHandle || event.target.closest('.hx-list-row-handle')) {
      event.preventDefault()
      stopEditing()
      gesture = event.target === fillHandle
        ? { kind: 'fill', source: range(), fill: null }
        : { kind: 'row', from: location.row, target: location.row }
      pointerState = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        moved: false,
        lastLocation: location
      }
      table.focus({ preventScroll: true })
      paintRange()
      return
    }
    const interactive = event.target.closest('input, button, a')
    const isCellLink = Boolean(interactive && interactive.classList.contains('hx-cell-link'))
    if (interactive && !isCellLink) return
    if (options.cellSelection === false) {
      anchor = cursor = location
      additionalRanges = []
      table.focus({ preventScroll: true })
      return
    }
    const add = options.multiRange && (event.ctrlKey || event.metaKey)
    const original = add ? ranges() : []
    if (add && !event.shiftKey && original.some(bounds => includes(location, bounds))) {
      gesture = { kind: 'subtract', original, from: location, to: location }
      pointerState = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        moved: false,
        lastLocation: location
      }
      table.focus({ preventScroll: true })
      paintRange()
      return
    }
    if (editor && options.singleClickEdit && !add && !event.shiftKey && !isCellLink) activateOnRelease = location
    if (!event.shiftKey || !anchor) {
      additionalRanges = original
      anchor = location
    }
    cursor = location
    selecting = true
    pointerState = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      lastLocation: location,
      multiSelectIntent: Boolean(add || event.shiftKey)
    }
    table.focus({ preventScroll: true })
    paintRange()
  }

  function selectMove(event) {
    if ((!selecting && !gesture) || !pointerState || event.pointerId !== pointerState.id) return
    pointerState.x = event.clientX
    pointerState.y = event.clientY
    if (!pointerState.moved) {
      if (Math.hypot(event.clientX - pointerState.startX, event.clientY - pointerState.startY) < 3) return
      pointerState.moved = true
      try { viewport.setPointerCapture(event.pointerId) } catch { /* ignore */ }
    }
    const location = position(event.target) || locateFromPoint(event.clientX, event.clientY)
    if (location) updateDragTarget(location)
    if (!dragFrame) dragFrame = requestAnimationFrame(autoScrollDrag)
  }

  function isNaturalOrder() {
    return !columns.some(col => col.state.sort || filters.has(col.getColId()))
  }

  function mayDragRows() {
    return options.rowDragManaged && (!options.canEdit || options.canEdit()) && isNaturalOrder()
  }

  function selectEnd(event) {
    if (!selecting && !gesture) return
    if (pointerState && event.pointerId !== pointerState.id) return
    const finished = gesture
    const activation = activateOnRelease
    const lastLoc = pointerState?.lastLocation || null
    const movedSelection = Boolean(pointerState?.moved)
    const multiCellSelection = Boolean(anchor && cursor && (anchor.row !== cursor.row || anchor.col !== cursor.col))
    const multiRangeGesture = Boolean(pointerState?.multiSelectIntent || finished?.kind === 'subtract' || additionalRanges.length > 0)
    if (movedSelection || multiCellSelection || multiRangeGesture) {
      armSuppressLinkClick()
    }
    activateOnRelease = null
    selecting = false
    gesture = null
    pointerState = null
    if (dragFrame) {
      cancelAnimationFrame(dragFrame)
      dragFrame = 0
    }
    const location = event.type !== 'pointercancel'
      ? (position(event.target) || locateFromPoint(event.clientX, event.clientY) || lastLoc)
      : null
    if (location && finished?.kind === 'fill') {
      const target = fillTarget(finished.source, location)
      if (target) {
        const { top, left, bottom, right, matrix } = fillValues(finished.source, target,
          (r, c) => getValue(visible[r], shown[c].getColId(), r), event.altKey)
        if (writeCells(top, left, matrix) && anchor) {
          anchor = { row: Math.min(top, finished.source.top), col: Math.min(left, finished.source.left) }
          cursor = { row: Math.max(bottom, finished.source.bottom), col: Math.max(right, finished.source.right) }
        }
      }
    }
    if (location && finished?.kind === 'row' && mayDragRows() && finished.from !== location.row) {
      const rows = getRows().slice()
      const fromIndex = rows.indexOf(visible[finished.from])
      const toIndex = rows.indexOf(visible[location.row])
      if (fromIndex < 0 || toIndex < 0) return
      const [row] = rows.splice(fromIndex, 1)
      rows.splice(toIndex, 0, row)
      options.rowData = rows
      render()
      emit('rowDragEnd', { api, node: makeNode(row, location.row) })
    }
    if (location && finished?.kind === 'subtract') {
      additionalRanges = subtractRange(finished.original, selectionBounds(finished.from, location))
      const last = additionalRanges.pop()
      anchor = last ? { row: last.top, col: last.left } : null
      cursor = last ? { row: last.bottom, col: last.right } : null
    }
    if (location && activation && location.row === activation.row && location.col === activation.col) {
      skipClick = true
      activateCell(event, location)
    }
    paintRange()
  }

  function cellEvent(event, location) {
    const { row, col } = location
    const data = visible[row]
    const column = shown[col]
    return {
      api,
      event,
      data,
      column,
      colDef: column.def,
      node: makeNode(data, row),
      rowIndex: row,
      value: getValue(data, column.getColId(), row)
    }
  }

  function clickRow(event) {
    if (skipClick) return
    if (event.target.closest('input, button, a, .rapid-drill-text')) return
    const location = position(event.target)
    if (!location || !anchor || !cursor || anchor.row !== cursor.row || anchor.col !== cursor.col) return
    if (options.multiRange && (event.ctrlKey || event.metaKey || event.shiftKey)) return
    activateCell(event, location)
  }

  function activateCell(event, location) {
    const row = visible[location.row]
    const ev = cellEvent(event, location)
    emit('cellClicked', ev)
    emit('rowClicked', { api, event, data: row, node: ev.node, rowIndex: location.row })
    if (options.singleClickEdit && !ev.colDef?.suppressClickEdit) startEditing(location)
    if (options.suppressRowClickSelection) return
    const clickSelectable = options.rowSelection === 'single' ||
      (options.rowSelection === 'multiple' && options.rowMultiSelectWithClick) ||
      options.rowSelection?.enableClickSelection
    if (!clickSelectable || !isRowSelectable(row, location.row)) return
    const checked = !selected.has(idOf(row))
    const keepExisting = options.rowMultiSelectWithClick || event.ctrlKey || event.metaKey
    if (!keepExisting && !isSingleSelection()) {
      selected.clear()
    }
    setSelection([row], checked)
  }

  function copyEvent(event) {
    if (editor || !event.clipboardData || !range()) return
    event.preventDefault()
    const records = clipboardRecords(false)
    if (!records) {
      if (options.onNotice) options.onNotice('请选中相同的行或相同的列后复制。')
      return
    }
    event.clipboardData.setData('text/plain', delimited(records, '\t'))
  }

  function pasteEvent(event) {
    const text = event.clipboardData?.getData('text/plain')
    if (text == null) return
    let bounds = range()
    if (editor) {
      if (!options.createPasteRow || !/[\t\r\n]/.test(text)) return
      const { row, col } = editor.location
      bounds = { top: row, bottom: row, left: col, right: col }
      stopEditing(true)
      table.focus({ preventScroll: true })
    }
    if (!bounds || !canEditRange(bounds)) return
    event.preventDefault()
    paste(text, bounds)
  }

  function cellAt({ row, col }) {
    return body.querySelector('[data-row="' + row + '"] [data-col="' + col + '"]')
  }

  function scrollRowIntoView(rowIndex) {
    if (!isVirtualized()) return
    const rowH = rowHeightPx()
    const headerH = headers.offsetHeight || (options.headerHeight || options.rowHeight || 36)
    const footerH = footer.offsetHeight || 0
    const top = rowIndex * rowH
    const visibleH = Math.max(rowH, viewport.clientHeight - headerH - footerH)
    if (top < viewport.scrollTop) {
      viewport.scrollTop = top
      renderBodyWindow()
    } else if (top + rowH > viewport.scrollTop + visibleH) {
      viewport.scrollTop = top + rowH - visibleH
      renderBodyWindow()
    }
  }

  function focusCell(location, extend = false) {
    cursor = location
    if (!extend || !anchor) {
      additionalRanges = []
      anchor = cursor
    }
    scrollRowIntoView(location.row)
    cellAt(location)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    paintRange()
  }

  function nextTabCell(event, location, accepts) {
    return nextGridCell(location, visible.length, shown.length, event.shiftKey ? -1 : 1, accepts)
  }

  function stopEditing(cancel = false, value = cancel ? undefined : editor?.enumEditor?.current()) {
    if (!editor) return
    const { input, location, data, column, enumEditor, isCheckbox } = editor
    editor = null
    enumEditor?.close()
    input.remove()
    if (!cancel && visible[location.row] === data && shown[location.col] === column) {
      const next = enumEditor ? value : (isCheckbox ? input.checked : input.value)
      if (next !== undefined) writeCells(location.row, location.col, [[next]])
    }
    if (!selecting) paintRange()
  }

  function startEditing(location, replacement) {
    if (editor || !location) return
    const { row, col } = location
    const data = visible[row]
    const column = shown[col]
    if (!isEditable(column, data)) return
    scrollRowIntoView(row)
    const cell = cellAt(location)
    if (!cell) return
    const def = column.def
    const current = getValue(data, column.getColId(), row)

    if (def.cellEditor === 'agCheckboxCellEditor') {
      const next = replacement != null
        ? ['true', '1', '是', 'y', 'yes'].includes(String(replacement).trim().toLowerCase())
        : !current
      writeCells(row, col, [[next]])
      return
    }

    const isLargeText = def.cellEditor === 'agLargeTextCellEditor'
    const input = element(isLargeText ? 'textarea' : 'input')
    input.className = isLargeText ? 'hx-list-editor hx-list-editor-textarea' : 'hx-list-editor'
    input.setAttribute('aria-label', (def.headerName || def.field) + '编辑')
    const enumValues = resolveEnumOptions(def)
    const hasEnum = ['agRichSelectCellEditor', 'agSelectCellEditor'].includes(def.cellEditor) && !!enumValues?.length
    const maxLength = Number(def.cellEditorParams?.maxLength || def.context?.maxlength)
    input.value = replacement ?? String((hasEnum ? display(column, current, data) : current) ?? '')
    if (Number.isInteger(maxLength) && maxLength > 0) input.maxLength = maxLength
    if (!hasEnum && !isLargeText && isNumericColumn(def, current)) {
      input.inputMode = 'decimal'
    }
    editor = { input, location, data, column, enumEditor: null, isCheckbox: false }
    input.addEventListener('keydown', event => {
      if (event.isComposing) return
      const choicesList = editor?.enumEditor
      if (choicesList && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault()
        choicesList.move(event.key === 'ArrowDown' ? 1 : -1)
        return
      }
      if (isLargeText && event.key === 'Enter' && !event.ctrlKey && !event.metaKey) return
      if (!['Enter', 'Escape', 'Tab'].includes(event.key)) return
      const tabbing = event.key === 'Tab'
      const next = tabbing ? nextTabCell(event, location, (r, c) => isEditable(shown[c], visible[r])) : null
      if (tabbing && !next) return
      event.preventDefault()
      event.stopPropagation()
      stopEditing(event.key === 'Escape', choicesList?.current())
      table.focus({ preventScroll: true })
      if (next) {
        focusCell(next)
        startEditing(next)
      }
    })
    input.addEventListener('blur', () => {
      if (editor?.input === input) stopEditing(false, editor.enumEditor?.current())
    })
    cell.append(input)
    if (hasEnum) {
      editor.enumEditor = openEnumEditor(host, input, enumValues, value => {
        stopEditing(false, value)
        table.focus({ preventScroll: true })
      }, current, { allowTyping: !!def.cellEditorParams?.allowTyping })
      if (replacement != null) editor.enumEditor.update(replacement)
    }
    input.focus({ preventScroll: true })
    if (replacement == null && typeof input.select === 'function') input.select()
    paintRange()
    emit('cellEditingStarted', cellEvent(null, location))
  }

  function keyboard(event) {
    if (editor || event.isComposing || event.target !== table || !visible.length || !shown.length) return
    if (options.undoRedoCellEditing && (event.ctrlKey || event.metaKey) && !event.altKey) {
      const lower = event.key.toLowerCase()
      if (lower === 'z') {
        event.preventDefault()
        if (event.shiftKey) redoCellEditing()
        else undoCellEditing()
        return
      }
      if (lower === 'y') {
        event.preventDefault()
        redoCellEditing()
        return
      }
    }
    const from = cursor || { row: 0, col: 0 }
    const movement = {
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]
    }[event.key]
    if (movement || event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      const last = event.key === 'End'
      const next = movement ? {
        row: Math.max(0, Math.min(visible.length - 1, from.row + movement[0])),
        col: Math.max(0, Math.min(shown.length - 1, from.col + movement[1]))
      } : {
        row: event.ctrlKey || event.metaKey ? (last ? visible.length - 1 : 0) : from.row,
        col: last ? shown.length - 1 : 0
      }
      focusCell(next, event.shiftKey)
    } else if (event.key === 'Tab' && cursor) {
      const next = nextTabCell(event, from, (_, col) => shown[col].def.field != null)
      if (!next) return
      event.preventDefault()
      focusCell(next)
    } else if (['Enter', 'F2'].includes(event.key) ||
      (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey)) {
      if (!isEditable(shown[from.col], visible[from.row])) return
      event.preventDefault()
      clearRanges()
      anchor = cursor = from
      startEditing(from, event.key.length === 1 ? event.key : undefined)
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && ranges().length && ranges().some(canEditRange)) {
      event.preventDefault()
      const entries = []
      disjointRanges(ranges()).forEach(({ top, bottom, left, right }) => {
        for (let row = top; row <= bottom; row++) {
          for (let col = left; col <= right; col++) {
            entries.push({ row: visible[row], column: shown[col], value: '' })
          }
        }
      })
      applyCellValues(entries)
      emit('cellSelectionDeleteEnd', { api })
    }
  }

  function render() {
    if (destroyed) return
    const eligible = columns.filter(column => !column.state.hide)
    const next = ['left', null, 'right'].flatMap(side => eligible.filter(column => (column.state.pinned || null) === side))
    const nextRows = displayRows()
    if (!sameSequence(shown, next) || !sameSequence(visible, nextRows)) {
      clearRanges()
      menus.close()
    }
    const selectedBefore = selected.size
    if (selectedBefore && !options.selectedOnPage) {
      const displayed = new Set(nextRows.map((row, index) => idOf(row, index)))
      for (const id of selected) if (!displayed.has(id)) selected.delete(id)
    }
    shown = next
    visible = nextRows
    if (options.selectedOnPage) restorePageSelection()
    renderHeaders()
    renderRows()
    if (!options.selectedOnPage && selectedBefore !== selected.size) emit('selectionChanged', { api })
  }

  const api = {
    syncPageSelection() {
      if (destroyed || !options.selectedOnPage) return
      restorePageSelection()
      paintSelection()
    },
    setGridOption,
    getGridOption: key => options[key],
    isDestroyed: () => destroyed,
    addEventListener(eventName, fn) {
      if (!eventName || typeof fn !== 'function') return
      if (!listeners.has(eventName)) listeners.set(eventName, new Set())
      listeners.get(eventName).add(fn)
    },
    removeEventListener(eventName, fn) {
      listeners.get(eventName)?.delete(fn)
    },
    getColumn,
    getColumns: () => columns.slice(),
    getAllDisplayedColumns: () => shown.slice(),
    getColumnDefs: () => columns.map(column => column.def),
    getColumnState,
    getSelectedRows,
    getSelectedNodes,
    getDisplayedRowCount: () => visible.length,
    getDisplayedRowAtIndex: index => visible[index] ? makeNode(visible[index], index) : undefined,
    getRowNode(id) {
      const target = String(id)
      const rows = getRows()
      for (let i = 0; i < rows.length; i++) {
        if (idOf(rows[i], i) === target) {
          const visIndex = visible.indexOf(rows[i])
          return makeNode(rows[i], visIndex < 0 ? null : visIndex)
        }
      }
      return undefined
    },
    getFocusedCell() {
      if (!cursor || !shown[cursor.col] || !visible[cursor.row]) return null
      return { rowIndex: cursor.row, column: shown[cursor.col], rowPinned: null }
    },
    setFocusedCell(rowIndex, colKey) {
      const key = typeof colKey === 'string' ? colKey : colKey?.getColId?.()
      const col = shown.indexOf(getColumn(key))
      if (rowIndex == null || rowIndex < 0 || rowIndex >= visible.length || col < 0) return
      focusCell({ row: rowIndex, col })
    },
    getEditingCells() {
      if (!editor) return []
      return [{ rowIndex: editor.location.row, column: editor.column, rowPinned: null }]
    },
    showColumnFilter(colOrKey) {
      const key = typeof colOrKey === 'string' ? colOrKey : colOrKey?.getColId?.()
      const column = getColumn(key)
      if (!column || column.def.filter === false) return
      const th = headers.querySelector('th[data-column="' + column.getColId() + '"]')
      openFilter(column, {}, th || table)
    },
    showColumnMenu(colOrKey) {
      const key = typeof colOrKey === 'string' ? colOrKey : colOrKey?.getColId?.()
      const column = getColumn(key)
      if (!column) return
      const th = headers.querySelector('th[data-column="' + column.getColId() + '"]')
      columnMenu(column, {}, th || table)
    },
    showColumnMenuAfterButtonClick(colOrKey) {
      api.showColumnMenu(colOrKey)
    },
    hideColumnFilter() {
      menus.close()
    },
    hidePopupMenu() {
      menus.close()
    },
    onFilterChanged() {
      clearRanges()
      render()
      emit('filterChanged', { api })
    },
    getCellValue({ rowNode, colKey }) {
      if (!rowNode?.data || !colKey) return undefined
      return getValue(rowNode.data, colKey, rowNode.rowIndex ?? -1)
    },
    getCellRanges: () => disjointRanges(ranges()).map(({ top, bottom, left, right }) => ({
      startRow: { rowIndex: top }, endRow: { rowIndex: bottom }, columns: shown.slice(left, right + 1)
    })),
    applyCellValues(entries) {
      return applyCellValues(entries.map(({ data, colId, value }) => ({
        row: getRows().includes(data) ? data : null, column: getColumn(colId), value
      })))
    },
    applyTransaction({ add = [], remove = [], update = [] } = {}) {
      let rows = getRows().slice()
      const removed = []
      let selectionChanged = false
      if (remove.length) {
        const keyOf = options.getRowId ? row => idOf(row) : row => row
        const removeSet = new Set(remove.map(keyOf))
        rows = rows.filter(row => {
          if (!removeSet.has(keyOf(row))) return true
          removed.push(makeNode(row, -1))
          if (selected.delete(idOf(row))) selectionChanged = true
          return false
        })
      }
      if (add.length) rows = rows.concat(add)
      if (update.length) {
        const byId = new Map(update.map(item => [idOf(item), item]))
        rows = rows.map(row => byId.get(idOf(row)) || row)
      }
      options.rowData = rows
      render()
      if (selectionChanged) emit('selectionChanged', { api })
      return {
        add: add.map(row => makeNode(row, visible.indexOf(row))),
        remove: removed,
        update: update.map(row => makeNode(row, visible.indexOf(row)))
      }
    },
    stopEditing,
    startEditingCell({ rowIndex, colKey } = {}) {
      const col = shown.indexOf(getColumn(colKey))
      if (rowIndex == null || rowIndex < 0 || rowIndex >= visible.length || col < 0) return
      focusCell({ row: rowIndex, col })
      startEditing({ row: rowIndex, col })
    },
    undoCellEditing,
    redoCellEditing,
    getCurrentUndoSize: () => history.undoSize(),
    getCurrentRedoSize: () => history.redoSize(),
    resetColumnState,
    setColumnsVisible: (keys, isVisible) => setColumnsVisible(keys, isVisible, 'api'),
    ensureNodeVisible(node) {
      if (!node) return
      const index = node.rowIndex != null && node.rowIndex >= 0 ? node.rowIndex : visible.indexOf(node.data)
      if (index >= 0) api.ensureIndexVisible(index)
    },
    forEachNode(callback) {
      getRows().forEach(row => {
        const index = visible.indexOf(row)
        callback(makeNode(row, index < 0 ? null : index))
      })
    },
    forEachNodeAfterFilter(callback) {
      visible.forEach((row, index) => callback(makeNode(row, index)))
    },
    forEachNodeAfterFilterAndSort(callback) {
      visible.forEach((row, index) => callback(makeNode(row, index)))
    },
    selectAll() {
      if (!isSingleSelection()) setSelection(visible, true)
    },
    deselectAll() {
      setSelection(getRows(), false)
    },
    ensureIndexVisible(index) {
      if (index < 0 || index >= visible.length) return
      if (isVirtualized()) {
        const rowH = rowHeightPx()
        const viewHeight = viewport.clientHeight || 480
        viewport.scrollTop = Math.max(0, index * rowH - Math.floor(viewHeight / 2))
        renderBodyWindow()
      }
      const row = body.querySelector('[data-row="' + index + '"]')
      if (row) row.scrollIntoView({ block: 'center', inline: 'nearest' })
    },
    flashCells({ rowNodes }) {
      (rowNodes || []).forEach(node => {
        const row = body.querySelector('[data-row="' + node.rowIndex + '"]')
        if (row) row.classList.add('hx-list-flash')
      })
    },
    setColumnsPinned(keys, side) {
      keys.map(getColumn).filter(Boolean).forEach(column => { column.state.pinned = side })
      render()
      emit('columnPinned', { api, source: 'api' })
    },
    moveColumns(keys, index) {
      const moved = keys.map(getColumn).filter(Boolean)
      columns = columns.filter(column => !moved.includes(column))
      columns.splice(index, 0, ...moved)
      render()
      emit('columnMoved', { api, source: 'api', finished: true })
    },
    autoSizeColumns(keys) {
      autoSizeColumns((keys || []).map(getColumn).filter(Boolean))
    },
    autoSizeAllColumns() {
      autoSizeColumns(shown)
    },
    sizeColumnsToFit() {
      const flexible = shown.filter(column => !column.def.suppressSizeToFit)
      if (!flexible.length || !viewport.clientWidth) return
      stopEditing()
      const fixed = shown.reduce((sum, column) => sum + (column.def.suppressSizeToFit ? column.state.width : 0), 0)
      const totalWeight = flexible.reduce((sum, column) => sum + (column.def.flex || column.def.width || 120), 0)
      flexible.forEach(column => {
        const { def, state } = column
        const size = Math.round((viewport.clientWidth - fixed) * (def.flex || def.width || 120) / totalWeight)
        state.width = Math.min(def.maxWidth || Infinity, Math.max(def.minWidth || 28, size))
      })
      render()
    },
    getFilterModel: () => filters.model(),
    setFilterModel(model) {
      filters.restore(model)
      clearRanges()
      render()
    },
    applyColumnState,
    refreshHeader: renderHeaders,
    refreshCells: renderRows,
    redrawRows: renderRows,
    exportDataAsExcel: () => exportData('xlsx'),
    exportDataAsCsv: () => exportData('csv'),
    destroy() {
      destroyed = true
      clearSuppressLinkClick()
      stopEditing(true)
      history.clear()
      menus.close()
      cleanupMountedRenderers()
      listeners.clear()
      if (scrollFrame) cancelAnimationFrame(scrollFrame)
      if (paintFrame) cancelAnimationFrame(paintFrame)
      if (dragFrame) cancelAnimationFrame(dragFrame)
      if (resizeFrame) cancelAnimationFrame(resizeFrame)
      if (columnDrag) endColumnDrag()
      sizeObserver.disconnect()
      window.removeEventListener('pointerup', selectEnd)
      window.removeEventListener('pointercancel', selectEnd)
      window.removeEventListener('pointermove', selectMove)
      viewport.remove()
      emptyOverlay.remove()
      host.classList.remove('hx-list-grid', 'hx-list-detail')
    }
  }

  viewport.addEventListener('scroll', () => {
    if (!isVirtualized() || scrollFrame) return
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0
      const rowH = rowHeightPx()
      const headerH = headers.offsetHeight || (options.headerHeight || options.rowHeight || 36)
      const footerH = footer.offsetHeight || 0
      const visibleH = Math.max(rowH, (viewport.clientHeight || 480) - headerH - footerH)
      const firstVisible = Math.floor(viewport.scrollTop / rowH)
      const lastVisible = firstVisible + Math.ceil(visibleH / rowH)
      if (firstVisible < renderedWindow.start + 3 || lastVisible > renderedWindow.end - 3) {
        if (editor) stopEditing(false, editor.enumEditor?.current())
        renderBodyWindow()
      }
    })
  })

  table.addEventListener('contextmenu', context)
  table.addEventListener('pointerdown', selectStart)
  window.addEventListener('pointermove', selectMove)
  table.addEventListener('dragstart', event => {
    if (event.target instanceof Element && event.target.closest('.hx-cell-link')) {
      event.preventDefault()
    }
  })
  table.addEventListener('click', event => {
    if (!suppressLinkClick) return
    clearSuppressLinkClick()
    if (event.target instanceof Element && event.target.closest('.hx-cell-link')) {
      event.preventDefault()
      event.stopPropagation()
    }
  }, true)
  table.addEventListener('click', clickRow)
  table.addEventListener('dblclick', event => {
    if (event.target.closest('button, a, input[type="checkbox"]')) return
    const location = position(event.target)
    if (!location) return
    emit('cellDoubleClicked', cellEvent(event, location))
    if (!options.singleClickEdit && !editor && isEditable(shown[location.col], visible[location.row])) {
      startEditing(location)
    }
  })
  table.addEventListener('copy', copyEvent)
  table.addEventListener('paste', pasteEvent)
  table.addEventListener('cut', event => {
    const bounds = range()
    if (editor || !event.clipboardData || ranges().length !== 1 || !bounds || !canEditRange(bounds)) return
    event.preventDefault()
    event.clipboardData.setData('text/plain', delimited(clipboardRecords(false), '\t'))
    blankRange(bounds)
  })
  table.addEventListener('keydown', keyboard)
  window.addEventListener('pointerup', selectEnd)
  window.addEventListener('pointercancel', selectEnd)
  const sizeObserver = new ResizeObserver(() => {
    if (destroyed || resizeFrame) return
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0
      if (destroyed) return
      if (columns.some(column => !column.state.hide && Number(column.state.flex) > 0 && column.def.width == null && !column.userResized)) {
        resolveFlexWidths(columns)
        renderHeaders()
      } else if (isVirtualized()) {
        renderBodyWindow()
      }
      syncFooterPin()
      syncEmptyOverlay()
      emit('gridSizeChanged', { api })
    })
  })
  sizeObserver.observe(viewport)
  applyThemeVars()
  setDefinitions(options.columnDefs || [])
  render()
  return api
}
