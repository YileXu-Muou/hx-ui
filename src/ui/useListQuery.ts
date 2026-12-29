import { onScopeDispose, ref, shallowRef } from 'vue'
import type { GridQueryPayload } from '../gridModel'

export interface HxListState<Q> {
  filters: Q
  grid: GridQueryPayload
  page: number
  pageSize: number
  scrollTop: number
}
export interface HxListOptions<Q,T> {
  initial: Q
  pageSize?: number
  request: (state:HxListState<Q> & {signal:AbortSignal})=>Promise<{rows:T[];total:number}>
  adapter?: { read:()=>Partial<HxListState<Q>>|undefined; write:(state:HxListState<Q>)=>void }
}

const clone=<T>(v:T):T=>JSON.parse(JSON.stringify(v))
const positive=(n:number)=>Number.isSafeInteger(n) && n>0

/** Commit query and rows together. A failed request leaves the last good page intact. */
export function useListQuery<Q extends object,T>(options:HxListOptions<Q,T>) {
  const initial:HxListState<Q>={
    filters:clone(options.initial),grid:{gridFilters:'',filterModel:{},sortBy:'',sortDir:''},
    page:1,pageSize:options.pageSize ?? 20,scrollTop:0,
  }
  function normalize(next:HxListState<Q>) {
    if (!positive(next.page) || !positive(next.pageSize)) throw Error('页码和每页条数必须为正整数')
    return clone({...next,scrollTop:Number.isFinite(next.scrollTop) ? Math.max(0,next.scrollTop) : 0})
  }
  const state=shallowRef(normalize(initial))
  const rows=shallowRef<T[]>([]), total=ref(0)
  const loading=ref(false), refreshing=ref(false), error=ref(''), ready=ref(false)
  if (options.adapter) {
    try { state.value=normalize({...initial,...options.adapter.read()}) }
    catch { error.value='列表状态读取失败，已使用初始条件' }
  }
  let controller:AbortController|undefined
  let pending=state.value
  function cancel() {
    controller?.abort()
    loading.value=refreshing.value=false
    pending=state.value
  }
  function remember(scrollTop=state.value.scrollTop) {
    state.value=normalize({...state.value,scrollTop})
    try { options.adapter?.write(clone(state.value)) }
    catch { error.value='列表状态保存失败' }
    return clone(state.value)
  }
  async function load(next:HxListState<Q>,silent=false) {
    cancel()
    const {signal}=controller=new AbortController()
    error.value=''
    refreshing.value=true
    loading.value=!silent || !ready.value
    try {
      pending=normalize(next)
      while (!signal.aborted) {
        const result=await options.request({...clone(pending),signal})
        if (signal.aborted) return false
        if (!Array.isArray(result?.rows) || !Number.isSafeInteger(result.total) || result.total<result.rows.length)
          throw Error('分页结果需要 rows 和有效的 total')
        const last=Math.max(1,Math.ceil(result.total/pending.pageSize))
        if (last<pending.page) {
          pending={...pending,page:last,scrollTop:0}
          continue
        }
        state.value=pending
        rows.value=result.rows
        total.value=result.total
        ready.value=true
        remember()
        return true
      }
    } catch(e) {
      if (!signal.aborted) error.value=e instanceof Error ? e.message : '加载失败，请重试'
    } finally {
      if (!signal.aborted) loading.value=refreshing.value=false
    }
    return false
  }
  onScopeDispose(cancel)
  return {
    rows,total,state,ready,loading,refreshing,error,remember,cancel,
    search:(filters:Q,grid=pending.grid)=>load({...pending,filters,grid,page:1,scrollTop:0}),
    sortAndFilter:(grid:GridQueryPayload)=>load({...pending,grid,page:1,scrollTop:0}),
    paginate:({page,pageSize}:Pick<HxListState<Q>,'page'|'pageSize'>)=>
      load({...pending,page:pageSize===pending.pageSize ? page : 1,pageSize,scrollTop:0}),
    restore:(saved:Partial<HxListState<Q>>)=>load({...initial,...saved}),
    reset:()=>load(initial),
    retry:()=>load(pending),
    refresh:(silent=false)=>load(state.value,silent),
  }
}
