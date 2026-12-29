<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { useLoadPhase } from './loadPhase'

const props = withDefaults(defineProps<{
  label?: string
  dots?: boolean
  loading?: boolean
  mode?: 'inline'|'overlay'|'page'|'bar'
  delay?: number
  slowAfter?: number
  slowLabel?: string
}>(), { loading:true, mode:'inline', slowAfter:5000 })
const slots=useSlots()
const phase=useLoadPhase(()=>props.loading,()=>props.delay ?? (props.mode==='inline' ? 0 : 120),()=>props.slowAfter)
const visible=computed(()=>phase.value!=='idle' && phase.value!=='waiting')
const skeleton=computed(()=>slots.skeleton && phase.value==='extended')
const text=computed(()=>phase.value==='slow' ? props.slowLabel || (props.label || '加载中')+'，请稍候…' : props.label || '加载中')
</script>
<template>
  <component :is="mode==='inline' && !$slots.default && !$slots.skeleton?'span':'div'" class="hx-loading" :class="'hx-loading-'+mode" :data-phase="phase">
    <div v-if="$slots.default" class="hx-loading-content" :aria-busy="loading" :inert="loading && mode==='overlay'">
      <slot />
    </div>
    <div v-if="mode==='bar' && visible" class="hx-top-progress" aria-hidden="true" />
    <div v-if="skeleton" class="hx-loading-placeholder"><slot name="skeleton" /></div>
    <span v-if="visible" role="status" class="hx-busy"
      :class="{'hx-sr-only':(mode==='bar' || skeleton) && phase!=='slow'}">
      <span v-if="dots" class="hx-dots" aria-hidden="true"><i/><i/><i/></span>
      <span v-else class="hx-spinner" aria-hidden="true"/>
      {{ text }}
    </span>
  </component>
</template>
