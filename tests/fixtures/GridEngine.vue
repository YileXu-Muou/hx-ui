<script setup lang="ts">
import { ref } from 'vue'
import { HxGrid, type HxColumn, type HxGridOptions } from '@hx/ui/grid'

const rows = ref(Array.from({ length: 250 }, (_, i) => ({ id: i + 1, qty: 10 + i, note: '例' + i })))
const columns: HxColumn[] = [
  { field: 'id', headerName: '编号', pinned: 'left' },
  { headerName: '录入', children: [
    { field: 'qty', headerName: '数量', editable: true, cellDataType: 'number', cellEditorParams: { min: 0 } },
    { field: 'note', headerName: '备注', editable: true, cellEditor: 'agLargeTextCellEditor' },
  ] },
  { field: 'result', headerName: '格式', valueGetter: ({ data }) => data.qty, valueFormatter: ({ value }) => 'Q' + value },
]
const options: HxGridOptions = {
  pinnedBottomRowData: [{ id: '合计', qty: 33625 }],
  undoRedoCellEditing: true,
  onGridReady: ({ api }) => Object.assign(window, { grid: api, rows: rows.value }),
  onCellValueChanged: ({ newValue }) => Object.assign(window, { changed: newValue }),
  onNotice: message => Object.assign(window, { notice: message }),
}
</script>
<template>
  <HxGrid title="测试明细" :column-defs="columns" :grid-options="options" :row-data="rows"
    :pagination="false" height="340px" selectable />
</template>
