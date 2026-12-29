<script setup lang="ts">
import { computed, ref } from 'vue'
import type { HxSearchField, HxValue } from './query'
import QueryValue from './QueryValue.vue'

type Values = Record<string, HxValue | undefined>
const model = defineModel<Values>({required:true})
const props = withDefaults(defineProps<{
  fields: HxSearchField[]
  defaults?: Values
  quick?: {label:string; values:Values}[]
  visibleCount?: number
  loading?: boolean
}>(), { visibleCount: 3 })
const emit = defineEmits<{ search: [values:Values]; reset: [values:Values] }>()
const expanded = ref(false)
const limit = computed(() => Math.max(1, props.visibleCount))
function change(key:string, value?:HxValue) {
  model.value = { ...model.value, [key]:value }
}
function submit(values:Values = model.value) {
  if (!props.loading) emit('search', {...values})
}
function replace(values:Values, reset = false) {
  if (props.loading) return
  model.value = {...props.defaults, ...values}
  if (reset) emit('reset', {...props.defaults})
  submit({...props.defaults, ...values})
}
</script>

<template>
  <section class="hx-search" aria-label="查询条件">
    <div v-if="quick?.length" class="hx-control-line">
      <el-button v-for="entry in quick" :key="entry.label" size="small" round :disabled="loading"
        @click="replace(entry.values)">{{ entry.label }}</el-button>
    </div>
    <div class="hx-search-fields">
      <div v-for="(field,i) in fields" v-show="expanded || i < limit" :key="field.key" class="hx-search-field">
        <span>{{ field.label }}</span>
        <slot :name="field.key" :value="model[field.key]" :update="(v:HxValue) => change(field.key,v)">
          <QueryValue :field="field" :model-value="model[field.key]" @update:model-value="change(field.key,$event)"
            @keydown.enter="(e:KeyboardEvent) => { if (!e.isComposing && (!field.type || field.type === 'text')) { e.preventDefault(); submit() } }" />
        </slot>
      </div>
    </div>
    <div class="hx-control-line">
      <el-button type="primary" :loading="loading" @click="submit()">查询</el-button>
      <el-button :disabled="loading" @click="replace({},true)">重置</el-button>
      <el-button v-if="fields.length > limit" link type="primary" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '收起条件' : '更多条件' }}
      </el-button>
      <slot name="actions" />
    </div>
  </section>
</template>
