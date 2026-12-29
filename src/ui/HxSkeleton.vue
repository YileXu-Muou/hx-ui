<script setup lang="ts">
import { computed } from 'vue'

const props=withDefaults(defineProps<{
  variant?: 'text'|'card'|'table'|'form'|'avatar'|'image'
  rows?: number
  columns?: number
  widths?: string[]
  loading?: boolean
  animated?: boolean
  label?: string
}>(),{variant:'text',rows:3,loading:true,animated:true,label:'正在加载内容'})
const clamp=(n:number,max:number)=>Math.max(1,Math.min(Math.floor(n)||1,max))
const count=computed(()=>clamp(props.rows,100))
const cols=computed(()=>clamp(props.columns ?? (props.variant==='form'?2:4),24))
const template=computed(()=>props.widths?.length ? props.widths.slice(0,100) : Array<string>(cols.value).fill('minmax(0,1fr)'))
</script>
<template>
  <div v-if="loading" class="hx-skeleton" :class="['hx-skeleton-'+variant,{'is-static':!animated}]"
    role="status" aria-busy="true" :aria-label="label">
    <slot name="template">
      <span v-if="variant==='avatar' || variant==='image'" class="hx-skel" />
      <template v-else-if="variant==='table' || variant==='form'">
        <div v-for="i in count" :key="i" class="hx-skeleton-line" :style="{gridTemplateColumns:template.join(' ')}">
          <div v-for="(_,j) in template" :key="j">
            <span v-if="variant==='form'" class="hx-skel hx-skeleton-label"/>
            <span class="hx-skel" :style="variant==='table'?{width:55+(i*13+j*7)%40+'%'}:undefined"/>
          </div>
        </div>
      </template>
      <template v-else>
        <div v-if="variant==='card'" class="hx-skeleton-title"><span class="hx-skel"/><span class="hx-skel"/></div>
        <span v-for="i in count" :key="i" class="hx-skel" :style="{width:widths?.[i-1] || (i===count ? '62%' : '100%')}"/>
      </template>
    </slot>
  </div>
  <slot v-else />
</template>
