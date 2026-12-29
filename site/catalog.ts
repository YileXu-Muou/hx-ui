import type { Component } from 'vue'
const demos = import.meta.glob<Component>('./examples/*.vue', {eager:true, import:'default'})
const sources = import.meta.glob<string>('./examples/*.vue', {eager:true, query:'?raw', import:'default'})
const sections = {
  基础组件: [
    ['HxButton','按钮','使用 type 区分主次操作，异步提交时绑定 loading 避免重复点击。'],
    ['HxStatusTag','状态标签','tone 支持 ok、info、warn、danger 和 muted。文字同时说明状态。'],
    ['HxMenuIcon','线性图标','通过 name 显式选取图标，size 与 stroke-width 分别控制尺寸和线宽。'],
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
    ['HxKpiBar','指标栏','items 接收标签、值和语义色，loading 可切换成等高骨架。'],
    ['HxKvGrid','键值网格','items 中的零值会保留，空值显示占位符。span 设为 full 可独占一行。'],
    ['HxDetailCard','详情分组','默认插槽放明细，extra 插槽放分组操作。'],
    ['HxTableTools','表格工具栏','监听 open-cols 和 refresh，刷新期间绑定 loading，列设置由表格负责。'],
    ['HxBatchBar','批量操作','count 为零时显示 toolbar 插槽，选中后原地显示批量操作。clear 用于取消所有选择。']
  ],
  状态反馈: [
    ['HxLoading','加载指示','等待回复时可选 dots，默认使用旋转指示。label 说明正在处理的操作。'],
    ['HxKpiSkeleton','指标骨架','首次请求完成前通过 count 预留指标的空间。'],
    ['HxLoadError','加载失败','message 传入具体原因，retry 触发重新请求。保留已加载的有效数据。'],
    ['HxEmpty','空状态','只在查询成功且无数据时展示。默认插槽可放恢复操作。']
  ],
  业务场景: [
    ['HxGrid','高级表格','从 @hx/ui/grid 导入，使用内置表格核心。可搜索、勾选和调整列，右键单元格可复制或导出。'],
    ['HxFormDrawer','表单抽屉','用 v-model 控制打开，submit 触发保存。试试空值校验和全屏编辑。'],
    ['HxDetailDrawer','详情抽屉','双向绑定 fullscreen 和 active-tab，底部通过 footer-left、footer-right 分配操作。'],
    ['HxSectionedFormDrawer','个性化表单','使用稳定的 layout-key 和分组 key。通过齿轮调整排序与默认展开状态。'],
    ['HxDisplayPreferences','显示偏好','与 createPreferences 共享配色和表格密度，宿主应用负责把配色映射到 html.dark。']
  ]
}
export const categories = Object.keys(sections)
export const catalog = Object.entries(sections).flatMap(([group, entries]) =>
  entries.map(([id, title, note]) => {
    const path = './examples/' + id + '.vue'
    return { id, title, note, group, component:demos[path], source:sources[path]?.trim() }
  })
)
