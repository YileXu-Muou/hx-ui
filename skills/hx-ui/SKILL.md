---
name: hx-ui
description: 在明确采用 HX UI（@hx/ui）的 Vue 3 管理项目中开发或审查表单、抽屉、列表、表格与主题，或维护 hx-ui 组件库和展示站。现有项目尚未接入时，仅在用户明确要求迁移后接入。
---

# HX UI 开发

## 先查项目入口

核对 package.json、锁文件、应用入口和现有 UI 规范。优先沿用项目已提供的兼容出口。仅有同名 Hx 组件不能证明已安装 @hx/ui，不自动替换旧项目的组件、依赖或全局样式。

新项目从 @hx/ui 按名导入组件。应用注册 Element Plus，依次加载 Element Plus 样式、暗色变量和 @hx/ui/style.css。仅在启用主题的应用给 html 添加 hx-ui，切换暗色时同步 dark。使用现有 CSS 变量，保留清晰的键盘焦点和错误态。

以安装版本的 dist/index.d.ts、dist/grid.d.ts 及对应 .vue.d.ts 核对 API。在 hx-ui 仓库内可直接查看 site/examples/组件名.vue 和 README.md。没有组件库时说明依赖缺口，勿用 npm 上的同名包替代本仓库。

用户明确要求安装时，使用 npm install "github:YileXu-Muou/hx-ui#main" 从 GitHub 公开仓库安装，npm 会自动构建。安装和更新无需 GitHub 凭据或 SSH 密钥。已跟踪 main 的项目按需运行 npm update @hx/ui，核对 package-lock.json 中的提交，验证后提交锁文件。复现已锁定版本用 npm ci。

## 页面组合

- 用 HxPageHeader 放一个主操作，低频操作收入次级下拉。HxButton 和 HxInput 沿用 Element Plus 接口。
- 主列表从 @hx/ui/grid 引入 HxGrid 与 hxMoneyCell、hxLinkCell、hxPillCell、hxOpsCell。列定义类型 HxColumn 从同一入口导入，使用 seamless、唯一稳定的 storage-key 和自适应高度。服务端分页时处理 query-change、page-change 和 total。行 id 稳定唯一。表格核心已内置，从 grid-ready 或实例 getApi() 取得 HxGridApi。开启编辑时校验批量输入、撤销和回写，导出限定在已加载的当前页及底部汇总。
- 在工具栏右侧放 HxTableTools，对接表格实例 openColumnSettings 和刷新。HxBatchBar 的 toolbar 插槽承载未选状态，选中后原位显示批量操作，clear 调用 deselectAll。同屏同一动作保留一个入口。
- 编辑使用 HxFormDrawer、HxFormSection 和 HxField。下拉、日期、金额与多行文本分别使用 HxSelect、HxDatePicker、HxMoneyInput 和 HxTextarea。按业务设置精度和负数下限。需要个性化布局时用 HxSectionedFormDrawer，保留稳定的 layout-key 和分组 key。
- 详情使用 HxDetailDrawer、HxDetailCard 和 HxKvGrid。绑定 fullscreen、active-tab，footer-left 放危险操作，footer-right 放编辑和流转。附件列表由应用维护，FileAttachmentBox 默认发出事件，传 request 后支持逐文件取消和重试，鉴权与上传结果由宿主处理。
- 常用条件用 HxSearchBar，多条件组合用 HxAdvancedFilter。服务端分页把条件交给接口。HxRemoteSelect 绑定标识，HxLookup 绑定整行，分页请求接收 keyword、page、pageSize、signal，返回 rows、total。树形选择与分类侧栏用 HxTreeSelect 和 HxTreePanel。
- 从 @hx/ui/grid 导入 HxLookup、HxEditableTable。明细新增或复制要生成唯一行标识。HxImport 在本地读取 .xlsx，服务端复核数据。表单用 useFormGuard 时，加载后 markClean，保存成功才关闭，离开前等待 beforeClose。接入细节见仓库 docs/features.md。
- 旧菜单继续用 HxMenuIcon。通用线性图标从图标中心选择，用 HxIcon 和 HxIconName，固定图标可从 @hx/ui/icons 按需导入。独立图标按钮提供可访问名称。用 html 的 data-hx-motion 同步 prefs.motion，默认跟随系统。

## 0.5 页面接入

查看 docs/pages.md 和 site/pages 下的完整页面。分页请求可接 useListQuery，跨页选择用 useSelection 的 binding，查询范围变化清空选择。全部匹配时只传条件和排除 ID，服务端复核权限。HxGrid 的 views 需要稳定的 storage-key，页面条件默认不保存。用 HxSectionedFormDrawer 配合 el-form-item 和 data-form-field 做校验定位，提交前等待 validate，服务端错误用 showErrors。数值用 fmtNumber、fmtMoney、fmtPercent 展示，需区分空值和零。文本复制用 HxText，脱敏在服务端处理。自定义快捷键遵守顶层弹窗和输入法状态。

## 状态与验证

首次请求等待时用 HxSkeleton，短请求用 HxLoading 的延迟显示。HxProgress 只展示真实百分比或当前阶段。HxMessage 用于短提示，批量或危险操作通过 HxConfirm 确认后再执行，取消时直接返回。具体用法见 docs/feedback.md。

成功空结果才展示 HxEmpty。用 HxLoadError 反馈失败与重试。提交绑定 loading 并在处理函数防重，校验定位到中文字段、行号和原因。保存后原地回写，保留草稿、筛选、页码、滚动和当前页签。列表接口符合 items、total、page、page_size 约定时可用 useListLoad 的 silent 选项。useDetailRead 的 refresh 只刷新当前记录。删除或失权时关闭对应详情。

偏好默认仅在应用内存中保存。需要持久化时由宿主按租户及账号提供 preferencesKey，切换账号重建作用域。勿持久化敏感筛选或表单原文。

按宿主项目规则静默验证类型、空态、失败重试、快速切换、防重和明暗主题。组件库变更同步更新示例，检查 0.4.0 API 基线并运行 npm run verify，核对打包安装、独立示例和浏览器交互。
