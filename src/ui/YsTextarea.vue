<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, type Ref, type StyleValue } from 'vue'
import { useFormDisabled, useFormItem, type InputInstance } from 'element-plus'
import { FullScreen } from '@element-plus/icons-vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: string | number | null
  compact?: boolean
  expandable?: boolean
  disabled?: boolean
  readonly?: boolean
  maxlength?: number | string
  ariaLabel?: string
  placeholder?: string
}>(), { disabled: undefined, expandable: true })

const emit = defineEmits<{
  'update:modelValue': [value: string]
  input: [value: string]
  change: [value: string]
}>()

const { formItem } = useFormItem()
const fieldLabel = inject<Ref<string> | null>('ys-field-label', null)
const label = computed(() => props.ariaLabel || fieldLabel?.value || formItem?.label || '多行文本')
const disabled = useFormDisabled()
const expanded = ref(false)
const inline = ref<InputInstance>()
const large = ref<InputInstance>()
const bindings = computed(() => ({
  modelValue: props.modelValue ?? '',
  'onUpdate:modelValue': (value: string) => emit('update:modelValue', value),
  onInput: (value: string) => emit('input', value),
  onChange: (value: string) => emit('change', value),
  disabled: disabled.value,
  readonly: props.readonly,
  maxlength: props.maxlength,
  placeholder: props.placeholder,
  ariaLabel: label.value,
}))

// Element Plus 在文本变化时测高。抽屉全屏或视口变窄也会改变折行数。
let observer: ResizeObserver | undefined
onMounted(() => {
  const textarea = inline.value?.textarea
  if (!textarea) return
  let width = textarea.clientWidth
  observer = new ResizeObserver(() => {
    if (!textarea.clientWidth || width === textarea.clientWidth) return
    width = textarea.clientWidth
    inline.value?.resizeTextarea()
  })
  observer.observe(textarea)
})
onBeforeUnmount(() => observer?.disconnect())

function transferSelection(from?: InputInstance, to?: InputInstance) {
  const source = from?.textarea
  const target = to?.textarea
  if (!source || !target || target.disabled) return
  target.focus({ preventScroll: true })
  target.setSelectionRange(source.selectionStart, source.selectionEnd, source.selectionDirection)
}

defineExpose({ focus: () => inline.value?.focus() })
</script>

<template>
  <div class="ys-textarea" :style="$attrs.style as StyleValue" :class="[$attrs.class, { 'is-compact': compact, 'is-disabled': disabled }]">
    <div v-if="expandable && !disabled" class="ys-ta-tools">
      <button type="button" class="ys-ta-expand" aria-haspopup="dialog" :aria-label="'展开' + label"
        @click="expanded = true">
        <el-icon><FullScreen /></el-icon><span v-if="!compact">展开</span>
      </button>
    </div>
    <el-input ref="inline" v-bind="{ ...$attrs, class: undefined, style: undefined, ...bindings }" type="textarea" resize="none"
      :autosize="{ minRows: compact ? 1 : 3, maxRows: 8 }" />
    <div v-if="maxlength && !disabled && !readonly" class="ys-ta-count">
      {{ String(modelValue ?? '').length }} / {{ maxlength }}
    </div>
    <el-dialog v-if="expandable" v-model="expanded" destroy-on-close append-to-body align-center
      class="ys-ta-dialog" :show-close="false" width="min(760px, 94vw)" :title="label" :close-on-click-modal="false"
      @opened="transferSelection(inline, large)" @closed="transferSelection(large, inline)">
      <el-input ref="large" v-bind="bindings" type="textarea" resize="none" :validate-event="false" />
      <template #footer>
        <span v-if="maxlength" class="ys-ta-count">{{ String(modelValue ?? '').length }} / {{ maxlength }}</span>
        <el-button type="primary" @click="expanded = false">收起</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style>
.ys-textarea {
  position: relative;
  width: 100%;
  min-width: 0;
  line-height: 1.5;
  --ta-line: 24px;
}
.ys-textarea .el-textarea__inner, .ys-ta-dialog .el-textarea__inner {
  padding: 12px 15px;
  font: 14px/var(--ta-line, 29px) var(--font);
  color: var(--t1);
  background: transparent;
  box-shadow: none;
  border-radius: inherit;
  caret-color: var(--blue);
}
.ys-textarea .el-textarea, .ys-ta-dialog .el-textarea {
  display: block;
  background: var(--bg-ctrl);
  border-radius: 10px;
  transition: background-color .15s, box-shadow .15s;
}
.ys-textarea .el-textarea__inner:is(:hover,:focus), .ys-ta-dialog .el-textarea__inner:is(:hover,:focus) {
  box-shadow: none;
  outline: none;
}
.ys-textarea:not(.is-disabled) .el-textarea:hover { box-shadow: inset 0 0 0 1px var(--sep-s); }
.ys-textarea:not(.is-disabled) .el-textarea:focus-within, .ys-ta-dialog .el-textarea:focus-within {
  background-color: var(--bg);
  box-shadow: inset 0 0 0 1px var(--blue), 0 0 0 3px var(--blue-ring);
}
.ys-ta-tools, .ys-ta-expand { display: flex; align-items: center; }
.ys-ta-tools { justify-content: flex-end; margin-bottom: 4px; }
.ys-ta-expand {
  gap: 5px;
  padding: 4px 6px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--t3);
  font: 12px/16px var(--font);
  cursor: pointer;
}
.ys-ta-expand .el-icon { font-size: 14px; }
.ys-ta-expand:is(:hover,:focus-visible) { color: var(--blue); background: var(--blue-soft); }
.ys-ta-expand:focus-visible { outline: 2px solid var(--blue); }
.ys-ta-count { text-align: right; font: 12px/18px var(--font); color: var(--t3); font-variant-numeric: tabular-nums; margin-top: 3px; }
/* 与两种表单的现有标题共用一行，保留原标签、必填标记与校验定位。 */
.ys-field:has(> .ys-textarea > .ys-ta-tools) > .ys-field-label,
.el-form-item:has(> .el-form-item__content > .ys-textarea > .ys-ta-tools) > .el-form-item__label {
  padding-right: 65px;
  min-height: 20px;
}
.ys-field > .ys-textarea > .ys-ta-tools,
.el-form--label-top .el-form-item__content > .ys-textarea > .ys-ta-tools {
  position: absolute;
  inset: -29px 0 auto;
  margin: 0;
  pointer-events: none;
}
.ys-ta-tools button { pointer-events: auto; }
.el-form-item.is-error .ys-textarea .el-textarea {
  box-shadow: inset 0 0 0 1px var(--red);
}
.ys-textarea.is-compact .el-textarea__inner { padding: 7px 36px 7px 10px; }
.ys-textarea.is-compact .ys-ta-tools { position: absolute; right: 4px; top: 7px; z-index: 1; }
.ys-ta-dialog .el-textarea__inner { height: 55vh; height: 55dvh; font-size: 16px; }
.ys-ta-dialog .el-dialog__footer { display: flex; align-items: center; justify-content: flex-end; gap: 18px; }
@media (max-width: 600px) {
  .ys-textarea .el-textarea__inner { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .ys-textarea .el-textarea, .ys-ta-dialog .el-textarea { transition: none; }
}
</style>
