const {chromium}=require('./_evidence.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const base=process.env.ATLAS_URL||'http://127.0.0.1:8000',out=path.resolve('docs/images/research');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1100},reducedMotion:'reduce'}),errors=[],pictures=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))errors.push(r.status()+' '+r.url())});
 async function go(url,selector){await page.goto(base+url,{waitUntil:'networkidle'});await page.locator(selector).waitFor();await page.evaluate(()=>document.fonts.ready)}
 async function ready(){await page.locator('#medal-growth .growth-summary').waitFor();await page.waitForTimeout(200)}
 async function shot(name,selector){
  const el=page.locator(selector);await el.scrollIntoViewIfNeeded();for(const chart of await el.locator('.chart-canvas').all()){if(!await chart.isVisible())continue;await chart.scrollIntoViewIfNeeded();await chart.locator('svg').waitFor()}
  await page.waitForTimeout(160);const file=path.join(out,name+'.png');await el.screenshot({path:file,animations:'disabled',style:'.site-header,.reader-guide-dock{visibility:hidden!important}'});
  const bytes=fs.readFileSync(file);pictures.push({file:'docs/images/research/'+name+'.png',url:page.url().replace(base,''),viewport:page.viewportSize(),bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
 }
 await go('/medals?tab=supply&noc=CHN','#medal-growth .growth-summary');await ready();
 assert.match(await page.locator('.growth-summary').innerText(),/8\.76/);assert.match(await page.locator('.growth-summary').innerText(),/24\.24/);
 await shot('growth-china','#medal-growth');
 await page.getByRole('button',{name:'法国 · 奖池缩小仍增牌',exact:true}).click();await ready();
 await page.waitForFunction(()=>document.querySelector('.growth-summary')?.textContent.includes('-1.65'));
 assert.match(await page.locator('.growth-summary').innerText(),/32\.65/);await shot('growth-france','#medal-growth');
 await page.reload({waitUntil:'networkidle'});await ready();assert.equal(await page.getByLabel('增量分解起始届次',{exact:true}).inputValue(),'2020');assert.match(await page.locator('.growth-summary').innerText(),/32\.65/);
 await page.getByLabel('增量分解代表团',{exact:true}).selectOption('AIN');await page.locator('#medal-growth .empty-state').waitFor();assert.match(await page.locator('#medal-growth .empty-state').innerText(),/没有参赛证据/);
 await page.getByRole('button',{name:'中国 · 长期增长',exact:true}).click();await ready();
 await page.getByLabel('增量分解代表团',{exact:true}).selectOption('LCA');await ready();await page.waitForFunction(()=>document.querySelector('.growth-summary')?.textContent.includes('0 → 2'));
 await go('/women','#gender-event-audit .audit-comparison');await page.locator('.audit-details summary').click();
 assert.equal(await page.locator('.audit-details tbody tr').count(),7);await shot('gender-audit','#gender-event-audit');
 await page.getByLabel('小项核验分类',{exact:true}).selectOption('all');assert.equal(await page.locator('.audit-details tbody tr').count(),329);assert.equal(await page.locator('.audit-details .table-pagination').count(),0);assert.ok(await page.locator('.audit-details .atlas-table-scroll').evaluate(el=>el.scrollHeight>el.clientHeight));
 await page.getByLabel('搜索核验小项',{exact:true}).fill('Artistic Swimming');assert.equal(await page.locator('.audit-details tbody tr').count(),2);assert.match(await page.locator('.audit-details tbody').innerText(),/最多2名男子/);
 const csv=await page.evaluate(async()=>{const r=await fetch('/api/paris-programme-audit.csv');return r.text()});assert.equal(csv.trim().split(/\r?\n/).length,330);
 await go('/sports?tab=dynasty','#dynasty-board svg');assert.equal(await page.locator('#dynasty-board svg text').filter({hasText:/^10连冠$/}).count(),3);
 await page.locator('#dynasty-board details summary').click();assert.equal(await page.locator('.dynasty-evidence a').count(),6);await shot('dynasty-verified','#dynasty-board');
 await go('/insights?tab=forecast','#forecast-lens .forecast-stats');assert.match(await page.locator('#forecast-lens').innerText(),/80%中央经验范围/);assert.doesNotMatch(await page.locator('#forecast-lens').innerText(),/90%\s*经验区间|预测\/实际|留一届/);
 await shot('forecast-rolling','#forecast-lens');
 await page.setViewportSize({width:390,height:950});
 await go('/medals?tab=supply&noc=FRA','#medal-growth .growth-summary');await page.getByRole('button',{name:'法国 · 奖池缩小仍增牌',exact:true}).click();await ready();await shot('growth-mobile','#medal-growth');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
 await go('/women','#gender-event-audit .audit-comparison');await page.locator('.audit-details summary').click();await shot('gender-audit-mobile','#gender-event-audit');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
 const version=await page.evaluate(async()=>{const r=await fetch('/api/health');return (await r.json()).version});
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({dataVersion:version,pictures},null,2)+'\n');await browser.close();console.log(JSON.stringify({version,screenshots:pictures.length,errors}));
})().catch(e=>{console.error(e);process.exit(1)});
