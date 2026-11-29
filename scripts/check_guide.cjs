/* 五分钟导览的入口开关（frontend/src/features.ts）：默认隐藏；地址带 ?guide 打开并记进 localStorage；?guide=0 关闭。
   隐藏的只是入口——首页首屏的「开始5分钟导览」与页尾「从一条主线读起」；首页「五个发现」不受影响，带 ?read=1 的老链接仍能打开导览。
   这套检查用站点的默认状态（不带 _evidence.cjs 的预置开关）。 */
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.env.ATLAS_URL||'http://127.0.0.1:8000'
;(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})})
 const errors=[]
 const open=async(context,url)=>{const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.goto(base+url,{waitUntil:'networkidle'});await page.locator('main>.home').first().waitFor();await page.waitForTimeout(600);return page}
 const entries=page=>page.evaluate(()=>({cta:document.querySelectorAll('.hm-cta').length,closing:document.querySelectorAll('.hm-closing').length,text:/开始5分钟导览|从一条主线读起/.test(document.body.innerText),stored:localStorage.getItem('atlas-guide')}))

 // ── 默认：桌面与手机都看不到入口 ─────────────────
 for(const [name,options] of [['桌面',{viewport:{width:1440,height:900}}],['手机',{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}]]){
  const context=await browser.newContext({reducedMotion:'reduce',...options})
  const page=await open(context,'/')
  const got=await entries(page)
  assert.deepEqual(got,{cta:0,closing:0,text:false,stored:null},name+'：默认不显示导览入口 '+JSON.stringify(got))
  assert.equal(await page.locator('.hm-find').count(),5,name+'：首页「五个发现」仍在')
  assert.equal(await page.locator('.hm-chapters>a').count(),6,name+'：六个章节入口仍在')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+'：没有横向溢出')
  await context.close()
 }

 // ── 打开：?guide 显示两处入口，记进 localStorage，换页、刷新、不带参数再回来都保持 ──
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 let page=await open(context,'/?guide')
 let got=await entries(page)
 assert.deepEqual(got,{cta:1,closing:1,text:true,stored:'1'},'?guide 后出现两处入口并写入存储 '+JSON.stringify(got))
 await page.goto(base+'/medals',{waitUntil:'networkidle'});await page.locator('.chapter').first().waitFor()
 await page.goto(base+'/',{waitUntil:'networkidle'});await page.locator('main>.home').first().waitFor();await page.waitForTimeout(400)
 got=await entries(page);assert.equal(got.cta+got.closing,2,'不带参数回到首页，入口仍在')
 await page.reload({waitUntil:'networkidle'});await page.locator('main>.home').first().waitFor();await page.waitForTimeout(400)
 got=await entries(page);assert.equal(got.cta+got.closing,2,'刷新后入口仍在')

 // 打开之后确实能走进导览（第 1 站）
 await page.locator('.hm-hero-copy').getByRole('button',{name:'开始5分钟导览',exact:true}).click()
 await page.locator('.reader-guide-step').filter({hasText:'1 / 23'}).waitFor()
 assert.equal(await page.locator('.reader-guide-dock').count(),1,'导览条出现')
 await page.close()

 // ── 关闭：?guide=0 ─────────────────────────────
 page=await open(context,'/?guide=0')
 got=await entries(page);assert.deepEqual(got,{cta:0,closing:0,text:false,stored:'0'},'?guide=0 关闭并写入存储 '+JSON.stringify(got))
 await page.goto(base+'/',{waitUntil:'networkidle'});await page.locator('main>.home').first().waitFor();await page.waitForTimeout(400)
 got=await entries(page);assert.equal(got.cta+got.closing,0,'关闭后不带参数仍隐藏')
 await page.close()

 // ── 老链接：隐藏入口不等于移除功能，带 ?read=1 的地址仍打开导览 ──
 const fresh=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 page=await fresh.newPage();page.on('pageerror',e=>errors.push(e.message))
 await page.goto(base+'/medals?read=1&tab=compare&noc=NED&sport=Hockey',{waitUntil:'networkidle'})
 await page.locator('.reader-guide-dock').waitFor({timeout:15000})
 assert.match(await page.locator('.reader-guide-step').innerText(),/1 \/ 23/,'老链接仍能打开导览')
 await fresh.close();await context.close()

 assert.deepEqual(errors,[])
 console.log('guide entry ok')
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
