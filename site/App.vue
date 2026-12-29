<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { ArrowRight, ArrowLeft, Moon, Sunny, Search, CopyDocument, Grid, Menu, RefreshRight, Check, ArrowDown, List, Box } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { usePreferences } from '@hx/ui'
import { categories, catalog } from './catalog'
import IconCenter from './IconCenter.vue'
import { categories as iconGroups } from './icons'
import { pages } from './pages'
import Guide from './Guide.vue'
import { version } from '../package.json'

const prefs = usePreferences()
const nav = ['组件库','设计规范','快速开始','开发 Skill','图标中心','页面示例']
const route = ref(location.hash.slice(1))
const pageMode=computed(()=>route.value==='pages' || route.value.startsWith('pages/'))
const selected = computed(() => pageMode.value ? pages.find(p=>p.id===route.value) ?? pages[0] : catalog.find(e => e.id === route.value))
const tab = computed(() => pageMode.value ? 5 : ({ design:1, start:2, skill:3, icons:4 }[route.value] || 0))
const links = ['overview','design','start','skill','icons','pages']
const iconGroup=ref('全部图标'), atlas=ref<InstanceType<typeof IconCenter>>()
const query = ref(''), search = ref<HTMLInputElement>()
const menu = ref(false), compact = ref(false), copied = ref(false)
const groups = ['全部', ...categories]
const group = ref('全部')
const examples = computed(() => catalog.filter(e => (group.value === '全部' || e.group === group.value)
  && (e.title+e.id+e.group).toLowerCase().includes(query.value.trim().toLowerCase())))
const collapsed = ref(new Set<string>())
const reset = ref(0)
function toggle(g:string) {
  if(!collapsed.value.delete(g)) collapsed.value.add(g)
}
function update() {
  route.value = location.hash.slice(1)
  menu.value = copied.value = false
  document.title = (selected.value?.title || (tab.value ? nav[tab.value] : '组件总览')) + ' · HX UI'
  if (selected.value && !pageMode.value) {
    collapsed.value.delete(selected.value.group)
    if (!examples.value.includes(selected.value)) overview()
  }
  window.scrollTo(0,0)
}
function overview() {
  menu.value = false
  query.value = ''
  group.value = '全部'
}
function goFirst() { location.hash = examples.value[0].id }
function find() {
  group.value = '全部'
  if(location.hash !== '#overview') location.hash = 'overview'
}
function keys(e:KeyboardEvent) {
  if((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (atlas.value) { atlas.value.focus();return }
    search.value?.focus()
    search.value?.select()
  }
  if(e.key === 'Escape') menu.value = false
}
function theme() {
  prefs.saveColorMode(document.documentElement.classList.contains('dark') ? 'light' : 'dark')
}
async function copy(text:string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    setTimeout(() => copied.value = false,1600)
  } catch { ElMessage.info('浏览器未授权复制，请手动选取代码。') }
}
onMounted(() => {
  update()
  window.addEventListener('hashchange',update)
  window.addEventListener('keydown',keys)
})
onUnmounted(() => {
  window.removeEventListener('hashchange',update)
  window.removeEventListener('keydown',keys)
})
</script>

<template>
  <header class="mast">
    <button class="icon mobile" aria-label="导航" @click="menu=!menu"><Menu /></button>
    <a class="brand" href="#overview" @click="overview">
      <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
        <path fill="#245bdb" d="M2 8 12 2v25L2 33z"/>
        <path fill="#68acff" d="M2 20 34 3v12L2 33z"/>
        <path fill="#245bdb" d="M24 9 34 3v25l-10 6z"/>
        <path fill="#143fb4" d="m24 9 10-6-10 18z"/>
      </svg>HX UI<span class="version">v{{ version }}</span>
    </a>
    <nav><a v-for="(label,i) in nav" :key="label" :href="'#'+links[i]" :class="{active:i===tab}" @click="i===0 && overview()">{{ label }}</a></nav>
    <label v-if="tab!==4" class="find"><Search/><input type="search" ref="search" v-model="query" aria-label="搜索组件" placeholder="搜索组件" @input="find" @keydown.enter="examples.length && goFirst()" /><kbd>⌘ K</kbd></label>
    <button class="icon" :style="tab===4?{marginLeft:'auto'}:{}" aria-label="切换主题" @click="theme"><Moon class="moon"/><Sunny class="sun"/></button>
  </header>
  <button v-if="menu" class="shade" aria-label="关闭导航" @click="menu=false"/>
  <aside class="rail" :class="{shown:menu}">
    <div class="mobile mobile-links"><a v-for="(label,i) in nav.slice(1)" :key="label" :href="'#'+links[i+1]" @click="menu=false">{{ label }}</a></div>
    <a class="overview" :class="{active:!tab && !selected}" href="#overview" @click="overview"><Grid/>组件总览</a>
    <div v-if="tab===4" class="icon-filters">
      <button v-for="[name,total] in iconGroups" :key="name" :aria-pressed="iconGroup===name" @click="iconGroup=name;menu=false">
        {{ name }} <small>{{ total }}</small>
      </button>
    </div>
    <section v-else-if="pageMode" class="page-links">
      <a v-for="p in pages" :key="p.id" :href="'#'+p.id" :class="{active:selected===p}" @click="menu=false">{{ p.title }}</a>
    </section>
    <section v-else v-for="g in categories" :key="g">
      <button class="category" :aria-expanded="!collapsed.has(g)" @click="toggle(g)">{{ g }}<ArrowDown/></button>
      <template v-if="!collapsed.has(g)">
        <a v-for="item in catalog.filter(x=>x.group===g)" :key="item.id" :href="'#'+item.id"
          :class="{active:selected===item}" @click="menu=false">{{ item.title }}<small>{{ item.id.replace(/^Hx/,'') }}</small></a>
      </template>
    </section>
  </aside>
  <main>
    <IconCenter v-if="tab===4" v-model:group="iconGroup" ref="atlas"/>
    <Guide v-else-if="tab && !pageMode" :page="tab" />
    <template v-else-if="selected">
      <a class="back" href="#overview"><ArrowLeft/>组件总览 <ArrowRight/> {{ selected.group }}</a>
      <h1>{{ selected.title }} <code v-if="!pageMode">{{ selected.id }}</code></h1>
      <p class="lead">{{ selected.note }}</p>
      <a v-if="selected.id==='HxIcon' || selected.id==='HxMenuIcon'" class="browse-icons" href="#icons">浏览全部线性图标 <ArrowRight/></a>
      <section class="sample">
        <header><h2>{{ pageMode ? '页面预览' : '交互示例' }}</h2><button @click="reset++"><RefreshRight/>重置示例</button></header>
        <div :key="selected.id + reset" class="stage" :class="pageMode ? 'page-preview' : [selected.id,'dots']">
          <div class="live"><component :is="selected.component" /></div>
        </div>
      </section>
      <section class="source">
        <header><h2>示例代码</h2><button @click="copy(selected.source)"><component :is="copied?Check:CopyDocument"/>{{ copied?'已复制':'复制代码' }}</button></header>
        <pre><code>{{ selected.source }}</code></pre>
      </section>
    </template>
    <template v-else>
      <h1>组件总览</h1>
      <p class="lead">这里有 {{ catalog.length }} 个示例。点开组件就能试用，也可以直接复制 Vue 代码。</p>
      <div class="filters">
        <div class="picks"><button v-for="g in groups" :key="g" :class="{active:group===g}" @click="group=g">{{ g }}</button></div>
        <div class="layout"><button class="icon" aria-label="网格视图" :aria-pressed="!compact" @click="compact=false"><Grid/></button>
          <button class="icon" aria-label="列表视图" :aria-pressed="compact" @click="compact=true"><List/></button></div>
      </div>
      <div class="gallery" :class="{compact}">
        <a class="tile" v-for="item in examples" :key="item.id" :href="'#'+item.id">
          <div v-if="!compact" class="picture dots" :class="item.id" inert aria-hidden="true">
            <div v-if="['HxGrid','HxEditableTable'].includes(item.id)" class="mini-grid"><i v-for="i in 12" :key="i"/></div>
            <div v-else class="mini"><component :is="item.component"/></div>
          </div>
          <div class="caption"><b>{{ item.title }}</b><span>{{ item.id }}</span><small v-if="compact">{{ item.group }}</small><ArrowRight/></div>
        </a>
      </div>
      <div v-if="!examples.length" class="no-results"><Box/><h2>未找到匹配的组件</h2><button @click="overview">清空筛选</button></div>
    </template>
  </main>
</template>
