import {test} from 'node:test'
import assert from 'node:assert/strict'
import {effectScope} from 'vue'
import {fmtMoney,fmtPercent,fmtNumber,useListQuery,useSelection,createPreferences} from '../dist/index.js'
import {fmtMoney as gridMoney,hxMoneyCell} from '../dist/grid.js'
import {checkAttachment} from '../src/ui/attachments.ts'

test('decimal strings retain digits, currency precision, original prefixes and zero',()=>{
  assert.equal(fmtMoney(null),'—')
  assert.equal(fmtMoney(' '),'—')
  assert.equal(fmtMoney('ABC'),'无效')
  assert.equal(fmtNumber(false,{invalid:'?'}),'?')
  assert.equal(fmtNumber(Infinity),'无效')
  assert.equal(fmtMoney(0),'¥0.00')
  assert.equal(gridMoney(-1000,'RMB '),'RMB -1,000.00')
  assert.equal(gridMoney(99,''),'99.00')
  assert.equal(fmtNumber('9007199254740993.1245',{precision:4}),'9,007,199,254,740,993.1245')
  assert.equal(fmtMoney('3.125',{currency:'USD',locale:'en-US'}),'$3.13')
  assert.equal(fmtMoney(1,{currency:'JPY',locale:'en-US'}),'¥1')
  assert.equal(fmtPercent(.12345),'12.35%')
  assert.equal(hxMoneyCell({emptyZero:true})({value:0}).children,'-')
  assert.equal(hxMoneyCell({precision:3})({value:2}).children,'¥2.000')
})
function makeList(options) {
  const scope=effectScope()
  const list=scope.run(()=>useListQuery({initial:{text:''},...options}))
  return {...list,stop:()=>scope.stop()}
}
test('list ignores late replies, including after dispose, keeps last good results and retries',async()=>{
  const pending=[]
  const q=makeList({request:p=>new Promise((resolve,reject)=>pending.push({p,resolve,reject}))})
  const a=q.search({text:'a'}), b=q.search({text:'b'})
  assert(pending[0].p.signal.aborted)
  pending[1].resolve({rows:[2],total:1})
  assert(await b)
  pending[0].resolve({rows:[1],total:1})
  assert(!await a)
  const silent=q.refresh(true)
  assert(!q.loading.value && q.refreshing.value)
  pending[2].reject(Error('offline'))
  assert(!await silent)
  assert.deepEqual(q.rows.value,[2])
  assert.equal(q.error.value,'offline')
  const retry=q.retry()
  q.stop()
  assert(pending[3].p.signal.aborted)
  pending[3].resolve({rows:[],total:0})
  assert(!await retry)
  assert.deepEqual(q.rows.value,[2])
})
test('state adapter, page clamping, search/sort/reset, malformed responses',async()=>{
  const calls=[],writes=[]
  const q=makeList({pageSize:5,adapter:{read:()=>({page:4,scrollTop:123}),write:v=>writes.push(v)},
    request:async ({page,filters})=>{
      calls.push(page)
      if (filters.text==='bad') return {rows:[0],total:-1}
      return {rows:page>2?[]:[1],total:8}
    }})
  assert.equal(q.state.value.scrollTop,123)
  await q.refresh()
  assert.deepEqual(calls,[4,2])
  assert.equal(q.state.value.page,2)
  const snap=q.remember(55)
  assert.equal(writes.at(-1).scrollTop,55)
  await q.sortAndFilter({...q.state.value.grid,sortBy:'id',sortDir:'asc'})
  assert.equal(q.state.value.page,1)
  await q.search({text:'match'})
  assert.equal(q.state.value.grid.sortBy,'id')
  await q.restore(snap)
  assert.deepEqual(q.state.value,snap)
  await q.paginate({page:2,pageSize:10})
  assert.equal(q.state.value.page,1)
  assert(!await q.search({text:'bad'}))
  assert.equal(q.state.value.filters.text,'')
  assert(!await q.paginate({page:0,pageSize:10}))
  assert(await q.reset())
  q.stop()
})
test('cross-page selection, exclusions and retry send only the intended scope',async()=>{
  const s=useSelection(row=>row.id,row=>!row.disabled)
  const [a,b,c,d]=[{id:0},{id:'b'},{id:'c'},{id:'locked',disabled:true}]
  s.replacePage([a,b,d],[a,d])
  s.replacePage([c],[c])
  assert.deepEqual(s.target.value,{mode:'ids',ids:[0,'c']})
  s.remove(a)
  assert.deepEqual(s.rows.value,[c])
  const query={q:'one'}
  s.all(query,3)
  query.q='changed'
  s.replacePage([a,b,d],[b])
  assert.equal(s.count.value,2)
  assert(!s.has(d) && !s.has(a) && s.has(c))
  assert.deepEqual(s.target.value,{mode:'all',query:{q:'one'},excluded:[0]})
  const failed=s.run(async()=>[{id:'b',message:'failed'}])
  assert(!await s.run(()=>assert.fail('duplicate')))
  assert(!await failed)
  assert(await s.run(async target=>{
    assert.deepEqual(target,{mode:'ids',ids:['b']})
    return []
  },true))
  assert.equal(s.count.value,0)
  s.all(query,1)
  const old=s.run(async()=>[])
  s.replacePage([c],[])
  s.replacePage([c],[c])
  assert(!await old)
  assert.equal(s.count.value,1)
})
test('named views preserve old defaults, account isolation and rollback on write failure',()=>{
  const db=new Map()
  let blocked=false
  const storage={getItem:k=>db.get(k),setItem:(k,v)=>{ if (blocked) throw Error('quota');db.set(k,v) }}
  const load=account=>createPreferences({account,storage,onError:()=>{}})
  const a=load('a')
  a.saveDefaultFilters('table',{defaultFilters:{},defaultSort:null,pageFilters:{n:0}})
  const view={columns:[],pageSize:5,sort:null,filters:{}}
  const set={items:[{name:'first',view}],preferred:'first'}
  assert(a.saveGridViews('table',set))
  assert.deepEqual(load('a').getPref('table').views,set)
  assert.equal(load('b').getPref('table').views,undefined)
  assert.equal(load('a').getPref('table').page_filters.n,0)
  blocked=true
  assert(!a.saveGridViews('table',{items:[]}))
  assert.deepEqual(a.getPref('table').views,set)
})
test('attachment constraints apply to MIME, extension, size, count and duplicates',()=>{
  const f=new File(['abc'],'FILE.PNG',{type:'image/png'})
  for (const accept of ['image/*','.png','image/png','text/plain, .PNG']) assert.equal(checkAttachment(f,[],{accept,maxBytes:3}),'')
  assert(checkAttachment(f,[],{accept:'application/pdf'}))
  assert(checkAttachment(f,[],{maxBytes:2}))
  assert(checkAttachment(f,['FILE.PNG'],{rejectDuplicates:true}))
  assert(checkAttachment(f,['other'],{limit:1}))
})
