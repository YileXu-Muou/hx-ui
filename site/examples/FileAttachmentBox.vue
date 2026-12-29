<script setup lang="ts">
import { ref } from 'vue'
import { FileAttachmentBox, type Attachment } from '@hx/ui'

const files = new Map<number,File>()
const items = ref<Attachment[]>([])
let next = 1
const visible = ref(false), title = ref(''), previewText = ref('')
function upload(file: File) {
  const id = next++
  files.set(id, file)
  items.value.push({id, name:file.name, size:file.size + ' B'})
}
async function preview(row: Attachment) {
  const file = files.get(Number(row.id))
  if (!file) return
  title.value = row.name
  previewText.value = file.type === 'text/plain' && file.size <= 65536
    ? await file.text() : '演示仅预览不超过 64 KB 的纯文本文件。'
  visible.value = true
}
function download(row: Attachment) {
  const file = files.get(Number(row.id))
  if (!file) return
  const link = document.createElement('a')
  link.download = row.name
  link.href = URL.createObjectURL(file)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
function remove(row: Attachment) {
  files.delete(Number(row.id))
  items.value = items.value.filter(item => item.id !== row.id)
}
</script>

<template>
  <FileAttachmentBox :items="items" previewable @preview="preview"
    @upload="upload" @download="download" @remove="remove" />
  <el-dialog v-model="visible" :title="title" width="min(480px, 92vw)" append-to-body>
    <div style="white-space: pre-wrap; overflow-wrap: anywhere">{{ previewText }}</div>
  </el-dialog>
</template>
