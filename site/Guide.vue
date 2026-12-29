<script setup lang="ts">
import { YsDisplayPreferences, YsStatusTag, YsButton } from '@hx/ui'
import skill from '../skills/hx-ui/SKILL.md?raw'
defineProps<{ page:number }>()
const palette = [['主操作','blue'],['正文','t1'],['辅助文字','t2'],['分隔线','sep'],['工作区','canvas'],['表面','bg']]
const install = `npm install vue@^3.5.13 element-plus@^2.14.0 @element-plus/icons-vue@^2.3.1
npm install ./hx-ui-0.1.0.tgz`
const start = `import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@hx/ui/style.css'
import App from './App.vue'

document.documentElement.classList.add('hx-ui')
createApp(App).use(ElementPlus, { locale: zhCn }).mount('#app')`
</script>
<template>
  <article v-if="page===1" class="guide">
    <h1>设计规范</h1>
    <p class="lead">主题色、文字和状态使用同一组 CSS 变量。切换配色可对照明暗效果。</p>
    <YsDisplayPreferences/>
    <h2>界面配色</h2>
    <div class="palette"><div v-for="[name,key] in palette" :key="key">
      <div :style="{background:'var(--'+key+')'}"></div>{{ name }} <code>--{{ key }}</code>
    </div></div>
    <h2>操作层级</h2>
    <p>页头保留一个主操作，次要操作收入下拉菜单。刷新和列设置放在表格右上角，勾选后原位显示批量操作。详情底部左侧放危险操作，右侧放编辑和流转操作。</p>
    <div inert><YsButton type="primary">保存</YsButton><YsButton>取消</YsButton><YsButton type="danger" plain>删除</YsButton></div>
    <h2>业务状态</h2>
    <div class="tags"><YsStatusTag tone="muted">草稿</YsStatusTag><YsStatusTag tone="warn">待审批</YsStatusTag><YsStatusTag tone="info">进行中</YsStatusTag><YsStatusTag tone="ok">已完成</YsStatusTag><YsStatusTag tone="danger">已驳回</YsStatusTag></div>
    <h2>信息密度</h2><p>常规表单控件高 38px，标签 13px，输入值 14px。表格行高有 32、38、44px 三档。金额右对齐并保留零值。主列表自适应可用高度。</p>
    <h2>保存与加载</h2><p>首屏使用骨架，刷新保留已有行。保存时阻止重复提交，失败时用中文说明字段、行号和原因。成功后静默更新明细与汇总，保留页签、滚动位置、筛选和未提交内容。</p>
  </article>
  <article v-else-if="page===2" class="guide">
    <h1>快速开始</h1>
    <p class="lead">使用 Vue 3 和 Element Plus 的项目可直接安装本地构建包。</p>
    <h2>安装依赖</h2><pre>{{ install }}</pre>
    <h2>应用入口</h2><p>只在计划启用 HX 主题的应用中添加 hx-ui 类。暗色模式再添加 dark，弹窗与页面共享配色。</p><pre>{{ start }}</pre>
    <h2>使用组件</h2><p>打开任意组件复制完整的 Vue 单文件示例。例如 <a href="#YsSelect">选择器</a>、<a href="#YsFormDrawer">表单抽屉</a>。</p>
    <h2>高级表格</h2><p>另装项目提供的 yb-grid 1.2.0，在 HX 样式前加载其 CSS。参考 <a href="#ServerYbGrid">高级表格示例</a>。</p>
    <pre>npm install ./yb-grid-1.2.0.tgz</pre>
    <pre>import 'yb-grid/style.css'
import { ServerYbGrid } from '@hx/ui/grid'</pre>
  </article>
  <article v-else class="guide">
    <h1>开发 Skill</h1>
    <p class="lead">在已安装此 Skill 的 Codex 会话中输入下方请求即可调用。</p>
    <pre>使用 $hx-ui 开发采购订单列表，支持搜索、批量操作和详情抽屉。</pre>
    <h2>协作规范</h2>
    <div class="skill-text">{{ skill.split('---').slice(2).join('---').trim().replace(/^#+ /gm,'').replaceAll('`','') }}</div>
  </article>
</template>
