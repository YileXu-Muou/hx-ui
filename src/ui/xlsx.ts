// Read worksheet values only. Never resolve external relationships or evaluate formulas.
export interface HxSheetRow { line: number; values: (string | number | boolean | null)[] }
export interface HxSheet {
  name: string
  headers: string[]
  rows: HxSheetRow[]
  date1904: boolean
}
const maxBytes = 5 * 1024 * 1024
const limit = 20 * 1024 * 1024
async function xmlParts(file:File) {
  if (!/\.xlsx$/i.test(file.name)) throw new Error('请选择 .xlsx 文件')
  if (!file.size || file.size > maxBytes) throw new Error('文件不能为空或超过 5 MB')
  const { Unzip, UnzipInflate } = await import('fflate')
  const source = new Uint8Array(await file.arrayBuffer())
  const parts = new Map<string,string>()
  let size=0, entries=0
  const zip = new Unzip(part=>{
    if (++entries>1024) throw new Error('工作簿文件过多')
    if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(part.name)) return
    if (parts.has(part.name)) throw new Error('工作簿内容重复')
    const decoder=new TextDecoder('utf-8',{fatal:true})
    let text=''
    part.ondata=(err,chunk,last)=>{
      if (err) throw err
      size+=chunk.length
      if (size>limit) throw new Error('工作簿展开后超过 20 MB，请分批导入')
      text+=decoder.decode(chunk,{stream:!last})
      if (last) parts.set(part.name,text)
    }
    part.start()
  })
  zip.register(UnzipInflate)
  for (let i=0;i<source.length;i+=8192) zip.push(source.subarray(i,i+8192),i+8192>=source.length)
  return parts
}
const tags=(root:Document|Element,name:string)=>Array.from(root.getElementsByTagNameNS('*',name))
const strings=(node:Element)=>tags(node,'t').map(t=>t.textContent ?? '').join('')
function xml(parts:Map<string,string>,name:string) {
  const text=parts.get(name)
  if (!text || /<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('工作簿结构不受支持，请另存为标准 .xlsx')
  const doc=new DOMParser().parseFromString(text,'application/xml')
  if (tags(doc,'parsererror').length) throw new Error('工作簿格式错误')
  return doc
}

export async function readWorkbook(file:File) {
  const parts=await xmlParts(file)
  const book=xml(parts,'xl/workbook.xml')
  const date1904=/^(true|1)$/.test(tags(book,'workbookPr')[0]?.getAttribute('date1904') ?? '')
  const links=tags(xml(parts,'xl/_rels/workbook.xml.rels'),'Relationship')
  const sheets=tags(book,'sheet').flatMap(sheet=>{
    const id=sheet.getAttribute('r:id') ?? sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')
    const link=links.find(r=>r.getAttribute('Id')===id)
    const target=link?.getAttribute('Target') ?? ''
    if (!target || link?.getAttribute('TargetMode')==='External' || !link?.getAttribute('Type')?.endsWith('/worksheet')) return []
    return [{name:sheet.getAttribute('name') || '工作表', path:target.startsWith('/') ? target.slice(1) : 'xl/'+target.replace(/^\.\//,'')}]
  })
  if (!sheets.length) throw new Error('没有可读取的工作表')
  const shared=parts.has('xl/sharedStrings.xml') ? tags(xml(parts,'xl/sharedStrings.xml'),'si').map(strings) : []
  function read(index:number):HxSheet {
    const sheet=sheets[index]
    const doc=xml(parts,sheet.path)
    const rows:HxSheetRow[]=[]
    let previous=0, count=0
    for (const row of tags(doc,'row')) {
      const line=Number(row.getAttribute('r') || previous+1)
      if (!Number.isInteger(line) || line<=previous || line>1048576) throw new Error('工作表行号异常')
      previous=line
      const values:HxSheetRow['values']=[]
      let col=0
      for (const cell of tags(row,'c')) {
        const addr=cell.getAttribute('r')
        if (addr) {
          const address=/^([A-Z]{1,3})(\d+)$/.exec(addr)
          if (!address || Number(address[2])!==line) throw new Error('第 '+line+' 行单元格地址无效')
          col=[...address[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1
          if (Object.hasOwn(values,col)) throw new Error('单元格地址重复：'+addr)
        }
        if (col>=200 || ++count>100000) throw new Error('每张表最多支持 200 列、10 万个单元格')
        const type=cell.getAttribute('t')
        if (tags(cell,'f').length || type==='e') throw new Error('第 '+line+' 行 '+(addr || '')+' 含公式或错误，请先粘贴为值')
        const raw=tags(cell,'v')[0]?.textContent ?? ''
        let value:HxSheetRow['values'][number]=raw || null
        if (type==='inlineStr') value=strings(cell)
        else if (type==='s') {
          if (raw==='' || shared[Number(raw)]==null) throw new Error('第 '+line+' 行文本索引错误')
          value=shared[Number(raw)]
        } else if (raw!=='' && type==='b') {
          if (!['1','0','true','false'].includes(raw)) throw new Error('第 '+line+' 行布尔值无效')
          value=raw==='1' || raw==='true'
        }
        else if (raw!=='' && (!type || type==='n')) {
          value=Number(raw)
          if (!Number.isFinite(value)) throw new Error('第 '+line+' 行数字无效')
        }
        values[col++]=value
      }
      if (values.some(v=>v!=null && String(v).trim()!=='')) rows.push({line,values})
      if (rows.length>5001) throw new Error('每张表最多导入 5000 行数据')
    }
    const header=rows.shift()
    if (!header || !rows.length) throw new Error('请至少提供一行表头和一行数据')
    const width=rows.reduce((max,row)=>Math.max(max,row.values.length),header.values.length)
    const headers=Array.from({length:width},(_,i)=>String(header.values[i] ?? '').trim())
    return {name:sheet.name,headers,rows,date1904}
  }
  return {sheets:sheets.map(s=>s.name),read}
}
