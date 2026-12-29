<script setup lang="ts">
import { computed } from 'vue'
const props=withDefaults(defineProps<{
  percentage?: number | null
  type?: 'line'|'circle'
  status?: 'active'|'success'|'warning'|'error'
  label?: string
  steps?: string[]
  step?: number
  cancelable?: boolean
  retryable?: boolean
}>(),{type:'line',status:'active',step:1})
defineEmits<{cancel:[];retry:[]}>()
const amount=computed(()=>typeof props.percentage==='number' && Number.isFinite(props.percentage)
  ? Math.max(0,Math.min(props.percentage,100)) : props.status==='success' ? 100 : undefined)
const stepNumber=computed(()=>Math.max(1,Math.min(Math.floor(props.step)||1,props.steps?.length || 1)))
const title=computed(()=>props.label || props.steps?.[stepNumber.value-1] ||
  ({active:'处理中',success:'已完成',warning:'请检查',error:'处理失败'})[props.status])
const unknown=computed(()=>amount.value===undefined)
</script>
<template>
  <div class="hx-progress" :class="['hx-progress-'+type,'is-'+status,{'is-unknown':unknown}]">
    <div class="hx-progress-head">
      <span>{{ title }}</span>
      <strong v-if="type==='line' && !unknown">{{ amount }}%</strong>
    </div>
    <div class="hx-progress-rail" role="progressbar" :aria-label="title" :aria-valuenow="amount"
      :aria-valuetext="unknown ? title : undefined" aria-valuemin="0" aria-valuemax="100">
      <template v-if="type==='circle'">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="45" fill="none" stroke="var(--sep)" stroke-width="7" />
          <circle class="hx-progress-arc" cx="50" cy="50" r="45" fill="none" stroke="currentColor"
            stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="100"
            :stroke-dashoffset="unknown ? 73 : 100-amount!" transform="rotate(-90 50 50)" />
        </svg>
        <strong v-if="!unknown">{{ amount }}%</strong>
      </template>
      <div v-else class="hx-progress-value" :style="{width:unknown?'32%':amount+'%'}" />
    </div>
    <ol v-if="steps?.length" class="hx-progress-steps">
      <li v-for="(name,i) in steps" :key="i" :aria-current="i+1===stepNumber?'step':undefined"
        :class="{done:i+1<stepNumber || status==='success'}">{{ name }}</li>
    </ol>
    <el-button v-if="cancelable && status==='active'" link @click="$emit('cancel')">取消</el-button>
    <el-button v-if="retryable && status==='error'" link type="primary" @click="$emit('retry')">重试</el-button>
  </div>
</template>
