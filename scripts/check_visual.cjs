/* Read real pages at four widths, then exercise the new reading controls. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.ATLAS_URL||'http://127.0.0.1:8000';
const out=path.resolve('artifacts/qa/visual');fs.mkdirSync(out,{recursive:true});
const routes=['/','/medals','/medals?tab=compare','/medals?tab=supply','/medals?tab=history','/medals?tab=map','/countries','/countries?tab=journey','/countries?tab=structure','/countries?tab=people','/women','/women?tab=structure','/sports','/sports?tab=programme','/sports?tab=dynasty','/sports?tab=sprints','/insights','/insights?tab=host','/insights?tab=economy','/insights?tab=history','/insights?tab=forecast','/methods','/methods?tab=evidence','/methods?tab=sources'];
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({reducedMotion:'reduce'}),errors=[],scenes=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 async function go(url){await page.goto(base+url,{waitUntil:'networkidle'});await page.locator('main>.chapter,main>.home').first().waitFor();await page.evaluate(()=>document.fonts.ready)}
 async function bounds(selector){return page.locator(selector).first().boundingBox()}
 async function pageFits(label){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'整页横向溢出：'+label)}
 for(const width of [1366,768,390,320]){
  await page.setViewportSize({width,height:900});
  for(const url of routes){
   console.log(`Reading ${width}px ${url}`);
   await go(url);
   for(const chart of await page.locator('.chart-canvas:visible').all()){await chart.scrollIntoViewIfNeeded();await chart.locator('svg').waitFor()}
   await pageFits(width+' '+url);
   assert.equal(await page.locator('main>.chapter,main>.home').count(),1);
   const unreadable=await page.locator('.chart-source:visible,.chart-reading:visible').evaluateAll(els=>els.filter(e=>parseFloat(getComputedStyle(e).fontSize)<12).map(e=>e.textContent.slice(0,50)));
   assert.deepEqual(unreadable,[],width+' '+url+' 关键图注过小');
   scenes.push({width,url});
  }
  console.log(`Reviewed ${routes.length} routes at ${width}px`);
 }
 checks.push('24个页面栏目 × 4种宽度：无整页横溢，图注至少12px');

 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});await go('/');
  const cta=await bounds('.hm-cta');assert.ok(cta.y>=0&&cta.y+cta.height<844,'导览入口应在手机首屏');
  await page.getByLabel('展开页面导航',{exact:true}).click();assert.equal(await page.locator('.mobile-nav a').count(),7);assert.equal(await page.locator('.mobile-nav [aria-current=page]').innerText().then(t=>t.split('\n')[0]),'首页');
  assert.equal(await page.locator('main').getAttribute('inert'),'');await page.keyboard.press('Escape');assert.equal(await page.locator('.mobile-nav').count(),0);assert.ok(await page.getByLabel('展开页面导航',{exact:true}).evaluate(el=>document.activeElement===el));
  await page.getByLabel('展开页面导航',{exact:true}).click();await page.locator('.mobile-nav a').filter({hasText:'奖牌格局'}).click();await page.locator('#landscape').waitFor();assert.equal(await page.locator('.mobile-nav').count(),0);
  const topicNav=page.getByRole('navigation',{name:'奖牌格局内容分类'});await page.getByLabel('向后查看栏目',{exact:true}).click();assert.ok(await topicNav.evaluate(el=>el.scrollLeft>0));await topicNav.getByRole('link',{name:'奖牌地图',exact:true}).click();await page.locator('.medal-world-map').waitFor();
  const active=await topicNav.locator('[aria-current=page]').boundingBox(),nav=await topicNav.boundingBox();assert.ok(active.x>=nav.x-1&&active.x+active.width<=nav.x+nav.width+1,'所选栏目应完整露出');

  await go('/methods');assert.ok(await page.getByLabel('选择数据体检项目',{exact:true}).isVisible());assert.equal(await page.locator('.quality-list').isVisible(),false);
  await page.getByLabel('选择数据体检项目',{exact:true}).selectOption({label:'空值 · 0个'});assert.equal(await page.locator('.quality-detail h3').innerText(),'空值');const result=await bounds('.quality-detail');assert.ok(result.y<750,'选择后应立即看见体检结果');

  await go('/countries');await page.locator('.body-comparison-summary').waitFor();const figures=page.locator('.body-workbench .body-figure');
  for(const figure of await figures.all()){const box=await figure.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1,'双图概览应完整展示两侧')}
  await page.getByRole('button',{name:'逐图细看',exact:true}).click();assert.ok(await page.locator('.body-workbench .body-pair').evaluate(el=>el.scrollWidth>el.clientWidth));
  await page.locator('.body-workbench .body-pair').evaluate(el=>el.scrollTo({left:el.scrollWidth,behavior:'instant'}));await page.getByRole('button',{name:'双图概览',exact:true}).click();await pageFits('人体双图概览');
  await page.getByRole('button',{name:'放大双人体图谱',exact:true}).click();await page.locator('.body-dialog[open]').waitFor();assert.equal(await page.locator('.body-dialog[open] .body-patch').count(),106);await page.keyboard.press('Escape');assert.equal(await page.locator('.body-dialog[open]').count(),0);
  await page.locator('.body-advanced>summary').click();await page.getByLabel('身体图谱奖牌范围',{exact:true}).selectOption('gold');await pageFits('展开人体设置');

  await go('/sports?tab=dynasty');const timeline=page.locator('.dynasty-scroll');assert.ok(await page.locator('.timeline-scroll-tools').isVisible());await page.getByLabel('连冠时间线向右查看',{exact:true}).click();assert.ok(await timeline.evaluate(el=>el.scrollLeft>0));await pageFits('连冠时间线');
  await go('/sports');const river=page.locator('#sports .chart-canvas').first();await river.scrollIntoViewIfNeeded();await river.locator('svg').waitFor();const labels=await river.locator('svg').textContent();assert.match(labels,/1896/);assert.match(labels,/2024/);
  await go('/methods?tab=sources');assert.equal(await page.locator('.source-fingerprint[open]').count(),0);await page.locator('.source-fingerprint summary').first().click();assert.match(await page.locator('.source-fingerprint[open] code').innerText(),/SHA-256 [a-f0-9]{64}/);
  await page.evaluate(()=>scrollTo(0,1200));await page.getByRole('button',{name:'回到页首',exact:true}).click();assert.ok(await page.evaluate(()=>scrollY<2));

  await go('/');await page.locator('.hm-hero-copy').getByRole('button',{name:'开始5分钟导览',exact:true}).click();
  const guideLength=Number(await page.locator('.reader-guide-progress').getAttribute('max'));
  for(let i=0;i<guideLength;i++){
   const dock=await bounds('.reader-guide-dock');assert.ok(dock.x>=0&&dock.x+dock.width<=width+1,'导览不能偏出屏幕');await pageFits('第'+(i+1)+'站导览');
   if(i<guideLength-1)await page.getByRole('button',{name:/^下一站/}).click();
  }
  await page.getByRole('button',{name:'完成导读',exact:true}).click();assert.equal(await page.locator('.reader-guide-dock').count(),0);
 }
 checks.push('手机首屏入口、菜单关闭与焦点、栏目横滑和当前栏目可见','手机体检就近反馈、人体双图与细看、弹窗关闭','连冠横滑、项目之河年份、来源校验值、回到页首','320/390宽度下导览位置与完成操作');
 assert.deepEqual(errors,[]);await browser.close();const report={status:'passed',scenes:scenes.length,checks,errors};fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(error=>{console.error(error);process.exit(1)});
