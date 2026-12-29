import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const pkg = JSON.parse(readFileSync('package.json'))
mkdirSync('artifacts',{recursive:true})
const [packed] = JSON.parse(execFileSync('npm',['pack','--pack-destination','artifacts','--json']))
assert(packed.files.every(f => f.path.startsWith('dist/') || ['package.json','README.md'].includes(f.path)))
const cwd = mkdtempSync(join(tmpdir(),'hx-ui-consumer-'))
const run = (cmd, ...args) => execFileSync(cmd,args,{cwd,stdio:'inherit'})
const write = (file,text) => writeFileSync(join(cwd,file),text)
const install = (...modules) => run('npm','install','--no-audit','--no-fund','--prefer-offline','--cache',resolve('artifacts/npm-cache'),...modules)
const errors = []
let browser
try {
  const dependencies = Object.fromEntries(Object.entries(pkg.devDependencies).filter(([k])=>!['playwright','yb-grid'].includes(k)))
  write('package.json',JSON.stringify({name:'isolated-check',type:'module',private:true,dependencies}))
  install(resolve('artifacts',packed.filename))
  assert(!existsSync(join(cwd,'node_modules/yb-grid')))
  write('tsconfig.json',JSON.stringify({compilerOptions:{target:'ES2022',module:'ESNext',moduleResolution:'Bundler',strict:true,skipLibCheck:true}}))
  write('vite.config.js',`import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default {plugins:[vue(),viteSingleFile()]}`)
  write('index.html','<!doctype html><html class="hx-ui"><body><div id="app"></div><script type="module" src="/main.ts"></script></body></html>')
  browser = await chromium.launch({headless:true})
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  for(const [example,selector] of [['YsMoneyInput','.ys-money-wrap input'],['ServerYbGrid','.ys-cell-link']]) {
    if(example==='ServerYbGrid') install(resolve('vendor/yb-grid-1.2.0.tgz'))
    write('App.vue',readFileSync('site/examples/'+example+'.vue'))
    write('main.ts',`import {createApp} from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
${example==='ServerYbGrid'?"import 'yb-grid/style.css'":''}
import '@hx/ui/style.css'
import App from './App.vue'
createApp(App).use(ElementPlus).mount('#app')`)
    run('node_modules/.bin/vue-tsc','--noEmit')
    run('node_modules/.bin/vite','build','--logLevel','warn')
    await page.goto(pathToFileURL(join(cwd,'dist/index.html')).href)
    await page.locator(selector).first().waitFor()
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--blue').trim()),'#245bdb')
    assert.deepEqual(errors,[])
    console.log('Independent package consumer OK:',example)
  }
} finally {
  await browser?.close()
  rmSync(cwd,{recursive:true,force:true})
}
