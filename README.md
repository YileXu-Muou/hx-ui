# HX UI

HX UI 是一套基于 Vue 3 和 Element Plus 的组件库，用来搭建管理后台的列表、详情和表单页面。

同一张表，有人每天只看待处理的记录，有人习惯把常用的几列固定在左边。用 HX UI 做的列表，用户可以自己设置默认筛选条件、调整列顺序。[表单](site/examples/HxSectionedFormDrawer.vue)也一样，常填的部分可以移到最上面，不常用的可以默认收起。这些[设置可以按账号保存](#用户偏好)，下次打开页面就能接着用。

可以只用一个[金额输入框](site/examples/HxMoneyInput.vue)，也可以把表格、工具栏和详情抽屉组合成一个[列表页](site/examples/HxGrid.vue)。点击编号，在右侧查看详情。勾选多行，搜索栏就换成批量操作栏。页面上有哪些字段、谁能修改、改完怎么保存，都由应用决定。

## 运行示例

使用 Node.js 22.18 或更高版本，在仓库根目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址，选择组件即可试用并复制完整的 Vue 示例。

需要离线查看时，运行 `npm run site`，然后打开 `showcase/index.html`。示例使用本地数据，表单和附件不会提交到服务器。

## 完整页面示例

在展示站的「页面示例」里可以直接操作并复制整个 Vue 文件。先看[标准列表](site/pages/List.vue)，试试跨页勾选、排除部分记录、保存个人视图。需要处理复杂录入时，参考[主从表编辑](site/pages/Edit.vue)和[分组表单](site/pages/Form.vue)。

[0.5.0 接入说明](docs/pages.md)列出了 8 个页面、请求和批量操作的数据格式、附件上传与取消、文本复制及键盘操作。升级时请核对金额空值，`fmtMoney(null)` 现在显示「—」，数字零仍显示「¥0.00」。原有前缀写法继续有效。

## 在项目中使用

HX UI 的源码托管在 [GitHub 公开仓库](https://github.com/YileXu-Muou/hx-ui)。安装和更新只需 Git 和 npm，无需登录 GitHub 或配置 SSH 密钥。以下命令在使用组件的项目根目录执行。

### 首次安装

```sh
npm install "github:YileXu-Muou/hx-ui#main"
```

npm 会在临时目录执行 `prepare`，自动生成 ES 模块、样式和 TypeScript 声明。项目需使用兼容的 Vue、Element Plus 和图标库，版本范围见 [peerDependencies](package.json)。原先用 `.tgz` 安装的项目也可以用上面的命令切换。

### 同步更新

组件库的改动合入 `main` 后，在需要更新的项目中运行以下命令。

```sh
npm update @hx/ui
```

`package.json` 跟踪 `main`，`package-lock.json` 记录实际安装的提交。首次接入时提交这两个文件，以后更新时检查锁文件里的提交并运行项目测试。其他开发者和 CI 使用 `npm ci` 复现已确认的版本。要回退，恢复之前的依赖声明和锁文件，再执行 `npm ci`。

如果安装环境禁止执行依赖构建脚本，请使用预先构建的安装包。在组件库根目录执行 `npm ci` 和 `npm pack`，将生成的 `.tgz` 复制到应用中，通过 `npm install ./hx-ui-0.5.0.tgz` 安装，文件名以实际版本为准。

### 应用入口

在应用入口引入样式并注册 Element Plus。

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

`hx-ui` 会改变整个页面的样式，包括已有的 Element Plus 控件和弹窗。接入已有项目时，请先检查这些页面。暗色模式给 `html` 加上 `dark`，自定义配色可以在引入样式后覆盖 `html.hx-ui` 和 `html.hx-ui.dark` 下的 CSS 变量。

下面是一个保留两位小数的金额输入框。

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

## 组件索引

| 入口 | 组件与能力 |
| --- | --- |
| @hx/ui 基础 | HxButton、HxInput 直接导出 Element Plus 控件。另有 HxStatusTag、HxIcon、HxMenuIcon、HxActionGroup、HxPageHeader、HxSectionCaption |
| @hx/ui 表单 | HxSelect、HxDatePicker、HxMoneyInput、HxTextarea、HxField、HxFormSection、FileAttachmentBox |
| @hx/ui 展示与反馈 | HxKpiBar、HxKvGrid、HxDetailCard、HxTableTools、HxBatchBar、HxLoading、HxSkeleton、HxKpiSkeleton、HxProgress、HxMessage、HxConfirm、HxLoadError、HxEmpty |
| @hx/ui 场景 | HxFormDrawer、HxDetailDrawer、HxSectionedFormDrawer、HxDisplayPreferences |
| @hx/ui 查询与选择 | HxSearchBar、HxAdvancedFilter、createFilterPredicate、HxRemoteSelect、HxTreeSelect、HxTreePanel |
| @hx/ui 录入与保护 | HxImport、readWorkbook、matchHeaders、previewImport、useFormGuard |
| @hx/ui/icons | 按名称导入单个 Lucide 图标，如 Search、Calendar、Printer |
| @hx/ui/grid | HxGrid、HxLookup、HxEditableTable、fmtMoney、hxMoneyCell、hxLinkCell、hxPillCell、hxOpsCell |

在 [示例目录](site/examples/) 中可以按组件名查找用法。完整的导出和类型定义见 [基础组件入口](src/index.ts) 和 [表格入口](src/grid.ts)。

## 图标与操作反馈

展示站的「图标中心」收录了 400 个线性图标。输入「入库」「筛选」或 search，调整尺寸和线宽，点击图标就能复制 Vue 代码。已有菜单继续使用 [HxMenuIcon](site/examples/HxMenuIcon.vue)。根据配置切换图标用 [HxIcon](site/examples/HxIcon.vue)，固定图标可以从 `@hx/ui/icons` 按需导入。

列表还没有数据时可以用[骨架屏](site/examples/HxSkeleton.vue)预留位置。刷新已有记录时，给表格设置 `refresh-mode="bar"`，用户就能在等待期间继续查看列表。任务耗时较长时，用[进度条](site/examples/HxProgress.vue)显示处理阶段或真实进度。

[查看图标、加载与操作反馈用法](docs/feedback.md)，包括修改动效、合并重复消息、撤销操作、批量删除确认及失败重试。

## 查询与批量录入

用[查询栏](site/examples/HxSearchBar.vue)放常用条件，偶尔使用的区间和组合规则可以放进[高级筛选](site/examples/HxAdvancedFilter.vue)。选项多时，已知名称可以[直接搜索](site/examples/HxRemoteSelect.vue)，需要对照多列信息时可以[打开表格跨页勾选](site/examples/HxLookup.vue)。

录入多行数据时，可以[逐行编辑并查看合计](site/examples/HxEditableTable.vue)，也可以[从 Excel 导入](site/examples/HxImport.vue)。保存失败后保留当前输入，关闭抽屉前可用 [useFormGuard](site/examples/useFormGuard.vue) 提醒用户处理未保存的修改。

[查看接入说明](docs/features.md)，包括分页接口、分类树、校验回调、Excel 文件限制和表单退出确认。

## 表格

从 `@hx/ui/grid` 导入 `HxGrid` 和列类型 `HxColumn`，样式随 `@hx/ui/style.css` 一起加载。用 `children` 定义分组表头，`flex` 分配列宽，`valueFormatter` 格式化单元格。当前页超过 80 行时，表格自动启用纵向虚拟滚动。

- **分页**　本地数据先筛选、排序，再分页。使用服务端分页时，监听 `query-change` 和 `page-change`，将当前页数据和 `total` 传回表格。表头的筛选选项取自已加载的数据。
- **勾选**　每行需要稳定且唯一的 `id`，也可以提供 `gridOptions.getRowId`。勾选范围限于当前页，跨页选择由应用管理。
- **编辑**　在列定义中设置 `editable` 和 `cellEditor`，用 `gridOptions.onCellValueChanged` 或 `onCellsChanged` 接收修改。设置 `undoRedoCellEditing: true` 可开启撤销和重做。参见[可编辑表格示例](tests/fixtures/GridEngine.vue)。
- **导出**　右键单元格可以复制内容，或将当前显示的数据和底部汇总行导出为 CSV 或 Excel。服务端分页时只导出当前页。

通过 `ref.getApi()` 或 `grid-ready` 事件取得表格实例。更多选项见 [HxGridOptions 和 HxGridApi](src/gridModel.ts)，表格核心的来源和许可见 [NOTICE.md](NOTICE.md)。

## 用户偏好

默认情况下，偏好只保存在内存中，刷新页面后重置。要在当前浏览器里按账号保存设置，用以下代码替换应用入口示例的最后一行。

```ts
import { createPreferences, preferencesKey } from '@hx/ui'
import { watchEffect } from 'vue'

const app = createApp(App).use(ElementPlus, { locale: zhCn })
const prefs = createPreferences({ namespace: 'my-app', account: 'demo', storage: localStorage })
app.provide(preferencesKey, prefs)
const system = matchMedia('(prefers-color-scheme: dark)')
function applyMode() {
  document.documentElement.dataset.hxMotion = prefs.motion
  const mode = prefs.colorMode
  document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && system.matches))
}
const stop = watchEffect(applyMode)
system.addEventListener('change', applyMode)
app.onUnmount(() => {
  stop()
  system.removeEventListener('change', applyMode)
})
app.mount('#app')
```

将示例中的 `demo` 换成当前账号的唯一标识。不同应用或租户使用不同的 `namespace`。切换账号或租户时，重新创建偏好实例并挂载相关组件。

为每张表设置稳定且唯一的 `storage-key`，避开保留名称 `__appearance__` 和前缀 `form.`。请勿将敏感筛选条件、登录凭据或业务正文存入浏览器。

如需跨设备同步，可在挂载前加载远端设置，再传入提供同步 `getItem` 和 `setItem` 方法的 `storage`。应用负责同步、重试和处理冲突。

## 数据处理

- [附件组件](site/examples/FileAttachmentBox.vue)接收文件列表，通过 `upload`、`remove`、`download`、`preview` 和 `retry` 通知应用。应用负责权限校验、文件检查、防止重复上传、删除确认和更新列表。
- [useListLoad](src/ui/useListLoad.ts) 支持静默刷新。保存后可向 `run` 的第二个参数传入 `{ silent: true }`，更新数据前调用 `current()` 确认请求仍然有效。自动修正空白尾页需要接口提供 `items` 和 `total`，请求参数使用 `page` 和 `page_size`。
- [useDetailRead](src/ui/useDetailRead.ts) 接收返回 `Response` 的请求函数。`open` 打开详情，`refresh` 只更新当前记录。接口返回 401、403 或 404 时关闭详情。
- 日期控件默认从面板选择。金额输入框默认最小值为 0，需要负数时设置 `min`。`fmtMoney` 仅用于显示金额。

## 从 0.1 升级

组件和类型统一使用 `Hx` 前缀，样式类和数据属性使用 `hx-`。更新导入、模板、样式和测试选择器时，保留附件组件名 `FileAttachmentBox`。

表格改用 `HxGrid`，移除旧表格包和它的样式导入。单元格渲染函数可返回文本、HTMLElement 或 Vue VNode。字符串会按纯文本显示，原来返回 HTML 字符串的渲染函数请改用 DOM 或 VNode。

## 开发与测试

构建后可用 `npm run api` 检查 0.4.0 公开接口，完整验证已包含此步骤。新增组件时，请同步更新导出、[组件目录](site/catalog.ts)、同名示例和测试。

首次运行浏览器测试前，用 `npx playwright install chromium` 安装 Chromium。运行 `npm run verify` 会构建组件库和示例站，检查类型，执行单元测试，并在临时 Vue 项目中安装打包后的组件库，最后运行浏览器测试。截图和安装包保存在 `artifacts/`。单独运行 `npm test` 前请先执行 `npm run build`。

使用 Codex 开发时，可将 [HX UI 技能目录](skills/hx-ui/) 链接到 `~/.codex/skills/hx-ui`，在会话中用 `$hx-ui` 调用。已有同名目录时先检查其内容，避免覆盖。
