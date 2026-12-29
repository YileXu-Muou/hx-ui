import { computed, ref, shallowRef } from 'vue'
import type { HxKey } from './paged'

export type HxSelectionTarget<Q> =
  | { mode:'ids'; ids:HxKey[] }
  | { mode:'all'; query:Q; excluded:HxKey[] }
export interface HxBatchFailure { id:HxKey; message:string }
export interface HxPageSelection<T=any> {
  key:(row:T)=>HxKey
  selectable:(row:T)=>boolean
  has:(row:T)=>boolean
  replacePage:(page:T[],checked:T[])=>void
}

export function useSelection<T,Q=unknown>(key:(row:T)=>HxKey, selectable:(row:T)=>boolean=()=>true) {
  // Match HxGrid's string identity, retaining the original ID type in requests.
  const chosen=shallowRef(new Map<string,T>())
  const excluded=shallowRef(new Map<string,HxKey>())
  const scope=shallowRef<{query:Q;total:number}>()
  const busy=ref(false), failures=shallowRef<HxBatchFailure[]>([]), error=ref('')
  const id=(row:T)=>String(key(row))
  const has=(row:T)=>selectable(row) && (scope.value ? !excluded.value.has(id(row)) : chosen.value.has(id(row)))
  const count=computed(()=>scope.value ? Math.max(0,scope.value.total-excluded.value.size) : chosen.value.size)
  const rows=computed(()=>Array.from(chosen.value.values()))
  const target=computed<HxSelectionTarget<Q>>(()=>scope.value
    ? {mode:'all',query:scope.value.query,excluded:[...excluded.value.values()]}
    : {mode:'ids',ids:rows.value.map(key)})
  function clear() {
    chosen.value=new Map()
    scope.value=undefined
    excluded.value=new Map()
    failures.value=[]
    error.value=''
  }
  function all(query:Q,total:number) {
    if (!Number.isSafeInteger(total) || total<0) throw Error('请提供可选记录总数')
    const snapshot=JSON.parse(JSON.stringify(query))
    clear()
    scope.value={query:snapshot,total}
  }
  function replacePage(page:T[],checked:T[]) {
    const ids=new Set(checked.map(id))
    const next=new Map(chosen.value), skip=new Map(excluded.value)
    for (const row of page) {
      if (scope.value) {
        if (!selectable(row) || ids.has(id(row))) skip.delete(id(row))
        else skip.set(id(row),key(row))
      } else if (ids.has(id(row)) && selectable(row)) next.set(id(row),row)
      else next.delete(id(row))
    }
    chosen.value=next
    excluded.value=skip
    failures.value=[]
    error.value=''
  }
  const binding:HxPageSelection<T>={key,selectable,has,replacePage}
  async function run(write:(input:HxSelectionTarget<Q>)=>Promise<HxBatchFailure[]>,retry=false) {
    if (busy.value || (retry ? !failures.value.length : !count.value)) return false
    const original=target.value
    const input:HxSelectionTarget<Q>=retry ? {mode:'ids',ids:failures.value.map(f=>f.id)} : original
    busy.value=true
    error.value=''
    try {
      const failed=await write(input)
      if (target.value!==original) return false
      failures.value=failed
      if (!failed.length) clear()
      return !failed.length
    } catch(e) {
      if (target.value===original) error.value=e instanceof Error ? e.message : '批量操作失败'
      return false
    } finally { busy.value=false }
  }
  return {binding,rows,target,count,has,clear,all,replacePage,remove:(row:T)=>replacePage([row],[]),
    busy,failures,error,run}
}
