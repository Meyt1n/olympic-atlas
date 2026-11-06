const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.join(__dirname,'../artifacts/qa/incremental');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',acceptDownloads:true});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const origin='http://127.0.0.1:8000';
 async function shot(name,selector){await page.locator(selector).evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await page.waitForTimeout(500);await page.screenshot({path:path.join(out,name+'.png')})}
 async function bodyReady(noc){await page.locator(`[data-lq-country="${noc}"]`).waitFor()}
 await page.goto(origin,{waitUntil:'networkidle'});
 await page.locator('.body-workbench').waitFor();
 assert.deepEqual(await page.locator('main>.chapter').evaluateAll(rows=>rows.map(r=>r.id)),['intro','landscape','countries','women','sports','lab','quality']);
 assert.equal(await page.locator('.exploration-panel[open]').count(),0);
 await shot('home','.story-entry-picks');
 await page.locator('.story-entry-picks button').nth(1).click();
 await page.locator('.award-event').first().waitFor();
 assert.match(await page.locator('.award-category-picks').innerText(),/54/);
 await shot('award','#award-rules');
 await page.getByRole('button',{name:'看男子单杠',exact:true}).click();
 assert.equal(await page.locator('.award-event').count(),1);assert.match(await page.locator('.award-event').innerText(),/男子单杠/);
 await page.getByRole('button',{name:'看柔道',exact:true}).click();
 assert.equal(await page.locator('.award-event').count(),6);assert.match(await page.locator('#award-rules .journey-pagination').innerText(),/15 个小项/);
 await page.getByRole('button',{name:'看两银无铜',exact:true}).click();
 assert.equal(await page.locator('.award-event .award-medal.silver').count(),2);assert.equal(await page.locator('.award-event .award-medal.bronze').count(),0);
 await page.goto(origin+'/?sport=Diving&panels=countries#body-atlas',{waitUntil:'networkidle'});
 await bodyReady('CHN');assert.match(await page.locator('[data-lq-country="CHN"] strong').innerText(),/5.26/);
 await shot('body-lq','.body-specialization');
 await page.getByLabel('身体图谱奖牌范围',{exact:true}).selectOption('gold');
 await page.waitForURL(/medal=gold/);assert.match(await page.locator('[data-lq-country="CHN"] strong').innerText(),/8.23/);
 await page.reload({waitUntil:'networkidle'});await bodyReady('CHN');assert.equal(await page.getByLabel('身体图谱奖牌范围',{exact:true}).inputValue(),'gold');
 await page.getByLabel('身体图谱奖牌范围',{exact:true}).selectOption('total');await page.waitForTimeout(200);
 await page.goBack({waitUntil:'networkidle'});await page.waitForTimeout(250);assert.equal(await page.getByLabel('身体图谱奖牌范围',{exact:true}).inputValue(),'gold');
 await page.goForward({waitUntil:'networkidle'});await page.waitForTimeout(250);assert.equal(await page.getByLabel('身体图谱奖牌范围',{exact:true}).inputValue(),'total');
 await page.goto(origin+'/?year=1988&noc=JPN&sport=Judo&bodyCompare=year&compareYear=1964&bodyBasis=records&medal=gold&scale=share&panels=countries&explore=body-context#body-atlas',{waitUntil:'networkidle'});
 await page.locator('.body-workbench').waitFor();assert.equal(await page.locator('.body-specialization').count(),0);
 for(let i=0;i<2;i++){
  assert.equal(await page.getByLabel('身体图谱观察国家',{exact:true}).inputValue(),'JPN');assert.equal(await page.getByLabel('身体图谱观察届次',{exact:true}).inputValue(),'1988');assert.equal(await page.getByLabel('身体图谱对照方式',{exact:true}).inputValue(),'year');assert.equal(await page.getByLabel('身体图谱对照届次',{exact:true}).inputValue(),'1964');assert.equal(await page.getByLabel('身体图谱统计口径',{exact:true}).inputValue(),'records');assert.equal(await page.locator('[data-exploration="body-context"][open]').count(),1);
  if(!i)await page.reload({waitUntil:'networkidle'});
 }
 await page.goto(origin+'/?noc=FIJ&journey=FIJ#country-journeys',{waitUntil:'networkidle'});
 await page.locator('[data-followup-country="FIJ"]').waitFor();
 assert.deepEqual(await page.locator('.followup-stop strong').allTextContents(),['2016','2020','2024']);
 assert.deepEqual(await page.locator('.followup-stop span').allTextContents(),['1 枚','2 枚','1 枚']);
 await shot('followup','#first-medal-followup');
 await page.getByLabel('首奖之后的案例',{exact:true}).getByRole('button',{name:'圣卢西亚',exact:true}).click();
 await page.locator('[data-followup-country="LCA"]').waitFor();assert.equal(await page.locator('.followup-stop.pending').count(),2);
 assert.doesNotMatch(await page.locator('#first-medal-followup').innerText(),/2028|2032/);
 await page.getByLabel('首奖之后的案例',{exact:true}).getByRole('button',{name:'圣马力诺',exact:true}).click();
 await page.locator('[data-followup-country="SMR"]').waitFor();assert.equal(await page.locator('.followup-stop.zero').count(),1);assert.equal(await page.locator('.followup-stop.pending').count(),1);
 await page.reload({waitUntil:'networkidle'});await page.locator('[data-followup-country="SMR"]').waitFor();
 await page.locator('[data-exploration="journey-index"]>summary').click();assert.equal(await page.locator('.journey-thumbnail').count(),8);
 const chart=page.locator('#country-journeys .chart-figure').first();const download=page.waitForEvent('download');await chart.getByRole('button',{name:/^导出/}).click();await(await download).saveAs(path.join(out,'journey-export.svg'));
 const sizes=[];
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  await page.goto(origin+'/?sport=Diving&panels=countries,landscape#body-atlas',{waitUntil:'networkidle'});await bodyReady('CHN');
  await shot('mobile-'+width+'-body','.body-specialization');
  await shot('mobile-'+width+'-award','#award-rules');
  const size=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(size.scroll<=size.client+2,JSON.stringify(size));sizes.push(size);
 }
 assert.deepEqual(errors,[]);await browser.close();
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({status:'passed',sizes,errors},null,2));console.log(JSON.stringify({status:'passed',sizes,errors}));
})().catch(e=>{console.error(e);process.exit(1)});
