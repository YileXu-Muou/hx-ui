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

  // 校验 _sel 与自定义纯勾选列均应用 .hx-list-check-col，无省略号且 checkbox 无右边距
  await page.evaluate(() => window.grid.ensureIndexVisible(0))
  await page.locator('tr[data-row="0"] td[data-column="customSel"]').waitFor()
  const checkColStyles = await page.evaluate(() => {
    return ['_sel', 'customSel'].map(colId => {
      const th = document.querySelector(`th[data-column="${colId}"]`)
      const td = document.querySelector(`tr[data-row="0"] td[data-column="${colId}"]`)
      return [th, td].map(el => {
        const cs = getComputedStyle(el)
        const input = el.querySelector('input[type="checkbox"]')
        return {
          hasClass: el.classList.contains('hx-list-check-col'),
          textOverflow: cs.textOverflow,
          inputMarginRight: input ? getComputedStyle(input).marginRight : '',
        }
      })
    })
  })
  assert.deepEqual(checkColStyles, [
    [
      { hasClass: true, textOverflow: 'clip', inputMarginRight: '0px' },
      { hasClass: true, textOverflow: 'clip', inputMarginRight: '0px' },
    ],
    [
      { hasClass: true, textOverflow: 'clip', inputMarginRight: '0px' },
      { hasClass: true, textOverflow: 'clip', inputMarginRight: '0px' },
    ],
  ])

  // 校验右锁定列在选区高亮与行拖拽目标线状态下都保留锁定边缘阴影
  await page.evaluate(() => window.grid.setFocusedCell(0, 'note'))
  const rightPinRangeShadow = await page.locator('tr[data-row="0"] td[data-column="note"].hx-pin-right.hx-list-range').evaluate(el => getComputedStyle(el).boxShadow)
  assert.match(rightPinRangeShadow, /rgba\(54,\s*121,\s*208,\s*0\.18\)/)
  assert.match(rightPinRangeShadow, /rgba\(15,\s*23,\s*42,\s*0\.22\)/)
  const rightPinTargetShadow = await page.evaluate(() => {
    const tr = document.querySelector('tr[data-row="0"]')
    tr.classList.add('hx-list-row-target')
    const shadow = getComputedStyle(tr.querySelector('td[data-column="note"].hx-pin-right')).boxShadow
    tr.classList.remove('hx-list-row-target')
    return shadow
  })
  assert.match(rightPinTargetShadow, /rgb\(54,\s*121,\s*208\)/)
  assert.match(rightPinTargetShadow, /rgba\(15,\s*23,\s*42,\s*0\.22\)/)

  // 校验原生 <a class="hx-cell-link"> 禁止默认拖拽，且拖选/Shift/Ctrl 追加/Ctrl 取消均不误触链接点击
  const dragPrevented = await page.locator('tr[data-row="0"] a.hx-cell-link').evaluate(a => {
    const ev = new Event('dragstart', { bubbles: true, cancelable: true })
    a.dispatchEvent(ev)
    return ev.defaultPrevented
  })
  assert.equal(dragPrevented, true)

  const linkLoc = row => page.locator(`tr[data-row="${row}"] a.hx-cell-link`)
  const b0 = await linkLoc(0).boundingBox()
  const b1 = await linkLoc(1).boundingBox()
  await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2)
  await page.mouse.down()
  await page.mouse.move(b1.x + b1.width / 2, b1.y + b1.height / 2, { steps: 6 })
  await page.mouse.up()
  assert.deepEqual(await page.evaluate(() => window.linkClicks), [])

  await page.keyboard.down('Shift')
  await linkLoc(2).click()
  await page.keyboard.up('Shift')
  assert.deepEqual(await page.evaluate(() => window.linkClicks), [])

  await page.keyboard.down('Control')
  await linkLoc(4).click()
  await page.keyboard.up('Control')
  assert.deepEqual(await page.evaluate(() => window.linkClicks), [])

  await page.keyboard.down('Control')
  await linkLoc(4).click()
  await page.keyboard.up('Control')
  assert.deepEqual(await page.evaluate(() => window.linkClicks), [])

  await linkLoc(0).click()
  assert.deepEqual(await page.evaluate(() => window.linkClicks), [1])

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
