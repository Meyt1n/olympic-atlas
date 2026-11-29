/* Verify the real SVG: medal totals, stable identity/position, flags, playback and mobile. */
const {chromium}=require('./_evidence.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.ATLAS_URL||'http://127.0.0.1:8000',out=path.resolve('artifacts/qa/race');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[],badFlags=[];
 function observe(p){p.on('pageerror',error=>errors.push(error.message));p.on('response',r=>{if(r.url().includes('/media/flags/')&&r.status()>=400)badFlags.push(r.status()+' '+r.url())})}
 observe(page);
 async function open(p=page){await p.goto(base+'/medals?tab=history',{waitUntil:'networkidle'});await p.locator('.race-country-row').first().waitFor();await p.evaluate(()=>document.fonts.ready);await p.locator('#medal-race').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}))}
 async function seek(year,p=page){await p.getByLabel('追逐赛查看届次',{exact:true}).selectOption({label:String(year)});await p.waitForFunction(y=>document.querySelector('#medal-race').dataset.raceYear===String(y),year)}
 async function read(p=page){return p.locator('.race-country-row').evaluateAll(rows=>rows.map(e=>({noc:e.dataset.raceNoc,rank:Number(e.dataset.raceRank),value:Number(e.dataset.raceValue),label:e.querySelector('.race-country-value').textContent,fill:getComputedStyle(e.querySelector('rect')).fill,flag:e.querySelector('image').getAttribute('href'),y:e.getCTM().f})))}
 async function shot(name,p=page){await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'})}
 await open();
 const source=await (await page.request.get(base+'/api/country-journeys')).json(),years=source.years;
 const initial=await read(),colours=Object.fromEntries(initial.map(row=>[row.noc,row.fill])),flags=Object.fromEntries(initial.map(row=>[row.noc,row.flag]));
 assert.equal(initial.length,35);assert.equal(new Set(initial.map(row=>row.fill)).size,35,'every country has a distinct colour');
 await page.locator('.race-country-row').evaluateAll(rows=>rows.forEach(row=>row.__raceIdentity=row.dataset.raceNoc));
 let frames=0;
 for(const mode of ['cumulative','edition']){
  await page.getByRole('group',{name:'追逐赛口径',exact:true}).getByRole('button',{name:mode==='cumulative'?'历史累计':'当届排名',exact:true}).click();
  let previous=new Map(source.teams.map(team=>team.noc).sort().map((noc,i)=>[noc,i]));
  for(let i=0;i<years.length;i++){
   await seek(years[i]);const rows=await read(),visible=rows.filter(row=>row.value>0&&row.rank<10).sort((a,b)=>a.rank-b.rank);
   const reference=source.teams.map(team=>({noc:team.noc,value:(mode==='edition'?[team.points[i]]:team.points.slice(0,i+1)).reduce((sum,p)=>sum+(p?p.medals.reduce((a,b)=>a+b,0):0),0)})).sort((a,b)=>b.value-a.value||previous.get(a.noc)-previous.get(b.noc));
   assert.deepEqual(visible.map(({noc,value})=>({noc,value})),reference.filter(row=>row.value>0).slice(0,10),mode+' '+years[i]);
   for(const row of rows){assert.equal(row.fill,colours[row.noc],'colour changed for '+row.noc);assert.equal(row.flag,flags[row.noc],'flag changed for '+row.noc)}
   assert.ok(await page.locator('.race-country-row').evaluateAll(rows=>rows.every(row=>row.__raceIdentity===row.dataset.raceNoc)),'country DOM recreated');
   for(const row of visible){assert.equal(Number(row.label.replaceAll(',','')),row.value);assert.match(row.flag,/^\/media\/flags\/[a-z]+\.svg$/)}
   previous=new Map(reference.map((row,index)=>[row.noc,index]));frames++;
  }
 }
 await page.getByRole('button',{name:'历史累计',exact:true}).click();await seek(2024);
 const totals=Object.fromEntries((await read()).map(row=>[row.noc,row.value]));assert.equal(totals.USA,2782);assert.equal(totals.CHN,727);assert.equal(totals.URS,1010);
 await shot('cumulative-2024');await seek(1896);await shot('edition-1896');
 await page.getByRole('button',{name:'当届排名',exact:true}).click();await seek(1988);await shot('edition-1988');await seek(2020);await shot('edition-2020');await seek(1908);await shot('edition-1908');
 assert.match(flags.URS,/urs\.svg$/);assert.match(flags.GDR,/gdr\.svg$/);assert.match(flags.EUN,/olympic\.svg$/);assert.match(flags.ROC,/roc\.svg$/);assert.match(flags.ANZ,/anz\.svg$/);assert.match(flags.MIX,/mixed\.svg$/);
 for(const url of new Set(Object.values(flags))){const r=await page.request.get(base+url);assert.equal(r.status(),200,url);assert.match(await r.text(),/<svg/)}
 const manifest=await (await page.request.get(base+'/media/flags/manifest.json')).json();assert.equal(manifest.assets.length,35);
 const mobile=[];
 for(const width of [1024,768,390,320]){
  await page.setViewportSize({width,height:844});await seek(2024);await page.locator('#medal-race').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
  const dimensions=await page.locator('.race-canvas').evaluate(e=>{
   const visible=[...e.querySelectorAll('.race-country-row')].filter(row=>Number(row.dataset.raceRank)<10&&Number(row.dataset.raceValue)>0),rect=e.getBoundingClientRect();
   return {width:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,overlaps:visible.filter(row=>{const name=row.querySelector('.race-country-name').getBoundingClientRect(),flag=row.querySelector('image').getBoundingClientRect();return name.left<flag.right+2}).length,clippedValues:visible.filter(row=>row.querySelector('.race-country-value').getBoundingClientRect().right>rect.right+1).length,font:getComputedStyle(visible[0].querySelector('.race-country-value')).fontFamily,transition:getComputedStyle(visible[0]).transitionDuration};
  });
  assert.ok(dimensions.scroll<=dimensions.client+2,JSON.stringify(dimensions));assert.equal(dimensions.overlaps,0);assert.equal(dimensions.clippedValues,0);assert.match(dimensions.font,/Atlas Numerals/);assert.ok(parseFloat(dimensions.transition)<0.001,'减少动效下过渡应为 0（全站以 0.001ms 关闭）：'+dimensions.transition);mobile.push(dimensions);
  if(width===390)await shot('mobile-390');
 }
 // A real animated transition: unchanged ranks must stay still at every sampled frame.
 const animated=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});observe(animated);await open(animated);await seek(1988,animated);
 // 读到真实的1988行位后，再测量1988→1992；浏览器可能晚于计时器开始绘制上一段动画。
 await animated.waitForFunction(()=>{
  const visible=[...document.querySelectorAll('.race-country-row')].filter(row=>Number(row.dataset.raceRank)<10&&Number(row.dataset.raceValue)>0);
  return visible.length===10&&visible.every(row=>{
   const drawn=new DOMMatrixReadOnly(getComputedStyle(row).transform).f;
   const target=new DOMMatrixReadOnly(row.style.transform).f;
   return Math.abs(drawn-target)<.001;
  });
 });
 const before=await read(animated);await seek(1992,animated);const after=await read(animated);
 const unchanged=before.filter(old=>old.rank<10&&after.some(next=>next.noc===old.noc&&next.rank===old.rank));assert.ok(unchanged.length>=3);
 const still=await animated.evaluate(async baseline=>{
  const deviations=[];const start=performance.now();
  while(performance.now()-start<720){for(const row of baseline){const e=document.querySelector(`[data-race-noc="${row.noc}"]`);deviations.push(Math.abs(e.getCTM().f-row.y))}await new Promise(requestAnimationFrame)}
  return Math.max(...deviations);
 },unchanged);
 assert.ok(still<.1,'unchanged rank moved '+still+'px');
 const moved=after.filter(row=>row.rank<10&&before.some(old=>old.noc===row.noc&&old.rank!==row.rank));assert.ok(moved.length>0,'rank change fixture must include movement');
 await seek(1924,animated);await seek(2020,animated);await seek(2024,animated);await animated.waitForTimeout(720);
 for(const row of (await read(animated)).filter(row=>row.rank<10))assert.equal(Number(row.label.replaceAll(',','')),row.value,'rapid seek left stale number');
 await seek(1896,animated);await animated.getByRole('button',{name:'播放全程',exact:true}).click();await animated.waitForFunction(()=>document.querySelector('#medal-race').dataset.raceYear==='1900');
 await animated.getByRole('button',{name:'暂停',exact:true}).click();await animated.waitForTimeout(1400);assert.equal(await animated.locator('#medal-race').getAttribute('data-race-year'),'1900');
 await seek(2020,animated);await animated.getByRole('button',{name:'播放全程',exact:true}).click();await animated.waitForFunction(()=>document.querySelector('#medal-race').dataset.raceYear==='2024');assert.equal(await animated.getByRole('button',{name:'播放全程',exact:true}).getAttribute('aria-pressed'),'false');
 await animated.getByRole('button',{name:'回到1896',exact:true}).click();assert.equal(await animated.locator('#medal-race').getAttribute('data-race-year'),'1896');await animated.close();
 // Retry also reattaches the size observer and renders the chart after a failed first read.
 const retry=await browser.newPage({viewport:{width:1024,height:844},reducedMotion:'reduce'});observe(retry);let fail=true;
 await retry.route('**/api/country-journeys',route=>fail?(fail=false,route.fulfill({status:503,body:'temporary'})):route.continue());
 await retry.goto(base+'/medals?tab=history',{waitUntil:'networkidle'});await retry.locator('#medal-race').getByRole('button',{name:'重试',exact:true}).click();await retry.locator('.race-country-row').first().waitFor();assert.equal((await read(retry)).filter(row=>row.value>0&&row.rank<10).length,10);await retry.close();
 assert.deepEqual(errors,[]);assert.deepEqual(badFlags,[]);
 const report={status:'passed',dataVersion:source.version,frames,countries:initial.length,flagAssets:manifest.assets.length,uniqueColours:35,identity:'retained through all 60 frames',unchangedCountries:unchanged.map(row=>row.noc),unchangedMaxDeviation:still,playback:'passed',rapidSeek:'passed',retry:'passed',mobile,errors,badFlags};
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
