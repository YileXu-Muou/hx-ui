import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutFor, saveLayout, initialCollapsed } from '../src/ui/formLayout.ts'

const sections = [{ key: 'base' }, { key: 'contact' }, { key: 'business', collapsed: true }, { key: 'people' }]
const edit = sections.map(s => ({ ...s, hidden: s.key === 'people' }))
const keys = rows => rows.map(s => s.key)

test('首次打开采用业务默认值，必填项未齐时展开，保留用户设置', () => {
  const rows = layoutFor(sections, 'create', { create: { base: false } })
  assert.deepEqual(initialCollapsed(rows), ['base', 'business'])
  rows[0].incomplete = true
  assert.deepEqual(initialCollapsed(rows), ['business'])
  assert.equal(rows[0].expanded, false)
})

test('新增与编辑只共享顺序，编辑排序保留新增独有分组原位置', () => {
  const initial = { order: ['base','people','contact','business'], create: { people: false, business: true } }
  const rows = layoutFor(edit, 'edit', initial)
  assert.deepEqual(keys(rows), ['base','contact','business'])
  rows[1].expanded = false
  const saved = saveLayout(edit, 'edit', initial, [rows[1], rows[0], rows[2]])
  assert.deepEqual(keys(layoutFor(sections, 'create', saved)), ['contact','people','base','business'])
  assert.deepEqual(initialCollapsed(layoutFor(sections, 'create', saved)), ['people'])
  assert.deepEqual(initialCollapsed(layoutFor(edit, 'edit', saved)), ['contact','business'])
  assert.deepEqual(initial.order, ['base','people','contact','business'])
})

test('旧设置去重，忽略无效值，新分组按默认值补入，锁定的分组保持原位', () => {
  const defs = sections.map(s => ({ ...s, locked: s.key === 'contact' }))
  const rows = layoutFor(defs, 'edit', { order: ['people', 'dead', 'people','business','contact'], edit: { business: 'yes' } })
  assert.deepEqual(keys(rows), ['people','contact','business','base'])
  assert.deepEqual(initialCollapsed(rows), ['business'])
  assert.deepEqual(keys(layoutFor(sections, 'edit', { order: {} })), keys(sections))
})
