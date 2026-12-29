<script setup lang="ts">
import { ref, shallowReactive, onBeforeUnmount, watch } from 'vue'
import HxProgress from './ui/HxProgress.vue'
import { checkAttachment, type HxFileOptions, type HxUploadContext } from './ui/attachments'
import HxLoadError from './ui/HxLoadError.vue'

export interface Attachment { id: number | string; name: string; size?: string; created_at?: string; thumbnail?:string }
const props=defineProps<HxFileOptions & {
  multiple?:boolean
  drop?:boolean
  paste?:boolean
  batchDownload?:boolean
  request?:(file:File,ctx:HxUploadContext)=>Promise<void>
  items: Attachment[]; loading?: boolean; error?: string; title?: string; readonly?: boolean; previewable?: boolean }>()
const emit = defineEmits<{
  upload: [file: File]
  download: [item: Attachment]
  preview: [item: Attachment]
  remove: [item: Attachment]
  retry: []
  downloadAll:[items:Attachment[]]
  reject:[file:File,reason:string]
}>()
const input = ref<HTMLInputElement>()
interface Task { file:File; percent?:number; error:string; controller:AbortController }
const tasks=shallowReactive<Task[]>([])
const rejected=ref<string[]>([])
function cancel(task:Task) {
  task.controller.abort()
  const index=tasks.indexOf(task)
  if (index>=0) tasks.splice(index,1)
}
function reset() {
  tasks.slice().forEach(cancel)
  rejected.value=[]
}
onBeforeUnmount(reset)
watch(()=>props.readonly,locked=>{ if (locked) reset() })
async function upload(task:Task) {
  if (!props.request || props.readonly || props.loading) return
  const {signal}=task.controller
  try {
    await props.request(task.file,{signal,progress:n=>{ if (!signal.aborted) task.percent=n }})
    if (!signal.aborted && tasks.includes(task)) tasks.splice(tasks.indexOf(task),1)
  } catch (e) {
    if (!signal.aborted) task.error=e instanceof Error && e.message ? e.message : '上传失败'
  }
}
function pick(files:File[],retry?:Task) {
  if (props.readonly || props.loading) return
  if (retry) cancel(retry)
  const names=[...props.items.map(i=>i.name),...tasks.map(t=>t.file.name)]
  rejected.value=[]
  for (const file of props.multiple ? files : files.slice(0,1)) {
    const reason=checkAttachment(file,names,props)
    if (reason) {
      rejected.value.push(file.name+' · '+reason)
      emit('reject',file,reason)
      continue
    }
    names.push(file.name)
    if (!props.request) emit('upload',file)
    else {
      const task=shallowReactive<Task>({file,controller:new AbortController(),error:''})
      tasks.push(task)
      void upload(task)
    }
  }
}
function change(event:Event) {
  const field=event.target as HTMLInputElement
  pick(Array.from(field.files ?? []))
  field.value=''
}
function pasteImages(event:ClipboardEvent) {
  if (!props.paste || props.readonly || props.loading) return
  const images=Array.from(event.clipboardData?.files ?? []).filter(f=>f.type.startsWith('image/'))
  if (images.length) {
    event.preventDefault()
    pick(images)
  }
}
</script>

<template>
  <div class="attach-box" @paste="pasteImages">
    <template v-if="!readonly">
      <input type="file" ref="input" hidden :multiple="multiple" :accept="accept" :disabled="loading" @change="change" />
      <button class="hx-upload-drop" type="button" :disabled="loading" @click="input?.click()"
        @dragover.prevent @drop.prevent="drop && pick(Array.from($event.dataTransfer?.files ?? []))">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5m5-5v12"/>
        </svg>
        <span class="drop-main">{{ loading ? '处理中…' : '点击上传' + (title || '附件') }}</span>
        <span v-if="drop || paste" class="drop-sub">{{ [drop && '拖入文件',paste && '聚焦后粘贴图片'].filter(Boolean).join(' · ') }}</span>
      </button>
      <div v-if="rejected.length" class="hx-inline-error" role="alert">{{ rejected.join('，') }}</div>
      <div v-for="(task,i) in tasks" :key="i" class="upload-task">
        <HxProgress :label="[task.file.name,task.error].filter(Boolean).join(' · ')" :percentage="task.percent"
          :status="task.error ? 'error' : 'active'" cancelable :retryable="!loading"
          @cancel="cancel(task)" @retry="pick([task.file],task)" />
        <el-button v-if="task.error" link @click="cancel(task)">移除</el-button>
      </div>
    </template>
    <el-button v-if="batchDownload && items.length" link :disabled="loading" @click="emit('downloadAll',items.slice())">全部下载</el-button>
    <HxLoadError v-if="error" :message="error" @retry="emit('retry')" />
    <el-skeleton v-if="loading && !items.length" animated :rows="2" />
    <div v-else-if="!items.length && !error" class="attach-empty">暂无已上传附件</div>
    <div v-else class="hx-att-list">
      <div v-for="row in items" :key="row.id" class="hx-att-row">
        <el-image v-if="row.thumbnail" class="thumb" fit="cover" :src="row.thumbnail" :alt="row.name"
          :preview-src-list="previewable ? [row.thumbnail] : []" preview-teleported />
        <div class="att-info">
          <div class="att-name" :title="row.name">{{ row.name }}</div>
          <div class="att-meta">{{ [row.size,row.created_at].filter(Boolean).join(' · ') }}</div>
        </div>
        <div class="att-ops">
          <el-button v-if="previewable" link type="primary" :disabled="loading" @click="emit('preview',row)">预览</el-button>
          <el-button link type="primary" :disabled="loading" @click="emit('download',row)">下载</el-button>
          <el-button v-if="!readonly" link type="danger" :disabled="loading" @click="emit('remove',row)">删除</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.thumb {width:36px;height:36px;border-radius:6px;flex:none}
.upload-task {overflow-wrap:anywhere;min-width:0}
@media (max-width:600px) {
  .hx-att-row { flex-wrap:wrap }
  .att-info { flex-basis:60% }
}
.attach-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.hx-upload-drop {
  border: 1.5px dashed rgba(36, 92, 217, 0.34);
  background: var(--bg-hover);
  border-radius: 10px;
  padding: 16px 14px;
  text-align: center;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  transition: all var(--hx-fast,120ms) ease;
}

.hx-upload-drop:hover {
  border-color: var(--blue);
  background: var(--blue-soft);
}

.drop-main {
  font-size: 13px;
  font-weight: 500;
  color: var(--t1);
}

.drop-sub {
  font-size: 11.5px;
  color: var(--t3);
}

.attach-empty {
  text-align: center;
  font-size: 12.5px;
  color: var(--t3);
  padding: 18px 0 6px;
}

.hx-att-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hx-att-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  border: 1px solid var(--sep);
  border-radius: 9px;
  background: var(--bg);
}

.att-info {
  min-width: 0;
  flex: 1;
}

.att-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--t1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.att-meta {
  font-size: 11.5px;
  color: var(--t3);
  margin-top: 2px;
}

.att-ops {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
</style>
