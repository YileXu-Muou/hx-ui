# 查询、选取与批量录入

这些示例都用本地数据。接入项目时，保留页面交互，按自己的接口格式转换请求参数和响应。组件不会读取账号、拼接接口地址或自动写入后台。

| 要做的事 | 示例 | 导入位置 |
| --- | --- | --- |
| 按名称、状态、日期查询 | [HxSearchBar](../site/examples/HxSearchBar.vue) | `@hx/ui` |
| 组合多个条件，筛出金额在指定区间的记录 | [HxAdvancedFilter](../site/examples/HxAdvancedFilter.vue) | `@hx/ui` |
| 输入关键词，从接口查找选项 | [HxRemoteSelect](../site/examples/HxRemoteSelect.vue) | `@hx/ui` |
| 对照编号、名称等多列信息跨页选取 | [HxLookup](../site/examples/HxLookup.vue) | `@hx/ui/grid` |
| 选择分类或用分类切换右侧内容 | [HxTreeSelect](../site/examples/HxTreeSelect.vue) · [HxTreePanel](../site/examples/HxTreePanel.vue) | `@hx/ui` |
| 增删明细，校验后整批保存 | [HxEditableTable](../site/examples/HxEditableTable.vue) | `@hx/ui/grid` |
| 读入工作表，核对表头与错误行 | [HxImport](../site/examples/HxImport.vue) | `@hx/ui` |
| 关闭前提醒，保存时防止重复提交 | [useFormGuard](../site/examples/useFormGuard.vue) | `@hx/ui` |

## 查询栏和高级筛选

两个组件可以共用一份 `HxSearchField[]`。每个字段有唯一的 `key`、显示名 `label` 和 `type`。默认是文本，也可设为 `number`、`date` 或 `select`。枚举用 `options: [{label, value}]`，日期采用 `YYYY-MM-DD`。

- 查询栏的 `v-model` 是字段值对象。默认显示前三项，可用 `visible-count` 调整。折叠保留条件。点击查询或在文本框按回车触发 `search`。加载期间可传 `loading` 防止重入。
- `quick` 的每项包含 `label` 和 `values`。点击后会用默认值加该项的条件替换当前条件，并立即查询。重置恢复 `defaults`，先触发 `reset` 再触发 `search`，只在后者请求数据即可。初始值由页面设置。
- 字段同名插槽提供 `value` 和 `update`，可换成远程选择器等控件。`actions` 插槽可以放高级筛选。把两个组件的事件交给同一个查询函数，条件变化时回到第一页。
- 高级筛选的 `v-model` 是 `HxFilter`。取消时保留上次条件，应用后才更新并触发 `apply`。清空后点应用即可取消全部限制。

```ts
import { createFilterPredicate, type HxFilter, type HxSearchField } from '@hx/ui'

const fields: HxSearchField[] = [
  { key: 'amount', label: '金额', type: 'number' },
  { key: 'note', label: '备注' },
]
const filter: HxFilter = {
  logic: 'and',
  rules: [
    { field: 'amount', op: 'between', value: 0, end: 500 },
    { field: 'note', op: 'empty' },
  ],
}
const rows = [{ amount: 0, note: '' }, { amount: 100, note: '已复核' }]
const matches = rows.filter(createFilterPredicate(filter, fields))
```

`and` 要求全部满足，`or` 满足一条即可。空规则匹配所有行。所有字段支持 `eq/ne/empty/notEmpty`，文本另支持忽略大小写的 `contains`，数值和日期支持 `gt/gte/lt/lte/between`，区间包含两端。空白文本、null 和 undefined 视为空，0 和 false 保留。字段失效或区间反向时会报出规则序号。服务端分页请把条件交给接口处理，后端校验字段和运算符后再查询。

## 远程选择与弹窗选取

两者都接收 `request`，分页从 1 开始，`total` 是当前关键词下的总条数。请求失败时抛出错误，组件会提供重试入口。把 `signal` 传给请求库可取消上一次请求。即使接口不支持取消，晚到的结果也不会替换当前页。

```ts
import type { HxPageRequest, HxRemoteOption } from '@hx/ui'

// 路径、参数名和返回结构按实际接口调整
const request: HxPageRequest<HxRemoteOption> = async ({ keyword, page, pageSize, signal }) => {
  const query = new URLSearchParams({ keyword, page: String(page), size: String(pageSize) })
  const response = await fetch('/api/options?' + query, { signal })
  if (!response.ok) throw new Error('选项加载失败')
  const { items, total } = await response.json()
  return { rows: items, total }
}
```

- `HxRemoteSelect` 的行结构是 `{value, label, disabled?}`。单选绑定一个字符串或数字，多选加 `multiple` 并绑定数组。默认每页 20 项，输入后等待 250 毫秒，可调 `page-size`、`debounce`。编辑已有记录时提供 `resolve(keys, signal)`，返回对应的选项数组，让未加载的值也能显示名称。
- `HxLookup` 接收完整行和 `HxColumn[]`。默认按 `id` 区分记录，显示 `name`，可用 `row-key`、`label-key` 替换。默认每页 10 行。单选绑定行对象或 null，可双击回填。多选绑定行数组，切换页码或关键词会保留已选行，点击标签可移除。确认后才更新 `v-model` 并触发 `change`。
- 标识在所有分页中应稳定、唯一，保持类型一致。选取后由页面决定哪些列要写回表单。

## 树形分类

`data` 传根节点数组，节点使用 `{id, label, children?, isLeaf?, disabled?}`。可一次提供整棵树，也可用 `load-children(parent, signal)` 异步返回子节点，叶节点标明 `isLeaf: true`。失败可再次展开。搜索范围限已加载的节点。

`HxTreeSelect` 的 `v-model` 绑定节点标识。需要选择父节点时加 `allow-parent`，多选加 `multiple`。懒加载时用 `cache-data` 提供已选节点的名称。侧栏 `HxTreePanel` 用 `v-model` 绑定当前标识，`select` 返回节点，点击“全部”返回 null。默认插槽接收 `value`。用 `v-model:width` 记住宽度，拖动分隔条或按左右键可调节，窄屏自动上下排列。

## 可编辑明细

`HxEditableTable` 使用内置的 HxGrid。传入 `v-model` 行数组、`columns` 和 `create-row`，把可编辑的列标记为 `editable: true`。行数据用可 JSON 序列化的普通对象。整表合计和校验适用于一次加载的明细。

- `createRow(source?)` 在新增时收到 undefined，复制时收到源行副本。两种情况都要生成新的唯一主键，默认键名为 `id`，可改 `row-key`。主键列应只读。
- `validateRow(row, index, rows)` 按字段返回错误消息对象，index 从 0 开始。界面行号从 1 开始，点错误可定位到可见列。`summary(rows)` 返回底部汇总行，汇总不参与提交。
- 改动随 `v-model` 回写草稿。`save(rows)` 收到校验后的副本，成功触发 `saved`。抛出错误或返回 false 保留草稿。保存期间禁止继续编辑。还原回到最近一次加载或成功保存的数据。单元格支持撤销、重做，增删行可用整表还原。
- 与主表一起提交时可以省略 `save`。通过组件实例调用 `validate()` 检查错误数组，成功写入后调用 `markClean()`。实例还提供 `dirty`、`beforeClose()`、`reset()`、`save()`、`getApi()`。替换整组外部数据视作重新加载，切换记录前请先确认是否放弃修改。

## Excel 导入

在浏览器里读取 .xlsx，选择工作表后以第一条非空行为表头。可用高级表格示例导出的文件试用。按字段的 `key`、`label`、`aliases` 匹配来源列，遇到重名时手动选择。缺少必填映射、重复使用来源列或存在错误行时无法提交。预览按原表行号显示，修改文件后可重新选择。

字段默认按文本读取。设置 `type: 'number'` 或 `'date'` 可转换数值或日期。日期支持 Excel 序列值和 YYYY-MM-DD。保留前导零的编号请在工作簿中存为文本。自定义 `parse(value, line)` 可接管转换，`validate(value, row, line)` 返回错误文字或 undefined。

只需接收本地数据时监听 `confirm`。需要先写入后台时传入异步 `submit(rows)`，失败抛出错误或返回 false，成功后才关闭并触发 `confirm`。不要在两个回调里重复写入。服务端仍需校验权限、数据和重复提交。自定义界面可直接调用 `readWorkbook(file)`、`book.read(index)`、`matchHeaders(headers, fields)` 和 `previewImport(sheet, fields, mapping)`。

文件上限 5 MB，读取的 XML 展开后合计上限 20 MB，压缩包最多 1024 个条目。每张表最多 5000 条数据、200 列、10 万个单元格。仅处理值，含公式或错误单元格时请先粘贴为值。旧版 .xls 需另存为 .xlsx。解压依赖 fflate 随包安装。

## 表单保护

`useFormGuard(form, { active: open })` 接收普通 JSON 表单的 ref。把返回的 `beforeClose`、`saving`、`error` 传给 `HxFormDrawer` 的同名属性。异步加载完记录调用 `markClean()` 更新基准。用 `await save(write)` 提交，只有返回 true 时才关闭。请求抛错、返回 false 或保存期间出现新修改，表单都会保持打开。切换记录时重新设置基准，避免旧请求覆盖当前状态。

取消、关闭按钮、遮罩和 Esc 共用退出确认。选择继续编辑会保留草稿，确认放弃调用 `restore()`。可用 `confirmDiscard` 自定义确认。父组件主动关窗或切换路由时，应先自行调用并等待 `beforeClose()`。页面刷新或离开时默认请求浏览器提示，可设置 `beforeUnload: false` 关闭。草稿仅保留在内存里，浏览器提示受页面交互和浏览器策略限制。
