<script setup lang="ts">
import { h, ref } from 'vue'
import { HxGrid, type HxColumn, type HxGridOptions } from '@hx/ui/grid'

const rows = ref(Array.from({ length: 250 }, (_, i) => ({ id: i + 1, qty: 10 + i, note: '例' + i })))
const columns: HxColumn[] = [
  { field: 'id', headerName: '编号', pinned: 'left' },
  { headerName: '录入', children: [
    { field: 'qty', headerName: '数量', editable: true, cellDataType: 'number', cellEditorParams: { min: 0 } },
    { field: 'note', headerName: '备注', editable: true, cellEditor: 'agLargeTextCellEditor' },
  ] },
  { field: 'result', headerName: '格式', valueGetter: ({ data }) => data.qty, valueFormatter: ({ value }) => 'Q' + value },
  { colId: 'customSel', checkboxSelection: true, headerCheckboxSelection: true, width: 36, sortable: false, filter: false },
  { field: 'link', headerName: '链接', width: 90, cellRenderer: ({ data, node }) => node.rowPinned ? '' : h('a', {
    href: '#row-' + data.id,
    class: 'hx-cell-link',
    onClick(e: MouseEvent) {
      e.preventDefault()
      ;(window as any).linkClicks.push(data.id)
    },
  }, 'L' + data.id) },
]
const options: HxGridOptions = {
  multiRange: true,
  pinnedBottomRowData: [{ id: '合计', qty: 33625 }],
  undoRedoCellEditing: true,
  onGridReady: ({ api }) => Object.assign(window, { grid: api, rows: rows.value, linkClicks: [] }),
  onCellValueChanged: ({ newValue }) => Object.assign(window, { changed: newValue }),
  onNotice: message => Object.assign(window, { notice: message }),
}
</script>
<template>
  <HxGrid title="测试明细" :column-defs="columns" :grid-options="options" :row-data="rows"
    :pagination="false" height="340px" selectable />
</template>
