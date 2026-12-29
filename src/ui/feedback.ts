import { h, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

export type HxMessageType = 'success'|'info'|'warning'|'error'
export interface HxMessageOptions {
  message: string
  type?: HxMessageType
  duration?: number
  grouping?: boolean
  action?: { label: string; run: () => unknown | Promise<unknown> }
}

function notify(input:string|HxMessageOptions):{close:()=>void} {
  const options=typeof input==='string' ? {message:input} : input
  const {message,type='info',action}=options
  const pending=ref(false), failed=ref('')
  async function run() {
    if (!action || pending.value) return
    pending.value=true
    failed.value=''
    try {
      await action.run()
      handle.close()
    } catch (e) {
      failed.value=e instanceof Error && e.message ? e.message : '操作失败，请重试'
      pending.value=false
    }
  }
  const handle=ElMessage({
    type, customClass:'hx-message', showClose:true,
    duration:options.duration ?? (action ? 0 : 3000),
    grouping:!action && (options.grouping ?? true),
    message:action ? ()=>h('span',{class:'hx-message-action'},[
      message,h('button',{type:'button',disabled:pending.value,onClick:run},pending.value?'处理中…':action.label),
      failed.value ? h('span',{role:'alert'},failed.value) : null,
    ]) : message,
  })
  return handle
}

export const HxMessage=Object.assign(notify,{
  success:(message:string)=>notify({message,type:'success'}),
  warning:(message:string)=>notify({message,type:'warning'}),
  info:(message:string)=>notify({message,type:'info'}),
  error:(message:string)=>notify({message,type:'error'}),
})

export interface HxConfirmOptions {
  message: string
  title?: string
  danger?: boolean
  count?: number
  requireText?: string
  confirmText?: string
  cancelText?: string
}

/** A cancellation is a normal result. Other failures should reach the caller. */
export async function HxConfirm(input:string|HxConfirmOptions):Promise<boolean> {
  const opts=typeof input==='string' ? {message:input} : input
  const {danger,requireText,count}=opts
  if (count!=null && (!Number.isSafeInteger(count) || count<=0)) throw new Error('操作数量必须是正整数')
  if (requireText!=null && !requireText.trim()) throw new Error('确认文字不能为空')
  const title=opts.title || (danger?'确认危险操作':'确认操作')
  const options={
    customClass:'hx-confirm', closeOnClickModal:false,
    confirmButtonText:opts.confirmText || '确定', cancelButtonText:opts.cancelText || '取消',
    confirmButtonClass:danger ? 'el-button--danger' : '',
    type:danger ? 'warning' as const : 'info' as const,
    autofocus:!danger || !!requireText,
  }
  const message=opts.message+(count!=null?'（共 '+count+' 项）':'')
  try {
    if (requireText) {
      await ElMessageBox.prompt(message+' 请输入“'+requireText+'”确认。',title,{
        ...options,inputValidator:value=>value===requireText || '输入内容与确认文字不一致',
      })
    } else await ElMessageBox.confirm(message,title,options)
    return true
  } catch (e) {
    if (e==='cancel' || e==='close') return false
    throw e
  }
}
