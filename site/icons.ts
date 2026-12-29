import { iconCatalog, type HxIconName } from '@hx/ui'

export const names = Object.keys(iconCatalog) as HxIconName[]
export const groups = new Map<string,HxIconName[]>()
for (const name of names) {
  const group=iconCatalog[name].group
  if (!groups.has(group)) groups.set(group,[])
  groups.get(group)!.push(name)
}
export const categories=[['全部图标',names.length],...[...groups].map(([key,list])=>[key,list.length] as const)] as const
export function matches(name:HxIconName, query:string) {
  const {label,group,keywords}=iconCatalog[name]
  const text=[name,label,group,keywords].join(' ').toLowerCase().replace(/[-_]/g,'')
  return query.toLowerCase().trim().replace(/[-_]/g,'').split(/\s+/).every(word=>text.includes(word))
}
