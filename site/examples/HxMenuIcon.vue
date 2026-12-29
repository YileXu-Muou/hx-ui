<script setup lang="ts">
import { HxMenuIcon, type MenuIconName } from '@hx/ui'

const labels:Record<MenuIconName,string>={
  sales:'销售',finance:'财务',hr:'人事',system:'系统',
  ai:'智能助手',treasury:'资金',invoice:'发票',bizfin:'业财',
  payroll:'薪资',ledger:'台账',calendar:'日历',contract:'合同',
  project:'项目',workbench:'工作台',report:'报表',folder:'文件夹',
}
</script>

<template>
  <div class="menu-samples">
    <div v-for="(label,icon) in labels" :key="icon">
      <HxMenuIcon :name="icon" :size="24" />
      <span>{{ label }}</span>
      <code>{{ icon }}</code>
    </div>
  </div>
</template>

<style scoped>
.menu-samples {display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:20px 6px}
.menu-samples>div {display:grid;justify-items:center;gap:6px}
.menu-samples svg {color:var(--blue)}
.menu-samples code {font-size:12px;color:var(--t3)}
</style>
