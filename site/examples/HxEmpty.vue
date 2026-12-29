<script setup lang="ts">
import { ref } from 'vue'
import { HxEmpty } from '@hx/ui'
const states=['empty','search','forbidden','offline','error'] as const
const labels=['暂无数据','没有结果','无权限','网络异常','加载失败']
const index=ref(1)
</script>
<template>
  <div style="display:flex;flex-wrap:wrap;gap:12px">
    <el-button v-for="(label,i) in labels" :key="label" link :type="i===index?'primary':'default'"
      style="margin:0" @click="index=i">{{ label }}</el-button>
  </div>
  <HxEmpty :variant="states[index]" :description="index===1?'没有匹配的订单':undefined"
    :action="index===1?'清除筛选':undefined" @action="index=0" />
</template>
