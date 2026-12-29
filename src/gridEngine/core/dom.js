export function setChildren(parent, nodes) {
  while (parent.firstChild) parent.removeChild(parent.firstChild)
  const list = Array.isArray(nodes) ? nodes : [nodes]
  if (!list.length) return
  const fragment = document.createDocumentFragment()
  for (let i = 0; i < list.length; i++) {
    const item = list[i]
    if (item == null) continue
    fragment.appendChild(typeof item === 'string' ? document.createTextNode(item) : item)
  }
  parent.appendChild(fragment)
}

export function escapeQuotes(text) {
  return String(text).replace(/"/g, '""')
}
