// Run on a synthetic page in a disposable profile. Never use a signed-in profile.
const {chromium} = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const os = require('node:os')
const src = path.resolve(__dirname, '../extension')
const fixture = '<!doctype html><aside><nav style="width:270px;height:700px"></nav></aside><textarea id="native">untouched</textarea>'
const url = 'https://chatgpt.com/c/abc-1?private=123#test'
async function run(channel, inspect) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'dot-test-'))
  const ext = path.join(dir,'extension')
  fs.cpSync(src,ext,{recursive:true})
  if (inspect) {
    const file = path.join(ext,'panel.js')
    fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace("mode: 'closed'", "mode: 'open'"))
  }
  const ctx = await chromium.launchPersistentContext(path.join(dir,'profile'),{
    headless:true, channel, args:channel === 'chrome' ? ['--enable-unsafe-extension-debugging'] :
      ['--disable-extensions-except='+ext,'--load-extension='+ext],
    ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1100,height:800}
  })
  try {
    if (channel === 'chrome') {
      // Chrome's extension test API, restricted to this disposable automation pipe.
      const session = await ctx.browser().newBrowserCDPSession()
      await session.send('Extensions.loadUnpacked',{path:ext})
    }
    const p = ctx.pages()[0]
    p.setDefaultTimeout(4000)
    const requests = []
    const errors = []
    p.on('pageerror',e=>errors.push(e.message))
    await ctx.route('**/*',route=>{
      const req=route.request()
      if (req.resourceType()==='document' && req.url().startsWith('https://chatgpt.com/'))
        return route.fulfill({contentType:'text/html',body:fixture})
      requests.push(req.url())
      return route.abort()
    })
    await p.goto(url)
    console.log(channel,ctx.browser().version(),inspect?'instrumented':'release')
    await p.locator('nav > div').waitFor()
    const worker=ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker')
    const record=()=>worker.evaluate(async()=> (await chrome.storage.local.get('record')).record)
    if (!inspect) {
      await p.mouse.click(65,30)
      await p.waitForTimeout(400)
      assert.equal((await record()).data.open,true)
      assert.deepEqual(errors,[])
      return
    }
    const click = name => p.getByRole('button',{name,exact:true}).click()
    const add = async (name) => {
      await click('加入当前')
      await p.getByPlaceholder('任务名称').fill(name)
      await p.getByPlaceholder('分组',{exact:false}).last().fill('项目')
      await click('保存')
      await p.getByText(name,{exact:true}).waitFor()
    }
    await click('展开或折叠任务')
    await add('Alpha')
    await click('加入当前')
    await p.getByText('该对话已经加入').waitFor()
    await click('‹ 返回任务')
    await p.goto('https://chatgpt.com/g/g-test/c/b-2')
    await add('Beta')
    await click('编辑 Beta')
    await p.getByPlaceholder('任务名称').fill('Gamma')
    await click('↑ 上移')
    await p.getByText('Gamma',{exact:true}).waitFor()
    assert.deepEqual(await p.locator('details a').allTextContents(),['Gamma','Alpha'])
    await p.getByTitle('收藏',{exact:true}).first().click()
    await p.getByTitle('取消收藏').waitFor()
    await click('仅看收藏')
    assert.equal(await p.locator('details a').count(),1)
    await click('仅看收藏')
    await p.getByPlaceholder('搜索任务或分组').fill('ALP')
    assert.equal(await p.locator('details a').count(),1)
    await p.locator('details a').click()
    await p.waitForURL('https://chatgpt.com/c/abc-1')
    await click('新建任务')
    await p.getByLabel('任务要求').fill('临时草稿')
    assert.match(await p.getByLabel('提示词预览').inputValue(),/临时草稿/)
    assert.equal(await p.getByText('打开 Dot ↗').getAttribute('href'),'https://chatgpt.com/dots')
    const select = p.getByLabel('模型偏好')
    const preview = p.getByLabel('提示词预览')
    assert.equal(await select.inputValue(),'自动')
    assert.match(await preview.inputValue(),/模型选择：自动/)
    for (const choice of ['Instant','GPT-6 Pro','GPT-6.3 Astra']) {
      await select.selectOption(choice)
      assert.ok((await preview.inputValue()).includes('模型偏好：'+choice))
    }
    await select.selectOption('自定义')
    await click('复制提示词')
    await p.getByText('请填写模型名称').waitFor()
    await p.getByPlaceholder('填写官方模型名称').fill('TestModel')
    assert.match(await preview.inputValue(),/模型偏好：TestModel/)
    await select.selectOption('自动')
    assert.doesNotMatch(await preview.inputValue(),/TestModel/)
    await click('复制提示词')
    await p.locator('[role=status]').filter({hasText:/已复制|Ctrl/}).waitFor()
    console.log(await p.locator('[role=status]').textContent())
    assert.doesNotMatch(JSON.stringify(await record()),/临时草稿|TestModel|private/)
    await click('‹ 返回任务')
    await click('导入与导出')
    const dl = p.waitForEvent('download')
    await click('导出 JSON')
    const data = JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'))
    assert.deepEqual(data,(await record()).data)
    const load = async obj => {
      await p.locator('input[type=file]').setInputFiles({name:'config.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))})
      await click('检查导入文件')
    }
    await load({...data,tasks:[{...data.tasks[0],url:'https://evil.example/c/id'}]})
    await p.getByText(/请打开独立/).waitFor()
    assert.deepEqual(data,(await record()).data)
    await load(data)
    await click('确认导入 2 项')
    await click('编辑 Gamma')
    await click('移除')
    await click('确认从本地移除')
    await p.getByText('Alpha',{exact:true}).waitFor()
    await p.evaluate(()=>document.documentElement.classList.add('dark'))
    await p.setViewportSize({width:360,height:600})
    await p.locator('.dark.float').waitFor()
    assert.ok((await p.locator('section').boundingBox()).width<=360)
    await p.evaluate(()=>document.querySelector('aside').remove())
    await p.setViewportSize({width:1100,height:800})
    await p.locator('.float').waitFor()
    assert.equal(await p.locator('#native').inputValue(),'untouched')
    await click('隐藏，点击扩展图标恢复')
    await p.locator('section').waitFor({state:'detached'})
    await worker.evaluate(async()=>{
      const [tab] = await chrome.tabs.query({active:true,lastFocusedWindow:true})
      await chrome.tabs.sendMessage(tab.id,'toggle')
    })
    await p.locator('section').waitFor()
    const start = Date.now()
    await worker.evaluate(async()=>{
      const record=(await chrome.storage.local.get('record')).record
      record.data.hidden=false
      record.data.tasks=Array.from({length:1000},(_,i)=>({name:'Item '+i,group:'group',star:false,url:'https://chatgpt.com/c/'+i}))
      record.revision++
      await chrome.storage.local.set({record})
    })
    await p.locator('details a').nth(999).waitFor({state:'attached'})
    assert.equal(await p.locator('details a').count(),1000)
    console.log('1000 tasks ms',Date.now()-start)
    assert.deepEqual(errors,[])
    await p.getByPlaceholder('搜索任务或分组').fill('Item 999')
    assert.equal(await p.locator('details a').count(),1)
    assert.deepEqual(requests,[])
  } finally {
    await ctx.close()
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})
  }
}
;(async()=>{
  for (const channel of process.argv.slice(2)) {
    try { await run(channel,false); await run(channel,true); console.log('PASS',channel) }
    catch(e) { console.error(e); process.exitCode=1 }
  }
})()
