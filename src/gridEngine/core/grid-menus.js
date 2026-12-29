import { setChildren } from './dom.js'
import { createFilterDraft, listFilterOptions } from './grid-filters.js'

const VIRTUAL_THRESHOLD = 100
const OPTION_HEIGHT = 28
const OPTION_OVERSCAN = 6

function element(tag, text, className) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (className) node.className = className
  return node
}

function button(text, action, className) {
  const node = element('button', text, className)
  node.type = 'button'
  node.addEventListener('click', action)
  return node
}

export function createGridMenus(root) {
  let current = null
  let restoreFocus = null

  function close(focus = false) {
    if (!current) return
    current.remove()
    current = null
    document.removeEventListener('pointerdown', outside, true)
    document.removeEventListener('keydown', escape, true)
    document.removeEventListener('scroll', onOutsideScroll, true)
    window.removeEventListener('resize', onResize)
    if (focus && restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true })
    restoreFocus = null
  }

  function outside(event) {
    if (current && !current.contains(event.target)) close()
  }

  function onOutsideScroll(event) {
    if (current && event.target !== current && !current.contains(event.target)) close()
  }

  function escape(event) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    close(true)
  }

  function onResize() {
    close()
  }

  function fit(panel, point) {
    const bounds = panel.getBoundingClientRect()
    const maxX = document.documentElement.clientWidth - bounds.width - 8
    const maxY = document.documentElement.clientHeight - bounds.height - 8
    panel.style.left = Math.max(Math.min(point.x, maxX), 8) + 'px'
    panel.style.top = Math.max(Math.min(point.y, maxY), 8) + 'px'
  }

  function open(panel, point, focus, initial) {
    close()
    restoreFocus = focus
    current = panel
    root.append(panel)
    fit(panel, point)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    document.addEventListener('scroll', onOutsideScroll, true)
    window.addEventListener('resize', onResize)
    initial?.focus({ preventScroll: true })
  }

  function menu(entries, point, focus) {
    const panel = element('div', '', 'hx-grid-popup hx-grid-menu')
    panel.setAttribute('role', 'menu')
    panel.setAttribute('aria-label', '单元格操作')
    let expanded = null

    function collapse() {
      if (!expanded) return
      expanded.group.hidden = true
      expanded.control.setAttribute('aria-expanded', 'false')
      expanded = null
      fit(panel, point)
    }

    function addItems(container, groupEntries, isTopLevel = true) {
      for (const item of groupEntries) {
        if (item === 'separator') {
          if (container.lastChild && container.lastChild.tagName !== 'HR') container.append(document.createElement('hr'))
          continue
        }
        const control = button(item.label, () => {
          if (item.items) {
            expand(true)
          } else {
            close(true)
            item.run()
          }
        })
        control.setAttribute('role', 'menuitem')
        control.disabled = !!item.disabled
        container.append(control)
        if (!item.items) {
          if (isTopLevel) control.addEventListener('pointerenter', () => collapse())
          continue
        }

        const group = element('div', '', 'hx-grid-submenu')
        group.hidden = true
        group.setAttribute('role', 'menu')
        group.setAttribute('aria-label', item.label)
        control.setAttribute('aria-label', item.label)
        control.setAttribute('aria-haspopup', 'menu')
        control.setAttribute('aria-expanded', 'false')
        addItems(group, item.items, false)
        container.append(group)

        const expand = focusChild => {
          if (expanded?.control !== control) {
            collapse()
            group.hidden = false
            control.setAttribute('aria-expanded', 'true')
            expanded = { control, group }
            fit(panel, point)
          }
          if (focusChild) group.querySelector('button:not(:disabled)')?.focus()
        }

        control.addEventListener('pointerenter', () => expand(false))
        control.addEventListener('keydown', event => {
          if (event.key !== 'ArrowRight') return
          event.preventDefault()
          expand(true)
        })
      }
      if (container.lastChild?.tagName === 'HR') container.lastChild.remove()
    }

    addItems(panel, entries, true)
    panel.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' && expanded) {
        event.preventDefault()
        const parent = expanded.control
        collapse()
        parent.focus()
        return
      }
      const items = Array.from(panel.querySelectorAll('button:not(:disabled)')).filter(item => !item.closest('[hidden]'))
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !items.length) return
      event.preventDefault()
      const index = items.indexOf(document.activeElement)
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[next].focus()
    })
    open(panel, point, focus, panel.querySelector('button:not(:disabled)'))
  }

  function filter({ point, focus, field, label, rows, filters, getValue, getLabel, onChange, onColumnActions }) {
    const panel = element('form', '', 'hx-grid-popup hx-grid-filter')
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-label', label + '筛选')
    const title = element('strong', label + '筛选')
    const search = element('input', '', 'hx-grid-filter-search')
    search.type = 'search'
    search.placeholder = '搜索候选值'
    search.setAttribute('aria-label', '搜索候选值')
    const list = element('div', '', 'hx-grid-filter-list')
    const footer = element('div', '', 'hx-grid-filter-footer')
    const options = listFilterOptions(rows, field, filters, getValue, getLabel)
    const draft = createFilterDraft(options, filters.get(field))
    const apply = element('button', '应用', 'hx-grid-popup-primary')
    let scrollFrame = 0

    function checkbox(text, checked, onToggle, fixed = false) {
      const wrapper = element('label', '', fixed ? 'hx-grid-filter-option-fixed' : '')
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.checked = checked
      if (onToggle) input.addEventListener('change', () => onToggle(input.checked))
      const caption = element('span', text)
      if (fixed) caption.title = text
      wrapper.append(input, caption)
      return { wrapper, input, caption }
    }

    const all = checkbox('', true, checked => {
      draft.select(draft.visible().map(({ key }) => key), checked)
      renderList()
      paintSelection(draft.visible())
      all.input.focus()
    })
    const append = checkbox('将当前选择添加到筛选器', false)
    append.wrapper.style.display = 'none'

    function paintSelection(visible) {
      const checked = visible.filter(({ key }) => draft.has(key)).length
      all.input.checked = visible.length > 0 && checked === visible.length
      all.input.indeterminate = checked > 0 && checked < visible.length
      apply.disabled = !draft.canApply()
    }

    function makeSpacer(height) {
      const spacer = element('div', '', 'hx-grid-filter-spacer')
      spacer.setAttribute('aria-hidden', 'true')
      spacer.style.height = height + 'px'
      return spacer
    }

    function renderList() {
      const visible = draft.visible()
      if (!visible.length) {
        setChildren(list, [element('span', '无匹配候选', 'hx-grid-filter-empty')])
        return
      }
      const virtualized = visible.length > VIRTUAL_THRESHOLD
      let start = 0
      let end = visible.length
      if (virtualized) {
        const viewportHeight = list.clientHeight || 205
        const firstVisible = Math.floor(list.scrollTop / OPTION_HEIGHT)
        start = Math.max(0, firstVisible - OPTION_OVERSCAN)
        end = Math.min(visible.length, firstVisible + Math.ceil(viewportHeight / OPTION_HEIGHT) + OPTION_OVERSCAN)
      }
      const nodes = []
      if (virtualized && start > 0) nodes.push(makeSpacer(start * OPTION_HEIGHT))
      for (let i = start; i < end; i++) {
        const { key, label: itemLabel } = visible[i]
        const item = checkbox(itemLabel, draft.has(key), checked => {
          draft.select([key], checked)
          paintSelection(visible)
        }, virtualized)
        nodes.push(item.wrapper)
      }
      if (virtualized && end < visible.length) nodes.push(makeSpacer((visible.length - end) * OPTION_HEIGHT))
      setChildren(list, nodes)
    }

    function render() {
      const visible = draft.visible()
      all.wrapper.style.display = visible.length ? '' : 'none'
      all.caption.textContent = draft.searching() ? '全选搜索结果' : '全选当前候选'
      append.wrapper.style.display = visible.length && draft.searching() && draft.canAppend() ? '' : 'none'
      list.scrollTop = 0
      renderList()
      paintSelection(visible)
    }

    function reset(allColumns) {
      if (allColumns) filters.clear()
      else filters.set(field, null)
      close(true)
      onChange()
    }

    list.addEventListener('scroll', () => {
      if (draft.visible().length <= VIRTUAL_THRESHOLD || scrollFrame) return
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0
        renderList()
      })
    })

    search.addEventListener('input', () => {
      draft.search(search.value)
      if (!draft.searching()) append.input.checked = false
      render()
      fit(panel, point)
    })
    if (onColumnActions) footer.append(button('列操作', onColumnActions))
    footer.append(
      button('重置本列', () => reset(false)),
      button('重置全部', () => reset(true)),
      button('取消', () => close(true))
    )
    apply.type = 'submit'
    footer.append(apply)
    panel.addEventListener('submit', event => {
      event.preventDefault()
      if (apply.disabled) return
      const changed = draft.apply(filters, field, append.input.checked)
      close(true)
      if (changed) onChange()
    })
    panel.append(title, search, all.wrapper, append.wrapper, list, footer)
    render()
    open(panel, point, focus, search)
  }

  function edit({ point, focus, label, onSave }) {
    const panel = element('form', '', 'hx-grid-popup hx-grid-filter')
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-label', label)
    const input = element('input', '', 'hx-grid-filter-search')
    input.setAttribute('aria-label', '新值')
    const footer = element('div', '', 'hx-grid-filter-footer')
    const submit = element('button', '应用', 'hx-grid-popup-primary')
    submit.type = 'submit'
    footer.append(button('取消', () => close(true)), submit)
    panel.addEventListener('submit', event => {
      event.preventDefault()
      close(true)
      onSave(input.value)
    })
    panel.append(element('strong', label), input, footer)
    open(panel, point, focus, input)
  }

  function columns({ point, focus, items, onToggle, onToggleAll, onReset }) {
    const panel = element('div', '', 'hx-grid-popup hx-grid-filter')
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-label', '选择显示列')
    const title = element('strong', '选择显示列')
    const search = element('input', '', 'hx-grid-filter-search')
    search.type = 'search'
    search.placeholder = '搜索列名'
    search.setAttribute('aria-label', '搜索列名')
    const list = element('div', '', 'hx-grid-filter-list')
    const footer = element('div', '', 'hx-grid-filter-footer')

    let term = ''
    const state = items.map(item => ({ ...item }))

    const allWrapper = element('label')
    const allInput = document.createElement('input')
    allInput.type = 'checkbox'
    const allCaption = element('span', '全选显示')
    allWrapper.append(allInput, allCaption)

    function visibleItems() {
      return term
        ? state.filter(item => item.label.toLocaleLowerCase().includes(term) || item.colId.toLocaleLowerCase().includes(term))
        : state
    }

    function syncAll(shownItems) {
      const checked = shownItems.filter(item => item.visible).length
      allInput.checked = shownItems.length > 0 && checked === shownItems.length
      allInput.indeterminate = checked > 0 && checked < shownItems.length
    }

    function renderColumns() {
      const shownItems = visibleItems()
      if (!shownItems.length) {
        setChildren(list, [element('span', '无匹配列', 'hx-grid-filter-empty')])
        syncAll(shownItems)
        return
      }
      setChildren(list, shownItems.map(item => {
        const wrapper = element('label')
        const input = document.createElement('input')
        input.type = 'checkbox'
        input.checked = item.visible
        input.addEventListener('change', () => {
          item.visible = input.checked
          onToggle(item.colId, item.visible)
          syncAll(shownItems)
        })
        wrapper.append(input, element('span', item.label))
        return wrapper
      }))
      syncAll(shownItems)
    }

    allInput.addEventListener('change', () => {
      const shownItems = visibleItems()
      const next = allInput.checked
      shownItems.forEach(item => { item.visible = next })
      onToggleAll(shownItems.map(item => item.colId), next)
      renderColumns()
    })

    search.addEventListener('input', () => {
      term = search.value.trim().toLocaleLowerCase()
      renderColumns()
      fit(panel, point)
    })

    if (onReset) {
      footer.append(button('重置列布局', () => {
        close(true)
        onReset()
      }))
    }
    footer.append(button('关闭', () => close(true), 'hx-grid-popup-primary'))
    panel.append(title, search, allWrapper, list, footer)
    renderColumns()
    open(panel, point, focus, search)
  }

  return { close, filter, menu, edit, columns }
}

export function menuPoint(event, target) {
  if (event.clientX || event.clientY) return { x: event.clientX, y: event.clientY }
  const box = target.getBoundingClientRect()
  return { x: box.left, y: box.bottom }
}
