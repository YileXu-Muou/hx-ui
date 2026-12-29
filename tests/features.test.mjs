import assert from 'node:assert/strict'
import test from 'node:test'
import { effectScope, ref } from 'vue'
import { setImmediate as tick } from 'node:timers/promises'
import { createFilterPredicate } from '../src/ui/query.ts'
import { matchHeaders, previewImport } from '../src/ui/importData.ts'
import { useFormGuard } from '../src/ui/useFormGuard.ts'
import { usePaged } from '../src/ui/paged.ts'
import { useTreeSource } from '../src/ui/tree.ts'

const fields=[{key:'qty',type:'number'},{key:'date',type:'date'},{key:'name'},{key:'enabled',type:'select'}]
const predicate=(rules,logic='and')=>createFilterPredicate({logic,rules},fields)
test('typed filters handle zero, false, blank, inclusive bounds and both logical operators',()=>{
  const row={qty:'0',date:'2024-02-29',enabled:false,name:'HX'}
  const rules=[
    {field:'qty',op:'between',value:0,end:1},
    {field:'enabled',op:'eq',value:false},
    {field:'name',op:'contains',value:'hx'},
    {field:'date',op:'lte',value:'2024-02-29'},
  ]
  assert(predicate(rules)(row))
  assert(!predicate(rules)({...row,qty:null}))
  assert(predicate(rules,'or')({qty:1}))
  assert(predicate([],'or')({}))
  const empty=predicate([{field:'name',op:'empty'}])
  assert(empty({name:'   '}))
  assert(!empty({name:0}))
  assert(!empty({name:false}))
})
test('invalid or stale rules fail before applying',()=>{
  assert.throws(()=>predicate([], 'any'),/匹配方式/)
  for (const rule of [
    {field:'gone',op:'empty'},{field:'name',op:'gt',value:'a'},{field:'date',op:'eq',value:'2025-02-29'},
    {field:'qty',op:'between',value:1,end:0},{field:'qty',op:'gt',value:' '},
  ]) assert.throws(()=>predicate([{field:'name',op:'empty'},rule]),/第 2 条/)
})

const columns=[{key:'name',label:'名称',aliases:['品名'],required:true},{key:'qty',label:'数量',type:'number',required:true}]
const sheet={headers:[' 品名 ','Qty'],rows:[{line:4,values:[' A ',0]},{line:8,values:[' ','?']}]}
test('header mapping is unambiguous and validation keeps original line numbers',()=>{
  const map=matchHeaders(sheet.headers,columns)
  assert.deepEqual(map,{name:0,qty:1})
  const rows=previewImport(sheet,columns,map)
  assert.deepEqual({...rows[0].row},{name:'A',qty:0})
  assert.equal(rows[1].line,8)
  assert.equal(rows[1].errors.length,2)
  assert.equal(matchHeaders(['品名','名称'],columns).name,undefined)
  assert.throws(()=>previewImport(sheet,columns,{qty:1}),/匹配来源/)
  assert.throws(()=>previewImport(sheet,columns,{name:0,qty:0}),/重复/)
  assert.throws(()=>previewImport(sheet,columns,{name:0,qty:2}),/无效/)
})
test('workbook date systems, custom conversion and row-level validation',()=>{
  const date=(date1904,v)=>previewImport({date1904,headers:['日期'],rows:[{values:[v],line:2}]},
    [{key:'day',label:'日期',type:'date'}],{day:0})[0]
  assert.equal(date(true,0).row.day,'1904-01-01')
  assert.equal(date(false,1).row.day,'1900-01-01')
  assert.equal(date(false,61).row.day,'1900-03-01')
  assert.equal(date(false,60).errors.length,1)
  assert.equal(date(false,'2026-04-31').errors.length,1)
  const rows=previewImport(sheet,[columns[0],{...columns[1],parse:(v,line)=>line,validate:(v,row)=>row.name==='A'?'请复核':undefined}],{name:0,qty:1})
  assert.equal(rows[0].row.qty,4)
  assert.deepEqual(rows[0].errors,['数量：请复核'])
})
test('debounced requests cancel immediately and late responses cannot overwrite a newer page',async t=>{
  const scope=effectScope()
  t.after(()=>scope.stop())
  const jobs=[]
  const pager=scope.run(()=>usePaged(p=>new Promise(resolve=>jobs.push({...p,resolve})),()=>2,r=>r.id))
  pager.load(1,'old')
  pager.load(1,'skip',500)
  assert(jobs[0].signal.aborted)
  pager.load(2,' next ')
  assert.equal(jobs.length,2)
  assert.equal(jobs[1].keyword,'next')
  jobs[1].resolve({rows:[{id:0}],total:3})
  await tick()
  jobs[0].resolve({rows:[],total:0})
  await tick()
  assert.deepEqual(pager.rows.value,[{id:0}])
  assert.equal(pager.page.value,2)
  pager.load()
  jobs[2].resolve({rows:[{id:2},{id:2}],total:2})
  await tick()
  assert.match(pager.error.value,/重复/)
  pager.load()
  jobs[3].resolve({rows:[],total:0})
  await tick()
  assert.equal(pager.error.value,'')
  assert(!pager.loading.value)
})
test('lazy trees reject failed loads and ignore responses after disposal',async()=>{
  const scope=effectScope()
  let attempts=0,failed=0,loaded=0
  const source=scope.run(()=>useTreeSource({data:[],loadChildren:async()=>{
    if (++attempts===1) throw new Error()
    return [{id:'leaf',label:'叶'}]
  }}))
  const load=()=>source.load({level:1,data:{id:'a',label:'树'}},()=>loaded++,()=>failed++)
  await load()
  assert.equal(failed,1)
  assert.match(source.error.value,/重新展开/)
  await load()
  assert.equal(source.error.value,'')
  const last=load()
  scope.stop()
  await last
  assert.equal(loaded,1)
})
test('form guard protects edits, prevents duplicate saves and keeps a retryable draft',async t=>{
  const scope=effectScope()
  t.after(()=>scope.stop())
  let discard=false
  const data=ref({items:[{qty:1}]})
  const guard=scope.run(()=>useFormGuard(data,{confirmDiscard:()=>discard}))
  assert(await guard.beforeClose())
  data.value.items[0].qty=2
  assert(!await guard.beforeClose())
  assert(!await guard.save(async()=>{throw new Error('失败')}))
  assert.equal(guard.error.value,'失败')
  assert.equal(data.value.items[0].qty,2)
  let writes=0
  const write=async snapshot=>{writes++; snapshot.items[0].qty=100}
  const first=guard.save(write)
  const second=guard.save(write)
  const close=guard.beforeClose()
  assert.deepEqual(await Promise.all([first,second,close]),[true,false,false])
  assert.equal(writes,1)
  assert(!guard.dirty.value)
  data.value.items[0].qty=3
  discard=true
  assert(await guard.beforeClose())
  assert.equal(data.value.items[0].qty,2)
})
test('new edits and reopened records survive late save and discard responses',async t=>{
  const scope=effectScope()
  t.after(()=>scope.stop())
  const active=ref(true),data=ref({name:'A'})
  const guard=scope.run(()=>useFormGuard(data,{active,confirmDiscard:async()=>true}))
  data.value.name='B'
  const first=guard.save(async()=>{})
  data.value.name='C'
  assert(!await first)
  assert(guard.dirty.value)
  guard.restore()
  assert.equal(data.value.name,'B')
  data.value.name='D'
  const closing=guard.beforeClose()
  data.value.name='E'
  assert(!await closing)
  const late=guard.save(async()=>{throw new Error('旧记录')})
  active.value=false
  active.value=true
  data.value={name:'F'}
  guard.markClean()
  assert(!await late)
  assert.equal(guard.error.value,'')
  assert(!guard.dirty.value)
})
