<script setup lang="ts">
import { ref } from 'vue'
import { allowedOps, createFilterPredicate, operators, type HxFilter, type HxOperator, type HxSearchField } from './query'
import QueryValue from './QueryValue.vue'

const props = defineProps<{fields:HxSearchField[]}>()
const model = defineModel<HxFilter>({required:true})
const emit = defineEmits<{ apply:[filter:HxFilter] }>()
const open = ref(false), error = ref('')
const draft = ref<HxFilter>({logic:'and',rules:[]})
const field = (key:string) => props.fields.find(f=>f.key===key)
function resetRule(index:number, key:string, op:HxOperator='eq') {
  draft.value.rules[index] = { field:key, op }
  error.value = ''
}
function add() {
  if (props.fields.length) resetRule(draft.value.rules.length, props.fields[0].key)
}
function edit() {
  draft.value = { logic:model.value.logic, rules:model.value.rules.map(rule=>({...rule})) }
  error.value = ''
  if (!draft.value.rules.length) add()
  open.value = true
}
function apply() {
  try { createFilterPredicate(draft.value, props.fields) }
  catch (e) { error.value = (e as Error).message; return }
  model.value = draft.value
  emit('apply', draft.value)
  open.value = false
}
</script>
<template>
  <div class="hx-advanced">
    <el-button @click="edit">高级筛选{{ model.rules.length ? ' (' + model.rules.length + ')' : '' }}</el-button>
    <el-dialog v-model="open" append-to-body title="高级筛选" width="min(780px, 94vw)" destroy-on-close>
      <el-radio-group v-model="draft.logic" aria-label="匹配方式">
        <el-radio-button value="and">满足全部条件</el-radio-button>
        <el-radio-button value="or">满足任一条件</el-radio-button>
      </el-radio-group>
      <div v-for="(rule,i) in draft.rules" :key="i" class="hx-filter-rule">
        <el-select :model-value="rule.field" aria-label="筛选字段" @change="resetRule(i,$event)">
          <el-option v-for="f in fields" :key="f.key" :label="f.label" :value="f.key" />
        </el-select>
        <el-select :model-value="rule.op" aria-label="比较方式" @change="resetRule(i,rule.field,$event)">
          <el-option v-for="op in allowedOps(field(rule.field)?.type)" :key="op" :label="operators[op]" :value="op" />
        </el-select>
        <div class="hx-filter-values">
          <template v-if="field(rule.field) && rule.op !== 'empty' && rule.op !== 'notEmpty'">
            <QueryValue v-model="rule.value" :field="field(rule.field)!" :label="rule.op === 'between' ? '起始值' : '条件值'" />
            <template v-if="rule.op === 'between'">
              至 <QueryValue v-model="rule.end" :field="field(rule.field)!" label="结束值" />
            </template>
          </template>
        </div>
        <el-button link type="danger" :aria-label="'移除条件 ' + (i+1)" @click="draft.rules.splice(i,1);error=''">移除</el-button>
      </div>
      <p><el-button link type="primary" :disabled="!fields.length" @click="add">＋ 添加条件</el-button></p>
      <el-alert v-if="error" type="error" :title="error" :closable="false" />
      <template #footer>
        <el-button @click="draft.rules=[];error=''">清空</el-button>
        <el-button @click="open=false">取消</el-button>
        <el-button type="primary" @click="apply">应用筛选</el-button>
      </template>
    </el-dialog>
  </div>
</template>
