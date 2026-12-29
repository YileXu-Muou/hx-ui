import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

mkdirSync('artifacts/visual',{recursive:true})
const browser=await chromium.launch({headless:true})
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
const url=pathToFileURL('showcase/index.html').href
const errors=[]
page.setDefaultTimeout(4800)
page.on('pageerror',e=>errors.push(e.message))
page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text().slice(0,180))})
await page.context().setOffline(true)
// A local clipboard double exercises success and denied permissions without touching the system clipboard.
await page.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){
    if(window.denyCopy) throw new Error('disabled')
    window.copiedCode=text
  }}})
})
const loc=s=>page.locator(s)
const live=loc('.live')
const button=(name,scope=live)=>scope.getByRole('button',{name,exact:true})
const shot=name=>page.screenshot({path:'artifacts/visual/'+name+'.png',animations:'disabled'})
const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url())
const open=async id=>{
  await page.goto(url+'#'+id)
  await loc(id==='icons'?'.atlas':'.stage.'+id).waitFor()
  await fit()
}
const css=(selector,key)=>loc(selector).first().evaluate((el,k)=>getComputedStyle(el)[k],key)
async function check(id,run) {
  try {
    await open(id)
    await run()
    console.log('Visual interaction OK:',id)
  } catch (e) {
    console.error(id,e.message)
    errors.push(id)
    await shot('failed-'+id)
    await page.goto('about:blank')
  }
}
try {
  await check('icons',async()=>{
    const all=loc('.icon-matrix button')
    assert.equal(await all.count(),400)
    const registry=await all.evaluateAll(buttons=>buttons.map(b=>{
      const svg=b.querySelector('svg')
      return [b.dataset.name,svg?.getAttribute('viewBox'),svg?.innerHTML]
    }))
    assert(registry.every(([,box,content])=>box==='0 0 24 24' && content))
    assert.equal(new Set(registry.map(([, ,shape])=>shape)).size,400)
    await shot('icons')
    const search=page.getByRole('searchbox',{name:'搜索图标'})
    await page.keyboard.press('Control+k')
    assert(await search.evaluate(e=>e===document.activeElement))
    await search.fill('入库')
    await loc('button[data-name="package-plus"]').waitFor()
    await search.fill('Refresh')
    await loc('button[data-name="refresh"]').waitFor()
    await page.getByLabel('图标尺寸').press('ArrowRight')
    await page.getByLabel('图标线宽').press('ArrowRight')
    await loc('button[data-name="refresh"]').click()
    await page.getByText('已复制',{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>window.copiedCode),'<HxIcon name="refresh" :size="25" :stroke-width="2" />')
    assert.equal(await loc('.proof svg').getAttribute('stroke-width'),'2')
    await loc('.icon-filters button').filter({hasText:'商品与仓储'}).click()
    assert.equal(await search.inputValue(),'')
    assert(await all.count()>10 && await all.count()<400)
    await page.evaluate(()=>{window.denyCopy=true})
    await loc('button[data-name="warehouse"]').click()
    await page.getByText('请手动复制').waitFor()
    assert.match(await page.getByLabel('图标代码').inputValue(),/warehouse/)
    await search.fill('无匹配词条')
    await button('查看全部图标',page).click()
    assert.equal(await all.count(),400)
    await button('切换主题',page).click()
    await loc('html.dark').waitFor()
    await shot('icons-dark')
    for (const width of [1024,768,390,320]) {
      await page.setViewportSize({width,height:844})
      await fit()
    }
    await page.setViewportSize({width:390,height:844})
    await page.getByLabel('图标分类').selectOption('图表与分析')
    await loc('button[data-name="chart-pie"]').waitFor()
    await shot('icons-mobile')
    await button('切换主题',page).click()
  })
  await page.setViewportSize({width:1440,height:960})
  await check('HxMenuIcon',async()=>{
    assert.equal(await live.locator('svg[data-icon]').count(),16)
    await loc('.browse-icons').click()
    await loc('.atlas').waitFor()
  })
  await check('HxDisplayPreferences',async()=>{
    const choose=async value=>{
      await live.locator('.motion input[value="'+value+'"]').check()
      await loc('html[data-hx-motion="'+value+'"]').waitFor()
    }
    await choose('off')
    await page.reload()
    await loc('html[data-hx-motion=off]').waitFor()
    assert(await live.locator('.motion input[value=off]').isChecked())
    for (const [mode,name] of [['off','none'],['standard','hx-spin'],['reduced','none'],['system','none']]) {
      await open('HxDisplayPreferences')
      await choose(mode)
      await open('HxIcon')
      assert.equal(await css('.live svg[data-icon=refresh]','animationName'),name)
      assert.equal(await live.getByRole('img',{name:'删除'}).count(),1)
    }
    await page.emulateMedia({reducedMotion:'no-preference'})
    assert.equal(await css('.live svg[data-icon=refresh]','animationName'),'hx-spin')
    await page.emulateMedia({reducedMotion:'reduce'})
  })
  await check('HxLoading',async()=>{
    const action=button('刷新数据')
    const width=(await action.boundingBox()).width
    await action.click()
    assert(await action.isDisabled())
    assert(Math.abs((await action.boundingBox()).width-width)<1)
    await live.locator('[data-phase=extended] .hx-skeleton').waitFor()
    await live.locator('[data-phase=slow]').getByText('正在刷新，请稍候…').waitFor()
    await live.locator('.hx-loading-overlay[data-phase=idle]').waitFor()
    assert(await action.isEnabled())
  })
  await check('HxSkeleton',async()=>{
    for (const [name,variant] of [['文本','text'],['卡片','card'],['表格','table'],['表单','form'],['头像','avatar'],['图片','image']]) {
      await button(name).click()
      await live.locator('.hx-skeleton-'+variant+'[aria-busy=true]').waitFor()
    }
  })
  await check('HxProgress',async()=>{
    const bars=live.getByRole('progressbar')
    assert.equal(await bars.count(),3)
    assert.equal(await bars.last().getAttribute('aria-valuenow'),null)
    const circle=await bars.nth(1).boundingBox()
    assert(circle.width>80 && Math.abs(circle.height-circle.width)<2)
    await live.getByRole('slider').press('Home')
    assert.equal(await bars.first().getAttribute('aria-valuenow'),'0')
    await live.getByRole('slider').press('End')
    assert.equal(await bars.nth(1).getAttribute('aria-valuenow'),'100')
    await button('取消').click()
    await button('重试').click()
    await live.getByText('正在检查数据').waitFor()
    await shot('progress')
  })
  await check('HxMessage',async()=>{
    await button('保存成功').click()
    await button('保存成功').click()
    await loc('.hx-message .el-badge__content').filter({hasText:'2'}).waitFor()
    assert.equal(await loc('.hx-message').count(),1)
    await button('归档并提示撤销').click()
    await button('撤销',page).click()
    await button('归档并提示撤销').waitFor()
  })
  await check('HxConfirm',async()=>{
    const box=loc('.hx-confirm')
    await button('普通确认').click()
    await button('取消',box).click()
    await live.getByText('已取消').waitFor()
    await box.waitFor({state:'hidden'})
    await button('批量删除').click()
    await box.getByText(/共 3 项/).waitFor()
    await box.locator('input').fill('确认')
    await button('确认删除',box).click()
    await box.getByText('输入内容与确认文字不一致').waitFor()
    assert((await box.boundingBox()).width<=440)
    await shot('confirm')
    await box.locator('input').fill('删除')
    await button('确认删除',box).click()
    await live.getByText('已确认').waitFor()
    await box.waitFor({state:'hidden'})
  })
  await check('HxEmpty',async()=>{
    await button('清除筛选').click()
    await live.locator('.el-empty__description').getByText('暂无数据').waitFor()
    await button('无权限').click()
    await live.getByText('暂无访问权限').waitFor()
  })
  await check('HxLoadError',async()=>{
    await live.getByText('整页提示').click()
    await live.locator('.hx-empty').waitFor()
    await button('重新加载').click()
    assert(await button('重新加载').isDisabled())
    await button('再次模拟失败').waitFor()
  })
  await check('HxGrid',async()=>{
    await button('刷新').click()
    await live.locator('.hx-top-progress').waitFor()
    assert.equal(await live.locator('.hx-grid-refresh-overlay').count(),0)
    await live.getByText('轻型支架',{exact:true}).waitFor()
  })
  assert.deepEqual(errors,[])
} finally { await browser.close() }
