<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { FileAttachmentBox, HxDetailCard, HxDetailDrawer, HxKvGrid, HxPageHeader, HxText, fmtMoney,
  type Attachment, type HxUploadContext } from '@hx/ui'
const open=ref(false), tab=ref('info'), fail=ref(false)
const items=ref<Attachment[]>([])
const files=new Map<Attachment['id'],{url:string;type:string}>()
const pdf=ref(''), image=ref('')
let next=1
async function upload(file:File,{signal,progress}:HxUploadContext) {
  for (let i=1;i<=4;i++) {
    await new Promise(resolve=>setTimeout(resolve,180))
    if (signal.aborted) return
    progress(i*25)
  }
  if (fail.value) {
    fail.value=false
    throw Error('上传中断，请重试')
  }
  const id=next++, url=URL.createObjectURL(file)
  files.set(id,{url,type:file.type})
  items.value.push({id,name:file.name,size:Math.ceil(file.size/1024)+' KB',thumbnail:file.type.startsWith('image/') ? url : undefined})
}
function remove(item:Attachment) {
  const file=files.get(item.id)
  if (file) URL.revokeObjectURL(file.url)
  files.delete(item.id)
  items.value=items.value.filter(i=>i.id!==item.id)
}
function download(item:Attachment) {
  const file=files.get(item.id)
  if (!file) return
  const a=document.createElement('a')
  a.href=file.url
  a.download=item.name
  a.click()
}
function preview(item:Attachment) {
  const file=files.get(item.id)
  if (file?.type==='application/pdf') pdf.value=file.url
  else if (file?.type.startsWith('image/')) image.value=file.url
}
onBeforeUnmount(()=>files.forEach(file=>URL.revokeObjectURL(file.url)))
</script>
<template>
  <section class="hx-page">
    <HxPageHeader title="设计资料" subtitle="HX-3024">
      <el-button type="primary" @click="open=true">查看项目</el-button>
    </HxPageHeader>
    <HxKvGrid :items="[{label:'项目',value:'展示台打样'},{label:'附件数',value:items.length}]" />
    <HxDetailDrawer v-model="open" v-model:active-tab="tab" title="展示台打样" status-label="进行中"
      :tabs="[{key:'info',label:'概况'},{key:'files',label:'附件',count:items.length}]">
      <HxDetailCard v-show="tab==='info'" title="项目资料">
        <HxKvGrid :items="[{label:'预算',value:fmtMoney('4500')},{label:'交付方式',value:'现场安装'}]" />
        <HxText value="HX-3024-REV02" copyable monospace />
      </HxDetailCard>
      <div v-show="tab==='files'">
        <p>最多 5 个文件，每个不超过 5 MB，支持 PNG、JPEG 和 PDF。</p>
        <el-checkbox v-model="fail">模拟一次上传失败</el-checkbox>
        <FileAttachmentBox :items="items" :request="upload" multiple drop paste reject-duplicates
          accept="image/png,image/jpeg,application/pdf" :limit="5" :max-bytes="5*1024*1024"
          previewable batch-download @preview="preview" @remove="remove" @download="download"
          @download-all="list=>list.forEach(download)" />
      </div>
    </HxDetailDrawer>
    <el-image-viewer v-if="image" :url-list="[image]" teleported @close="image=''" />
    <el-dialog :model-value="!!pdf" title="PDF 预览" append-to-body destroy-on-close @close="pdf=''">
      <iframe v-if="pdf" title="PDF 文档" :src="pdf" style="width:100%;height:62vh;border:none" />
    </el-dialog>
  </section>
</template>
