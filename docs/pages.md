# 从一个页面开始

打开展示站的「页面示例」，选一个接近项目的页面，点「复制代码」。每个示例都是单个 Vue 文件，使用本地数据。先按 [README](../README.md) 注册 Element Plus、加载样式，再把示例中的请求替换成项目接口。

| 页面 | 可以直接试的操作 |
| --- | --- |
| [标准列表](../site/pages/List.vue) | 查找名称、追加高级条件、保存视图、翻页勾选、模拟部分失败 |
| [主从表编辑](../site/pages/Edit.vue) | 新增空行再保存，按行号和字段定位错误 |
| [分类列表](../site/pages/Tree.vue) | 选择父分类后继续按物品名称筛选 |
| [综合详情](../site/pages/Detail.vue) | 切换到附件，试一次上传失败、单文件重试和图片预览 |
| [批量导入](../site/pages/Import.vue) | 下载当前页 Excel，核对表头后导回页面 |
| [数据概览](../site/pages/Overview.vue) | 切换统计区域，对照指标和明细 |
| [分组表单](../site/pages/Form.vue) | 保存空表单，切换到默认收起的字段，再试编号 000 和 001 |
| [选择与回填](../site/pages/Picker.vue) | 跨页选取颜色、移除一项、确认回填或取消 |

## 数值与金额

```ts
import { fmtMoney, fmtNumber, fmtPercent } from '@hx/ui'

fmtMoney(-1200, '¥')                                 // ¥-1,200.00
fmtMoney('1200.5', { currency:'USD', locale:'en-US' }) // $1,200.50
fmtNumber('9007199254740993.1234', { precision:4 })   // 9,007,199,254,740,993.1234
fmtPercent(0.125, { precision:1 })                    // 12.5%
fmtMoney(null, { empty:'待确认' })                    // 待确认
```

默认语言为 zh-CN，普通数字、百分比和前缀金额默认两位小数。传入 ISO 货币代码后由 Intl.NumberFormat 决定币种的小数位和货币符号位置，可用 precision 覆盖。百分比传入比例。useGrouping 控制分组。

**从 0.4 升级要核对空值。** 原有 `@hx/ui/grid` 导入、`fmtMoney(value, prefix)` 和 `hxMoneyCell` 保留。空白、null、undefined 现在显示「—」，非法输入显示「无效」，零仍显示 ¥0.00。可指定 empty 和 invalid，如需沿用空值显示零的约定，传 `{ empty:'¥0.00' }`。表格仍可用 emptyZero 将零显示为短横线。

高精度小数请从接口传入十进制字符串，由支持精确字符串格式化的现代 Intl 实现处理。已经转成 number 的精度损失无法恢复。HxMoneyInput 仍使用 Element Plus 的数值输入，精确计算和结算舍入由应用处理。

## 表单校验与定位

[分组表单](../site/pages/Form.vue)在 HxSectionedFormDrawer 上绑定 model 和 rules。用 el-form-item 的 prop 注册校验，把相同路径放在 data-form-field 上，字段名可包含点。必填、长度、范围和异步规则沿用 Element Plus。HxField 的 required 只显示标记。

- 提交前等待 `await drawer.validate()`。验证失败显示可点击的错误摘要，展开相关分组并聚焦首项。校验时输入有变化或已关闭，返回 false。
- 服务端返回字段错误时，调用 `await drawer.showErrors({ code:'编号已被占用' })`。没有对应输入框的错误也会显示。切换记录用 clearErrors 清理。
- 仍可单独调用 revealErrors(['name'])。字段分布在自定义页签时，传入 beforeReveal(field) 切换页签并等待内容挂载。未挂载的字段不参加 Element Plus 校验，需保留各页表单或在服务端校验。
- 明细表的 validate 返回 HxRowError 数组。把第一项传给 locate 即可定位可见列，row 从 1 开始，按当前模型的顺序计算。服务端异步报错时先按稳定行标识查找最新行号。

## 列表查询与返回位置

接口遵循 items、total、page_size 且已使用 useListLoad 的页面可以继续沿用。把独立的请求函数传给 useListQuery 时，函数接收 filters、grid、page、pageSize、scrollTop 和 signal，返回 `{ rows, total }`。filters 可同时放普通条件和高级规则。所有快照使用可 JSON 序列化的数据。

- search(filters, grid?) 和 sortAndFilter(grid) 回到第一页，paginate 接收 HxGrid 的 page-change 参数。页面首次进入主动调用 refresh()。删除末页最后一项后会请求有效页。
- refresh(true) 在已有数据时静默刷新。refreshing 表示请求中，loading 用于遮罩。请求失败保留最近成功的数据，用 retry() 重试失败的查询。条件切换时即使请求方忽略 AbortSignal，旧响应也不能覆盖新页。
- 打开详情前调用 `const saved = remember(gridRef.getScrollTop())`。原列表仍挂载时只需 scrollTo(saved.scrollTop)。跨路由重建时调用 restore(saved)，成功后等 nextTick 再滚动，并将筛选控件同步到 state.value.filters。不要在地址栏或持久化偏好里保存敏感条件。
- 可选的 adapter.read() 返回初始状态的一部分，adapter.write(state) 接收最近成功的状态和 remember 的结果。宿主可用路由或内存接入，读取 URL 参数时校验页码并限制最大页大小。例如只同步两个分页参数。

```ts
const adapter = {
  read() {
    const query = new URLSearchParams(location.search)
    const page = Number(query.get('page'))
    const size = Number(query.get('size'))
    return { page:Number.isSafeInteger(page) && page>0 ? page : 1, pageSize:[20,50,100].includes(size) ? size : 20 }
  },
  write({page,pageSize}:{page:number;pageSize:number}) {
    const url = new URL(location.href)
    url.searchParams.set('page', String(page))
    url.searchParams.set('size', String(pageSize))
    history.replaceState(history.state, '', url)
  },
}
```

## 跨页选择与批量操作

[标准列表](../site/pages/List.vue)把 `useSelection(row => row.id, canSelect)` 的 binding 交给 HxGrid 的 selection 属性。每条可选记录必须有全局唯一、稳定的字符串或数字标识。和表格一样，0 与 '0' 指同一项。未传 selection 时仍由原来的 selection-change 报告本页勾选。

表头全选只选当前页。rows 用于展示已选标签，remove(row) 移除单项，clear() 清空。查询范围变化要清空选择，翻页可以保留。业务接口接收以下两种目标之一。

| 操作 | 提交内容 |
| --- | --- |
| 跨页逐项勾选 | `{ mode:'ids', ids:[0,3] }` |
| 调用 all(query, 可选总数) 后取消一行 | `{ mode:'all', query, excluded:[3] }` |

全部匹配模式保留查询快照和排除项，无需拉取全部行。可选总数由服务端提供，提交时由服务端复核范围、权限和可选状态。示例在内存里模拟这个过程。run(write) 防止重复提交，write 返回失败的 `{id,message}[]`，空数组表示全部成功。部分失败时用 run(write,true) 只重试失败 ID。网络异常通过 error 提示，写操作应由服务端保证幂等。

## 附件

FileAttachmentBox 默认仍发出 upload(file)，items 始终由应用维护。multiple、drop、paste 分别开启多选、拖放和粘贴图片。粘贴只在组件内生效。accept 支持扩展名、MIME 或 image/*，maxBytes 限制单文件字节数，limit 限制总数，rejectDuplicates 拒绝同名。reject(file,reason) 可记录被拒原因。

传入 request(file,{signal,progress}) 后改走逐文件任务，每个任务拥有取消和失败重试入口。上传函数应将 signal 交给请求，在更新 items 前再次检查 signal.aborted。能读到实际进度再调用 progress(0 到 100)。只读状态不接受新文件。取消本地请求不保证服务器已撤销写入。

[综合详情](../site/pages/Detail.vue)演示 thumbnail、图片查看器、PDF 预览和 download-all 事件。浏览器可能限制连续下载或不支持内嵌 PDF，生产项目可以让服务端提供打包下载。预览地址须来自可信来源，服务端校验文件内容和权限，浏览器的文件类型和大小检查仅用于提前提示。

## 文本与复制

[HxText](../site/examples/HxText.vue) 用 lines 控制最大行数，实际溢出才出现悬浮提示。expandable 显示展开和收起，monospace 用于单号，placeholder 设置空值。copyable 复制完整的显示文本，指定 mask 时提示和复制只使用处理后的内容。敏感原文仍应由接口限制访问。也可单独使用 useCopy().copy(text)，浏览器拒绝时返回 false 并提示手动复制。

## 个人视图

在 HxGrid 上设置 views 和稳定的 storage-key。管理视图可以新建、覆盖、复制、改名、删除和指定默认。恢复系统视图会按列声明恢复布局、清除当前表头条件并重置页大小，保留已保存的视图和旧偏好。指定默认视图优先于原默认筛选，取消默认后下次进入恢复原有规则。

命名视图保存列顺序、显隐、固定、调整过的宽度、表头筛选、排序和每页条数。页面查询只有显式开启 save-view-filters 才通过 pageFilters.getValues 保存，恢复时调用 applyValues，重置时调用 resetValues。表头筛选值也可能包含敏感信息，请按场景决定是否启用持久化。默认仅在当前应用内有效，账号隔离见 [用户偏好](../README.md#用户偏好)。

## 键盘和弹层

表单默认用 Ctrl 或 Cmd 加 S 提交。Esc 先交给可见的选择层、确认框或单元格编辑器，再退出全屏或请求关闭顶层抽屉。关闭时尝试恢复原焦点。Tab 在抽屉内循环，输入法组字时忽略快捷键。表格编辑中的 Enter、Tab、方向键、剪贴板和撤销重做仍由原表格处理。

两个抽屉都可传 `:shortcuts="false"` 停用抽屉快捷键，或传 `{escape:false}` 单独关闭 Esc。表单还支持 `{save:false}` 和自定义判断函数，例如 `{save:e=>e.ctrlKey && e.key==='Enter'}`。离开确认继续使用 beforeClose。

## 兼容性门禁

`npm run build && npm run api` 用 TypeScript 读取发布声明，和 [0.4.0 基线](../tests/api-0.4.0.json) 对照。基线来自提交 200717b，覆盖原包入口、导出、组件属性和事件、插槽、暴露方法、表格和工具函数签名。图标子入口核对整库转出和依赖版本。类型声明检查不能替代运行验证。完整的 `npm run verify` 还会安装打包产物，在独立 Vue 项目中编译页面，执行原有交互和新增页面测试。
