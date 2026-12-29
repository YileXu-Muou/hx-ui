import { test } from 'node:test'
import assert from 'node:assert/strict'
import { queryRows as runQuery } from '../src/gridEngine/core/grid-query.js'
import { createSetFilters } from '../src/gridEngine/core/grid-filters.js'

function queryRows(source, defs, model, sortBy, sort) {
  const filters = createSetFilters()
  filters.restore(model)
  filters.retainFields([...defs.keys()])
  const cols = [...defs].map(([colId, def]) => ({ def, state: { colId, sort: colId === sortBy ? sort : null }, getColId: () => colId }))
  return runQuery(source, cols, filters, (data, key) => {
    const def = defs.get(key)
    return def.valueGetter ? def.valueGetter({ data }) : data[def.field]
  })
}

const rows = [
  { id:1, amount:10.5, name:'', done:false },
  { id:2, amount:-1, name:null, done:true },
  { id:3, amount:10.11, name:'模块', done:false },
  { id:4, amount:0, name:'模块', done:true },
]
const columns = new Map([
  ['amount', { field:'amount' }], ['name', { field:'name' }],
  ['state', { valueGetter:({ data }) => data.done }],
])
const matches = (...values) => ({ filterType:'set', values })
const ids = result => result.map(row => row.id)

test('金额按数值排序，保留零和负数，不改变输入顺序', () => {
  assert.deepEqual(ids(queryRows(rows,columns,{},'amount','asc')), [2,4,3,1])
  assert.deepEqual(ids(queryRows(rows,columns,{},'amount','desc')), [1,3,4,2])
  assert.deepEqual(ids(rows), [1,2,3,4])
})

test('多列筛选兼容空值、计算列、布尔值和已移除列', () => {
  assert.deepEqual(ids(queryRows(rows,columns,{name:matches(null)},'','')), [1,2])
  assert.deepEqual(ids(queryRows(rows,columns,{
    state:matches('false'), name:matches('模块'), old:matches('x'),
  },'amount','asc')), [3])
  assert.deepEqual(ids(queryRows(rows,columns,{amount:matches('0')},'','')), [4])
})

test('保留已有筛选并追加搜索结果，清空搜索时不丢失跨页条件', async () => {
  const { createFilterDraft } = await import('../src/gridEngine/core/grid-filters.js')
  const filters = createSetFilters()
  filters.set('name', ['旧值'])
  const draft = createFilterDraft(['旧值','新增','其他'].map(key=>({key,label:key})),filters.get('name'))
  draft.search('新增')
  assert.ok(draft.canAppend())
  assert.ok(draft.apply(filters,'name',true))
  assert.deepEqual([...filters.get('name')],['旧值','新增'])
  draft.search('')
  assert.ok(draft.has('旧值'))
})

test('多选区去重、等差拖动填充和带引号换行的剪贴板输入', async () => {
  const { disjointRanges, fillTarget, fillValues } = await import('../src/gridEngine/core/grid-interactions.js')
  const { parseTsv } = await import('../src/gridEngine/core/grid-utils.js')
  const source = {top:0,bottom:1,left:0,right:0}
  const target = fillTarget(source,{row:3,col:0})
  assert.deepEqual(fillValues(source,target,i=>[2,5][i],false).matrix,[[8],[11]])
  assert.deepEqual(disjointRanges([source,source]),[source])
  assert.deepEqual(parseTsv('1\t"甲\n乙"\r\n2\t""'),[['1','甲\n乙'],['2','']])
})

test('CSV 转义公式并保留负数', async () => {
  const { sanitizeCsvCell } = await import('../src/gridEngine/core/grid-export.js')
  assert.equal(sanitizeCsvCell('=A1'),"'=A1")
  assert.equal(sanitizeCsvCell('-1,234.50'),'-1,234.50')
})
