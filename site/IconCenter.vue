<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { HxIcon,HxEmpty,iconCatalog,type HxIconName } from '@hx/ui'
import { groups,categories,matches } from './icons'

const group=defineModel<string>('group',{required:true})
const query=ref(''), size=ref(24), stroke=ref(1.75)
const selected=ref<HxIconName>('search'), status=ref('')
const search=ref<HTMLInputElement>(), output=ref<HTMLInputElement>()
const blocks=computed(()=>[...groups].flatMap(([label,items])=>{
  if (group.value!=='全部图标' && group.value!==label) return []
  const icons=items.filter(name=>matches(name,query.value))
  return icons.length ? [{label,icons}] : []
}))
const count=computed(()=>blocks.value.reduce((sum,b)=>sum+b.icons.length,0))
const code=computed(()=>'<HxIcon name="'+selected.value+'" :size="'+size.value+'" :stroke-width="'+stroke.value+'" />')
defineExpose({focus:()=>{search.value?.focus(); search.value?.select()}})
watch(group,()=>{
  query.value=''
  selected.value=groups.get(group.value)?.[0] ?? 'search'
  status.value=''
  window.scrollTo(0,0)
})
watch(query,()=>window.scrollTo(0,0))
watch(code,()=>{status.value=''}, {flush:'sync'})
let attempt=0
async function copy(name:HxIconName) {
  selected.value=name
  const value=code.value, id=++attempt
  try {
    await navigator.clipboard.writeText(value)
    if (id===attempt && code.value===value) status.value='已复制'
  } catch {
    if (id!==attempt || code.value!==value) return
    status.value='请手动复制'
    output.value?.focus()
    output.value?.select()
  }
}
function reset() {group.value='全部图标';query.value='';search.value?.focus()}
</script>
<template>
  <article class="atlas">
    <div class="atlas-title">
      <h1>图标中心</h1>
      <a href="#HxIcon">查看组件用法 <HxIcon name="arrow-right" :size="16" /></a>
    </div>
    <p class="lead">按名称或用途查找图标，点击图标复制当前尺寸和线宽的 Vue 代码。</p>
    <div class="workbench">
      <div class="settings">
        <label class="atlas-search">
          <HxIcon name="search" :size="18" />
          <input type="search" v-model="query" ref="search" placeholder="搜索图标" aria-label="搜索图标" />
          <kbd v-if="!query">⌘ K</kbd>
        </label>
        <select class="atlas-group" aria-label="图标分类" v-model="group">
          <option v-for="[name,num] in categories" :key="name" :value="name">{{ name }} ({{ num }})</option>
        </select>
        <label>尺寸 <input type="range" aria-label="图标尺寸" min="14" max="40" v-model.number="size"><b>{{ size }} px</b></label>
        <label>线宽 <input type="range" aria-label="图标线宽" min="1" max="3" step=".25" v-model.number="stroke"><b>{{ stroke.toFixed(2) }}</b></label>
      </div>
      <div class="snippet">
        <div class="proof"><HxIcon :name="selected" :size="size" :stroke-width="stroke" /></div>
        <input ref="output" aria-label="图标代码" :value="code" readonly @focus="output?.select()" />
        <button @click="copy(selected)">
          <HxIcon :name="status==='已复制'?'check':'copy'" :size="16" />
          <span aria-live="polite">{{ status || '复制代码' }}</span>
        </button>
      </div>
    </div>
    <div v-if="count" class="catalog-head">{{ group }} · {{ count }} 个</div>
    <section v-for="block in blocks" :key="block.label" class="icon-block">
      <h2>{{ block.label }} <small>{{ block.icons.length }}</small></h2>
      <div class="icon-matrix">
        <button v-for="name in block.icons" :key="name" :data-name="name" :title="'复制 '+name"
          :aria-label="'复制 '+iconCatalog[name].label+' '+name" :aria-pressed="selected===name" @click="copy(name)">
          <HxIcon :name="name" :size="size" :stroke-width="stroke"/>
          <span>{{ iconCatalog[name].label }}</span>
          <code>{{ name }}</code>
        </button>
      </div>
    </section>
    <HxEmpty v-if="!count" variant="search" description="没有匹配的图标" action="查看全部图标" @action="reset" />
    <p class="credit">图形来自 Lucide。已有菜单可以继续使用 <a href="#HxMenuIcon">16 个原版菜单图标</a>。</p>
  </article>
</template>

<style scoped>
.atlas-title,.settings,.settings label,.snippet,.snippet button {display:flex;align-items:center;gap:10px}
.atlas-title {justify-content:space-between}
.atlas-title a,.credit a {color:var(--blue);font-weight:500}
.workbench {position:sticky;top:var(--bar);z-index:12;background:var(--bg);padding:14px 0 16px;border-bottom:1px solid var(--sep)}
.lead {margin-bottom:6px}
.settings {gap:24px;color:var(--t2);font-size:13px}
.settings label {white-space:nowrap}
.settings b {font-weight:550;font-variant-numeric:tabular-nums;min-width:36px}
.settings input[type=range] {width:clamp(64px,7vw,122px);margin:0;accent-color:var(--blue);cursor:pointer}
.atlas-search {flex:1;min-width:0;border:1px solid var(--sep-s);border-radius:8px;padding:0 12px;height:40px;background:var(--bg)}
.atlas-search:focus-within {border-color:var(--blue);box-shadow:0 0 0 3px var(--blue-ring)}
.atlas-search input,.snippet input {flex:1;min-width:0;background:transparent;outline:none;border:0;color:var(--t1)}
.atlas-group {display:none}
.snippet {margin-top:14px;border-radius:9px;background:var(--bg-ctrl);padding:0 16px 0 0;overflow:hidden}
.proof {width:68px;height:62px;display:grid;place-items:center;color:var(--blue);border-right:1px solid var(--sep);background-color:var(--blue-soft);background-image:radial-gradient(var(--blue-border) .85px,transparent .9px);background-size:8px 8px}
.snippet input {font:13px ui-monospace,Menlo,monospace}
.snippet button {background:none;border:none;padding:6px;color:var(--blue);font-size:13px}
.catalog-head {color:var(--t3);font-size:13px;margin-top:18px}
.icon-block h2 {margin:18px 0 10px;font-size:17px;letter-spacing:.1px}
.icon-block h2 small {color:var(--t3);font-weight:400;font-size:13px;margin-left:5px}
.icon-block+.icon-block {margin-top:34px}
.icon-matrix {display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:1px;background:var(--bg);border:1px solid var(--sep);border-radius:10px;overflow:hidden}
.icon-matrix button {display:grid;grid-template-rows:48px 20px minmax(18px,auto);justify-items:center;align-items:center;min-width:0;background:var(--bg);border:0;padding:10px 4px 12px;box-shadow:0 0 0 1px var(--sep);transition:background-color var(--hx-fast),color var(--hx-fast)}
.icon-matrix button:hover,.icon-matrix button[aria-pressed=true] {color:var(--blue);background:var(--blue-soft)}
.icon-matrix button:focus-visible {outline-offset:-3px}
.icon-matrix span {font-size:13px}
.icon-matrix code {max-width:100%;white-space:normal;overflow-wrap:anywhere;color:var(--t3);font:11px ui-monospace,Menlo,monospace}
.credit {margin-top:28px;color:var(--t3);font-size:13px}
@media(max-width:1120px) {
  .settings {display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .settings .atlas-search {grid-column:1/-1}
  .settings input[type=range] {flex:1;min-width:0}
}
@media(max-width:960px) {
  .settings .atlas-search {grid-column:auto}
  .atlas-group {display:block;font:inherit;width:100%;min-width:0;color:inherit;border:1px solid var(--sep-s);border-radius:8px;height:40px;padding:0 8px;background:var(--bg)}
}
@media(max-width:680px) {
  .settings label {gap:5px}
  .settings .atlas-search {padding:0 7px}
  .settings b {font-size:12px;min-width:30px}
  .proof {width:50px;height:52px}
  .snippet {gap:5px;padding-right:4px}
  .snippet input {font-size:12px}
  .icon-matrix {grid-template-columns:repeat(3,minmax(0,1fr))}
  .snippet button {gap:4px;white-space:nowrap}
}
</style>
