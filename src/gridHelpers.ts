import { fmtMoney, type HxMoneyOptions } from './ui/format'
export { fmtMoney } from './ui/format'
import { h } from 'vue'
import HxActionGroup, { type HxActionItem } from './ui/HxActionGroup.vue'
import type { HxColumn } from './gridModel'

type Renderer = Extract<HxColumn['cellRenderer'], (...args: any[]) => unknown>
export type HxRowActionSpec = HxActionItem
export type HxOpTone = NonNullable<HxActionItem['tone']>
export type HxMoneyTone = 'default' | 'primary' | 'success' | 'warn' | 'danger'
export type HxPillTone = 'ok' | 'info' | 'warn' | 'danger' | 'muted'

const MONEY_TONE_CLASS: Record<HxMoneyTone, string> = {
  default: '',
  primary: 'tone-blue',
  success: 'tone-ok',
  warn: 'tone-warn',
  danger: 'tone-danger',
}

type MoneyCellOptions=HxMoneyOptions & {
  tone?: HxMoneyTone | ((data: any, value: any) => HxMoneyTone)
  bold?: boolean
  emptyZero?: boolean
}
export function hxMoneyCell(opts?: {
  prefix?: string
  tone?: HxMoneyTone | ((data: any, value: any) => HxMoneyTone)
  bold?: boolean
  emptyZero?: boolean
}): Renderer
export function hxMoneyCell(opts?: MoneyCellOptions): Renderer
export function hxMoneyCell(opts?: MoneyCellOptions): Renderer {
  return ({ data, value }) => {
    if (opts?.emptyZero && (value == null || value === '' || Number(value) === 0)) return h('span', { style: { color: 'var(--t3)' } }, '-')
    const tone = typeof opts?.tone === 'function' ? opts.tone(data, value) : (opts?.tone || 'default')
    return h('span', {
      class: ['hx-money-cell', MONEY_TONE_CLASS[tone]],
      style: opts?.bold === false ? { fontWeight: '400' } : undefined,
    }, fmtMoney(value, opts ?? {}))
  }
}

export function hxLinkCell(
  getText: (data: any) => string,
  onClick: (data: any) => void,
  testId?: string | ((data: any) => string),
): Renderer {
  return ({ data }) => h('button', {
    type: 'button',
    class: 'hx-cell-link',
    'data-testid': typeof testId === 'function' ? testId(data) : testId,
    onClick(event: MouseEvent) {
      event.stopPropagation()
      onClick(data)
    },
  }, getText(data) || '-')
}

export function hxPillCell(
  getSpec: (data: any, value: any) => { text: string; tone?: HxPillTone },
): Renderer {
  return ({ data, value }) => {
    const spec = getSpec(data, value)
    return h('span', { class: ['hx-cell-pill', spec.tone || 'muted'] }, spec.text)
  }
}

export function hxOpsCell(
  getActions: (data: any) => HxRowActionSpec[],
  emptyText?: (data: any) => string,
): Renderer {
  return ({ data }) => {
    const actions = getActions(data)
    if (!actions.some(action => action.show !== false)) return emptyText?.(data) ?? ''
    return h(HxActionGroup, { actions, onClick: (event: MouseEvent) => event.stopPropagation() })
  }
}
