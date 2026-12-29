export interface HxNumberOptions {
  locale?: string
  precision?: number
  empty?: string
  invalid?: string
  useGrouping?: boolean
}
export interface HxMoneyOptions extends HxNumberOptions {
  prefix?: string
  currency?: string
  currencyDisplay?: Intl.NumberFormatOptions['currencyDisplay']
}

const cache = new Map<string,Intl.NumberFormat>()
function display(value:unknown, options:HxMoneyOptions, style:'decimal'|'percent'|'currency') {
  const {locale='zh-CN', precision, empty='—', invalid='无效', useGrouping=true, currency, currencyDisplay}=options
  const input = typeof value==='string' ? value.trim() : value
  if (input==null || input==='') return empty
  if (typeof input!=='bigint' && (typeof input==='string'
    ? !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(input) || !Number.isFinite(Number(input))
    : typeof input!=='number' || !Number.isFinite(input))) return invalid
  const digits = precision ?? (style==='currency' ? undefined : 2)
  const key=JSON.stringify([locale,digits,style,useGrouping,currency,currencyDisplay])
  let formatter=cache.get(key)
  if (!formatter) {
    formatter=new Intl.NumberFormat(locale,{style,currency,currencyDisplay,useGrouping,
      minimumFractionDigits:digits,maximumFractionDigits:digits})
    if (cache.size>=64) cache.clear()
    cache.set(key,formatter)
  }
  // ECMA-402 accepts exact decimal strings. ES2022's declaration predates that overload.
  const text=formatter.format(input as number|bigint)
  return (options.prefix ?? '')+text
}
export function fmtNumber(value:unknown, options:HxNumberOptions={}) {
  return display(value,options,'decimal')
}
export function fmtPercent(value:unknown, options:HxNumberOptions={}) {
  return display(value,options,'percent')
}
export function fmtMoney(v:unknown, prefix?:string):string
export function fmtMoney(v:unknown, options:HxMoneyOptions):string
export function fmtMoney(v:unknown, options:string|HxMoneyOptions='¥'):string {
  const opts=typeof options==='string' ? {prefix:options} : options
  return opts.currency ? display(v,opts,'currency') : display(v,{prefix:'¥',...opts},'decimal')
}
