<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import YsMenuIcon from './ui/YsMenuIcon.vue'

export interface DrawerKpi {
  label: string
  value: string
  tone?: 'default' | 'primary' | 'danger' | 'success'
}

export interface DrawerTab {
  key: string
  label: string
  count?: number
}

const props = withDefaults(defineProps<{
  modelValue: boolean
  fullscreen?: boolean
  category?: string
  title: string
  subtitle?: string
  statusLabel?: string
  statusTone?: 'done' | 'pending' | 'danger' | 'draft'
  kpis?: DrawerKpi[]
  tabs?: DrawerTab[]
  activeTab?: string
  loading?: boolean
  width?: string
  testId?: string
  layer?: number
}>(), {
  fullscreen: false,
  category: '',
  subtitle: '',
  statusLabel: '',
  statusTone: 'draft',
  kpis: () => [],
  tabs: () => [],
  activeTab: '',
  loading: false,
  width: '680px',
  testId: '',
  layer: 0,
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'update:fullscreen', v: boolean): void
  (e: 'update:activeTab', v: string): void
}>()

function close() {
  emit('update:modelValue', false)
  emit('update:fullscreen', false)
}

function toggleFullscreen() {
  emit('update:fullscreen', !props.fullscreen)
}

function onKeydown(ev: KeyboardEvent) {
  if (!props.modelValue || ev.key !== 'Escape' || ev.defaultPrevented) return
  if (document.querySelector('.ys-ta-dialog')) return
  // Nested detail drawers are teleported independently of their opening order.
  for (const el of document.querySelectorAll<HTMLElement>('[data-ys-detail-layer]')) {
    if (Number(el.dataset.ysDetailLayer) > props.layer) return
  }
  if (props.layer) ev.stopImmediatePropagation()
  ev.stopPropagation()
  if (props.fullscreen) {
    emit('update:fullscreen', false)
  } else {
    close()
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      window.addEventListener('keydown', onKeydown)
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="ys-dp-fade">
      <div
        v-if="modelValue"
        class="ys-dp-backdrop"
        :data-ys-detail-layer="layer || undefined"
        :style="layer ? { zIndex: 1800 + layer } : undefined"
        @click.self="close"
      >
        <aside
          class="ys-dp-panel"
          :class="{ 'is-fullscreen': fullscreen }"
          :style="fullscreen ? undefined : { width }"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          :data-testid="testId || undefined"
        >
          <!-- Header (double-click toggles fullscreen <-> right drawer) -->
          <header
            class="ys-dp-head"
            :title="fullscreen ? '双击恢复右侧抽屉' : '双击全屏展开'"
            @dblclick="toggleFullscreen"
          >
            <span class="ys-drawer-symbol">
              <YsMenuIcon :title="category || title" :size="22" />
            </span>
            <div class="ys-dp-head-left">
              <div class="ys-dp-title-row">
                <h3 class="ys-dp-title" :title="title">{{ title }}</h3>
                <span v-if="category && category !== title" class="ys-drawer-context">{{ category }}</span>
                <span v-if="statusLabel" class="st-pill" :class="`st-${statusTone}`">
                  <span class="st-dot" />
                  {{ statusLabel }}
                </span>
              </div>
              <div v-if="subtitle" class="ys-dp-sub">{{ subtitle }}</div>
            </div>

            <div class="ys-dp-head-actions" @dblclick.stop>
              <button
                type="button"
                class="ys-dp-icon-btn"
                :aria-pressed="fullscreen"
                :title="fullscreen ? '退出全屏' : '全屏查看'"
                data-testid="detail-fullscreen-btn"
                @click="toggleFullscreen"
              >
                <svg v-if="!fullscreen" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
                <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="4 14 10 14 10 20" />
                  <polyline points="20 10 14 10 14 4" />
                  <line x1="14" y1="10" x2="21" y2="3" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
                <span>{{ fullscreen ? '侧栏' : '全屏' }}</span>
              </button>
              <button
                type="button"
                class="ys-dp-icon-btn ys-dp-close-btn"
                title="关闭 (ESC)"
                data-testid="detail-close-btn"
                @click="close"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </header>

          <!-- Optional KPI Strip -->
          <div v-if="kpis.length > 0" class="ys-dp-kpis" :style="{ gridTemplateColumns: `repeat(${Math.min(kpis.length, 4)}, minmax(0, 1fr))` }">
            <div v-for="k in kpis" :key="k.label" class="ys-dp-kpi">
              <div class="ys-dp-kpi-label">{{ k.label }}</div>
              <div class="ys-dp-kpi-val" :class="`tone-${k.tone || 'default'}`">{{ k.value }}</div>
            </div>
          </div>

          <!-- Optional Horizontal Tabs -->
          <nav v-if="tabs.length > 0" class="ys-dp-tabs" role="tablist">
            <button
              v-for="t in tabs"
              :key="t.key"
              type="button"
              role="tab"
              :aria-selected="activeTab === t.key"
              class="ys-dp-tab"
              :class="{ active: activeTab === t.key }"
              :data-testid="`detail-tab-${t.key}`"
              @click="emit('update:activeTab', t.key)"
            >
              <span>{{ t.label }}</span>
              <span v-if="t.count !== undefined" class="ys-dp-tab-cnt">{{ t.count }}</span>
            </button>
          </nav>

          <!-- Scrollable Content Area -->
          <div class="ys-dp-body" style="position: relative">
            <div v-if="loading" class="ys-top-progress" aria-hidden="true" />
            <div class="ys-dp-inner">
              <div v-if="loading" class="ys-drawer-skel" data-testid="detail-loading-skeleton" aria-busy="true">
                <div class="ys-drawer-skel-card">
                  <span class="ys-skel" style="width: 110px; height: 15px" />
                  <div class="ys-drawer-skel-grid">
                    <div v-for="i in 6" :key="i" class="ys-drawer-skel-field">
                      <span class="ys-skel" style="width: 68px; height: 11px" />
                      <span class="ys-skel" :style="{ width: `${60 + ((i * 13) % 30)}%`, height: '14px', animationDelay: `${i * 0.05}s` }" />
                    </div>
                  </div>
                </div>
                <div class="ys-drawer-skel-card">
                  <span class="ys-skel" style="width: 96px; height: 15px" />
                  <span class="ys-skel" style="width: 94%; height: 14px" />
                  <span class="ys-skel" style="width: 78%; height: 14px; animation-delay: 0.08s" />
                  <span class="ys-skel" style="width: 62%; height: 14px; animation-delay: 0.14s" />
                </div>
              </div>
              <slot v-else />
            </div>
          </div>

          <!-- Unified Sticky Footer Action Bar -->
          <footer v-if="$slots['footer-left'] || $slots['footer-right']" class="ys-dp-foot">
            <div class="ys-dp-foot-left">
              <slot name="footer-left" />
            </div>
            <div class="ys-dp-foot-right">
              <slot name="footer-right" />
            </div>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.ys-dp-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1800;
  background: var(--drawer-scrim);
  display: flex;
  justify-content: flex-end;
}

.ys-dp-panel {
  height: 100vh;
  height: 100dvh;
  max-width: 96vw;
  background: var(--bg);
  display: flex;
  flex-direction: column;
  box-shadow: var(--drawer-shadow);
  transition: width 0.2s cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;
}

.ys-dp-panel.is-fullscreen {
  width: 100vw;
  max-width: 100vw;
  box-shadow: none;
}

.ys-dp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 17px var(--drawer-gutter);
  border-bottom: 1px solid var(--sep);
  background: var(--bg);
  flex-shrink: 0;
  cursor: default;
  user-select: none;
}

.ys-dp-head-left {
  min-width: 0;
  flex: 1;
}

.ys-dp-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ys-dp-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--t1);
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.ys-dp-sub {
  margin-top: 3px;
  font-size: 13px;
  color: var(--t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ys-dp-head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.ys-dp-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--t2);
  font-size: 12px;
  font-family: var(--font);
  cursor: pointer;
  transition: all 0.14s ease;
}

.ys-dp-icon-btn:hover,
.ys-dp-icon-btn[aria-pressed="true"] {
  background: var(--blue-soft);
  color: var(--blue);
}

.ys-dp-close-btn {
  width: 32px;
  padding: 0;
}

.ys-dp-close-btn:hover {
  background: var(--st-danger-bg);
  color: var(--red);
}

.ys-dp-kpis {
  display: grid;
  background: var(--bg-hover);
  border-bottom: 1px solid var(--sep);
  flex-shrink: 0;
}

.ys-dp-kpi {
  padding: 10px 16px;
  border-right: 1px solid var(--sep);
  min-width: 0;
}

.ys-dp-kpi:last-child {
  border-right: 0;
}

.ys-dp-kpi-label {
  font-size: 12px;
  color: var(--t3);
  margin-bottom: 2px;
}

.ys-dp-kpi-val {
  font-size: 17px;
  font-weight: 600;
  color: var(--t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ys-dp-kpi-val.tone-primary { color: var(--blue); }
.ys-dp-kpi-val.tone-danger { color: var(--red); }
.ys-dp-kpi-val.tone-success { color: var(--green); }

.ys-dp-tabs {
  display: flex;
  align-items: center;
  gap: 26px;
  padding: 0 var(--drawer-gutter);
  border-bottom: 1px solid var(--sep);
  background: var(--bg);
  flex-shrink: 0;
  overflow-x: auto;
}

.ys-dp-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0;
  background: transparent;
  padding: 11px 0;
  font-size: 14px;
  font-family: var(--font);
  color: var(--t2);
  border-bottom: 2px solid transparent;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.14s ease, border-color 0.14s ease;
}

.ys-dp-tab:hover {
  color: var(--t1);
}

.ys-dp-tab.active {
  color: var(--blue);
  border-bottom-color: var(--blue);
  font-weight: 500;
}

.ys-dp-tab-cnt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 17px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--st-draft-bg);
  color: var(--t3);
  font-size: 11px;
  font-weight: 500;
}

.ys-dp-tab.active .ys-dp-tab-cnt {
  background: var(--blue-soft);
  color: var(--blue);
}

.ys-dp-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 22px var(--drawer-gutter);
  background: var(--bg);
}

.ys-dp-inner {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.ys-dp-panel.is-fullscreen .ys-dp-inner {
  max-width: 1120px;
  margin: 0 auto;
}

.ys-dp-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px var(--drawer-gutter);
  border-top: 1px solid var(--sep);
  background: var(--bg);
  flex-shrink: 0;
  flex-wrap: wrap;
}

.ys-dp-foot-left,
.ys-dp-foot-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ys-dp-fade-enter-active,
.ys-dp-fade-leave-active {
  transition: opacity 0.18s ease;
}
.ys-dp-fade-enter-active .ys-dp-panel,
.ys-dp-fade-leave-active .ys-dp-panel {
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}
.ys-dp-fade-enter-from,
.ys-dp-fade-leave-to {
  opacity: 0;
}
.ys-dp-fade-enter-from .ys-dp-panel,
.ys-dp-fade-leave-to .ys-dp-panel {
  transform: translateX(28px);
}
</style>
