export interface HxUploadContext {
  signal:AbortSignal
  progress:(percentage:number)=>void
}
export interface HxFileOptions {
  accept?:string
  maxBytes?:number
  limit?:number
  rejectDuplicates?:boolean
}
export function checkAttachment(file:File, names:string[], options:HxFileOptions) {
  if (options.limit!=null && names.length>=options.limit) return '附件数量已达上限'
  if (options.maxBytes!=null && file.size>options.maxBytes) return '文件过大'
  if (options.rejectDuplicates && names.includes(file.name)) return '文件名重复'
  const allowed=options.accept?.toLowerCase().split(',').map(s=>s.trim()).filter(Boolean)
  if (allowed?.length && !allowed.some(rule=>rule.startsWith('.') ? file.name.toLowerCase().endsWith(rule)
    : rule==='*/*' || (rule.endsWith('/*') ? file.type.startsWith(rule.slice(0,-1)) : file.type===rule)))
    return '不支持此文件类型'
  return ''
}
