import type { HxSheet } from './xlsx'
export type HxImportValue = string | number | boolean | null
export type HxImportRecord = Record<string,HxImportValue>
export interface HxImportField {
  key:string
  label:string
  required?:boolean
  aliases?:string[]
  type?:'number'|'date'|'text'
  parse?:(value:HxImportValue,line:number)=>HxImportValue
  validate?:(value:HxImportValue,row:HxImportRecord,line:number)=>string | undefined
}
export type HxMapping = Record<string,number | undefined>
export function matchHeaders(headers:string[], fields:HxImportField[]):HxMapping {
  const normalize=(s:string)=>s.trim().toLowerCase()
  return Object.fromEntries(fields.map(field=>{
    const names=[field.label,field.key,...field.aliases ?? []].map(normalize)
    const indices=headers.flatMap((h,i)=>h && names.includes(normalize(h)) ? [i] : [])
    return [field.key, indices.length === 1 ? indices[0] : undefined]
  }))
}
function parseDate(raw:HxImportValue, date1904:boolean) {
  if (typeof raw==='number' && raw>=0 && raw<2958466) {
    const day=Math.floor(raw)
    if (!date1904 && day===60) throw new Error('日期无效')
    const base = date1904 ? Date.UTC(1904,0,1) : Date.UTC(1899,11,day<60 ? 31 : 30)
    const date=new Date(base+day*86400000)
    if (date.getUTCFullYear()>9999) throw new Error('日期无效')
    return date.toISOString().slice(0,10)
  }
  const text=String(raw)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(Date.parse(text)) || new Date(text).toISOString().slice(0,10)!==text)
    throw new Error('请输入有效日期 YYYY-MM-DD')
  return text
}
export function previewImport(sheet:HxSheet, fields:HxImportField[], mapping:HxMapping) {
  const used=new Set<number>()
  if (!fields.length || fields.some(f=>!f.key.trim()) || new Set(fields.map(f=>f.key)).size !== fields.length) throw new Error('目标字段不能为空或重复')
  for (const field of fields) {
    const col=mapping[field.key]
    if (col==null) {
      if (field.required) throw new Error('请为“'+field.label+'”匹配来源列')
      continue
    }
    if (!Number.isInteger(col) || col<0 || col>=sheet.headers.length) throw new Error('来源列无效')
    if (used.has(col)) throw new Error('同一来源列不能重复使用')
    used.add(col)
  }
  if (!used.size) throw new Error('请至少匹配一个字段')
  return sheet.rows.map(({values,line})=>{
    const row:HxImportRecord=Object.create(null)
    const errors:string[]=[]
    for (const field of fields) {
      const col=mapping[field.key]
      if (col==null) continue
      const raw=values[col] ?? null
      try {
        let value=typeof raw==='string' ? raw.trim() : raw
        if (field.parse) value=field.parse(raw,line)
        if (value==null || value==='') {
          if (field.required) throw new Error('不能为空')
          value=null
        } else if (!field.parse) {
          if (field.type==='number') {
            if (typeof value==='boolean' || !Number.isFinite(Number(value))) throw new Error('请输入有效数字')
            value=Number(value)
          } else if (field.type==='date') value=parseDate(value,sheet.date1904)
          else value=String(value)
        }
        row[field.key]=value
      } catch (e) { errors.push(field.label+'：'+(e as Error).message) }
    }
    for (const field of fields) {
      if (!Object.hasOwn(row,field.key)) continue
      const message=field.validate?.(row[field.key],row,line)
      if (message) errors.push(field.label+'：'+message)
    }
    return {line,row,errors,values}
  })
}
