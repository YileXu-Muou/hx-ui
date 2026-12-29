import test from 'node:test'
import assert from 'node:assert/strict'
import { ref, effectScope, nextTick, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { iconCatalog } from '../src/ui/iconCatalog.ts'
import { useLoadPhase } from '../src/ui/loadPhase.ts'
import { createPreferences } from '../src/preferences.ts'
import { resolveMenuIcon } from '../src/ui/menuIcons.ts'
import { HxConfirm } from '../src/ui/feedback.ts'

test('icon names, categories and SVG geometry are distinct and searchable',async()=>{
  const entries=Object.entries(iconCatalog)
  assert.equal(entries.length,400)
  assert.equal(new Set(entries.map(([,item])=>item.group)).size,14)
  const shapes=new Set()
  for (const [name,item] of entries) {
    assert.match(name,/^[a-z][a-z0-9-]+$/)
    assert.match(item.label,/\p{Script=Han}/u)
    const svg=await renderToString(h(item.icon,{size:24,strokeWidth:1.75}))
    assert.match(svg,/viewBox="0 0 24 24"/)
    assert.match(svg,/stroke-width="1.75"/)
    const drawing=svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'))
    assert(drawing && !shapes.has(drawing),name)
    shapes.add(drawing)
  }
})
test('old menu names and fallback stay independent of the new catalog',()=>{
  for (const name of 'sales finance hr system ai treasury invoice bizfin payroll ledger calendar contract project workbench report folder'.split(' ')) {
    assert.equal(resolveMenuIcon('',name),name)
  }
  assert.equal(resolveMenuIcon('','toString'),'folder')
})
test('motion and color updates persist independently and stay scoped by account',()=>{
  const db=new Map()
  const storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)}
  const load=(account='A')=>createPreferences({account,storage})
  const prefs=load()
  assert.equal(prefs.motion,'system')
  prefs.saveColorMode('dark')
  prefs.saveMotion('off')
  assert.equal(load().colorMode,'dark')
  prefs.saveColorMode('light')
  prefs.saveDensity('compact')
  assert.equal(load().motion,'off')
  assert.equal(load('B').motion,'system')
  prefs.saveMotion('invalid')
  assert.equal(load().motion,'system')
})
test('loading phases avoid a flash and cancel stale slow timers',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  globalThis.window={}
  const scope=effectScope()
  t.after(()=>{scope.stop();delete globalThis.window})
  const active=ref(true)
  const phase=scope.run(()=>useLoadPhase(()=>active.value))
  const tick=ms=>t.mock.timers.tick(ms)
  tick(119)
  assert.equal(phase.value,'waiting')
  active.value=false
  await nextTick()
  tick(10000)
  assert.equal(phase.value,'idle')
  active.value=true
  await nextTick()
  tick(120)
  assert.equal(phase.value,'active')
  tick(380)
  assert.equal(phase.value,'extended')
  tick(4500)
  assert.equal(phase.value,'slow')
  active.value=false
  await nextTick()
  assert.equal(phase.value,'idle')
})
test('invalid confirmation counts and whitespace cannot bypass input checks',async()=>{
  for (const count of [-1,0,0.1,NaN]) await assert.rejects(HxConfirm({message:'测试',count}),/正整数/)
  await assert.rejects(HxConfirm({message:'测试',requireText:'  '}),/不能为空/)
})
