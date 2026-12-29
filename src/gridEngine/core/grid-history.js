export const HISTORY_SKIP = Symbol('skip stale history batch')

export function createEditHistory(limit = 20) {
  const maxDepth = Math.max(1, Number(limit) || 20)
  let undoStack = []
  let redoStack = []

  function moveBatch(from, to, apply) {
    while (from.length) {
      const batch = from.pop()
      to.push(batch)
      if (!apply) return batch
      const result = apply(batch)
      if (result === HISTORY_SKIP) {
        if (to[to.length - 1] === batch) to.pop()
        continue
      }
      if (result) return batch
      if (to[to.length - 1] === batch) {
        to.pop()
        from.push(batch)
      }
      return null
    }
    return null
  }

  return {
    record(batch) {
      if (!Array.isArray(batch) || !batch.length) return
      undoStack.push(batch.map(entry => ({ ...entry })))
      if (undoStack.length > maxDepth) undoStack.shift()
      redoStack = []
    },
    undo(apply) {
      return moveBatch(undoStack, redoStack, apply)
    },
    redo(apply) {
      return moveBatch(redoStack, undoStack, apply)
    },
    clear() {
      undoStack = []
      redoStack = []
    },
    undoSize: () => undoStack.length,
    redoSize: () => redoStack.length
  }
}
