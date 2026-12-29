<script setup lang="ts">
import { useLoadPhase } from './ui/loadPhase'
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import HxMenuIcon from './ui/HxMenuIcon.vue'

const props = withDefaults(defineProps<{
  modelValue: boolean
  title: string
  subtitle?: string
  category?: string
  sections?: { key: string; label: string; count?: number }[]
  mode?: 'create' | 'edit'
  width?: string
  loading?: boolean
  saving?: boolean
  beforeClose?: () => boolean | Promise<boolean>
  submitText?: string
  submitTestId?: string
  testId?: string
  errorTestId?: string
  error?: string
  layoutOpen?: boolean
}>(), {
  subtitle: '',
  category: '',
  mode: 'create',
  width: '740px',
  loading: false,
  saving: false,
  submitText: '保存',
  submitTestId: '',
  testId: '',
  errorTestId: '',
  error: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'submit'): void
  (e: 'cancel'): void
  (e: 'navigate', key: string): void
  (e: 'dismissLayout'): void
}>()

const fullscreen = ref(false)
const body = ref<HTMLElement>()
const current = ref('')

// Section links keep the entire form mounted, including unsaved rows and validation errors.
async function goToSection(key: string) {
  await nextTick()
  const panel = body.value
  const target = panel?.querySelector<HTMLElement>(`[data-form-section="${CSS.escape(key)}"]`)
  if (!panel || !target) return
  current.value = key
  panel.scrollTop = key === props.sections?.[0]?.key ? 0 : target.offsetTop - 20
  target.focus({ preventScroll: true })
}

defineExpose({ goToSection })

function syncSection() {
  const panel = body.value
  if (!panel || !props.sections?.length) return
  const anchors = [...panel.querySelectorAll<HTMLElement>('[data-form-section]')]
  const selected = anchors.find(el => el.dataset.formSection === current.value)
  // The last few headings can share the same scroll position on a tall screen.
  if (panel.scrollTop > 0 && panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1) {
    if (!selected || selected.offsetTop < panel.scrollTop) {
      current.value = anchors.at(-1)?.dataset.formSection || ''
    }
    return
  }
  current.value = anchors.reverse().find(el => el.offsetTop <= panel.scrollTop + 24)?.dataset.formSection || ''
}

const confirming = ref(false)
let session = 0
async function close() {
  if (props.saving || confirming.value) return
  if (props.beforeClose) {
    const token = session
    confirming.value = true
    try {
      if (!await props.beforeClose() || token !== session || props.saving || !props.modelValue) return
    } catch { return }
    finally { if (token === session) confirming.value = false }
  }
  fullscreen.value = false
  emit('update:modelValue', false)
  emit('cancel')
}

function toggleFullscreen() {
  fullscreen.value = !fullscreen.value
}

function hasVisiblePopper(): boolean {
  const nodes = document.querySelectorAll('.el-select__popper, .el-picker__popper')
  for (const el of nodes) {
    const html = el as HTMLElement
    if (html.offsetParent !== null && getComputedStyle(html).display !== 'none' && getComputedStyle(html).visibility !== 'hidden') {
      return true
    }
  }
  return false
}

function onKeydown(ev: KeyboardEvent) {
  if (!props.modelValue) return
  const saveKey = (ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 's'
  if (!saveKey && ev.key !== 'Escape') return
  if (confirming.value) {
    if (saveKey) ev.preventDefault()
    return
  }
  if (props.layoutOpen) {
    if (ev.key === 'Escape') {
      ev.stopImmediatePropagation()
      emit('dismissLayout')
    }
    if (saveKey) ev.preventDefault()
    return
  }
  // 弹窗和单元格编辑器先处理自己的快捷键。
  if (ev.key === 'Escape' && ev.target instanceof Element && ev.target.closest('.hx-list-editor')) return
  if (document.querySelector('.hx-ta-dialog') ||
    Array.from(document.querySelectorAll('.el-overlay-dialog .el-dialog, .el-message-box')).some(el=>el.getClientRects().length)) {
    if (saveKey) ev.preventDefault()
    return
  }
  if (ev.key === 'Escape') {
    if (hasVisiblePopper()) return
    ev.stopPropagation()
    ev.stopImmediatePropagation()
    if (fullscreen.value) {
      fullscreen.value = false
    } else {
      close()
    }
  } else if (saveKey) {
    ev.preventDefault()
    ev.stopPropagation()
    if (!props.saving && !props.loading) emit('submit')
  }
}

watch(
  () => props.modelValue,
  (open) => {
    session++
    confirming.value = false
    if (open) {
      current.value = ''
      window.addEventListener('keydown', onKeydown, true)
    } else {
      fullscreen.value = false
      window.removeEventListener('keydown', onKeydown, true)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  session++
  window.removeEventListener('keydown', onKeydown, true)
})
const loadPhase=useLoadPhase(()=>props.modelValue && props.loading)
</script>

<template>
  <Teleport to="body">
    <Transition name="hx-fd-fade">
      <div v-if="modelValue" class="hx-fd-backdrop" @click.self="close">
        <aside
          class="hx-fd-panel"
          :class="{ 'is-fullscreen': fullscreen }"
          :style="fullscreen ? undefined : { width }"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          :data-testid="testId || undefined"
        >
          <header
            class="hx-fd-head"
            :title="fullscreen ? '双击恢复右侧抽屉' : '双击全屏展开'"
            @dblclick="toggleFullscreen"
          >
            <span class="hx-drawer-symbol">
              <HxMenuIcon :title="category || title" :size="22" />
            </span>
            <div class="hx-fd-head-left">
              <div class="hx-fd-title-row">
                <h3 class="hx-fd-title" :title="title">{{ title }}</h3>
                <span v-if="category && category !== title" class="hx-drawer-context">{{ category }}</span>
              </div>
              <div class="hx-fd-sub">{{ subtitle || (mode === 'edit' ? '编辑信息' : '新建记录') + ' · 带 * 号为必填项' }}</div>
            </div>

            <div class="hx-fd-head-actions" @dblclick.stop>
              <button
                type="button"
                class="hx-fd-icon-btn"
                :aria-pressed="fullscreen"
                :title="fullscreen ? '退出全屏' : '全屏编辑'"
                data-testid="form-fullscreen-btn"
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
                class="hx-fd-icon-btn hx-fd-close-btn"
                title="关闭 (ESC)"
                data-testid="form-close-btn"
                :disabled="saving || confirming"
                @click="close"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </header>

          <div v-if="sections?.length" class="hx-fd-nav-row">
            <nav class="hx-fd-nav" aria-label="表单分组">
              <button v-for="section in sections" :key="section.key" type="button"
                :aria-current="(current || sections[0]?.key) === section.key ? 'location' : undefined"
              :disabled="loading" @click="emit('navigate', section.key); goToSection(section.key)">
                {{ section.label }}
                <span v-if="section.count != null">{{ section.count }}</span>
              </button>
            </nav>
            <slot name="section-tools" />
          </div>
          <div ref="body" class="hx-fd-body" style="position: relative" @scroll.passive="syncSection">
            <div v-if="loading" class="hx-top-progress" aria-hidden="true" />
            <div class="hx-fd-inner">
              <div v-if="loading" class="hx-drawer-skel" data-testid="form-loading-skeleton" aria-busy="true">
                <span v-if="loadPhase==='slow'" role="status">仍在加载，请稍候…</span>
                <slot v-if="loadPhase==='extended' || loadPhase==='slow'" name="skeleton">
                  <div class="hx-drawer-skel-card">
                    <span class="hx-skel" style="width: 100px; height: 15px" />
                    <div class="hx-drawer-skel-grid">
                      <div v-for="i in 6" :key="i" class="hx-drawer-skel-field">
                        <span class="hx-skel" style="width: 72px; height: 12px" />
                        <span class="hx-skel" style="width: 100%; height: var(--field-height); border-radius: var(--radius-sm)" />
                      </div>
                    </div>
                  </div>
                  <div class="hx-drawer-skel-card">
                    <span class="hx-skel" style="width: 112px; height: 15px" />
                    <div class="hx-drawer-skel-grid">
                      <div v-for="i in 4" :key="i" class="hx-drawer-skel-field">
                        <span class="hx-skel" style="width: 76px; height: 12px" />
                        <span class="hx-skel" style="width: 100%; height: var(--field-height); border-radius: var(--radius-sm)" />
                      </div>
                    </div>
                  </div>
                </slot>
              </div>
              <template v-else>
                <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="hx-fd-alert" :data-testid="errorTestId || undefined" />
                <slot name="alerts" />
                <slot />
              </template>
            </div>
          </div>

          <footer class="hx-fd-foot">
            <div class="hx-fd-foot-left">
              <slot name="footer-left">
                <span class="hx-fd-hint">⌘ / Ctrl + S 快速保存</span>
              </slot>
            </div>
            <div class="hx-fd-foot-right">
              <slot name="footer-right">
                <el-button :disabled="saving || confirming" @click="close">取消</el-button>
                <el-button
                  type="primary"
                  :loading="saving"
                  :disabled="loading || confirming"
                  :data-testid="submitTestId || undefined"
                  @click="emit('submit')"
                >
                  {{ submitText }}
                </el-button>
              </slot>
            </div>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.hx-fd-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1900;
  background: var(--drawer-scrim);
  display: flex;
  justify-content: flex-end;
}

.hx-fd-panel {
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

.hx-fd-panel.is-fullscreen {
  width: 100vw;
  max-width: 100vw;
  box-shadow: none;
}

.hx-fd-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 17px var(--drawer-gutter);
  border-bottom: 1px solid var(--sep);
  background: var(--bg);
  flex-shrink: 0;
  user-select: none;
}

.hx-fd-head-left {
  min-width: 0;
  flex: 1;
}

.hx-fd-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.hx-fd-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hx-fd-sub {
  margin-top: 3px;
  font-size: 13px;
  color: var(--t3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hx-fd-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.hx-fd-icon-btn {
  height: 32px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--t2);
  font-size: 12px;
  font-weight: 500;
  font-family: var(--font);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: all var(--hx-fast,120ms) ease;
}

.hx-fd-icon-btn:hover {
  background: var(--bg-ctrl);
  border-color: rgba(36, 92, 217, 0.35);
  color: var(--blue);
}

.hx-fd-close-btn {
  width: 32px;
  padding: 0;
  justify-content: center;
}

.hx-fd-close-btn:hover {
  border-color: rgba(220, 38, 38, 0.3);
  color: var(--red);
  background: var(--st-danger-bg);
}

.hx-fd-head:has(+ .hx-fd-nav-row) { border-bottom: 0; padding-bottom: 8px; }
.hx-fd-nav-row {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  padding: 0 var(--drawer-gutter);
  border-bottom: 1px solid var(--sep);
}
.hx-fd-nav {
  display: flex;
  flex: 1;
  gap: clamp(18px, 2vw, 32px);
  overflow-x: auto;
}

.hx-fd-nav button {
  padding: 10px 0;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--t2);
  font: 500 14px var(--font);
  white-space: nowrap;
  cursor: pointer;
  outline-offset: -2px;
}

.hx-fd-nav button[aria-current] { border-color: var(--blue); color: var(--blue); font-weight: 600; }
.hx-fd-nav button:hover { color: var(--blue); }
.hx-fd-nav span {
  margin-left: 3px;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--bg-ctrl);
  font-size: 12px;
}

.hx-fd-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 22px var(--drawer-gutter) 28px;
}

.hx-fd-inner {
  width: 100%;
  margin: 0 auto;
}

.hx-fd-panel.is-fullscreen .hx-fd-inner {
  max-width: 1060px;
}

.hx-fd-alert {
  margin-bottom: 12px;
}

.hx-fd-foot {
  padding: 14px var(--drawer-gutter);
  flex-wrap: wrap;
  border-top: 1px solid var(--sep);
  background: var(--bg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  box-shadow: 0 -4px 12px rgba(15, 23, 42, 0.03);
}

.hx-fd-foot-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: 12.5px;
  color: var(--t2);
}

.hx-fd-hint {
  font-size: 12px;
  color: var(--t3);
}

.hx-fd-foot-right {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.hx-fd-fade-enter-active,
.hx-fd-fade-leave-active {
  transition: opacity var(--hx-fade,180ms) ease;
}
.hx-fd-fade-enter-active .hx-fd-panel,
.hx-fd-fade-leave-active .hx-fd-panel {
  transition: transform var(--hx-slide,220ms) cubic-bezier(0.22, 1, 0.36, 1);
}
.hx-fd-fade-enter-from,
.hx-fd-fade-leave-to {
  opacity: 0;
}
.hx-fd-fade-enter-from .hx-fd-panel,
.hx-fd-fade-leave-to .hx-fd-panel {
  transform: translateX(36px);
}
</style>
