import type { ColDef } from 'yb-grid'

export type YbMoneyTone = 'default' | 'primary' | 'success' | 'warn' | 'danger'
export type YbPillTone = 'ok' | 'info' | 'warn' | 'danger' | 'muted'
export type YbOpTone = 'primary' | 'success' | 'warn' | 'danger' | 'muted'

export interface YbRowActionSpec {
  label: string
  tone?: YbOpTone
  show?: boolean
  disabled?: boolean
  testId?: string
  onClick: () => void
}

const MONEY_TONE_CLASS: Record<YbMoneyTone, string> = {
  default: '',
  primary: 'tone-blue',
  success: 'tone-ok',
  warn: 'tone-warn',
  danger: 'tone-danger',
}

/** 统一人民币/数值格式化：千分位 + 固定 2 位小数 */
export function fmtMoney(v: unknown, prefix = '¥'): string {
  const num = Number(v || 0)
  const str = num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return prefix ? `${prefix}${str}` : str
}

/** 统一 yb-grid 金额/数字单元格渲染器（等宽右对齐 + 语义色） */
export function ybMoneyCell(opts?: {
  prefix?: string
  tone?: YbMoneyTone | ((data: any, value: any) => YbMoneyTone)
  bold?: boolean
  emptyZero?: boolean
}): NonNullable<ColDef['cellRenderer']> {
  const prefix = opts?.prefix ?? '¥'
  return (p: { data?: any; value?: any }) => {
    const val = p.value
    const s = document.createElement('span')
    if (opts?.emptyZero && !Number(val || 0)) {
      s.style.color = 'var(--t3)'
      s.textContent = '-'
      return s
    }
    const tone = typeof opts?.tone === 'function' ? opts.tone(p.data, val) : (opts?.tone || 'default')
    s.className = ['ys-money-cell', MONEY_TONE_CLASS[tone]].filter(Boolean).join(' ')
    if (opts?.bold === false) s.style.fontWeight = '400'
    s.textContent = fmtMoney(val, prefix)
    return s
  }
}

/** 统一 yb-grid 可点击主列链接渲染器（打开详情或穿透） */
export function ybLinkCell(
  getText: (data: any) => string,
  onClick: (data: any) => void,
  testId?: string | ((data: any) => string),
): NonNullable<ColDef['cellRenderer']> {
  return (p: { data?: any }) => {
    if (!p.data) return ''
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'ys-cell-link'
    b.textContent = getText(p.data) || '-'
    const tid = typeof testId === 'function' ? testId(p.data) : testId
    if (tid) b.setAttribute('data-testid', tid)
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      onClick(p.data)
    })
    return b
  }
}

/** 统一 yb-grid 语义状态胶囊渲染器 */
export function ybPillCell(
  getSpec: (data: any, value: any) => { text: string; tone?: YbPillTone },
): NonNullable<ColDef['cellRenderer']> {
  return (p: { data?: any; value?: any }) => {
    if (!p.data) return ''
    const spec = getSpec(p.data, p.value)
    const s = document.createElement('span')
    s.className = `ys-cell-pill ${spec.tone || 'muted'}`
    s.textContent = spec.text
    return s
  }
}

/** 统一 yb-grid 右侧操作列渲染器（固定顺序：详情 → 编辑 → 业务流转 → 删除） */
export function ybOpsCell(
  getActions: (data: any) => YbRowActionSpec[],
  emptyText?: (data: any) => string,
): NonNullable<ColDef['cellRenderer']> {
  return (p: { data?: any }) => {
    if (!p.data) return ''
    const list = getActions(p.data).filter((a) => a.show !== false)
    if (!list.length) {
      if (emptyText) {
        const s = document.createElement('span')
        s.style.cssText = 'color:var(--t3);font-size:12px'
        s.textContent = emptyText(p.data)
        return s
      }
      return ''
    }
    const wrap = document.createElement('div')
    wrap.className = 'ys-row-actions'
    for (const a of list) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = `yb-op-btn ${a.tone || 'primary'}`
      b.textContent = a.label
      if (a.disabled) b.disabled = true
      if (a.testId) b.setAttribute('data-testid', a.testId)
      b.addEventListener('click', (e) => {
        e.stopPropagation()
        if (!a.disabled) a.onClick()
      })
      wrap.append(b)
    }
    return wrap
  }
}
