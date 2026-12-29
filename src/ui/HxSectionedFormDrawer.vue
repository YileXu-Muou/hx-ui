<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { Setting } from '@element-plus/icons-vue'
import { usePreferences } from '../preferences'
import HxFormDrawer from '../HxFormDrawer.vue'
import HxFormSection from './HxFormSection.vue'
import HxFormLayoutSettings from './HxFormLayoutSettings.vue'
import { initialCollapsed, layoutFor, saveLayout, type FormMode, type FormSection, type LayoutRow } from './formLayout'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  title: string
  layoutKey: string
  mode: FormMode
  sections: FormSection[]
  loading?: boolean
  saving?: boolean
  error?: string
  model?: Record<string,any>
  rules?: FormRules
  beforeReveal?: (field:string)=>void|Promise<void>
}>()
const open = defineModel<boolean>({ required: true })
const drawer = ref<InstanceType<typeof HxFormDrawer>>()
const form = ref<FormInstance>()
const prefs = usePreferences()
const viewKey = computed(() => 'form.' + props.layoutKey)
const saved = computed(() => prefs.getPref(viewKey.value)?.page_filters ?? {})
const rows = computed(() => layoutFor(props.sections, props.mode, saved.value))
const defaults = computed(() => layoutFor(props.sections, props.mode))
const collapsed = ref(new Set<string>())
const settings = ref(false)
const draft = ref<LayoutRow[]>([])
const savingLayout = ref(false)
const saveError = ref('')
const waiting = computed(() => props.loading)

// 只在打开或回填完成时采用默认值，输入或临时收起不触发重置。
watch([open, waiting, viewKey, () => props.mode, () => prefs.account], () => {
  settings.value = false
  if (open.value && !waiting.value) collapsed.value = new Set(initialCollapsed(rows.value))
}, { immediate: true })

function toggle(key: string) {
  if (!collapsed.value.delete(key)) collapsed.value.add(key)
}

function customize() {
  draft.value = rows.value.map(row => ({ ...row }))
  saveError.value = ''
  settings.value = true
}

async function apply() {
  if (savingLayout.value) return
  savingLayout.value = true
  saveError.value = ''
  const layout = saveLayout(props.sections, props.mode, saved.value, draft.value)
  try {
    if (!await prefs.saveFormLayout(viewKey.value, { ...layout })) {
      saveError.value = '布局保存失败，请重试。原设置已保留。'
      return
    }
    if (!settings.value) return
    settings.value = false
    collapsed.value = new Set(initialCollapsed(rows.value))
    if (rows.value.length) await drawer.value?.goToSection(rows.value[0].key)
  } finally {
    savingLayout.value = false
  }
}

// 使用接口返回的字段名定位，多个分组有错时一次全部展开。
async function revealErrors(fields: string[]) {
  if (fields.length) await props.beforeReveal?.(fields[0])
  await nextTick()
  const root: HTMLElement | undefined = form.value?.$el
  if (!root) return
  const targets = fields.map(field => root.querySelector<HTMLElement>('[data-form-field="' + CSS.escape(field) + '"]'))
  for (const target of targets) {
    const key = target?.closest<HTMLElement>('[data-form-section]')?.dataset.formSection
    if (key) collapsed.value.delete(key)
  }
  await nextTick()
  const first = targets.find(target => target != null)
  if (first) {
    first.scrollIntoView({ block: 'center' })
    const selector = 'input:not(:disabled):not([type=hidden]), textarea:not(:disabled), select:enabled, [tabindex="0"], button:enabled'
    const input = first.matches(selector) ? first : first.querySelector<HTMLElement>(selector)
    input?.focus({ preventScroll: true })
  } else {
    root.closest('.hx-fd-body')?.scrollTo(0, 0)
  }
}
type Issues=Record<string,string>
const issues=ref<Issues>({})
let revision=0
function clearErrors() {
  revision++
  issues.value={}
  form.value?.clearValidate()
}
watch(open,clearErrors)
watch(()=>props.model,()=>{
  revision++
  if (Object.keys(issues.value).length) issues.value={}
},{deep:true,flush:'sync'})
async function showErrors(errors:Issues) {
  revision++
  issues.value={...errors}
  await revealErrors(Object.keys(errors))
}
async function validate() {
  if (!form.value || !props.model) return false
  const token=++revision
  issues.value={}
  try {
    const valid=await form.value.validate()
    return valid && token===revision && open.value
  } catch (reason) {
    if (token!==revision || !open.value) return false
    const messages=Object.fromEntries(Object.entries(reason ?? {}).map(([field,items])=>
      [field,Array.isArray(items) ? items.map(item=>item.message).join('，') : String(items)]))
    await showErrors(Object.keys(messages).length ? messages : {'': '校验失败，请重试'})
    return false
  }
}
defineExpose({ revealErrors, validate, showErrors, clearErrors })
</script>

<template>
  <HxFormDrawer ref="drawer" v-model="open" v-bind="$attrs" :title="title" :mode="mode" :sections="rows"
    :loading="waiting" :saving="saving" :layout-open="settings"
    @navigate="collapsed.delete($event)" @dismiss-layout="!savingLayout && (settings = false)">
    <template #section-tools>
      <el-button text :icon="Setting" class="layout-button" aria-label="分栏布局" title="分栏布局"
        :disabled="waiting || saving || savingLayout" @click="customize" />
    </template>
    <template #alerts>
      <el-alert v-if="error" class="hx-fd-alert layout-alert" type="error" show-icon :title="error" :closable="false" />
      <div v-if="Object.keys(issues).length" class="hx-edit-errors" role="alert">
        <button v-for="(message,field) in issues" :key="field" type="button" @click="revealErrors([field])">{{ message }}</button>
      </div>
      <slot name="alerts" />
    </template>
    <el-form ref="form" :model="model" :rules="rules" label-position="top" class="hx-dialog-form" autocomplete="off" @submit.prevent>
      <HxFormSection v-for="row in rows" :key="row.key" :data-form-section="row.key" tabindex="-1"
        :title="row.title || row.label" :icon="row.icon" :cols="1" collapsible :summary="row.summary"
        :collapsed="collapsed.has(row.key)" @toggle="toggle(row.key)">
        <template #extra><slot :name="row.key + '-extra'" /></template>
        <slot :name="row.key" />
      </HxFormSection>
    </el-form>
    <template v-if="$slots.skeleton" #skeleton><slot name="skeleton" /></template>
    <template v-if="$slots['footer-left']" #footer-left><slot name="footer-left" /></template>
    <template v-if="$slots['footer-right']" #footer-right><slot name="footer-right" /></template>
  </HxFormDrawer>
  <HxFormLayoutSettings v-model="settings" v-model:rows="draft" :mode="mode" :defaults="defaults"
    :saving="savingLayout" :error="saveError" @save="apply" />
</template>

<style scoped>
.hx-edit-errors { padding: 10px; margin-bottom: 16px; background: var(--st-danger-bg); border-radius: 8px; }
.layout-button { padding: 6px; font-size: 17px; color: var(--t2); }
.layout-alert { position: sticky; top: 0; z-index: 3; margin-bottom: 12px; }
</style>
