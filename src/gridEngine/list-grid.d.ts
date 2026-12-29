import type { HxGridOptions, HxGridApi } from '../gridModel'
export function createHxGrid(host: HTMLElement, options: HxGridOptions & {
  serverPagination: boolean
  pageRows: (rows: any[]) => any[]
}): HxGridApi
