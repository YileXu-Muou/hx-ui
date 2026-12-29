<script setup lang="ts">
import { useLoadPhase } from './ui/loadPhase'
import { onBeforeUnmount, watch } from 'vue'
import HxMenuIcon from './ui/HxMenuIcon.vue'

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
  if (document.querySelector('.hx-ta-dialog')) return
  // Nested detail drawers are teleported independently of their opening order.
  for (const el of document.querySelectorAll<HTMLElement>('[data-hx-detail-layer]')) {
    if (Number(el.dataset.hxDetailLayer) > props.layer) return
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
const loadPhase=useLoadPhase(()=>props.modelValue && props.loading)
</script>

<template>
  <Teleport to="body">
    <Transition name="hx-dp-fade">
      <div
        v-if="modelValue"
        class="hx-dp-backdrop"
        :data-hx-detail-layer="layer || undefined"
        :style="layer ? { zIndex: 1800 + layer } : undefined"
        @click.self="close"
      >
        <aside
          class="hx-dp-panel"
          :class="{ 'is-fullscreen': fullscreen }"
          :style="fullscreen ? undefined : { width }"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          :data-testid="testId || undefined"
        >
          <!-- Header (double-click toggles fullscreen <-> right drawer) -->
          <header
            class="hx-dp-head"
            :title="fullscreen ? '双击恢复右侧抽屉' : '双击全屏展开'"
            @dblclick="toggleFullscreen"
          >
            <span class="hx-drawer-symbol">
              <HxMenuIcon :title="category || title" :size="22" />
            </span>
            <div class="hx-dp-head-left">
              <div class="hx-dp-title-row">
                <h3 class="hx-dp-title" :title="title">{{ title }}</h3>
                <span v-if="category && category !== title" class="hx-drawer-context">{{ category }}</span>
                <span v-if="statusLabel" class="st-pill" :class="`st-${statusTone}`">
                  <span class="st-dot" />
                  {{ statusLabel }}
                </span>
              </div>
              <div v-if="subtitle" class="hx-dp-sub">{{ subtitle }}</div>
            </div>

            <div class="hx-dp-head-actions" @dblclick.stop>
              <button
                type="button"
                class="hx-dp-icon-btn"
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
                class="hx-dp-icon-btn hx-dp-close-btn"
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
          <div v-if="kpis.length > 0" class="hx-dp-kpis" :style="{ gridTemplateColumns: `repeat(${Math.min(kpis.length, 4)}, minmax(0, 1fr))` }">
            <div v-for="k in kpis" :key="k.label" class="hx-dp-kpi">
              <div class="hx-dp-kpi-label">{{ k.label }}</div>
              <div class="hx-dp-kpi-val" :class="`tone-${k.tone || 'default'}`">{{ k.value }}</div>
            </div>
          </div>

          <!-- Optional Horizontal Tabs -->
          <nav v-if="tabs.length > 0" class="hx-dp-tabs" role="tablist">
            <button
              v-for="t in tabs"
              :key="t.key"
              type="button"
              role="tab"
              :aria-selected="activeTab === t.key"
              class="hx-dp-tab"
              :class="{ active: activeTab === t.key }"
              :data-testid="`detail-tab-${t.key}`"
              @click="emit('update:activeTab', t.key)"
            >
              <span>{{ t.label }}</span>
              <span v-if="t.count !== undefined" class="hx-dp-tab-cnt">{{ t.count }}</span>
            </button>
          </nav>

          <!-- Scrollable Content Area -->
          <div class="hx-dp-body" style="position: relative">
            <div v-if="loading" class="hx-top-progress" aria-hidden="true" />
            <div class="hx-dp-inner">
              <div v-if="loading" class="hx-drawer-skel" data-testid="detail-loading-skeleton" aria-busy="true">
                <span v-if="loadPhase==='slow'" role="status">仍在加载，请稍候…</span>
                <slot v-if="loadPhase==='extended' || loadPhase==='slow'" name="skeleton">
                  <div class="hx-drawer-skel-card">
                    <span class="hx-skel" style="width: 110px; height: 15px" />
                    <div class="hx-drawer-skel-grid">
                      <div v-for="i in 6" :key="i" class="hx-drawer-skel-field">
                        <span class="hx-skel" style="width: 68px; height: 11px" />
                        <span class="hx-skel" :style="{ width: `${60 + ((i * 13) % 30)}%`, height: '14px', animationDelay: `${i * 0.05}s` }" />
                      </div>
                    </div>
                  </div>
                  <div class="hx-drawer-skel-card">
                    <span class="hx-skel" style="width: 96px; height: 15px" />
                    <span class="hx-skel" style="width: 94%; height: 14px" />
                    <span class="hx-skel" style="width: 78%; height: 14px; animation-delay: 0.08s" />
                    <span class="hx-skel" style="width: 62%; height: 14px; animation-delay: 0.14s" />
                  </div>
                </slot>
              </div>
              <slot v-else />
            </div>
          </div>

          <!-- Unified Sticky Footer Action Bar -->
          <footer v-if="$slots['footer-left'] || $slots['footer-right']" class="hx-dp-foot">
            <div class="hx-dp-foot-left">
              <slot name="footer-left" />
            </div>
            <div class="hx-dp-foot-right">
              <slot name="footer-right" />
            </div>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.hx-dp-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1800;
  background: var(--drawer-scrim);
  display: flex;
  justify-content: flex-end;
}

.hx-dp-panel {
  height: 100vh;
  height: 100dvh;
  max-width: 96vw;
  background: var(--bg);
  display: flex;
  flex-direction: column;
  box-shadow: var(--drawer-shadow);
  transition: width var(--hx-slide,220ms) cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;
}

.hx-dp-panel.is-fullscreen {
  width: 100vw;
  max-width: 100vw;
  box-shadow: none;
}

.hx-dp-head {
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

.hx-dp-head-left {
  min-width: 0;
  flex: 1;
}

.hx-dp-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.hx-dp-title {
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

.hx-dp-sub {
  margin-top: 3px;
  font-size: 13px;
  color: var(--t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hx-dp-head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.hx-dp-icon-btn {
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
  transition: all var(--hx-fast,120ms) ease;
}

.hx-dp-icon-btn:hover,
.hx-dp-icon-btn[aria-pressed="true"] {
  background: var(--blue-soft);
  color: var(--blue);
}

.hx-dp-close-btn {
  width: 32px;
  padding: 0;
}

.hx-dp-close-btn:hover {
  background: var(--st-danger-bg);
  color: var(--red);
}

.hx-dp-kpis {
  display: grid;
  background: var(--bg-hover);
  border-bottom: 1px solid var(--sep);
  flex-shrink: 0;
}

.hx-dp-kpi {
  padding: 10px 16px;
  border-right: 1px solid var(--sep);
  min-width: 0;
}

.hx-dp-kpi:last-child {
  border-right: 0;
}

.hx-dp-kpi-label {
  font-size: 12px;
  color: var(--t3);
  margin-bottom: 2px;
}

.hx-dp-kpi-val {
  font-size: 17px;
  font-weight: 600;
  color: var(--t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hx-dp-kpi-val.tone-primary { color: var(--blue); }
.hx-dp-kpi-val.tone-danger { color: var(--red); }
.hx-dp-kpi-val.tone-success { color: var(--green); }

.hx-dp-tabs {
  display: flex;
  align-items: center;
  gap: 26px;
  padding: 0 var(--drawer-gutter);
  border-bottom: 1px solid var(--sep);
  background: var(--bg);
  flex-shrink: 0;
  overflow-x: auto;
}

.hx-dp-tab {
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
  transition: color var(--hx-fast,120ms) ease, border-color var(--hx-fast,120ms) ease;
}

.hx-dp-tab:hover {
  color: var(--t1);
}

.hx-dp-tab.active {
  color: var(--blue);
  border-bottom-color: var(--blue);
  font-weight: 500;
}

.hx-dp-tab-cnt {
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

.hx-dp-tab.active .hx-dp-tab-cnt {
  background: var(--blue-soft);
  color: var(--blue);
}

.hx-dp-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 22px var(--drawer-gutter);
  background: var(--bg);
}

.hx-dp-inner {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.hx-dp-panel.is-fullscreen .hx-dp-inner {
  max-width: 1120px;
  margin: 0 auto;
}

.hx-dp-foot {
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

.hx-dp-foot-left,
.hx-dp-foot-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hx-dp-fade-enter-active,
.hx-dp-fade-leave-active {
  transition: opacity var(--hx-fade,180ms) ease;
}
.hx-dp-fade-enter-active .hx-dp-panel,
.hx-dp-fade-leave-active .hx-dp-panel {
  transition: transform var(--hx-slide,220ms) cubic-bezier(0.22, 1, 0.36, 1), opacity var(--hx-fade,180ms) ease;
}
.hx-dp-fade-enter-from,
.hx-dp-fade-leave-to {
  opacity: 0;
}
.hx-dp-fade-enter-from .hx-dp-panel,
.hx-dp-fade-leave-to .hx-dp-panel {
  transform: translateX(28px);
}
</style>
