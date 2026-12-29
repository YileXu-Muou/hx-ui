import type { MenuIconName } from './menuIcons'

export type FormMode = 'create' | 'edit'
export interface FormSection {
  key: string
  label: string
  title?: string
  icon?: MenuIconName
  summary?: string
  hidden?: boolean
  locked?: boolean
  collapsed?: boolean
  incomplete?: boolean
}
export type LayoutRow = FormSection & { expanded: boolean }
interface LayoutPref {
  order?: string[]
  create?: Record<string, boolean>
  edit?: Record<string, boolean>
}

function ordered(sections: FormSection[], pref: LayoutPref) {
  const movable = new Map(sections.filter(s => !s.locked).map(s => [s.key, s]))
  const order = Array.isArray(pref.order) ? pref.order : []
  const keys = [...new Set([...order, ...movable.keys()])].filter(key => movable.has(key))
  let index = 0
  return sections.map(s => s.locked ? s : movable.get(keys[index++])!)
}

export function layoutFor(sections: FormSection[], mode: FormMode, pref: LayoutPref = {}): LayoutRow[] {
  return ordered(sections, pref).filter(s => !s.hidden).map(s => {
    const saved = pref[mode]?.[s.key]
    return { ...s, expanded: typeof saved === 'boolean' ? saved : !s.collapsed }
  })
}

export function initialCollapsed(rows: LayoutRow[]) {
  return rows.filter(row => !row.expanded && !row.incomplete).map(row => row.key)
}

// 仅替换当前可见的位置，编辑布局时保留新增专属分组的顺序。
export function saveLayout(sections: FormSection[], mode: FormMode, pref: LayoutPref, rows: LayoutRow[]): LayoutPref {
  const movable = rows.filter(s => !s.locked)
  let index = 0
  const order = ordered(sections, pref).map(s => s.hidden || s.locked ? s.key : movable[index++].key)
  return { ...pref, order, [mode]: { ...pref[mode], ...Object.fromEntries(rows.map(s => [s.key, s.expanded])) } }
}
