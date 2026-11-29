/* Real map interaction, medal counts, edge placement, keyboard and touch layouts. */
const {chromium}=require('./_evidence.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=path.resolve('artifacts/qa/map-lens'),base=process.env.ATLAS_URL||'http://127.0.0.1:8000';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[],checks=[],requests=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{if(/\/api\/(country-journeys|paris-medal-groups|paris-sport-podium)/.test(request.url()))requests.push(request.url())});
 const lens=()=>page.locator('#map-country-lens');
 async function go(noc='USA'){
  await page.goto(base+'/medals?tab=map&noc='+noc,{waitUntil:'networkidle'});
  await page.locator('.medal-world-map').waitFor();
  await page.locator('.medal-map-stage').scrollIntoViewIfNeeded();
 }
 async function ready(noc){
  await page.locator(`#map-country-lens[data-country="${noc}"] .map-lens-score`).waitFor();
  await page.evaluate(()=>document.fonts.ready);
 }
 async function select(noc){await page.getByLabel('奖牌地图代表团',{exact:true}).selectOption(noc);await ready(noc)}
 async function tab(name){await lens().getByRole('button',{name,exact:true}).click()}
 async function metric(name){await lens().getByRole('group',{name:'观察窗奖牌指标',exact:true}).getByRole('button',{name,exact:true}).click()}
 async function shot(name){await page.waitForTimeout(100);await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'})}
 async function geometry(noc){
  await page.waitForFunction(()=>{const panel=document.querySelector('.map-lens-anchor'),card=panel?.firstElementChild;return card&&card.getBoundingClientRect().height>300});
  // 国家内容与地图定位各在一次Vue更新/动画帧中完成，等待真实几何就绪，不依赖固定60ms。
  await page.waitForFunction(noc=>{if(innerWidth<920)return true;const pin=document.querySelector(`[data-map-noc="${noc}"]`)?.getBoundingClientRect(),card=document.querySelector('#map-country-lens')?.getBoundingClientRect(),side=document.querySelector('.map-lens-anchor')?.dataset.side;return !pin||card&&(side==='right'?card.x>=pin.right:card.right<=pin.x)},noc);
  // 等位置稳定（连续两帧不变）再量：国家内容加载后卡片会长高，锚点要隔一帧才重新定位，抢在这一帧里量会量到「已长高、还没挪位」的瞬态。
  await page.waitForFunction(()=>new Promise(done=>{const key=()=>{const c=document.querySelector('#map-country-lens')?.getBoundingClientRect();return c?[c.x,c.y,c.width,c.height].map(Math.round).join():''};const a=key();requestAnimationFrame(()=>requestAnimationFrame(()=>done(a!==''&&a===key())))}));
  const data=await page.evaluate(noc=>{
   const stage=document.querySelector('.medal-map-stage').getBoundingClientRect(),card=document.querySelector('#map-country-lens').getBoundingClientRect(),pin=document.querySelector(`[data-map-noc="${noc}"]`)?.getBoundingClientRect();
   return {noc,width:innerWidth,height:innerHeight,side:document.querySelector('.map-lens-anchor').dataset.side,stage:{x:stage.x,y:stage.y,right:stage.right,bottom:stage.bottom},card:{x:card.x,y:card.y,right:card.right,bottom:card.bottom},pin:pin?{x:pin.x,right:pin.right}:null,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth};
  },noc);
  assert.ok(data.scroll<=data.client+2,'page overflow: '+JSON.stringify(data));
  if(data.width>=920){
   assert.ok(data.card.x>=data.stage.x&&data.card.right<=data.stage.right+1,'card outside map horizontally');
   assert.ok(data.card.y>=80&&data.card.bottom<=data.height,'card outside visible viewport: '+JSON.stringify(data));
   if(data.stage.y>=92&&data.stage.bottom<=data.height)assert.ok(data.card.y>=data.stage.y&&data.card.bottom<=data.stage.bottom+1,'card outside fully visible map');
   if(data.pin)assert.ok(data.side==='right'?data.card.x>=data.pin.right:data.card.right<=data.pin.x,'card covering selected point: '+JSON.stringify(data));
  }else{
   assert.ok(data.card.x>=8&&data.card.right<=data.width-8,'mobile sheet clipped');
   assert.ok(data.card.y>=68&&data.card.bottom<=data.height,'mobile sheet outside viewport');
   const reachable=await lens().locator('.map-lens-close').evaluate(button=>{const r=button.getBoundingClientRect();return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
   assert.equal(reachable,true,'mobile close button covered');
   const footer=await lens().locator('.map-lens-footer button').first().evaluate(button=>{const r=button.getBoundingClientRect();return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
   assert.equal(footer,true,'mobile footer covered by page content');
  }
  checks.push(data);
 }
 await go();assert.equal(await lens().count(),0,'window only opens on selection');
 assert.equal(requests.filter(url=>url.includes('/paris-medal-groups?')).length,0,'no project request before opening');
 await page.locator('[data-map-noc="USA"]').click();await ready('USA');
 assert.equal(await lens().locator('.map-lens-total strong').innerText(),'126枚');
 assert.deepEqual(await lens().locator('.map-lens-medals strong').allTextContents(),['40','44','42']);
 assert.match(await lens().locator('.map-lens-milestones').innerText(),/2,782/);
 await lens().getByLabel('观察窗查看届次',{exact:true}).selectOption('1980');
 assert.match(await lens().locator('.map-lens-edition').innerText(),/未见参赛证据，不作0枚处理/);
 await lens().locator('.map-lens-details>summary').click();
 const absent=lens().locator('.map-lens-table tbody tr').filter({has:page.getByRole('button',{name:'观察1980年奖牌',exact:true})});
 assert.deepEqual(await absent.locator('td').allTextContents(),['—','—','—','—']);
 await lens().locator('.map-lens-details>summary').click();
 await lens().getByLabel('观察窗查看届次',{exact:true}).selectOption('2024');
 await lens().locator('.map-lens-body').evaluate(e=>e.scrollTop=0);
 await lens().locator('.chart-canvas svg').waitFor();await geometry('USA');await shot('history-desktop');
 // Click an actual ECharts point and verify it changes the edition selector.
 await lens().locator('.chart-canvas path[d^="M1 0A"]').first().click();
 assert.equal(await lens().getByLabel('观察窗查看届次',{exact:true}).inputValue(),'1896');
 await metric('金牌');assert.match(await lens().locator('.map-lens-insight').innerText(),/金牌峰值 1984 · 83 枚/);
 await metric('全部');
 await lens().getByRole('button',{name:'放大历届奖牌走势',exact:true}).click();
 await page.locator('dialog[open] .expanded-chart svg').waitFor();await page.keyboard.press('Escape');
 assert.equal(await page.locator('dialog[open]').count(),0);assert.equal(await lens().count(),1,'first Escape only closes enlarged chart');
 const downloadEvent=page.waitForEvent('download');await lens().getByRole('button',{name:'导出历届奖牌走势的SVG',exact:true}).click();
 const download=await downloadEvent;await download.saveAs(path.join(out,'usa-timeline.svg'));
 const exported=fs.readFileSync(path.join(out,'usa-timeline.svg'),'utf8');
 assert.match(exported,/Atlas Numerals/);assert.match(exported,/美国（USA）/);assert.match(exported,/排除1906/);
 await page.keyboard.press('Escape');assert.equal(await lens().count(),0);
 assert.equal(await page.locator('[data-map-noc="USA"]').evaluate(e=>e===document.activeElement),true,'focus restored to marker');
 await page.locator('[data-map-noc="USA"]').press('Enter');await ready('USA');
 assert.equal(await lens().locator('.map-lens-close').evaluate(e=>e===document.activeElement),true);
 assert.equal(requests.filter(url=>url.includes('/api/country-journeys')).length,1,'history cached');
 assert.equal(requests.filter(url=>url.includes('/paris-medal-groups?noc=USA')).length,1,'country groups cached');
 await select('CHN');await tab('项目构成');await lens().locator('.chart-canvas svg').waitFor();
 assert.deepEqual(await lens().locator('.map-lens-medals strong').allTextContents(),['40','27','24']);
 const projectTotal=await lens().locator('.map-lens-table tbody tr').evaluateAll(rows=>rows.reduce((sum,row)=>sum+Number(row.lastElementChild.textContent),0));
 assert.equal(projectTotal,91,'project totals equal country medals');
 await geometry('CHN');await shot('projects-desktop');
 await lens().locator('.map-lens-body').evaluate(e=>e.scrollTop=220);await shot('projects-ledger-desktop');
 await lens().locator('.map-lens-table th button').filter({hasText:'跳水'}).click();
 await lens().locator('.map-lens-podiums>article').first().waitFor();assert.equal(await lens().locator('.map-lens-podiums>article').count(),11);
 await lens().locator('.map-lens-body').evaluate(e=>e.scrollTop=0);await shot('podiums-desktop');
 await metric('金牌');assert.equal(await lens().locator('.map-lens-podiums>article').count(),8);
 await metric('全部');await lens().getByLabel('观察窗小项项目',{exact:true}).selectOption('Swimming');
 await page.waitForFunction(()=>document.querySelectorAll('.map-lens-podiums>article').length===12);
 await lens().getByLabel('观察窗小项项目',{exact:true}).selectOption('Diving');
 await page.waitForFunction(()=>document.querySelectorAll('.map-lens-podiums>article').length===11);
 await lens().getByRole('button',{name:'人体图谱',exact:true}).click();await page.waitForURL(/\/countries/);
 await page.locator('.body-workbench').waitFor();assert.equal(await page.getByLabel('身体图谱选择项目',{exact:true}).inputValue(),'Diving');
 assert.equal(new URL(page.url()).searchParams.get('noc')??'CHN','CHN');assert.equal(new URL(page.url()).searchParams.get('year')??'2024','2024');
 await go();await select('USA');await lens().getByLabel('观察窗查看届次',{exact:true}).selectOption('1980');
 await lens().getByRole('button',{name:'完整时间轴',exact:true}).click();await page.waitForURL(/\/countries/);
 await page.locator('#country-journeys .journey-readout').waitFor();assert.equal(new URL(page.url()).searchParams.get('year'),'1980');
 await go();
 for(const noc of ['USA','JPN','NZL','BRA','FIJ']){await select(noc);await geometry(noc)}
 // Opening a point in the lower half of a scrolled map keeps the header reachable.
 await lens().getByRole('button',{name:'关闭国家观察窗',exact:true}).click();
 await page.locator('.medal-map-stage').evaluate(e=>window.scrollTo({top:scrollY+e.getBoundingClientRect().top+120,behavior:'instant'}));
 await page.locator('[data-map-noc="NZL"]').click();await ready('NZL');
 // 内容就绪的下一帧才落位：等它落进视口再量；若始终落不进视口，下面的断言照样失败
 await page.waitForFunction(()=>{const r=document.querySelector('#map-country-lens')?.getBoundingClientRect();return Boolean(r&&r.y>=80&&r.y+r.height<=1000)},undefined,{timeout:3000}).catch(()=>{});
 const scrolledCard=await lens().boundingBox();assert.ok(scrolledCard.y>=80&&scrolledCard.y+scrolledCard.height<=1000,'scrolled map window outside viewport');
 await page.locator('.medal-map-stage').scrollIntoViewIfNeeded();
 await select('FRA');await page.getByLabel('奖牌地图地区',{exact:true}).selectOption('europe');await geometry('FRA');
 await page.getByRole('button',{name:'放大奖牌地图',exact:true}).click();await geometry('FRA');
 await page.getByRole('button',{name:'还原世界视图',exact:true}).click();
 await select('USA');await page.getByLabel('奖牌地图地区',{exact:true}).selectOption('europe');assert.equal(await lens().count(),0,'hide floating card when its point leaves region');
 await select('NZL');assert.equal(await page.getByLabel('奖牌地图地区',{exact:true}).inputValue(),'world');await select('LBN');
 assert.equal(await lens().locator('.map-lens-total strong').innerText(),'0枚');
 await tab('项目构成');assert.match(await lens().locator('.map-lens-empty').innerText(),/未获奖/);
 await tab('历届走势');await lens().getByLabel('观察窗查看届次',{exact:true}).selectOption('2024');assert.match(await lens().locator('.map-lens-edition').innerText(),/共 0 枚/);
 await metric('金牌');assert.match(await lens().locator('.map-lens-insight').innerText(),/尚无金牌记录/);await metric('全部');assert.match(await lens().locator('.map-lens-insight').innerText(),/总牌峰值/);
 for(const noc of ['EOR','AIN']){await select(noc);assert.match(await lens().locator('.map-lens-unmapped').innerText(),/无单一地理落点/);await geometry(noc)}
 // A delayed old country response must never replace the latest selection.
 await page.route('**/api/paris-medal-groups?noc=KOR',async route=>{await new Promise(resolve=>setTimeout(resolve,350));await route.continue().catch(()=>{})});
 await page.getByLabel('奖牌地图代表团',{exact:true}).selectOption('KOR');
 await page.getByLabel('奖牌地图代表团',{exact:true}).selectOption('JAM');
 await select('CHN');await page.waitForTimeout(500);assert.equal(await lens().getAttribute('data-country'),'CHN');
 await page.unroute('**/api/paris-medal-groups?noc=KOR');
 // Data faults have a visible retry and do not leave stale charts in place.
 let failCountry=true;
 await page.route('**/api/paris-medal-groups?noc=CAN',route=>failCountry?(failCountry=false,route.fulfill({status:503,body:'temporary'})):route.continue());
 await page.getByLabel('奖牌地图代表团',{exact:true}).selectOption('CAN');await lens().getByRole('alert').waitFor();
 assert.equal(await lens().locator('.map-lens-score').count(),0);await lens().getByRole('button',{name:'重新读取',exact:true}).click();await ready('CAN');
 await page.unroute('**/api/paris-medal-groups?noc=CAN');
 let failSport=true;
 await page.route('**/api/paris-sport-podium?sport=Golf',route=>failSport?(failSport=false,route.fulfill({status:503,body:'temporary'})):route.continue());
 await select('CHN');await tab('小项清单');await lens().getByLabel('观察窗小项项目',{exact:true}).selectOption('Golf');
 await lens().getByRole('button',{name:'重试小项赛果',exact:true}).click();await lens().locator('.map-lens-podiums>article').first().waitFor();assert.equal(await lens().locator('.map-lens-podiums>article').count(),1);
 await page.unroute('**/api/paris-sport-podium?sport=Golf');
 for(const width of [1024,920,768,390,320]){
  await page.setViewportSize({width,height:844});await go('CHN');await select('CHN');await geometry('CHN');
  if(width===390){await tab('项目构成');await lens().locator('.chart-canvas svg').waitFor();await shot('projects-mobile');await lens().locator('.map-lens-table th button').filter({hasText:'跳水'}).click();await lens().locator('.map-lens-podiums>article').first().waitFor();await shot('podiums-mobile')}
  await lens().getByRole('button',{name:'关闭国家观察窗',exact:true}).click();assert.equal(await lens().count(),0);
 }
 await page.setViewportSize({width:1440,height:1000});await go();await select('USA');
 await page.locator('#medal-map-title').click();assert.equal(await lens().count(),1,'heading stays inside map scope');
 await page.locator('.medal-world-map').click({position:{x:20,y:100}});assert.equal(await lens().count(),0,'blank map closes window');
 await select('USA');await page.locator('.brand').first().click();await page.waitForURL(url=>url.pathname==='/');assert.equal(await lens().count(),0,'navigation cleans up floating card');
 assert.deepEqual(errors,[]);
 const health=await (await page.request.get(base+'/api/health')).json();
 const report={status:'passed',dataVersion:health.version??health.dataVersion??health.data_version,checks,historyGap:'passed',scrolledMap:'passed',projectConservation:91,podiums:{diving:11,divingGold:8,swimming:12},keyboard:'passed',chartClickExportExpand:'passed',requestCache:'passed',staleResponse:'passed',retries:'passed',crossPageContext:'passed',errors};
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({...report,checks:checks.length}));await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
