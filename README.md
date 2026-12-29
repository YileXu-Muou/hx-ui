# HX UI

Vue 3 企业管理界面组件库。内部包名为 `@hx/ui`，使用 ESM 和 TypeScript 声明。当前版本 0.2.1。项目独立维护，不需要 ERP 源码、账号、网关或数据库。

## 从 0.1 升级

组件和类型前缀统一为 `Hx`，样式类和相关数据属性使用 `hx-`，升级时同步修改导入、模板、样式覆盖和自动化选择器。附件组件仍为 `FileAttachmentBox`。表格改用 `HxGrid`，移除原表格包的样式导入和安装步骤。列渲染函数接受文本、HTMLElement 或 Vue VNode。普通字符串按文本显示，原来返回 HTML 字符串的渲染器请改用 DOM 或 VNode。支持范围见 `HxColumn`、`HxGridOptions` 和 `HxGridApi`。

## 查看与开发

使用 Node.js 22.18+ 或较新的 Node 版本，单测直接导入 TypeScript。已构建时可直接打开 `showcase/index.html`。展示站离线运行，表单与附件示例不向服务器提交。偏好存在当前浏览器的演示账号下。

```sh
npm ci
npm run dev
```

开发服务器仅监听本机。静态站也可以通过 `npm run site` 单独生成。需要浏览器回归时先保证已安装对应版本的 Playwright Chromium，可运行 `npx playwright install chromium`。本机遵守统一调度，以下从项目根目录执行。

```sh
~/.codex/bin/local-runtime --project hx-ui serial npm run verify
```

其他没有本机调度工具的开发环境可直接使用 `npm run verify`。流程依次执行库构建和声明生成、示例类型检查与单文件站点构建、单元测试、临时 Vue 项目安装验证和离线 Chromium 交互回归。浏览器使用单进程顺序执行的测试脚本，无需运行服务。临时项目每次重建，npm 安装可能需要网络。测试截图和安装包在 `artifacts/`。单独运行单测之前请先构建库。

## 接入新项目

在组件库项目运行 `npm run build` 后执行 `npm pack`，或使用 verify 生成的 `artifacts/hx-ui-0.2.1.tgz`。把包复制到使用方目录后执行以下命令。包不在公共仓库发布。

```sh
npm install vue@^3.5.13 element-plus@^2.14.0 @element-plus/icons-vue@^2.3.1
npm install ./hx-ui-0.2.1.tgz
```

```ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@hx/ui/style.css'
import App from './App.vue'

document.documentElement.classList.add('hx-ui')
createApp(App).use(ElementPlus, { locale: zhCn }).mount('#app')
```

主题对启用 `html.hx-ui` 的整个页面生效，包含 Element Plus 和弹出层。明暗切换使用 `html.dark`。在 HX 样式之后覆盖 `html.hx-ui` 和 `html.hx-ui.dark` 的变量即可调整品牌。不要在未经验证的旧页面自动启用。表单输入高度、表格密度和危险动作位置见展示站「设计规范」。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { HxField, HxMoneyInput } from '@hx/ui'
const amount = ref<number>()
</script>

<template>
  <HxField label="预算"><HxMoneyInput v-model="amount" prefix="¥" :precision="2" /></HxField>
</template>
```

| 入口 | 组件与能力 |
| --- | --- |
| @hx/ui 基础 | HxButton、HxInput 直接导出 Element Plus 控件。另有 HxStatusTag、HxMenuIcon、HxActionGroup、HxPageHeader、HxSectionCaption |
| @hx/ui 表单 | HxSelect、HxDatePicker、HxMoneyInput、HxTextarea、HxField、HxFormSection、FileAttachmentBox |
| @hx/ui 展示与反馈 | HxKpiBar、HxKvGrid、HxDetailCard、HxTableTools、HxBatchBar、HxLoading、HxKpiSkeleton、HxLoadError、HxEmpty |
| @hx/ui 场景 | HxFormDrawer、HxDetailDrawer、HxSectionedFormDrawer、HxDisplayPreferences |
| @hx/ui/grid | HxGrid、fmtMoney、hxMoneyCell、hxLinkCell、hxPillCell、hxOpsCell |

每个组件在 `site/examples/` 中有同名的可运行单文件组件。接口和类型见 `src/index.ts` 与 `src/grid.ts` 及其导出文件。新增组件时同步更新目录、示例、导出与测试。

## 表格和账号偏好

高级表格使用内置表格核心，组件、单元格函数和列类型 `HxColumn` 均从 `@hx/ui/grid` 导入。无需额外的表格包或 CSS。详见 [订单表示例](site/examples/HxGrid.vue)。服务端分页由业务侧处理 query-change、page-change 并回传 total 和当前页数据。本地模式先筛选、排序再分页。服务端模式不重复处理返回行，表头候选值来自已加载数据。勾选要求行具有稳定唯一的 id 或提供 gridOptions.getRowId。跨页选择和权限校验由应用负责。

通过 `ref.getApi()` 或 `grid-ready` 事件取得表格实例。右键单元格可复制或导出 CSV 和 Excel，导出范围为当前显示数据与底部汇总行。勾选以当前页为限。数据超过 80 行时使用纵向虚拟滚动。列定义支持 `children`、`flex`、`editable`、`cellEditor` 和 `valueFormatter`。启用编辑时用 `gridOptions.onCellValueChanged` 或 `onCellsChanged` 处理回写，`undoRedoCellEditing: true` 开启撤销重做。业务保存和权限校验由宿主处理。表格核心来源和许可见 [NOTICE.md](NOTICE.md)。

默认每个 Vue 应用使用独立内存。需要本地记忆时，在挂载前注入显式作用域。账号或租户变化时重新创建偏好和相应组件。storage 使用同步 getItem/setItem 接口，远程偏好可由应用在挂载前加载后提供自定义适配。远程同步、失败重试、冲突处理由使用方实现。

```ts
import { createPreferences, preferencesKey } from '@hx/ui'
import { watchEffect } from 'vue'

const prefs = createPreferences({ namespace: 'orders-demo', account: 'demo', storage: localStorage })
app.provide(preferencesKey, prefs)
const system = matchMedia('(prefers-color-scheme: dark)')
function applyMode() {
  const mode = prefs.colorMode
  document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && system.matches))
}
const stop = watchEffect(applyMode)
system.addEventListener('change', applyMode)
app.onUnmount(() => {
  stop()
  system.removeEventListener('change', applyMode)
})
```

storage-key 需稳定唯一，保留 `__appearance__` 和 `form.` 前缀。不要把敏感筛选、鉴权信息或业务正文写入浏览器偏好。

## 数据与兼容边界

- 品牌图形、菜单标题映射、登录状态和业务 API 留在宿主。文件组件接收 items、loading、readonly、previewable 和 error，触发 upload、remove、download、preview 和 retry。上传防重、鉴权、文件安全、删除确认和回写由宿主负责。
- useListLoad 以请求序号防止过期响应回写。分页修正约定为 items、total、page、page_size。写后调用 run 的第二个参数传入 { silent: true }，回写前调用 current()。useDetailRead 接受返回 Response 的 fetch，open 初始化记录，refresh 仅更新当前记录，失权、删除时关闭。promptTextarea 用于必填的多行原因。
- 日期控件默认关闭手填。金额框默认 min 为 0，有负数时显式传入业务下限。fmtMoney 用于展示，不参与核算。明细和汇总写后更新由页面负责。
- 本版是独立提取，未让原项目依赖新包。后续如另行授权接入，先在隔离分支选取样板页，比对截图、键盘、主题、表格偏好和写入回读，再经原项目回归与验收。使用方固定版本和锁文件，回退时恢复先前的入口、样式和依赖。

## Codex Skill

唯一源文件在 [skills/hx-ui/SKILL.md](skills/hx-ui/SKILL.md)。本机可将该目录链接到 `~/.codex/skills/hx-ui`，保留同名已有目录。在可发现该技能的会话中使用 `$hx-ui`。该 Skill 不会把其他项目自动迁移到 HX UI。
