<script setup lang="ts">
import { useId } from 'vue'
import { ArrowRight } from '@element-plus/icons-vue'
import type { MenuIconName } from './menuIcons'
import YsSectionCaption from './YsSectionCaption.vue'

withDefaults(defineProps<{
  title?: string
  icon?: MenuIconName
  subtitle?: string
  cols?: 1 | 2 | 3
  plain?: boolean
  collapsible?: boolean
  collapsed?: boolean
  summary?: string
}>(), {
  title: '',
  subtitle: '',
  cols: 2,
  plain: false,
})
defineEmits<{ toggle: [] }>()
const contentId = useId()
</script>

<template>
  <section class="ys-form-section" :class="{ 'is-plain': plain, 'is-folded': collapsed }">
    <div v-if="title || $slots.extra" class="ys-form-section-title">
      <button v-if="collapsible" class="ys-section-toggle" type="button" :aria-expanded="!collapsed"
        :aria-label="title" :aria-controls="contentId" @click="$emit('toggle')">
        <YsSectionCaption :title="title" :subtitle="subtitle" :icon="icon" />
        <span v-if="collapsed" class="ys-section-summary" :title="summary">{{ summary || '暂未填写' }}</span>
        <el-icon><ArrowRight /></el-icon>
      </button>
      <YsSectionCaption v-else :title="title" :subtitle="subtitle" :icon="icon" />
      <slot v-if="!collapsed" name="extra" />
    </div>
    <div v-show="!collapsed" :id="collapsible ? contentId : undefined" :class="['ys-form-grid-' + cols, 'is-kit']">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.ys-section-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;
  min-height: 28px;
  padding: 0;
  background: transparent;
  border: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.ys-section-toggle:hover { color: var(--blue); }
.ys-section-toggle .ys-section-caption { flex-shrink: 0; }
.ys-section-toggle > .el-icon {
  color: var(--t3);
  font-size: 14px;
  margin-left: auto;
  transition: transform .16s ease;
}
.ys-section-toggle[aria-expanded="true"] > .el-icon { transform: rotate(90deg); }
.ys-section-summary {
  margin-left: auto;
  font: 400 13px var(--font);
  color: var(--t2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ys-section-summary + .el-icon { margin-left: 0; }
.is-folded .ys-form-section-title { margin-bottom: 0; }
</style>
