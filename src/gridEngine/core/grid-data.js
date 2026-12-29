const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key)

export function resolveRowField(row, field, suppressDotNotation) {
  if (field == null) return null
  const name = String(field)
  const path = !suppressDotNotation && name.includes('.') ? name.split('.') : null
  const key = path ? path.pop() : name
  let target = row
  if (path) {
    for (const part of path) {
      if (!target || typeof target !== 'object' || !hasOwn(target, part)) return null
      target = target[part]
    }
  }
  return target && typeof target === 'object' && key !== '__proto__' ? { target, key } : null
}

export function captureRowChanges(rows) {
  const snapshots = new Map()

  function capture(value) {
    if (!value || typeof value !== 'object' || snapshots.has(value)) return
    if (!Array.isArray(value) && Object.prototype.toString.call(value) !== '[object Object]') return

    const properties = new Map()
    snapshots.set(value, { properties, length: Array.isArray(value) ? value.length : null })
    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      if (!descriptor || !descriptor.enumerable) continue
      const original = value[key]
      properties.set(key, { descriptor, original })
      capture(original)
    }
  }

  rows.forEach(capture)
  return () => {
    // Restore in place so application references and reactive rows stay valid.
    for (const [row, { properties, length }] of snapshots) {
      for (const key of Reflect.ownKeys(row)) {
        if (!properties.has(key) && Object.getOwnPropertyDescriptor(row, key)?.enumerable) Reflect.deleteProperty(row, key)
      }
      for (const [key, { descriptor, original }] of properties) {
        const current = Object.getOwnPropertyDescriptor(row, key)
        if (!current || current.get !== descriptor.get || current.set !== descriptor.set ||
          current.enumerable !== descriptor.enumerable || current.configurable !== descriptor.configurable ||
          current.writable !== descriptor.writable) {
          Reflect.defineProperty(row, key, descriptor)
        }
        if (!Object.is(row[key], original)) Reflect.set(row, key, original)
      }
      if (length !== null && row.length !== length) Reflect.set(row, 'length', length)
    }
  }
}
