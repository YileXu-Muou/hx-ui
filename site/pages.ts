import type { Component } from 'vue'
const demos=import.meta.glob<Component>('./pages/*.vue',{eager:true,import:'default'})
const code=import.meta.glob<string>('./pages/*.vue',{eager:true,query:'?raw',import:'default'})
export const pages=[
  ['List','标准列表','组合查询、排序和个人视图。勾选后翻页，或选中全部匹配项再排除个别记录。'],
  ['Edit','主从表编辑','双击明细修改数量，试着添加空行后保存，再从错误摘要跳回单元格。'],
  ['Tree','分类列表','左侧切换分类，右侧在该分类中继续搜索。'],
  ['Detail','综合详情','在详情页签中管理附件。选中图片或 PDF 可预览，文件只留在当前页面。'],
  ['Import','批量导入','下载示例文件后重新导入，核对列映射、校验结果和本次导入的记录。'],
  ['Overview','数据概览','切换统计范围，观察指标和明细同步变化。'],
  ['Form','分组表单','先保存空表单查看错误定位。试试重复编号、跨字段规则和关闭前的修改确认。'],
  ['Picker','选择与回填','在抽屉内跨页选择，确认后批量回填。按 Esc 可逐层返回。'],
].map(([id,title,note])=>{
  const path='./pages/'+id+'.vue'
  return {id:'pages/'+id,title,note,component:demos[path],source:code[path].trim(),group:'页面示例'}
})
