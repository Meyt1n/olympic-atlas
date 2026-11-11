const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=path.join(__dirname,'../artifacts/qa/pages');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const base=process.env.ATLAS_URL||'http://127.0.0.1:8000';
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))errors.push(r.status()+' '+r.url())});
 async function go(url,selector='main'){const response=await page.goto(base+url,{waitUntil:'networkidle'});assert.equal(response.status(),200);await page.locator(selector).first().waitFor();await page.evaluate(()=>document.fonts.ready)}
 async function settle(){await page.waitForTimeout(180)}
 async function shot(file,selector){await page.locator(selector).evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));await page.waitForTimeout(160);await page.screenshot({path:path.join(out,file+'.png')})}
 await go('/','#intro h1');
 assert.equal(await page.locator('main>.chapter').count(),1);assert.equal(await page.locator('.page-cards>a').count(),6);assert.equal(await page.locator('#body-atlas,#medal-ledger,#forecast-lens').count(),0);
 await shot('home','#intro');
 await page.locator('.desktop-nav a').filter({hasText:'国家指纹'}).click();await page.waitForURL(/\/countries/);await page.locator('.body-workbench').waitFor();
 assert.equal(await page.locator('.body-workbench .body-patch').count(),106);assert.equal(await page.locator('#country-journeys').count(),0);
 await page.getByLabel('身体图谱选择项目',{exact:true}).selectOption('Diving');await settle();assert.match(await page.locator('[data-lq-country="CHN"] strong').innerText(),/5.26/);
 await page.locator('.body-advanced>summary').click();
 await page.getByRole('button',{name:'项目奖池份额',exact:true}).click();await settle();await page.reload({waitUntil:'networkidle'});await page.locator('[data-lq-country="CHN"]').waitFor();await page.locator('.body-advanced>summary').click();
 assert.equal(await page.getByLabel('身体图谱选择项目',{exact:true}).inputValue(),'Diving');assert.equal(await page.getByRole('button',{name:'项目奖池份额',exact:true}).getAttribute('class'),'selected');
 await shot('body','#countries');
 await page.getByRole('navigation',{name:'国家指纹内容分类'}).getByRole('link',{name:'首秀与首奖',exact:true}).click();await page.locator('#country-journeys .journey-readout').waitFor();await settle();assert.equal(await page.locator('#body-atlas').count(),0);
 await page.getByLabel('时间轴代表团',{exact:true}).selectOption('FIJ');await page.locator('[data-followup-country="FIJ"]').waitFor();
 assert.deepEqual(await page.locator('.followup-stop strong').allTextContents(),['2016','2020','2024']);await settle();
 await page.goBack({waitUntil:'networkidle'});await settle();assert.equal(await page.getByLabel('时间轴代表团',{exact:true}).inputValue(),'CHN');
 await page.goBack({waitUntil:'networkidle'});await page.locator('.body-workbench').waitFor();assert.equal(await page.locator('#country-journeys').count(),0);
 await page.goForward({waitUntil:'networkidle'});await page.locator('#country-journeys .journey-readout').waitFor();
 const checks=[
  ['/medals','#medal-ledger tbody tr'],['/medals?tab=compare','#rank-bridge .chart-canvas'],['/medals?tab=supply','.award-category-picks'],['/medals?tab=history','.race-canvas svg'],['/medals?tab=map','.medal-world-map'],
  ['/countries?tab=structure','.profile-header'],['/countries?tab=people','#athlete-archive .athlete-profile'],['/women','#women-opportunities .chart-canvas'],['/women?tab=structure','.event-snapshots'],
  ['/sports','#sports .chart-canvas'],['/sports?tab=programme','#sport-programme'],['/sports?tab=dynasty','#dynasty-board'],['/sports?tab=sprints','#sprint-lens'],
  ['/insights','.lab-banner'],['/insights?tab=host','#host-lens'],['/insights?tab=economy','.economy-block'],['/insights?tab=history','#geopolitics-lens'],['/insights?tab=forecast','#forecast-lens'],
  ['/methods','.quality-layout'],['/methods?tab=evidence','#evidence-trail'],['/methods?tab=sources','.source-list']
 ];
 const routes=[];
 for(const [url,selector] of checks){await go(url,selector);assert.equal(await page.locator('main>.chapter').count(),1);routes.push(url);console.log('Checked '+url)}
 await go('/women?tab=age','#women-opportunities');assert.equal(await page.locator('#age-lens').count(),0);assert.equal(await page.locator('main').getAttribute('data-topic'),'opportunities');
 await go('/countries?tab=people','#athlete-archive .athlete-profile');await page.locator('[data-exploration="profiles"]>summary').click();await page.locator('.curated-card').first().waitFor();assert.equal(await page.locator('.curated-card').count(),8);
 await go('/#award-rules','.award-category-picks');assert.equal(new URL(page.url()).pathname,'/medals');assert.equal(await page.locator('.award-event').first().isVisible(),false);await page.locator('.award-podium-details>summary').click();await page.getByRole('button',{name:'看男子单杠',exact:true}).click();assert.equal(await page.locator('.award-event').count(),1);
 await go('/#eight-profiles','.curated-card');assert.equal(new URL(page.url()).pathname,'/countries');
 await go('/?view=body#body-atlas','.body-workbench');assert.equal(new URL(page.url()).pathname,'/countries');
 await go('/?year=1988&noc=JPN&sport=Judo&bodyCompare=year&compareYear=1964&bodyBasis=records&scale=share#body-atlas','.body-workbench');
 assert.equal(await page.getByLabel('身体图谱对照届次',{exact:true}).inputValue(),'1964');assert.equal(await page.locator('.body-specialization').count(),0);await page.reload({waitUntil:'networkidle'});await page.locator('.body-workbench').waitFor();assert.equal(await page.getByLabel('身体图谱观察届次',{exact:true}).inputValue(),'1988');
 await go('/');await page.locator('.story-entry-picks button').first().click();await page.locator('#rank-bridge .chart-canvas').waitFor();for(const selector of ['#programme-lens','#body-atlas','#country-journeys']){await page.getByRole('button',{name:'下一站',exact:true}).click();await page.locator(selector).waitFor();await settle()}
 const screenshots=[['/medals','medals','#landscape'],['/women','women','#women'],['/sports','sports','#sports'],['/insights','insights','#lab'],['/methods','methods','#quality']];
 for(const [url,file,selector] of screenshots){await go(url,selector);for(const chart of await page.locator(selector+' .chart-canvas').all()){await chart.scrollIntoViewIfNeeded();await chart.locator('svg').waitFor()}await shot(file,selector)}
 const mobile=[];
 for(const width of [390,320]){await page.setViewportSize({width,height:844});await go('/');await page.getByLabel('展开页面导航',{exact:true}).click();assert.equal(await page.locator('.mobile-nav a').count(),7);await page.locator('.mobile-nav a').filter({hasText:'国家指纹'}).click();await page.locator('.body-workbench').waitFor();assert.equal(await page.locator('.mobile-nav').count(),0);await shot('mobile-body-'+width,'.body-specialization');const size=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(size.scroll<=size.client+2,JSON.stringify(size));mobile.push(size)}
 assert.deepEqual(errors,[]);await browser.close();const report={status:'passed',routes:routes.length,legacyLinks:'passed',crossPageGuide:'passed',stateRestore:'passed',onlyCurrentTopic:'passed',mobile,errors};fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exit(1)});
