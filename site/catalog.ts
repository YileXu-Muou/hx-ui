import type { Component } from 'vue'
const demos = import.meta.glob<Component>('./examples/*.vue', {eager:true, import:'default'})
const sources = import.meta.glob<string>('./examples/*.vue', {eager:true, query:'?raw', import:'default'})
const sections = {
  基础组件: [
    ['HxButton','按钮','使用 type 区分主次操作，异步提交时绑定 loading 避免重复点击。'],
    ['HxStatusTag','状态标签','tone 支持 ok、info、warn、danger 和 muted。文字同时说明状态。'],
    ['HxIcon','通用图标','按名称选择图标，size 控制尺寸，stroke-width 调整描边。图标中心可以搜索中文名称并复制代码。'],
    ['HxMenuIcon','菜单图标','保留原有 16 个线性菜单图标。name 使用图标下方的英文标识，size 与 stroke-width 控制尺寸和线宽。'],
    ['HxActionGroup','操作组','actions 中用 show 控制可见性，disabled 控制可用性，onClick 执行操作。'],
    ['HxPageHeader','页头','title 与 subtitle 放在左侧，默认插槽只保留一个主操作和一个次级入口。'],
    ['HxSectionCaption','分组标题','使用 title、subtitle 与 icon 标识表单或详情中的一组信息。']
  ],
  表单录入: [
    ['HxInput','输入框','沿用 Element Plus 输入框属性，使用 v-model 双向绑定单行文本。'],
    ['HxSelect','选择器','options 可传字符串或标签值对象。六项起默认支持搜索，multiple 开启多选。'],
    ['HxDatePicker','日期选择','mode 支持 date、month、datetime 和 daterange，默认从面板选择。'],
    ['HxMoneyInput','金额输入','设置 precision 和 min 控制小数位与下限，prefix 或 suffix 标注单位。'],
    ['HxTextarea','多行文本','点击右上角展开，Esc 收起并保留内容。compact 适合行内录入。'],
    ['HxField','字段','label 为标题，required 显示必填标记，校验由外层表单负责。'],
    ['HxFormSection','表单分组','cols 设置 1 至 3 列。折叠由 collapsed 和 toggle 控制并保留草稿。'],
    ['FileAttachmentBox','附件管理','items 由外部维护，监听 upload、remove、preview 和 download。示例仅处理内存中的文件。']
  ],
  数据展示: [
    ['HxText','文本与复制','溢出时显示提示，可展开多行文字。传入 mask 后只显示和复制处理过的内容。'],
    ['HxKpiBar','指标栏','items 接收标签、值和语义色，loading 可切换成等高骨架。'],
    ['HxKvGrid','键值网格','items 中的零值会保留，空值显示占位符。span 设为 full 可独占一行。'],
    ['HxDetailCard','详情分组','默认插槽放明细，extra 插槽放分组操作。'],
    ['HxTableTools','表格工具栏','监听 open-cols 和 refresh，刷新期间绑定 loading，列设置由表格负责。'],
    ['HxBatchBar','批量操作','count 为零时显示 toolbar 插槽，选中后原地显示批量操作。clear 用于取消所有选择。']
  ],
  状态反馈: [
    ['HxLoading','加载指示','保留旋转和三点两种指示。点击刷新可观察延迟显示、骨架屏和较长等待时的提示。'],
    ['HxSkeleton','骨架屏','根据内容选择文本、卡片、表格、表单、头像或图片。可以传 widths 匹配实际列宽。'],
    ['HxProgress','任务进度','拖动滑块改变已上传比例。下方任务没有准确百分比，只显示当前阶段，可取消和重试。'],
    ['HxMessage','消息提示','连续点击保存会合并同一条提示。归档后可以在消息中撤销，操作仅影响示例。'],
    ['HxConfirm','操作确认','试试普通确认和需要输入文字的批量删除。示例只显示选择结果。'],
    ['HxKpiSkeleton','指标骨架','首次请求完成前通过 count 预留指标的空间。'],
    ['HxLoadError','加载失败','message 传入具体原因，retry 触发重新请求。保留已加载的有效数据。'],
    ['HxEmpty','空状态','区分初次无数据、无结果、无权限和加载异常，按当前原因提供恢复操作。']
  ],
  业务场景: [
    ['HxGrid','高级表格','从 @hx/ui/grid 导入，使用内置表格核心。可搜索、勾选和调整列，右键单元格可复制或导出。'],
    ['HxFormDrawer','表单抽屉','用 v-model 控制打开，submit 触发保存。试试空值校验和全屏编辑。'],
    ['HxDetailDrawer','详情抽屉','双向绑定 fullscreen 和 active-tab，底部通过 footer-left、footer-right 分配操作。'],
    ['HxSectionedFormDrawer','个性化表单','使用稳定的 layout-key 和分组 key。通过齿轮调整排序与默认展开状态。'],
    ['HxDisplayPreferences','显示偏好','配置配色、表格密度和界面动效。宿主应用通过 html.dark 和 data-hx-motion 应用偏好。']
  ],
  查询与选择: [
    ['HxSearchBar','查询栏','常用条件放在前面。切换快捷条件或按回车发起查询，重置后恢复默认值。'],
    ['HxAdvancedFilter','高级筛选','按字段类型选择运算符，可要求全部条件成立或满足任意一条。'],
    ['HxRemoteSelect','远程选择','输入关键词查询，翻页后保留已选项。示例用本地数据模拟分页接口。'],
    ['HxLookup','弹窗选取','从 @hx/ui/grid 导入。跨页勾选后点确定回填，取消会保留上次结果。'],
    ['HxTreeSelect','树形选择','适合在表单里按层级选择分类。搜索时只匹配已加载的节点。'],
    ['HxTreePanel','树形侧栏','搜索分类后点选节点，右侧同步筛选。可拖动分隔线或按左右键调整宽度。']
  ],
  数据录入与保护: [
    ['HxEditableTable','明细编辑','从 @hx/ui/grid 导入。双击修改数量，试试复制行、定位错误和保存失败后重试。'],
    ['HxImport','Excel 导入','选择 .xlsx 文件，核对表头和错误行。示例在本地解析，不上传文件。'],
    ['useFormGuard','表单保护','修改表单后按 Esc 试试离开确认。保存期间拦截重复提交，失败后保留输入。']
  ]
}
export const categories = Object.keys(sections)
export const catalog = Object.entries(sections).flatMap(([group, entries]) =>
  entries.map(([id, title, note]) => {
    const path = './examples/' + id + '.vue'
    return { id, title, note, group, component:demos[path], source:sources[path]?.trim() }
  })
)
