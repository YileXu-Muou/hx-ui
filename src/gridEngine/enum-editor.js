import { setChildren } from './core/dom.js'

let nextListId = 1

export function openEnumEditor(host, input, values, onPick, currentValue, opts = {}) {
  const list = document.createElement('div')
  list.id = 'hx-enum-options-' + nextListId++
  list.className = 'hx-grid-popup hx-enum-options'
  list.setAttribute('role', 'listbox')
  list.setAttribute('aria-label', '可选值')
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-expanded', 'true')
  input.setAttribute('aria-controls', list.id)
  input.setAttribute('aria-autocomplete', 'list')

  const allowTyping = !!opts.allowTyping
  const normalized = (values || []).map(item => ({
    label: String(item?.label ?? item?.value ?? ''),
    value: item?.value
  }))
  const currentKey = currentValue == null ? '' : String(currentValue)
  let matching = []
  let active = -1
  let edited = false
  let navigated = false

  function place() {
    const box = input.getBoundingClientRect()
    list.style.minWidth = Math.min(Math.max(box.width, 150), window.innerWidth - 16) + 'px'
    list.style.left = Math.max(8, Math.min(box.left, window.innerWidth - list.offsetWidth - 8)) + 'px'
    list.style.top = Math.max(8, box.bottom + list.offsetHeight + 8 <= window.innerHeight
      ? box.bottom : box.top - list.offsetHeight) + 'px'
  }

  function highlight() {
    const buttons = Array.from(list.querySelectorAll('button'))
    buttons.forEach((button, index) => button.setAttribute('aria-selected', String(index === active)))
    const button = active >= 0 ? buttons[active] : null
    if (button) {
      input.setAttribute('aria-activedescendant', button.id)
      button.scrollIntoView({ block: 'nearest' })
    } else {
      input.removeAttribute('aria-activedescendant')
    }
  }

  function update(term, initial = false) {
    if (!initial) edited = true
    const query = String(term ?? '').trim().toLocaleLowerCase()
    matching = query
      ? normalized.filter(({ label, value }) =>
        label.toLocaleLowerCase().includes(query) || String(value ?? '').toLocaleLowerCase().includes(query))
      : normalized.slice()

    if (initial) {
      active = currentKey !== ''
        ? matching.findIndex(item => String(item.value ?? '') === currentKey)
        : -1
    } else if (!query) {
      active = -1
    } else {
      active = matching.length ? 0 : -1
    }

    if (!matching.length) {
      setChildren(list, [document.createTextNode(allowTyping ? '按回车使用自定义输入' : '无匹配选项')])
    } else {
      setChildren(list, matching.map(({ label, value }, index) => {
        const choice = document.createElement('button')
        choice.id = list.id + '-' + index
        choice.type = 'button'
        choice.tabIndex = -1
        choice.setAttribute('role', 'option')
        choice.textContent = label || '（空白）'
        choice.addEventListener('pointerdown', event => event.preventDefault())
        choice.addEventListener('click', () => onPick(value))
        return choice
      }))
    }
    place()
    highlight()
  }

  const onInput = () => {
    navigated = false
    update(input.value, false)
  }
  const onScroll = event => {
    if (event.target === list || list.contains(event.target)) return
    place()
  }

  input.addEventListener('input', onInput)
  host.append(list)
  window.addEventListener('resize', place)
  document.addEventListener('scroll', onScroll, true)
  update('', true)

  return {
    move(step) {
      if (!matching.length) return
      navigated = true
      if (active < 0) active = step > 0 ? 0 : matching.length - 1
      else active = Math.max(0, Math.min(matching.length - 1, active + step))
      highlight()
    },
    current() {
      if (!edited && !navigated) return currentValue
      if (edited && !navigated && input.value.trim() === '') return ''
      if (active >= 0 && matching[active]) return matching[active].value
      return allowTyping ? input.value : undefined
    },
    update(term) {
      navigated = false
      update(term, false)
    },
    close() {
      input.removeEventListener('input', onInput)
      window.removeEventListener('resize', place)
      document.removeEventListener('scroll', onScroll, true)
      list.remove()
    }
  }
}
