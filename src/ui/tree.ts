import { onScopeDispose, ref } from 'vue'
import type { HxKey } from './paged'
export interface HxTreeNode {
  id: HxKey
  label: string
  children?: HxTreeNode[]
  isLeaf?: boolean
  disabled?: boolean
  [key: string]: unknown
}
export type HxLoadChildren = (parent: HxTreeNode, signal: AbortSignal) => Promise<HxTreeNode[]>
export interface HxTreeProps {
  data: HxTreeNode[]
  loadChildren?: HxLoadChildren
}
export function useTreeSource(props: HxTreeProps) {
  const error = ref('')
  const controller = new AbortController()
  onScopeDispose(()=>controller.abort())
  async function load(node:{level:number;data:unknown}, resolve:(rows:HxTreeNode[])=>void, reject:()=>void) {
    if (node.level === 0) return resolve(props.data)
    const parent = node.data as HxTreeNode
    error.value=''
    try {
      const items = parent.children ?? await props.loadChildren?.(parent,controller.signal) ?? []
      if (!controller.signal.aborted) resolve(items)
    } catch {
      if (controller.signal.aborted) return
      reject()
      error.value = '无法加载“' + parent.label + '”，请重新展开。'
    }
  }
  return { load, error }
}
