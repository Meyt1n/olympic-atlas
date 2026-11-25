const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=process.env.ATLAS_URL||'http://127.0.0.1:8000',out=path.resolve('artifacts/qa/reading');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const context=await browser.newContext({viewport:{width:1366,height:768},reducedMotion:'reduce',acceptDownloads:true});
 const page=await context.newPage(),errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));
 async function go(url,selector='main'){await page.goto(base+url,{waitUntil:'networkidle'});await page.locator(selector).first().waitFor();await page.evaluate(()=>document.fonts.ready)}
 async function settle(){await page.waitForTimeout(200)}
 async function reset(scope){await page.getByLabel('页面工具',{exact:true}).click();await page.getByRole('button',{name:scope,exact:true}).click();await page.keyboard.press('Escape');await settle()}
 await go('/');
 assert.equal(await page.locator('#intro').evaluate(el=>el.lastElementChild.classList.contains('cover-start--closing')),true);
 const guideButton=page.locator('.cover-heading').getByRole('button',{name:'开始5分钟导览',exact:true});
 const cta=await guideButton.boundingBox();
 assert.equal(await page.evaluate(()=>window.scrollY),0);
 assert.ok(cta&&cta.y>70&&cta.y+cta.height<768,JSON.stringify(cta));
 await page.screenshot({path:path.join(out,'home-desktop.png')});
 await page.locator('.cover-start--closing').getByRole('button',{name:'开始5分钟导览',exact:true}).click();
 await page.locator('.reader-guide-step').filter({hasText:'1 / 6'}).waitFor();
 checks.push('桌面首屏入口、页尾启动同一六站导览');

 for(const [url,label] of [['/medals','medals'],['/women','women'],['/sports','sports'],['/insights?tab=host','host']]){
  await go(url,'.chart-figure');
  if(label==='host')await page.getByLabel('主办对照案例',{exact:true}).selectOption('2008');
  const figure=page.locator('.chart-figure').first();await figure.scrollIntoViewIfNeeded();await figure.locator('.chart-canvas svg').waitFor();await settle();
  const pending=page.waitForEvent('download');await figure.locator('button[aria-label^="导出"]').click();const download=await pending;
  const file=path.join(out,label+'.svg');await download.saveAs(file);const svg=fs.readFileSync(file,'utf8');
  const inspection=await page.evaluate(text=>{const doc=new DOMParser().parseFromString(text,'image/svg+xml');return {root:doc.documentElement.localName,error:!!doc.querySelector('parsererror'),paths:doc.querySelectorAll('path').length,texts:doc.querySelectorAll('text').length,metadata:doc.querySelector('metadata')?.textContent,title:doc.querySelector('title')?.textContent}},svg);
  assert.equal(inspection.root,'svg');assert.equal(inspection.error,false);assert.ok(inspection.paths>3);assert.ok(inspection.texts>3);assert.match(inspection.metadata,/version/);
  if(label==='host')assert.match(inspection.title,/中国 2008/);
  const preview=await context.newPage();await preview.goto(pathToFileURL(file).href);
  assert.ok(await preview.locator('svg').evaluate(el=>el.getBBox().width>100));await preview.screenshot({path:path.join(out,label+'-export.png')});await preview.close();
 }
 checks.push('四种SVG下载解析与独立渲染');

 await go('/insights?tab=host','#host-lens');
 await page.getByLabel('主办对照案例',{exact:true}).selectOption('2008');await page.getByRole('button',{name:'占当届总量',exact:true}).click();await settle();
 await page.getByLabel('页面工具',{exact:true}).click();await page.getByRole('button',{name:'复制当前页链接',exact:true}).click();await page.keyboard.press('Escape');
 const saved=page.url();await page.reload({waitUntil:'networkidle'});await page.locator('#host-lens').waitFor();
 assert.equal(await page.getByLabel('主办对照案例',{exact:true}).inputValue(),'2008');assert.equal(await page.getByRole('button',{name:'占当届总量',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByLabel('主办对照案例',{exact:true}).selectOption('2012');await settle();await page.goBack();await settle();assert.equal(await page.getByLabel('主办对照案例',{exact:true}).inputValue(),'2008');
 await reset('重置本页选择');assert.equal(await page.getByLabel('主办对照案例',{exact:true}).inputValue(),'1996');
 await go('/medals?tab=supply&growthStart=1988','#medal-growth .growth-summary');
 assert.equal(await page.getByLabel('增量分解起始届次',{exact:true}).inputValue(),'1988');
 await reset('重置全部选择');assert.equal(await page.getByLabel('增量分解起始届次',{exact:true}).inputValue(),'2000');assert.ok(!page.url().includes('growthStart'));
 await page.getByLabel('增量分解起始届次',{exact:true}).selectOption('1992');await settle();await page.reload({waitUntil:'networkidle'});await page.locator('#medal-growth .growth-summary').waitFor();assert.equal(await page.getByLabel('增量分解起始届次',{exact:true}).inputValue(),'1992');
 checks.push('主办与增长筛选的分享、刷新、后退及两级重置');

 await go('/');await guideButton.click();
 const stops=['#quality','#rank-bridge','#country-record-trajectories','#women-opportunities','#programme-lens','#body-atlas'];
 for(const [i,selector] of stops.entries()){
  await page.locator(selector).waitFor();assert.equal((await page.locator('.reader-guide-step').innerText()).trim(),`${i+1} / 6`);assert.ok(await page.locator('.reader-guide-context').isVisible());
  if(i===2){const chart=page.locator('#country-record-trajectories .chart-canvas svg');await chart.waitFor();assert.match(await chart.textContent(),/苏联 URS/);assert.match(await chart.textContent(),/东德 GDR/);assert.match(await chart.textContent(),/西德 FRG/)}
  if(i<stops.length-1)await page.getByRole('button',{name:'下一站',exact:true}).click();
 }
 await page.locator('.body-comparison-summary').waitFor();await page.getByRole('button',{name:'完成导读',exact:true}).click();
 checks.push('六站导览覆盖数据、A–D与人体图谱');
 await go('/insights?tab=forecast','#benchmark-title');assert.match(await page.locator('.forecast-benchmark').innerText(),/2\.495/);
 const outlook=page.locator('.forecast-outlook');assert.ok(await outlook.locator('.chart-figure').isVisible());assert.equal(await outlook.locator('.atlas-table tbody tr:visible').count(),8);checks.push('预测图与前八名明细常驻显示');

 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});await go('/');
  assert.equal(await page.locator('#intro').evaluate(el=>el.lastElementChild.classList.contains('cover-start--closing')),true);
  const box=await guideButton.boundingBox();assert.equal(await page.evaluate(()=>window.scrollY),0);assert.ok(box&&box.y>=0&&box.y+box.height<844,JSON.stringify(box));await page.screenshot({path:path.join(out,'home-'+width+'.png')});
  await go('/countries','.body-comparison-summary');assert.equal(await page.locator('.body-leaders article').count(),2);
  assert.ok(await page.locator('.body-method').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=12));
  assert.equal(await page.locator('.body-advanced').getAttribute('open'),null);await page.locator('.body-advanced>summary').click();await page.getByLabel('身体图谱奖牌范围',{exact:true}).selectOption('gold');await settle();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await page.locator('.body-comparison-summary').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'body-'+width+'.png')});
  await go('/countries?tab=structure','#country-record-trajectories');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 }
 checks.push('320/390手机阅读、比较摘要与无整页溢出');

 const degraded=await context.newPage();degraded.on('pageerror',e=>errors.push(e.message));
 await degraded.route('**/api/deep',route=>route.abort());await degraded.goto(base+'/insights?tab=forecast',{waitUntil:'networkidle'});
 await degraded.locator('main').waitFor();await degraded.getByRole('button',{name:'重新读取扩展分析',exact:true}).waitFor();assert.equal(await degraded.locator('.loading-screen').count(),0);
 await degraded.unroute('**/api/deep');await degraded.getByRole('button',{name:'重新读取扩展分析',exact:true}).click();await degraded.locator('#benchmark-title').waitFor();
 let release;const gate=new Promise(resolve=>release=resolve);
 await degraded.route('**/api/olympic-stories',async route=>{await gate;await route.continue()});await degraded.goto(base+'/sports?tab=programme',{waitUntil:'domcontentloaded'});await degraded.locator('main').waitFor();assert.equal(await degraded.locator('.loading-screen').count(),0);assert.ok(await degraded.locator('#sports').isVisible());release();await degraded.waitForLoadState('networkidle');await degraded.close();
 const retry=await context.newPage();await retry.route('**/api/atlas',route=>route.abort());await retry.goto(base+'/medals?year=1988',{waitUntil:'networkidle'});await retry.getByRole('button',{name:'重新连接',exact:true}).waitFor();await retry.unroute('**/api/atlas');await retry.getByRole('button',{name:'重新连接',exact:true}).click();await retry.locator('#landscape').waitFor();assert.equal(await retry.getByLabel('选择奥运届次',{exact:true}).inputValue(),'1988');await retry.close();
 checks.push('专题失败重试、慢故事与基础服务恢复');assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({status:'passed',checks,saved,errors},null,2));console.log(JSON.stringify({status:'passed',checks,errors}));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
