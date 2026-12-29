import { workbook } from '../src/gridEngine/core/grid-export.js'
import { checkGrid } from './grid-browser.mjs'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const pkg = JSON.parse(readFileSync('package.json'))
mkdirSync('artifacts',{recursive:true})
// verify has built dist already. Keep prepare output out of the JSON stream.
const [packed] = JSON.parse(execFileSync('npm',['pack','--ignore-scripts','--pack-destination','artifacts','--json']))
assert(packed.files.every(f => f.path.startsWith('dist/') || ['package.json','README.md','NOTICE.md'].includes(f.path)))
assert(packed.files.some(f=>f.path==='NOTICE.md'))
const cwd = mkdtempSync(join(tmpdir(),'hx-ui-consumer-'))
const run = (cmd, ...args) => execFileSync(cmd,args,{cwd,stdio:'inherit'})
const write = (file,text) => writeFileSync(join(cwd,file),text)
const install = (...modules) => run('npm','install','--no-audit','--no-fund','--prefer-offline','--cache',resolve('artifacts/npm-cache'),...modules)
const errors = []
let browser
try {
  const dependencies = Object.fromEntries(Object.entries(pkg.devDependencies).filter(([k])=>k !== 'playwright'))
  write('package.json',JSON.stringify({name:'isolated-check',type:'module',private:true,dependencies}))
  install(resolve('artifacts',packed.filename))
  assert.deepEqual(Object.keys(pkg.peerDependencies).sort(), ['@element-plus/icons-vue','element-plus','vue'])
  assert(!existsSync(join(cwd, 'node_modules/@hx/ui/vendor')))
  write('tsconfig.json',JSON.stringify({compilerOptions:{target:'ES2022',module:'ESNext',moduleResolution:'Bundler',strict:true,skipLibCheck:true}}))
  write('vite.config.js',`import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default {plugins:[vue(),viteSingleFile()]}`)
  write('index.html','<!doctype html><html class="hx-ui"><head><meta charset="UTF-8"></head><body><div id="app"></div><script type="module" src="/main.ts"></script></body></html>')
  browser = await chromium.launch({headless:true})
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  for(const [example,selector] of [['HxMoneyInput','.hx-money-wrap input'],['HxGrid','.hx-cell-link'],['GridPages','#result'],['GridEngine','tr[data-row]'],['CoreFeatures','#features'],['FeedbackFlows','#feedback'],['Pages','#pages']]) {
    const dir = example.startsWith('Grid') || ['CoreFeatures','FeedbackFlows','Pages'].includes(example) ? 'tests/fixtures/' : 'site/examples/'
    if (example==='Pages') {
      for (const name of ['List','Tree','Detail','Overview','Form','Picker','Edit','Import']) {
        write(name+'.vue',readFileSync('site/pages/'+name+'.vue'))
      }
    }
    if (example==='CoreFeatures') {
      for (const id of ['HxSearchBar','HxAdvancedFilter','HxRemoteSelect','HxLookup','HxTreeSelect','HxTreePanel','HxEditableTable','HxImport','useFormGuard']) {
        write('Demo'+id+'.vue',readFileSync('site/examples/'+id+'.vue'))
      }
    }
    if (example==='FeedbackFlows') {
      for (const id of ['HxIcon','HxLoading','HxSkeleton','HxProgress','HxMessage','HxConfirm','HxEmpty','HxLoadError','HxDisplayPreferences']) {
        write('Demo'+id+'.vue',readFileSync('site/examples/'+id+'.vue'))
      }
    }
    write('App.vue',readFileSync(dir+example+'.vue'))
    write('main.ts',`import {createApp} from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import '@hx/ui/style.css'
import App from './App.vue'
createApp(App).use(ElementPlus).mount('#app')`)
    run('node_modules/.bin/vue-tsc','--noEmit')
    run('node_modules/.bin/vite','build','--logLevel','warn')
    await page.goto(pathToFileURL(join(cwd,'dist/index.html')).href)
    await page.locator(selector).first().waitFor()
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--blue').trim()),'#245bdb')
    if (example === 'CoreFeatures') {
      await page.locator('.hx-remote .el-select__wrapper').click()
      await page.getByRole('button',{name:'重试',exact:true}).click()
      await page.locator('.el-select-dropdown__item:visible').filter({hasText:'零号'}).click()
      await page.getByText('0||0',{exact:true}).waitFor()
      await page.getByText('选择数据',{exact:true}).click()
      const dialog=page.locator('.el-dialog:visible')
      await dialog.locator('td').filter({hasText:'一号'}).click()
      await dialog.locator('tr[aria-selected=true]').filter({hasText:'一号'}).waitFor()
      await dialog.locator('td').filter({hasText:'零号'}).dblclick()
      await dialog.waitFor({state:'hidden'})
      await page.getByText('0|0|0',{exact:true}).waitFor()
      await page.getByText('导入 Excel',{exact:true}).click()
      const file=workbook([['名称'],['测试']])
      await dialog.locator('input[type=file]').setInputFiles({
        name:'sample.xlsx',mimeType:file.type,buffer:Buffer.from(await file.arrayBuffer()),
      })
      const confirm=page.getByRole('button',{name:'确认导入'})
      await confirm.click()
      await dialog.getByText('导入失败，请重试').waitFor()
      await confirm.click()
      await dialog.waitFor({state:'hidden'})
      await page.getByText('0|0|2',{exact:true}).waitFor()
    }
    if (example === 'FeedbackFlows') {
      const grid=page.locator('[data-testid=grid-loading-skeleton]')
      await grid.locator('.hx-skeleton-line').first().waitFor()
      assert.equal(await grid.locator('.hx-skeleton-line').first().locator('.hx-skel').count(),3)
      assert.equal(await page.locator('.hx-progress-track').evaluate(el=>el.getBoundingClientRect().height),6)
      assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'),'100')
      await page.getByRole('img',{name:'查询'}).waitFor()
      await page.locator('[data-icon=sales]').waitFor()
      await page.locator('.hx-dots').waitFor()
      await page.locator('#finish').click()
      await page.getByText('第一行').waitFor()
      await page.locator('#refresh').click()
      await page.locator('[data-testid=grid-loading-overlay]').waitFor()
      await page.getByText('第一行').waitFor()
      await page.locator('#open').click()
      const skeleton=page.locator('[data-testid=form-loading-skeleton] .hx-skeleton-form')
      await skeleton.waitFor()
      assert.equal(await skeleton.locator('.hx-skeleton-label').count(),6)
      await page.keyboard.press('Escape')
      await skeleton.waitFor({state:'hidden'})
    }
    if (example === 'Pages') {
      await page.getByText('0.00|$100.00|50.00%|7.00',{exact:true}).waitFor()
      assert.equal(await page.locator('#pages .p-head').count(),8)
      await page.locator('#pages input[data-row-checkbox]').nth(1).click()
      await page.getByText('已选 1 项',{exact:true}).waitFor()
      const local=page.locator('#local')
      const box=local.locator('input[data-row-checkbox]').first()
      await box.click()
      await local.locator('.btn-next').click()
      await local.locator('[aria-label="选择行 2"]').waitFor()
      await box.click()
      await local.locator('.btn-prev').click()
      await local.getByText('本地选择 2').waitFor()
      assert(await box.isChecked())
      await page.locator('#round').click()
      await page.locator('#layout').filter({hasText:/b\/left\/false\/183\|id.+a\/\/true/}).waitFor()
      await page.locator('#open-detail').click()
      await page.locator('#open-form').click()
      assert.equal(await page.locator('.hx-fd-panel .hx-fd-hint').count(),0)
      await page.keyboard.press('Control+Enter')
      assert.equal(await page.locator('#save-count').textContent(),'1')
      await page.keyboard.press('Escape')
      await page.locator('#save-count').waitFor({state:'hidden'})
      assert(await page.locator('#open-form').evaluate(el=>el===document.activeElement))
      await page.keyboard.press('Escape')
      await page.locator('#open-form').waitFor({state:'hidden'})
    }
    if (example === 'GridEngine') await checkGrid(page)
    if (example === 'GridPages') {
      const ids = () => page.locator('input[data-row-checkbox]').evaluateAll(nodes => nodes.map(n=>n.ariaLabel))
      const result = () => page.locator('#result').innerText()
      await page.locator('[aria-label="排序 编号"]').click()
      assert.deepEqual(await ids(),['选择行 1','选择行 2'])
      await page.locator('[aria-label="全选当前页"]').click()
      assert.equal(await result(),'1|asc|1|2|0')
      await page.locator('.btn-next').click()
      assert.deepEqual(await ids(),['选择行 3'])
      assert.equal(await result(),'1|asc|1|0|0')
      await page.locator('#server').click()
      await page.locator('[aria-label="排序 编号"]').click()
      assert.deepEqual(await ids(),['选择行 3','选择行 2'])
      await page.locator('input[data-row-checkbox]').first().click()
      assert.equal(await result(),'2|asc|1|1|0')
      await page.locator('input[data-row-checkbox]').first().click()
      await page.locator('.hx-op-btn').first().click()
      await page.locator('.btn-next').click()
      assert.equal(await result(),'2|asc|2|0|3')
    }
    assert.deepEqual(errors,[])
    console.log('Independent package consumer OK:',example)
  }
} finally {
  await browser?.close()
  rmSync(cwd,{recursive:true,force:true})
}
