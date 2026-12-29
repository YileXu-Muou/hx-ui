import { compareCellValues } from './grid-utils.js'

export function queryRows(source, columns, filters, getValue, makeNode) {
  const rows = source.filter((row, index) => filters.matches(row, (r, field) => getValue(r, field, index)))
  const sorted = columns.filter(col => col.state.sort === 'asc' || col.state.sort === 'desc')
  if (!sorted.length) return rows
  return rows.sort((a, b) => {
    for (const column of sorted) {
      const av = getValue(a, column.getColId())
      const bv = getValue(b, column.getColId())
      const difference = column.def.comparator
        ? column.def.comparator(av, bv, makeNode(a, -1), makeNode(b, -1), column.state.sort === 'desc')
        : compareCellValues(av, bv)
      if (difference) return column.state.sort === 'asc' ? difference : -difference
    }
    return 0
  })
}
