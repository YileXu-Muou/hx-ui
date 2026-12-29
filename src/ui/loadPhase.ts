import { ref, watch } from 'vue'

export type HxLoadPhase = 'idle' | 'waiting' | 'active' | 'extended' | 'slow'

/** Timings are measured from the beginning of a single request. */
export function useLoadPhase(active:()=>boolean, delay:()=>number = ()=>120, slowAfter:()=>number = ()=>5000) {
  const phase = ref<HxLoadPhase>('idle')
  watch([active,delay,slowAfter], ([busy,wait,slow],_,cleanup)=>{
    if (!busy) { phase.value='idle'; return }
    const start=Math.max(0,wait)
    phase.value=start ? 'waiting' : 'active'
    if (typeof window==='undefined') return
    const timers:ReturnType<typeof setTimeout>[]=[]
    const set=(next:HxLoadPhase,ms:number)=>timers.push(setTimeout(()=>{phase.value=next},ms))
    if (start) set('active',start)
    if (!slow || slow>500) set('extended',Math.max(500,start))
    if (slow>0) set('slow',Math.max(start,slow))
    cleanup(()=>timers.forEach(clearTimeout))
  },{immediate:true})
  return phase
}
