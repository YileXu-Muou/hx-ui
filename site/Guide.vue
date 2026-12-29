<script setup lang="ts">
import { HxDisplayPreferences, HxStatusTag, HxButton } from '@hx/ui'
import skill from '../skills/hx-ui/SKILL.md?raw'
defineProps<{ page:number }>()
const palette = [['主操作','blue'],['正文','t1'],['辅助文字','t2'],['分隔线','sep'],['工作区','canvas'],['表面','bg']]
const install = 'npm install "github:YileXu-Muou/hx-ui#main"'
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
    <HxDisplayPreferences/>
    <h2>界面配色</h2>
    <div class="palette"><div v-for="[name,key] in palette" :key="key">
      <div :style="{background:'var(--'+key+')'}"></div>{{ name }} <code>--{{ key }}</code>
    </div></div>
    <h2>动效</h2><p>默认跟随系统。选择「减少」可以停止旋转和滑动，选择「关闭」可停用 HX 动效。应用通过 html 的 data-hx-motion 属性同步偏好。</p>
    <h2>操作层级</h2>
    <p>页头保留一个主操作，次要操作收入下拉菜单。刷新和列设置放在表格右上角，勾选后原位显示批量操作。详情底部左侧放危险操作，右侧放编辑和流转操作。</p>
    <div inert><HxButton type="primary">保存</HxButton><HxButton>取消</HxButton><HxButton type="danger" plain>删除</HxButton></div>
    <h2>业务状态</h2>
    <div class="tags"><HxStatusTag tone="muted">草稿</HxStatusTag><HxStatusTag tone="warn">待审批</HxStatusTag><HxStatusTag tone="info">进行中</HxStatusTag><HxStatusTag tone="ok">已完成</HxStatusTag><HxStatusTag tone="danger">已驳回</HxStatusTag></div>
    <h2>信息密度</h2><p>常规表单控件高 38px，标签 13px，输入值 14px。表格行高有 32、38、44px 三档。金额右对齐并保留零值。主列表自适应可用高度。</p>
    <h2>保存与加载</h2><p>首屏使用骨架，刷新保留已有行。保存时阻止重复提交，失败时用中文说明字段、行号和原因。成功后静默更新明细与汇总，保留页签、滚动位置、筛选和未提交内容。</p>
  </article>
  <article v-else-if="page===2" class="guide">
    <h1>快速开始</h1>
    <p class="lead">在 Vue 3 和 Element Plus 项目中，可以直接从 GitHub 公开仓库安装 HX UI，无需登录或配置 SSH 密钥。</p>
    <h2>首次安装</h2><p>在项目根目录执行，npm 会自动构建组件库。</p><pre>{{ install }}</pre>
    <h2>同步更新</h2><p>需要跟进 main 分支时运行以下命令。验证后提交 package-lock.json，其他成员和 CI 使用 npm ci 安装相同版本。</p><pre>npm update @hx/ui</pre>
    <h2>应用入口</h2><p>只在计划启用 HX 主题的应用中添加 hx-ui 类。暗色模式再添加 dark，弹窗与页面共享配色。</p><pre>{{ start }}</pre>
    <h2>使用组件</h2><p>打开任意组件复制完整的 Vue 单文件示例。例如 <a href="#HxSelect">选择器</a>、<a href="#HxFormDrawer">表单抽屉</a>。</p>
    <h2>完整页面</h2><p>在<a href="#pages">页面示例</a>中复制可运行的 Vue 页面。标准列表演示命名视图和跨页选择，分组表单演示异步校验。接入项目时替换本地数据和请求函数。</p>
    <h2>图标与反馈</h2>
    <p>在<a href="#icons">图标中心</a>调好尺寸和线宽后点击复制。按名称使用 <a href="#HxIcon">HxIcon</a>，也可以直接导入单个图标。</p>
    <pre>import { HxIcon } from '@hx/ui'
import { Search } from '@hx/ui/icons'</pre>
    <p>首次进入页面用<a href="#HxSkeleton">骨架屏</a>，刷新时保留内容并显示<a href="#HxLoading">加载提示</a>。已知处理量才显示<a href="#HxProgress">百分比</a>。批量操作前可以要求<a href="#HxConfirm">输入确认文字</a>，完成后用<a href="#HxMessage">消息提示</a>告知结果。区分<a href="#HxEmpty">没有结果</a>与<a href="#HxLoadError">请求失败</a>。</p>
    <h2>查询与选择</h2>
    <p>用<a href="#HxSearchBar">查询栏</a>放常用条件，在<a href="#HxAdvancedFilter">高级筛选</a>里组合规则。已知名称可用<a href="#HxRemoteSelect">远程选择</a>，需要对照多列时可用<a href="#HxLookup">弹窗选取</a>。层级数据可放在<a href="#HxTreeSelect">树形选择器</a>或<a href="#HxTreePanel">分类侧栏</a>中。</p>
    <h2>录入和保存</h2>
    <p>在<a href="#HxEditableTable">明细表</a>中编辑和校验多行，或从 <a href="#HxImport">Excel 导入</a>。给表单抽屉接入<a href="#useFormGuard">退出确认</a>可避免误关。弹窗选取和明细表从 @hx/ui/grid 引入。</p>
    <h2>高级表格</h2><p>使用内置表格核心，无需额外安装。参考 <a href="#HxGrid">高级表格示例</a>。</p>
    <pre>import { HxGrid } from '@hx/ui/grid'</pre>
  </article>
  <article v-else class="guide">
    <h1>开发 Skill</h1>
    <p class="lead">在已安装此 Skill 的 Codex 会话中输入下方请求即可调用。</p>
    <pre>使用 $hx-ui 开发采购订单列表，支持搜索、批量操作和详情抽屉。</pre>
    <h2>协作规范</h2>
    <div class="skill-text">{{ skill.split('---').slice(2).join('---').trim().replace(/^#+ /gm,'').replaceAll('`','') }}</div>
  </article>
</template>
