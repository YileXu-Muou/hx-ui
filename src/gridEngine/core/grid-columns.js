export function flattenGridDefinitions(definitions, groups = []) {
  return definitions.flatMap(definition => Array.isArray(definition.children) && definition.children.length
    ? flattenGridDefinitions(definition.children, [...groups, definition])
    : [{ definition, groups }])
}

export function groupHeaderRows(columns, splitPinned = false) {
  const depth = columns.reduce((max, column) => Math.max(max, column.groups.length), 0)
  return Array.from({ length: depth }, (_, level) => {
    const segments = []
    columns.forEach((column, index) => {
      const group = column.groups[level]
      const groupParent = column.groups[level - 1]
      const pinned = splitPinned ? column.state.pinned || null : null
      const last = segments[segments.length - 1]
      if (last && last.group === group && last.groupParent === groupParent && last.pinned === pinned) {
        last.span++
      } else {
        segments.push({ group, groupParent, pinned, start: index, span: 1, title: group?.headerName ?? '' })
      }
    })
    return segments
  })
}

export function columnHeaderRecords(columns, includeGroups) {
  const groups = includeGroups ? groupHeaderRows(columns) : []
  return [
    ...groups.map(row => row.flatMap(segment => [segment.title, ...Array(segment.span - 1).fill('')])),
    columns.map(column => column.def.headerName || column.state.colId)
  ]
}

export function applyGridColumnState(columns, entries, applyOrder) {
  const byId = new Map(columns.map(column => [column.state.colId, column]))
  const ordered = new Set()
  let complete = true
  entries.forEach(entry => {
    const column = byId.get(entry?.colId)
    if (!column) {
      complete = false
      return
    }
    Object.keys(column.state).forEach(key => {
      if (key === 'colId' || entry[key] === undefined) return
      if (key === 'width') {
        const width = Number(entry.width)
        if (Number.isFinite(width) && width > 0) column.state.width = width
      } else {
        column.state[key] = entry[key]
      }
    })
    ordered.add(column)
  })
  return {
    columns: applyOrder ? [...ordered, ...columns.filter(column => !ordered.has(column))] : columns,
    complete
  }
}
