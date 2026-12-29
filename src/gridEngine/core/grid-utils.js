const defaultCollator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
const numericPattern = /^[+-]?(?:\d+(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?)$/

export function selectionBounds(anchor, focus) {
  return {
    top: Math.min(anchor.row, focus.row),
    bottom: Math.max(anchor.row, focus.row),
    left: Math.min(anchor.col, focus.col),
    right: Math.max(anchor.col, focus.col)
  }
}

export function nextGridCell(from, rowCount, columnCount, direction, accepts) {
  const limit = rowCount * columnCount
  const start = from.row * columnCount + from.col
  for (let index = start + direction; index >= 0 && index < limit; index += direction) {
    const row = Math.floor(index / columnCount)
    const col = index % columnCount
    if (accepts(row, col)) return { row, col }
  }
  return null
}

export function parseNumericValue(value) {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN
  const trimmed = String(value).trim()
  if (trimmed === '') return null
  if (!numericPattern.test(trimmed)) return Number.NaN
  const parsed = Number(trimmed.replace(/,/g, ''))
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

export function compareCellValues(av, bv, collator = defaultCollator) {
  const aEmpty = av === null || av === undefined || av === ''
  const bEmpty = bv === null || bv === undefined || bv === ''
  if (aEmpty && bEmpty) return 0
  if (aEmpty) return 1
  if (bEmpty) return -1
  const na = parseNumericValue(av)
  const nb = parseNumericValue(bv)
  if (na !== null && nb !== null && !Number.isNaN(na) && !Number.isNaN(nb)) {
    return na - nb
  }
  return collator.compare(String(av), String(bv))
}

export function parseTsv(input) {
  const matrix = []
  let row = []
  let value = ''
  let quoted = false
  let started = false

  for (let i = 0; i < input.length; i++) {
    const character = input[i]
    if (quoted) {
      if (character === '"' && input[i + 1] === '"') {
        value += '"'
        i++
      } else if (character === '"') {
        quoted = false
      } else {
        value += character
      }
      continue
    }

    if (character === '"' && !started) {
      quoted = true
      started = true
    } else if (character === '\t') {
      row.push(value)
      value = ''
      started = false
    } else if (character === '\n' || character === '\r') {
      row.push(value)
      matrix.push(row)
      row = []
      value = ''
      started = false
      if (character === '\r' && input[i + 1] === '\n') i++
    } else {
      value += character
      started = true
    }
  }

  if (quoted) throw new Error('剪贴板内容的引号未闭合。请重新复制。')
  if (started || row.length) matrix.push([...row, value])
  return matrix
}
