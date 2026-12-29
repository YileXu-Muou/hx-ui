# 图标、加载与操作反馈

运行 `npm run dev`，在展示站顶部打开「图标中心」。离线使用时运行 `npm run site`，打开 `showcase/index.html#icons`。所有图标和示例都随站点打包，无需请求字体或图片服务。

## 选图标

[HxIcon 示例](../site/examples/HxIcon.vue) · [图标目录](../src/ui/iconCatalog.ts) · [原有菜单图标](../site/examples/HxMenuIcon.vue)

图标中心收录 14 类、400 个图标，可按中文名称、用途或英文标识筛选。例如「入库」「权限」「撤销」「OCR」。用 ⌘ K 或 Ctrl K 聚焦搜索框。调整尺寸和线宽后点击图标复制标签。浏览器拒绝写入剪贴板时，可以手动复制上方代码。

```vue
<script setup lang="ts">
import { HxIcon, type HxIconName } from '@hx/ui'
import { Search } from '@hx/ui/icons'

const action: HxIconName = 'edit'
</script>

<template>
  <HxIcon :name="action" :size="20" />
  <HxIcon name="refresh" color="primary" spin label="正在刷新" />
  <button type="button" aria-label="搜索"><Search :size="18" :stroke-width="1.75" /></button>
</template>
```

- 动态名称适合菜单和配置驱动的操作栏。`HxIcon` 使用内置目录，默认尺寸 18、线宽 1.75。默认继承文字颜色，`color` 支持 CSS 颜色及 primary、success、warning、danger、muted。独立表达含义时传 `label`，装饰图标默认对读屏软件隐藏。只有图标的按钮请给按钮设置可访问名称。
- 固定图标可从 `@hx/ui/icons` 按名导入 Lucide Vue 组件，让构建工具移除其他图标。这里使用 Lucide 原名，如 `Search`、`Pencil`、`Trash2`，对应 HX 的 `search`、`edit`、`delete`。体积敏感的页面只导入需要的组件，避免遍历整套图标。图形来源及许可见 [NOTICE](../NOTICE.md)。
- 原有 `HxMenuIcon` 继续接受之前的 16 个菜单名称，未知名称仍显示文件夹。`HxIcon` 用 `HxIconName` 检查名称，运行时未知名称显示问号。需要列出图标时可从根入口导入 `iconCatalog`。

## 选择合适的加载反馈

| 场景 | 推荐用法 |
| --- | --- |
| 短文本旁等待 | [HxLoading](../site/examples/HxLoading.vue)，传 `label`，可选 `dots` |
| 首次进入列表 | [HxGrid](../site/examples/HxGrid.vue) 传 `loading`，根据可见列和密度显示骨架 |
| 刷新已有数据 | 保留原行，`refresh-mode="bar"` 仅显示顶栏，默认 `overlay` 保留原遮罩 |
| 局部加载 | `HxLoading` 的 `mode="overlay"` 保留内容并临时阻止区内操作，`bar` 允许继续操作 |
| 初始化页面 | `mode="page"` 居中显示加载提示，父容器决定展示区域 |
| 表单或详情 | 抽屉接受 `#skeleton` 自定义占位，未提供时沿用原布局 |
| 操作提交 | 按钮绑定 `loading`，提交函数也须防重。失败时保留输入并允许重试 |

行内指示默认立即显示。其他模式默认等待 120ms，避免快速请求闪烁。超过 500ms 时展示提供的 `#skeleton`，超过 5 秒提示仍在处理中。延时按本次请求开始时间计算。`delay` 和 `slow-after` 单位为毫秒，设置 `:slow-after="0"` 可关闭慢请求提示。用 `slow-label` 定制提示内容。卸载或结束加载时会清理计时器。

```vue
<HxLoading mode="overlay" :loading="pending" label="正在读取资料" slow-label="读取时间较长，请稍候">
  <ProfileCard :data="record" />
  <template #skeleton><HxSkeleton variant="card" :rows="3" /></template>
</HxLoading>
```

自定义页面可以用 `useLoadPhase(() => pending.value)` 获取 idle、waiting、active、extended、slow 五种阶段。它只管理显示时机，请求、取消和超时由应用处理。

[HxSkeleton](../site/examples/HxSkeleton.vue) 支持 text、card、form、table、avatar 和 image。用 `rows`、`columns` 控制数量，`widths` 可给文本行或表格列指定宽度，例如 `['80px','1fr','120px']`。设置 `:animated="false"` 显示静态占位。`loading` 变为 false 时显示默认插槽，`#template` 可自定义骨架。原有 `HxKpiSkeleton` 仍可单独使用。

## 进度与阶段

[HxProgress 示例](../site/examples/HxProgress.vue) · [Excel 导入示例](../site/examples/HxImport.vue)

```vue
<HxProgress type="circle" :percentage="uploadedPercent" label="附件上传" />
<HxProgress :steps="['读取文件','校验数据','提交导入']" :step="2" label="正在校验数据"
  cancelable @cancel="abortRequest" />
```

`percentage` 取 0 到 100，0 是有效进度，越界会限制在范围内。没有可靠百分比时省略它，组件使用不定进度。默认线形，`type="circle"` 切换环形。步骤从 1 开始，`step` 表示当前阶段，步骤数量不代表工作量。状态支持 active、success、warning、error。设置 `cancelable` 或 `retryable` 可在运行或失败时显示相应按钮。取消和重试只发出 `cancel`、`retry` 事件，由页面中止或重发请求。导入组件在读文件和提交期间显示当前阶段，预览时标明校验结果。

## 消息与确认

[HxMessage 示例](../site/examples/HxMessage.vue) · [HxConfirm 示例](../site/examples/HxConfirm.vue)

```ts
import { HxMessage, HxConfirm } from '@hx/ui'

async function archive(ids: number[]) {
  if (!ids.length) return
  const ok = await HxConfirm({
    title: '批量归档', message: '归档后将从当前列表移除。', count: ids.length,
    danger: true, requireText: '归档', confirmText: '确认归档',
  })
  if (!ok) return
  await archiveRows(ids)
  HxMessage({
    type: 'success', message: '记录已归档',
    action: { label: '撤销', run: () => restoreRows(ids) },
  })
}
```

将示例中的归档和恢复函数替换为应用接口。只有后台支持恢复时才提供撤销。等待操作完成期间按钮会锁定，失败会显示原因并允许重试。

- `HxMessage.success/info/warning/error(text)` 提供快捷提示。也可传对象，普通消息默认 3 秒后关闭，重复文字会合并计数。`grouping: false` 关闭合并。`duration: 0` 保留消息，调用返回值的 `close()` 手动关闭。带操作的消息默认不合并、不自动消失。
- `await HxConfirm('确认提交吗？')` 确定返回 true，取消、关闭或 Esc 返回 false。对象模式支持 `title`、`message`、`danger`、`count`、`requireText`、`confirmText`、`cancelText`。数量必须为正整数，确认文字逐字匹配。真正执行操作前仍须校验权限和所选记录。

## 空数据和异常

初次没有记录用 [HxEmpty](../site/examples/HxEmpty.vue) 的 empty，筛选无匹配用 search。forbidden、offline、error 分别表示无权限、网络异常和加载失败。用 `description` 写具体原因，`hint` 提供建议。通过 `action` 和 `@action` 提供恢复操作，也可用默认插槽自定义。原有只传 `description` 的写法继续使用原插图。

刷新失败且仍有有效数据时，在上方显示 [HxLoadError](../site/examples/HxLoadError.vue)，保留列表。首次加载失败可以加 `panel` 切换整页提示。用 `loading`、`@retry` 处理重试，`hide-retry` 隐藏重试入口。无权限时不要显示受限数据。

## 动效偏好

在 [显示偏好](../site/examples/HxDisplayPreferences.vue) 里选择跟随系统、标准、减少或关闭。应用在挂载时同步到主题根节点，具体入口见 [用户偏好](../README.md#用户偏好)。

```ts
watchEffect(() => {
  document.documentElement.dataset.hxMotion = prefs.motion
})
```

`system` 默认跟随系统的减少动态效果设置。`standard` 保留正常动效。`reduced` 停止持续旋转、闪动和位移，保留短淡入。`off` 关闭 HX 动画。常用时长变量为 `--hx-fast`、`--hx-focus`、`--hx-fade`、`--hx-slide`、`--hx-flash`。切换动效不改变配色和表格密度。已有项目沿用原来的偏好存储即可，不需要迁移数据。自定义动画和第三方组件需单独适配。
