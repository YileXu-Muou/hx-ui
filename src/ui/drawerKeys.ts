import { nextTick, ref, watch } from 'vue'

export type HxShortcuts = boolean | { escape?:boolean; save?:boolean|((event:KeyboardEvent)=>boolean) }

const controls='button:enabled, input:enabled:not([type=hidden]), textarea:enabled, select:enabled, a[href], [tabindex]:not([tabindex="-1"])'
const overlays='.hx-ta-dialog,.hx-grid-popup,.el-overlay-dialog .el-dialog:not(.hx-layout-dialog),.el-message-box,.el-image-viewer__wrapper,.el-select__popper,.el-picker__popper,.el-dropdown__popper,.el-popover'
function topPanel() {
  return [...document.querySelectorAll<HTMLElement>('.hx-fd-panel,.hx-dp-panel')]
    .filter(el=>el.getClientRects().length && !el.parentElement?.className.includes('leave-active'))
    .sort((a,b)=>Number(getComputedStyle(a.parentElement!).zIndex)-Number(getComputedStyle(b.parentElement!).zIndex)).at(-1)
}

export function useDrawerKeys(open:()=>boolean, shortcuts:()=>HxShortcuts|undefined,
  escape:()=>void, save?:()=>void) {
  const panel=ref<HTMLElement>()
  function keydown(e:KeyboardEvent) {
    if (e.key!=='Tab' && e.key!=='Escape' && !save) return
    if (!open() || e.isComposing || e.keyCode===229 || e.defaultPrevented || !panel.value || topPanel()!==panel.value) return
    const setting=shortcuts()
    const custom=typeof setting==='object' ? setting : {}
    const esc=e.key==='Escape' && setting!==false && custom.escape!==false
    const submit=save && setting!==false && custom.save!==false && (typeof custom.save==='function'
      ? custom.save(e) : (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase()==='s')
    if (!esc && !submit && e.key!=='Tab') return
    if (submit) e.preventDefault()
    if (e.target instanceof Element && (e.target.closest('.hx-list-editor') ||
      (e.key==='Tab' && e.target.closest('.hx-layout-dialog')))) return
    if ([...document.querySelectorAll(overlays)].some(el=>el.getClientRects().length && getComputedStyle(el).visibility!=='hidden')) return
    if (e.key==='Tab') {
      const targets=[...panel.value.querySelectorAll<HTMLElement>(controls)]
        .filter(el=>el.tabIndex>=0 && el.getClientRects().length && getComputedStyle(el).visibility!=='hidden')
      const active=document.activeElement
      if (!panel.value.contains(active) || active===panel.value || active===(e.shiftKey ? targets[0] : targets.at(-1))) {
        e.preventDefault()
        const next=e.shiftKey ? targets.at(-1) : targets[0]
        next?.focus()
      }
      return
    }
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!e.repeat) (esc ? escape : save)?.()
  }
  watch(open,(enabled,_,cleanup)=>{
    if (!enabled || typeof window==='undefined') return
    const previous=document.activeElement
    window.addEventListener('keydown',keydown,true)
    nextTick(()=>{
      if (panel.value && topPanel()===panel.value && !panel.value.contains(document.activeElement))
        panel.value.focus({preventScroll:true})
    })
    cleanup(()=>{
      window.removeEventListener('keydown',keydown,true)
      nextTick(()=>{
        const top=topPanel()
        if (previous instanceof HTMLElement && previous.isConnected && (!top || top.contains(previous)))
          previous.focus({preventScroll:true})
      })
    })
  },{immediate:true})
  return panel
}
