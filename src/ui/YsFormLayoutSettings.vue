<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowUp, Lock, Rank } from '@element-plus/icons-vue'
import type { FormMode, LayoutRow } from './formLayout'

const props = defineProps<{
  mode: FormMode
  defaults: LayoutRow[]
  saving: boolean
  error: string
}>()
const open = defineModel<boolean>({ required: true })
const rows = defineModel<LayoutRow[]>('rows', { required: true })
defineEmits<{ save: [] }>()

const dragging = ref<number>()
const over = ref<number>()
const movable = computed(() => rows.value.filter(row => !row.locked))

function move(from: number | undefined, to: number) {
  const list = [...movable.value]
  if (props.saving || from == null || !list[from] || !list[to] || from === to) return
  list.splice(to, 0, ...list.splice(from, 1))
  let index = 0
  rows.value = rows.value.map(row => row.locked ? row : list[index++])
}
function start(event: DragEvent, index: number) {
  if (!event.dataTransfer || props.saving) return
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', movable.value[index].key)
  dragging.value = index
}
function end() {
  dragging.value = over.value = undefined
}
</script>

<template>
  <el-dialog v-model="open" title="分栏布局" class="ys-layout-dialog" width="min(410px, 94vw)"
    append-to-body align-center destroy-on-close :show-close="!saving" :close-on-click-modal="!saving"
    :close-on-press-escape="false" @closed="end">
    <p class="layout-hint">拖动调整顺序，新增与编辑共用。开关仅设置{{ mode === 'create' ? '新增' : '编辑' }}时默认展开的分栏。</p>
    <div class="layout-list">
      <div v-for="row in rows" :key="row.key" class="layout-row" :data-layout-row="row.key"
        :class="{ target: dragging != null && over === movable.indexOf(row) }"
        @dragover.prevent="over = movable.indexOf(row)" @drop.prevent="move(dragging, movable.indexOf(row)); end()">
        <el-icon v-if="row.locked" title="位置固定"><Lock /></el-icon>
        <span v-else class="handle" :draggable="!saving" title="拖动排序"
          @dragstart="start($event, movable.indexOf(row))" @dragend="end"><el-icon><Rank /></el-icon></span>
        <span class="label">{{ row.label }}</span>
        <template v-if="!row.locked">
          <el-button text :icon="ArrowUp" :aria-label="'上移' + row.label" :disabled="saving || movable.indexOf(row) === 0"
            @click="move(movable.indexOf(row), movable.indexOf(row) - 1)" />
          <el-button text :icon="ArrowDown" :aria-label="'下移' + row.label" :disabled="saving || movable.indexOf(row) === movable.length - 1"
            @click="move(movable.indexOf(row), movable.indexOf(row) + 1)" />
        </template>
        <el-switch v-model="row.expanded" :disabled="saving" :aria-label="'默认展开' + row.label" />
      </div>
    </div>
    <p class="layout-hint">必填项未填完时自动展开。</p>
    <el-alert v-if="error" type="error" :title="error" :closable="false" />
    <template #footer>
      <div class="layout-actions">
        <el-button text :disabled="saving" @click="rows = defaults.map(row => ({ ...row }))">恢复默认</el-button>
        <el-button :disabled="saving" @click="open = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="$emit('save')">保存布局</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.layout-hint { color: var(--t2); font-size: 13px; line-height: 1.6; margin: 0; }
.layout-list { max-height: 44vh; overflow: auto; margin: 12px 0; }
.layout-row, .layout-actions { display: flex; align-items: center; }
.layout-row { min-height: 46px; border-bottom: 1px solid var(--sep); gap: 4px; color: var(--t1); }
.layout-row.target { background: var(--bg-ctrl); box-shadow: inset 3px 0 var(--blue); }
.handle { display: inline-flex; cursor: grab; padding: 8px 4px; color: var(--t3); }
.label { flex: 1; }
.layout-row .el-button { margin: 0; padding: 6px; }
.layout-row .el-switch { margin-left: 6px; }
.layout-actions .el-button:first-child { margin-right: auto; }
</style>
