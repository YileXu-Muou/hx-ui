function modulo(value, size) {
  return ((value % size) + size) % size
}

export function disjointRanges(ranges) {
  const unique = []
  for (const next of ranges) {
    const rest = unique.reduce((parts, prior) => subtractRange(parts, prior), [next])
    unique.push(...rest)
  }
  return unique
}

export function subtractRange(ranges, removed) {
  return ranges.flatMap(rect => {
    const top = Math.max(rect.top, removed.top)
    const bottom = Math.min(rect.bottom, removed.bottom)
    const left = Math.max(rect.left, removed.left)
    const right = Math.min(rect.right, removed.right)
    if (top > bottom || left > right) return [rect]
    return [
      { ...rect, bottom: top - 1 },
      { ...rect, top: bottom + 1 },
      { top, bottom, left: rect.left, right: left - 1 },
      { top, bottom, left: right + 1, right: rect.right }
    ].filter(part => part.top <= part.bottom && part.left <= part.right)
  })
}

export function fillTarget(source, pointer) {
  const rows = pointer.row < source.top ? pointer.row - source.top : Math.max(0, pointer.row - source.bottom)
  const cols = pointer.col < source.left ? pointer.col - source.left : Math.max(0, pointer.col - source.right)
  if (Math.abs(rows) >= Math.abs(cols)) {
    if (!rows) return null
    return {
      start: rows < 0 ? pointer.row : source.bottom + 1,
      end: rows < 0 ? source.top - 1 : pointer.row,
      crossStart: source.left,
      crossEnd: source.right,
      vertical: true
    }
  }
  return {
    start: cols < 0 ? pointer.col : source.right + 1,
    end: cols < 0 ? source.left - 1 : pointer.col,
    crossStart: source.top,
    crossEnd: source.bottom,
    vertical: false
  }
}

const numeric = value => (typeof value === 'number' && Number.isFinite(value)) ||
  (typeof value === 'string' && /^[+-]?\d+(?:\.\d+)?$/.test(value.trim()))

function numericSeries(values, alt) {
  if (!values.every(numeric)) return null
  const numbers = values.map(Number)
  const n = numbers.length
  if (alt) return n === 1 ? index => numbers[0] + index : null
  if (n === 1) return null
  const middle = (n - 1) / 2
  const mean = numbers.reduce((sum, value) => sum + value, 0) / n
  const numerator = numbers.reduce((sum, value, index) => sum + (index - middle) * (value - mean), 0)
  const divisor = numbers.reduce((sum, _, index) => sum + (index - middle) ** 2, 0)
  const scale = Math.max(...numbers.map(value => {
    const [mantissa, exponent = '0'] = String(value).split('e')
    return Math.max(0, Math.min(100, (mantissa.split('.')[1] || '').length - Number(exponent)))
  }))
  return index => Number((mean + (index - middle) * numerator / divisor).toFixed(scale))
}

export function fillValues(source, target, read, alt) {
  const { vertical, start, end, crossStart, crossEnd } = target
  const origin = vertical ? source.top : source.left
  const last = vertical ? source.bottom : source.right
  const length = last - origin + 1
  const top = vertical ? start : crossStart
  const left = vertical ? crossStart : start
  const bottom = vertical ? end : crossEnd
  const right = vertical ? crossEnd : end
  const series = Array.from({ length: crossEnd - crossStart + 1 }, (_, index) => {
    const cross = crossStart + index
    return Array.from({ length }, (_, offset) => vertical
      ? read(origin + offset, cross) : read(cross, origin + offset))
  })
  const forecast = series.map(values => numericSeries(values, alt))
  const matrix = Array.from({ length: bottom - top + 1 }, (_, r) => Array.from({ length: right - left + 1 }, (_, c) => {
    const slice = vertical ? c : r
    const offset = (vertical ? top + r : left + c) - origin
    const values = series[slice]
    return forecast[slice]?.(offset) ?? values[modulo(offset, length)]
  }))
  return { top, left, bottom, right, matrix }
}
