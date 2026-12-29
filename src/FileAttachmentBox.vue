<script setup lang="ts">
import { ref } from 'vue'
import HxLoadError from './ui/HxLoadError.vue'

export interface Attachment { id: number | string; name: string; size?: string; created_at?: string }
defineProps<{ items: Attachment[]; loading?: boolean; error?: string; title?: string; readonly?: boolean; previewable?: boolean }>()
const emit = defineEmits<{
  upload: [file: File]
  download: [item: Attachment]
  preview: [item: Attachment]
  remove: [item: Attachment]
  retry: []
}>()
const input = ref<HTMLInputElement>()
function pick(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  field.value = ''
  if (file) emit('upload', file)
}
</script>

<template>
  <div class="attach-box">
    <template v-if="!readonly">
      <input type="file" ref="input" hidden :disabled="loading" @change="pick" />
      <button class="hx-upload-drop" type="button" :disabled="loading" @click="input?.click()">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5m5-5v12"/>
        </svg>
        <span class="drop-main">{{ loading ? '处理中…' : '点击上传' + (title || '附件') }}</span>
      </button>
    </template>
    <HxLoadError v-if="error" :message="error" @retry="emit('retry')" />
    <el-skeleton v-if="loading && !items.length" animated :rows="2" />
    <div v-else-if="!items.length && !error" class="attach-empty">暂无已上传附件</div>
    <div v-else class="hx-att-list">
      <div v-for="row in items" :key="row.id" class="hx-att-row">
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
