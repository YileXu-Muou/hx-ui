import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Union of the 0.1 and 0.2 public instance methods.
const methods = `
addEventListener applyCellValues applyColumnState applyTransaction autoSizeAllColumns
autoSizeColumns clearFilters deselectAll destroy ensureIndexVisible
ensureNodeVisible exportDataAsCsv exportDataAsExcel flashCells forEachNode
forEachNodeAfterFilter forEachNodeAfterFilterAndSort getAllDisplayedColumns getCellRanges getCellValue
getColumn getColumnDefs getColumnState getColumns getCurrentRedoSize
getCurrentUndoSize getDisplayedRowAtIndex getDisplayedRowCount getEditingCells getFilterModel
getFocusedCell getGridOption getQuery getRowNode getSelectedNodes
getSelectedRows hideColumnFilter hidePopupMenu isDestroyed moveColumns
onFilterChanged redoCellEditing redrawRows refreshCells refreshHeader
removeEventListener resetColumnState selectAll setColumnsPinned setColumnsVisible
setFilterModel setFilterValues setFocusedCell setGridOption showColumnFilter
showColumnMenu showColumnMenuAfterButtonClick sizeColumnsToFit startEditingCell stopEditing
undoCellEditing
`.trim().split(/\s+/)

export async function checkGrid(page) {
  const available = await page.evaluate(() => Object.keys(window.grid).filter(k => typeof window.grid[k] === 'function'))
  assert.deepEqual(methods.filter(key => !available.includes(key)), [])
  const cell = page.locator('tr[data-row="0"] td[data-column="qty"]')
  assert.equal(await page.evaluate(() => window.grid.getDisplayedRowCount()), 250)
  assert.ok(await page.locator('tr[data-row]').count() < 80)
  await page.locator('tfoot').getByText('合计').waitFor()
  await page.locator('thead').getByText('录入').waitFor()
  await cell.dblclick()
  const editor = page.locator('.hx-list-editor')
  await editor.fill('99')
  await editor.press('Enter')
  await page.getByText('Q99', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => window.changed), 99)
  assert.deepEqual(await page.evaluate(() => {
    const { grid, rows } = window
    grid.undoCellEditing()
    const before = rows[0].qty
    grid.redoCellEditing()
    return [before, rows[0].qty]
  }), [10, 99])

  // Dispatch test data inside Chromium, without touching the OS clipboard.
  const result = await page.evaluate(() => {
    const { grid, rows } = window
    const table = document.querySelector('table[role=grid]')
    grid.setFocusedCell(0, 'qty')
    const send = (type, text = '') => {
      const data = new DataTransfer()
      data.setData('text/plain', text)
      table.dispatchEvent(new ClipboardEvent(type, { clipboardData: data, bubbles: true, cancelable: true }))
      return data.getData('text/plain')
    }
    const copy = send('copy')
    send('paste', '20\t更新\n-1\t越界')
    const failed = [rows[0].qty, rows[0].note, rows[1].qty, window.notice]
    send('paste', '1,200\t更新\n42\t第二行')
    const pasted = [rows[0].qty, rows[0].note, rows[1].qty]
    grid.undoCellEditing()
    return { copy, failed, pasted, undo: [rows[0].qty, rows[0].note, rows[1].qty] }
  })
  assert.equal(result.copy, '99')
  assert.deepEqual(result.failed.slice(0,3), [99, '例0', 11])
  assert.match(result.failed[3], /不能小于/)
  assert.deepEqual(result.pasted, [1200, '更新', 42])
  assert.deepEqual(result.undo, [99, '例0', 11])

  await page.evaluate(() => window.grid.setFocusedCell(0, 'qty'))
  await page.locator('table[role=grid]').press('Shift+ArrowDown')
  assert.deepEqual(await page.evaluate(() => window.grid.getCellRanges().map(r => [r.startRow.rowIndex, r.endRow.rowIndex])), [[0,1]])
  await cell.click({ button: 'right' })
  await page.getByText('导出', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.grid.ensureIndexVisible(249))
  await page.locator('tr[data-row="249"]').waitFor()

  assert.deepEqual(await page.evaluate(() => {
    const api = window.grid
    api.applyTransaction({ add: [{ id: 251, qty: 22 }] })
    const count = api.getDisplayedRowCount()
    api.setFilterModel({ id: { filterType: 'set', values: ['251'] } })
    api.onFilterChanged()
    const filtered = api.getDisplayedRowCount()
    api.clearFilters()
    api.setColumnsVisible(['note'], false)
    const hidden = !api.getColumn('note').isVisible()
    api.setColumnsVisible(['note'], true)
    api.setColumnsPinned(['note'], 'right')
    return [count, filtered, hidden, api.getColumn('note').getPinned()]
  }), [251, 1, true, 'right'])
  for (const [method, ext] of [['exportDataAsCsv','csv'], ['exportDataAsExcel','xlsx']]) {
    const next = page.waitForEvent('download')
    await page.evaluate(name => window.grid[name](), method)
    const download = await next
    assert.ok(download.suggestedFilename().endsWith('.' + ext))
    const content = readFileSync(await download.path())
    if (ext === 'xlsx') {
      assert.equal(content.subarray(0, 2).toString(), 'PK')
      assert.ok(content.includes('xl/worksheets/sheet1.xml'))
    } else {
      assert.match(content.toString(), /编号/)
      assert.match(content.toString(), /Q99/)
      assert.match(content.toString(), /合计/)
    }
  }
}
