import { test } from 'node:test'
import assert from 'node:assert/strict'
import { queryRows } from '../src/gridModel.ts'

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
