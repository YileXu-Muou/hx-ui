export function filterKey(value) {
  return value == null || value === '' ? null : String(value)
}

function safeLabel(getLabel, value, row, fallback) {
  try {
    const label = getLabel(value, row)
    return label == null || label === '' ? fallback : String(label)
  } catch {
    return fallback
  }
}

function sameSet(a, b) {
  if (!a || !b || a.size !== b.size) return false
  for (const item of a) {
    if (!b.has(item)) return false
  }
  return true
}

export function createSetFilters() {
  let active = new Map()

  function matches(row, getValue, except) {
    for (const [field, keys] of active) {
      if (field !== except && !keys.has(filterKey(getValue(row, field)))) return false
    }
    return true
  }

  return {
    has: field => active.has(field),
    get: field => active.has(field) ? new Set(active.get(field)) : null,
    set(field, values) {
      if (values === null) active.delete(field)
      else active.set(field, new Set(values.map(filterKey)))
    },
    clear() { active.clear() },
    retainFields(fields) {
      const valid = new Set(fields)
      for (const field of active.keys()) {
        if (!valid.has(field)) active.delete(field)
      }
    },
    matches,
    model() {
      return Object.fromEntries(Array.from(active, ([field, keys]) => [
        field, { filterType: 'set', values: Array.from(keys) }
      ]))
    },
    restore(model) {
      active = new Map(Object.entries(model || {}).filter(([, entry]) =>
        entry && entry.filterType === 'set' && Array.isArray(entry.values)
      ).map(([field, entry]) => [field, new Set(entry.values.map(filterKey))]))
    }
  }
}

export function listFilterOptions(rows, field, filters, getValue, getLabel) {
  const entries = new Map()
  const selected = filters.get(field)
  rows.forEach(row => {
    if (!filters.matches(row, getValue, field)) return
    const value = getValue(row, field)
    const key = filterKey(value)
    if (!entries.has(key)) {
      entries.set(key, key === null ? '（空白）' : safeLabel(getLabel, value, row, String(value)))
    }
  })
  if (selected) {
    selected.forEach(key => {
      if (!entries.has(key)) {
        entries.set(key, key === null ? '（空白）' : safeLabel(getLabel, key, null, String(key)))
      }
    })
  }
  const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
  return Array.from(entries, ([key, label]) => ({ key, label })).sort((a, b) => {
    if (a.key === null) return b.key === null ? 0 : 1
    if (b.key === null) return -1
    return collator.compare(a.label, b.label)
  })
}

export function createFilterDraft(options, previouslyApplied) {
  const allKeys = options.map(option => option.key)
  let term = ''
  let visible = options
  let selected = new Set(previouslyApplied || allKeys)
  let changed = false
  const canApply = () => visible.some(({ key }) => selected.has(key))

  return {
    visible: () => visible,
    searching: () => term !== '',
    canAppend: () => !!previouslyApplied,
    has: key => selected.has(key),
    search(text) {
      const next = String(text ?? '').trim().toLocaleLowerCase()
      if (next === term) return
      term = next
      visible = term ? options.filter(({ label }) => label.toLocaleLowerCase().includes(term)) : options
      selected = new Set(term ? visible.map(({ key }) => key) : (previouslyApplied || allKeys))
      changed = !!term
    },
    select(keys, checked) {
      keys.forEach(key => checked ? selected.add(key) : selected.delete(key))
      changed = true
    },
    canApply,
    apply(filters, field, append) {
      if (!changed || !canApply()) return false
      const keys = term && append && previouslyApplied ? new Set([...previouslyApplied, ...selected]) : new Set(selected)
      // 跨分页场景：若当前页全部候选恰好等于此前已选集合，保留原筛选而不误清为全选
      if (previouslyApplied && sameSet(keys, previouslyApplied)) return false
      const clearsFilter = allKeys.length > 0 && allKeys.every(key => keys.has(key))
      filters.set(field, clearsFilter ? null : Array.from(keys))
      return true
    }
  }
}
