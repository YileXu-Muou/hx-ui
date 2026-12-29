import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ref } from 'vue'
import { useDetailRead } from '../dist/index.js'

function drawer() {
  const visible = ref(false), loading = ref(false), record = ref(null)
  const pending = [], errors = [], opened = []
  const actions = useDetailRead({
    visible, loading, record,
    fetch: () => new Promise(resolve => pending.push((id, status = 200) => resolve(Response.json({ id }, { status })))),
    onOpen: row => opened.push(row.id), onError: message => errors.push(message),
  })
  return { visible, loading, record, pending, errors, opened, ...actions }
}

test('静默回读不重置表单，迟到的旧结果不能覆盖新记录或重新打开抽屉', async () => {
  const d = drawer()
  const initial = d.open(1)
  assert.ok(d.loading.value)
  d.pending.shift()(1)
  await initial
  const a = d.refresh(1)
  assert.equal(d.loading.value, false)
  assert.equal(d.record.value.id, 1)
  const b = d.open(2)
  const [old, next] = d.pending.splice(0)
  next(2)
  await b
  old(1)
  await a
  assert.equal(d.record.value.id, 2)
  await d.refresh(1)
  assert.equal(d.pending.length, 0)
  const c = d.refresh(2)
  d.visible.value = false
  d.pending.shift()(2)
  await c
  assert.equal(d.visible.value, false)
  assert.deepEqual(d.opened, [1,2])
})

test('回读失败保留已有记录并报告已保存，权限丧失立即清空关闭', async () => {
  const d = drawer()
  const initial = d.open(1)
  d.pending.shift()(1)
  await initial
  for (const status of [200,503,403]) {
    const refresh = d.refresh(1)
    d.pending.shift()(1, status)
    await refresh
    assert.equal(d.visible.value, status !== 403)
    assert.equal(d.record.value?.id, status === 403 ? undefined : 1)
  }
  assert.deepEqual(d.opened, [1])
  assert.equal(d.errors.length, 2)
  assert.match(d.errors[0], /操作已成功/)
})

import { useListLoad } from '../dist/index.js'

test('静默删除末页最后一行时直接回读有效页，回读失败保留原页码和内容', async t => {
  const state = useListLoad()
  const page = ref(3)
  let rows, deleted = false, failed = true
  const pages = []
  t.mock.method(globalThis, 'fetch', async url => {
    const requested = Number(new URL(url, 'http://localhost').searchParams.get('page'))
    pages.push(requested)
    if (!deleted) return Response.json({ items: [41], total: 41 })
    assert.equal(state.loading, false)
    assert.equal(page.value, 3)
    assert.deepEqual(rows, [41])
    if (requested === 3) return Response.json({items: [], total: 40})
    return failed ? new Response(null, {status: 503}) : Response.json({items: [40], total: 40})
  })
  const load = () => state.run(async (read, current) => {
    const data = await read('记录', '/list?page=3&page_size=20', {}, page)
    if (current() && data) rows = data.items
  }, { silent: deleted })
  await load()
  deleted = true
  await load()
  assert.ok(state.failed('记录'))
  assert.equal(page.value, 3)
  assert.deepEqual(rows, [41])
  failed = false
  await load()
  assert.deepEqual(pages, [3,3,2,3,2])
  assert.deepEqual(rows, [40])
  assert.equal(page.value, 2)
})
test('未加载、请求进行、成功空结果、刷新失败和重试相互区分', async t => {
  const state = useListLoad()
  assert.ok(state.loading)
  assert.ok(!state.has('列表'))
  let response = Response.json({ items: [] })
  t.mock.method(globalThis, 'fetch', async () => response)
  let rows
  const load = () => state.run(async (read, current) => {
    const result = await read('列表', '/list', {})
    if (current() && result) rows = result.items
  })
  await load()
  assert.deepEqual(rows, [])
  assert.ok(state.has('列表'))
  assert.ok(!state.loading)
  response = Response.json({ detail:'读取出错' }, {status:503})
  await load()
  assert.ok(state.failed('列表'))
  assert.match(state.error, /读取出错/)
  assert.deepEqual(rows, [])
  response = Response.json({ items:[1] })
  await load()
  assert.equal(state.error, '')
  assert.deepEqual(rows, [1])
})

test('多张表独立记录结果，前置失败也结束等待', async t => {
  const state = useListLoad()
  t.mock.method(globalThis, 'fetch', async url => {
    if (url === '/bad') throw new TypeError()
    return Response.json({items:[]})
  })
  await state.run(async read => {
    await Promise.all([read('甲','/bad',{}), read('乙','/ok',{})])
  })
  assert.ok(!state.has('甲') && state.failed('甲'))
  assert.ok(state.has('乙') && !state.failed('乙'))
  await state.run(async () => { throw new Error('会计期间读取失败') })
  assert.ok(state.failed('乙') && !state.loading)
})

test('较早的响应不能覆盖新结果、提前停止加载或显示过期报错', async t => {
  const state = useListLoad()
  const requests = []
  t.mock.method(globalThis, 'fetch', () => new Promise(resolve => requests.push(resolve)))
  let row
  const load = () => state.run(async (read, current) => {
    const data = await read('列表', '/list', {})
    if (current() && data) row = data.id
  })
  const a = load(), b = load(), c = load()
  requests[1](new Response(null, {status:500}))
  await b
  assert.ok(state.loading && !state.error)
  requests[2](Response.json({id:3}))
  await c
  requests[0](Response.json({id:1}))
  await a
  assert.equal(row, 3)
  assert.ok(!state.loading && !state.error)
})

test('保留接口给出的字段名与违例原因', async t => {
  const state = useListLoad()
  const detail = '最小合同金额：不能大于最大合同金额'
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    detail:'查询失败', errors:[{message:detail}],
  }, {status:422}))
  await state.run(async read => { await read('客户列表','/list',{}) })
  assert.ok(state.error.includes(detail))
  assert.equal(state.has('客户列表'), false)
})

test('静默回读保留首屏等待，有结果后不闪加载，失败仍可见', async t => {
  const state = useListLoad()
  t.mock.method(globalThis, 'fetch', async () => Response.json({ items: [1] }))
  const first = state.run(async read => { await read('客户列表', '/list', {}) }, { silent: true })
  assert.ok(state.loading)
  await first
  const refresh = state.run(async () => { throw new Error('回读失败') }, { silent: true })
  assert.equal(state.loading, false)
  await refresh
  assert.match(state.error, /操作已成功，回读失败/)
  const retry = state.run(async read => { await read('客户列表', '/list', {}) })
  assert.ok(state.loading)
  await retry
  assert.equal(state.error, '')
})
