import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPreferences } from '../dist/index.js'

test('内存按应用隔离，存储按租户、账号、表格隔离', () => {
  const db = new Map()
  const storage = { getItem:key=>db.get(key), setItem:(key,value)=>db.set(key,value) }
  assert.throws(()=>createPreferences({ storage }))
  const first = createPreferences()
  first.saveDensity('compact')
  assert.equal(createPreferences().rowHeight,38)
  const load = (account='A',namespace='demo') => createPreferences({storage,account,namespace})
  const prefs = load()
  prefs.saveDensity('comfortable')
  prefs.saveColorMode('dark')
  prefs.saveColWidths('orders',{total:120})
  prefs.saveDefaultFilters('orders',{defaultFilters:{},defaultSort:{sortBy:'total',sortDir:'asc'}})
  assert.equal(load().rowHeight,44)
  assert.equal(load().colorMode,'dark')
  assert.equal(load('B').colorMode,'light')
  assert.equal(load('A','other').rowHeight,38)
  assert.equal(load().getPref('orders').col_widths.total,120)
  assert.equal(load().getPref('another').col_widths,undefined)
  prefs.resetColumns('orders')
  assert.equal(load().getPref('orders').col_widths,undefined)
  assert.equal(load().getPref('orders').default_sort.sortBy,'total')
})
test('存储写失败不显示成功状态，不切换当前主题', () => {
  const errors = []
  const prefs = createPreferences({storage:{getItem(){return null},setItem(){throw Error('quota')}},
    account:'A',onError:e=>errors.push(e.message)})
  assert.equal(prefs.saveColorMode('dark'), false)
  assert.equal(prefs.colorMode,'light')
  assert.deepEqual(errors,['quota'])
})
