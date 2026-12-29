import type { HxGridOptions, HxGridApi } from '../gridModel'
export function createHxGrid(host: HTMLElement, options: HxGridOptions & {
  selectedOnPage?: (row:any)=>boolean
  serverPagination: boolean
  pageRows: (rows: any[]) => any[]
}): HxGridApi & { syncPageSelection:()=>void }
