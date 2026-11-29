/* 「口径与证据」开关：默认收起图下的来源行、证据边界、范围说明；打开后全部展开；状态记在 localStorage、跨页保持。
   收起不是删除——每一条注记仍在 DOM 里、文字完整。图表的放大 / 导出 / 重置按钮悬停或聚焦才出现；触屏常驻但放轻。
   这套检查用站点的默认状态（不带 _evidence.cjs 的预置开关）。 */
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.env.ATLAS_URL||'http://127.0.0.1:8000'
;(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})})
 const errors=[]
 const open=async(context,url,wait='.chart-figure')=>{const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.goto(base+url,{waitUntil:'networkidle'});await page.locator(wait).first().waitFor();await page.waitForTimeout(500);return page}
 const attr=page=>page.evaluate(()=>document.documentElement.hasAttribute('data-evidence'))
 const stored=page=>page.evaluate(()=>localStorage.getItem('atlas-evidence'))
 const shown=(page,selector)=>page.locator(selector).first().isVisible()

 // ── 桌面：默认收起 ────────────────────────────────
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
 let page=await open(context,'/medals?tab=compare')
 assert.equal(await attr(page),false,'默认不应带 data-evidence')
 const toggle=page.locator('.evidence-toggle')
 assert.equal(await toggle.count(),1,'章节页只有一个开关')
 assert.equal(await toggle.getAttribute('aria-pressed'),'false')
 assert.match(await toggle.innerText(),/口径与证据/)
 const sources=page.locator('.chart-figure > .chart-source')
 assert.ok(await sources.count()>0,'图下的来源行仍在 DOM 里')
 assert.equal(await shown(page,'.chart-figure > .chart-source'),false,'来源行默认收起')
 assert.ok((await sources.first().textContent()).trim().length>0,'收起的来源行文字完整')
 assert.equal(await shown(page,'.chart-kind'),false,'图类型小字不显示')

 // 图表工具：悬停 / 聚焦才出现
 const figure=page.locator('.chart-figure').first(),tools=figure.locator('.chart-tools')
 await page.mouse.move(2,2);await page.waitForTimeout(350)
 assert.equal(await tools.evaluate(e=>getComputedStyle(e).opacity),'0','未悬停时工具栏透明')
 await figure.scrollIntoViewIfNeeded();await figure.hover();await page.waitForTimeout(350)
 assert.equal(await tools.evaluate(e=>getComputedStyle(e).opacity),'1','悬停时工具栏显现')
 await page.mouse.move(2,2);await page.waitForTimeout(350)
 await figure.getByRole('button',{name:/放大/}).focus();await page.waitForTimeout(350)
 assert.equal(await tools.evaluate(e=>getComputedStyle(e).opacity),'1','键盘聚焦时工具栏显现')
 assert.ok(await figure.getByRole('button',{name:/导出/}).count()===1&&await figure.getByRole('button',{name:/重置/}).count()===1,'三个按钮都在')

 // 打开开关：来源行显现，状态落到 <html> 与 localStorage
 await page.locator('.evidence-toggle').scrollIntoViewIfNeeded()
 await toggle.click();await page.waitForTimeout(250)
 assert.equal(await attr(page),true);assert.equal(await stored(page),'1');assert.equal(await toggle.getAttribute('aria-pressed'),'true')
 assert.equal(await shown(page,'.chart-figure > .chart-source'),true,'打开后来源行显现')

 // 跨页保持：另一章、刷新之后仍是打开的
 await page.goto(base+'/insights?tab=counting',{waitUntil:'networkidle'});await page.locator('.evidence-toggle').waitFor()
 assert.equal(await attr(page),true,'换章后保持打开');assert.equal(await page.locator('.evidence-toggle').getAttribute('aria-pressed'),'true')
 await page.reload({waitUntil:'networkidle'});await page.locator('.evidence-toggle').waitFor()
 assert.equal(await attr(page),true,'刷新后保持打开')

 // 键盘可以关；关闭后范围说明 / 证据边界重新收起，但文字仍在
 await page.locator('.evidence-toggle').focus();await page.keyboard.press('Enter');await page.waitForTimeout(250)
 assert.equal(await attr(page),false);assert.equal(await stored(page),'0')
 await page.goto(base+'/medals',{waitUntil:'networkidle'});await page.locator('.evidence-toggle').waitFor()
 await page.waitForFunction(()=>document.querySelector('.topic-content .chart-figure'))
 const boundary=page.locator('.evidence-boundary')
 assert.ok(await boundary.count()>0,'证据边界在 DOM 里');assert.equal(await boundary.first().isVisible(),false,'证据边界默认收起')
 assert.match(await boundary.first().textContent(),/课程CSV直接观察/,'证据边界的文字完整')
 await page.locator('.evidence-toggle').click();await page.waitForTimeout(250)
 assert.equal(await boundary.first().isVisible(),true,'打开后证据边界显现')
 await page.close()

 // ── 手机：开关只留图标，仍可点；触屏的图表工具常驻 ──
 const phone=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 page=await open(phone,'/medals?tab=compare')
 const t=page.locator('.evidence-toggle'),box=await t.boundingBox()
 assert.ok(box&&box.width>=24&&box.height>=24,'手机上的开关够大：'+JSON.stringify(box))
 assert.ok(box.x+box.width<=390,'开关没有跑出屏幕')
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'没有横向溢出')
 assert.equal(await page.locator('.chart-figure').first().locator('.chart-tools').evaluate(e=>Number(getComputedStyle(e).opacity)>0.4),true,'触屏上工具栏常驻')
 await t.tap();await page.waitForTimeout(250)
 assert.equal(await attr(page),true)
 await page.close()

 assert.deepEqual(errors,[])
 console.log('evidence ok')
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
