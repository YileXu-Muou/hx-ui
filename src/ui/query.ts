export type HxValue = string | number | boolean
export interface HxSearchField {
  key: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select'
  options?: { label: string; value: HxValue }[]
  placeholder?: string
}
export const operators = {
  eq: '等于', ne: '不等于', contains: '包含', gt: '大于', gte: '大于等于',
  lt: '小于', lte: '小于等于', between: '区间', empty: '为空', notEmpty: '不为空',
}
export type HxOperator = keyof typeof operators
export interface HxFilterRule {
  field: string
  op: HxOperator
  value?: HxValue
  end?: HxValue
}
export interface HxFilter {
  logic: 'and' | 'or'
  rules: HxFilterRule[]
}
export function allowedOps(type: HxSearchField['type']): HxOperator[] {
  const result: HxOperator[] = ['eq', 'ne']
  if (type === 'date' || type === 'number') result.push('gt','gte','lt','lte','between')
  else if (type !== 'select') result.push('contains')
  return [...result,'empty','notEmpty']
}

const blank = (v: unknown) => v == null || (typeof v === 'string' && v.trim() === '')
function normalize(v: unknown, field: HxSearchField) {
  if (blank(v)) return undefined
  if (field.type === 'number') {
    const n = Number(v)
    return Number.isFinite(n) ? n : undefined
  }
  if (field.type === 'date') {
    const date = String(v)
    const stamp = Date.parse(date)
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(stamp) &&
      new Date(stamp).toISOString().slice(0,10) === date ? date : undefined
  }
  return field.type === 'select' ? v as HxValue : String(v)
}

function compileRule(rule: HxFilterRule, fields: HxSearchField[]) {
  const field = fields.find(f => f.key === rule.field)
  if (!field || !allowedOps(field.type).includes(rule.op)) throw new Error('请选择有效的字段和条件')
  const a = normalize(rule.value, field), b = normalize(rule.end, field)
  const op = rule.op
  if (op !== 'empty' && op !== 'notEmpty') {
    if (a === undefined || (op === 'between' && b === undefined)) throw new Error('请填写有效的条件值')
    if (op === 'between' && a > b!) throw new Error('起始值不能大于结束值')
  }
  return (row: object) => {
    const raw = Object.hasOwn(row, field.key) ? (row as Record<string,unknown>)[field.key] : undefined
    if (op === 'empty') return blank(raw)
    if (op === 'notEmpty') return !blank(raw)
    const v = normalize(raw, field)
    if (v === undefined) return false
    switch (op) {
      case 'contains': return String(v).toLowerCase().includes(String(a).toLowerCase())
      case 'eq': return v === a
      case 'ne': return v !== a
      case 'gt': return v > a!
      case 'lt': return v < a!
      case 'gte': return v >= a!
      case 'lte': return v <= a!
      case 'between': return v >= a! && v <= b!
    }
  }
}

/** Compile once per query. Invalid or obsolete fields must not silently widen a query. */
export function createFilterPredicate(filter: HxFilter, fields: HxSearchField[]) {
  if (!['and','or'].includes(filter.logic)) throw new Error('请选择有效的匹配方式')
  const tests = filter.rules.map((rule, i) => {
    try { return compileRule(rule, fields) }
    catch (e) { throw new Error('第 ' + (i + 1) + ' 条：' + (e as Error).message) }
  })
  return (row: object) => !tests.length || (filter.logic === 'and'
    ? tests.every(test => test(row)) : tests.some(test => test(row)))
}
