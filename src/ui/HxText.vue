<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useCopy } from './useCopy'
const props=withDefaults(defineProps<{
  value?:string|number|bigint|null
  placeholder?:string
  lines?:number
  expandable?:boolean
  copyable?:boolean
  monospace?:boolean
  mask?:(value:string)=>string
}>(),{placeholder:'—',lines:1})
const {copy,copying}=useCopy()
const blank=computed(()=>props.value==null || props.value==='')
const text=computed(()=>blank.value ? props.placeholder : props.mask?.(String(props.value)) ?? String(props.value))
const content=ref<HTMLElement>()
const expanded=ref(false), overflow=ref(false)
function measure() {
  const el=content.value
  if (el && !expanded.value) overflow.value=el.scrollWidth>el.clientWidth || el.scrollHeight>el.clientHeight
}
let observer:ResizeObserver|undefined
onMounted(()=>{
  measure()
  if (typeof ResizeObserver!=='undefined') {
    observer=new ResizeObserver(measure)
    observer.observe(content.value!)
  }
})
onBeforeUnmount(()=>observer?.disconnect())
watch([text,()=>props.lines],()=>{ expanded.value=false })
watch([text,expanded,()=>props.lines],measure,{flush:'post'})
</script>
<template>
  <span class="hx-text" :class="{'is-mono':monospace}">
    <el-tooltip :disabled="!overflow || expanded || blank" :content="text" placement="top" :show-after="300"
      :popper-style="{maxWidth:'min(420px,85vw)',overflowWrap:'anywhere'}">
      <span ref="content" class="hx-text-value" :tabindex="overflow ? 0 : undefined"
        :style="expanded ? {} : {WebkitLineClamp:Math.max(1,lines)}">{{ text }}</span>
    </el-tooltip>
    <el-button v-if="expandable && overflow" link type="primary" :aria-expanded="expanded" @click="expanded=!expanded">{{ expanded?'收起':'展开' }}</el-button>
    <el-button v-if="copyable && !blank && text" link :disabled="copying" @click="copy(text)">复制</el-button>
  </span>
</template>
<style scoped>
.hx-text {display:inline-flex;align-items:baseline;gap:6px;max-width:100%;min-width:0;vertical-align:bottom}
.hx-text-value {display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;min-width:0}
.is-mono .hx-text-value {font-family:ui-monospace,monospace;font-variant-numeric:tabular-nums}
.hx-text .el-button {margin:0;flex:none}
</style>
