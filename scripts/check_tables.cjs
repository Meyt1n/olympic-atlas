/* Verify shared table layouts, native row content and horizontal navigation on real routes. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=path.resolve('artifacts/qa/tables'),origin=process.env.ATLAS_URL||'http://127.0.0.1:8000';
fs.mkdirSync(out,{recursive:true});
const cases=[
 {id:'edition',url:'/medals',selector:'.edition-records .atlas-table',open:'.edition-records>summary'},
 {id:'sensitivity',url:'/countries?tab=structure',selector:'.structure-sensitivity .atlas-table',open:'.structure-sensitivity>summary'},
 {id:'economy',url:'/insights?tab=economy',selector:'.economy-records .atlas-table',open:'.economy-records>summary'},
 {id:'quality',url:'/methods',selector:'.quality-detail .atlas-table'},
 {id:'raw',url:'/methods?tab=evidence',selector:'.detail-modal .atlas-table',button:'打开原始行'},
 {id:'athletics',url:'/countries?noc=KEN&compare=JAM&sport=Athletics',selector:'.athletics-event-table.atlas-table'},
 {id:'paris',url:'/countries?noc=CHN&sport=Diving',selector:'.paris-podiums .atlas-table',open:'.paris-podiums>summary'},
 {id:'mapping',url:'/countries?explore=body-context',selector:'.body-mapping .atlas-table',open:'.body-mapping>summary'},
 {id:'journeys',url:'/countries?tab=journey&noc=FIJ',selector:'.journey-method .atlas-table',open:'.journey-method>summary'},
 {id:'efficiency',url:'/insights#efficiency-lens',selector:'#efficiency-lens .atlas-table'},
 {id:'forecast',url:'/insights?tab=forecast',selector:'#forecast-lens .atlas-table',open:['#forecast-lens>.forecast-outlook>summary','#forecast-lens .forecast-outlook .data-details>summary']},
 {id:'names',url:'/methods#name-traps',selector:'#name-traps .atlas-table',open:'#name-traps .data-details>summary'},
];
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1100},reducedMotion:'reduce'}),errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 async function open(item,width){
  await page.setViewportSize({width,height:1100});await page.goto(origin+item.url,{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready);
  if(item.open)for(const selector of Array.isArray(item.open)?item.open:[item.open]){const summary=page.locator(selector);await summary.waitFor({state:'attached'});if(!await summary.evaluate(e=>e.parentElement.open))await summary.click()}
  if(item.button)await page.getByRole('button',{name:item.button,exact:true}).click();
  const table=page.locator(item.selector);await table.waitFor();await table.locator('tbody tr').first().waitFor();await table.scrollIntoViewIfNeeded();
  for(const image of await table.locator('img').all())await image.evaluate(e=>e.decode());
  await page.waitForFunction(selector=>{
   const el=document.querySelector(selector),vp=el.querySelector('.atlas-table-scroll');
   return el.classList.contains('is-overflowing')===(vp.scrollWidth>vp.clientWidth+2);
  },item.selector);
  return table;
 }
 for(const width of [1440,390,320])for(const item of cases){
  const table=await open(item,width);
  if(item.id==='journeys'){
   await table.getByRole('button',{name:'定位2024',exact:true}).click();
   const focused=await table.locator('tbody .table-current').evaluate(row=>{const vp=row.closest('.atlas-table-scroll').getBoundingClientRect(),r=row.getBoundingClientRect();return r.top>=vp.top&&r.bottom<=vp.bottom+1});assert.equal(focused,true,'locate current edition');
  }
  const data=await table.evaluate(e=>{
   const vp=e.querySelector('.atlas-table-scroll'),thead=e.querySelector('thead'),first=e.querySelector('tbody tr');
   return {width:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,tableWidth:vp.clientWidth,contentWidth:vp.scrollWidth,rows:e.querySelectorAll('tbody tr').length,headers:thead.querySelectorAll('th').length,cells:first.children.length,stack:e.classList.contains('atlas-table--stack'),rightAligned:[...e.querySelectorAll('td[data-numeric]')].every(n=>getComputedStyle(n).textAlign==='right'),unlabelled:[...e.querySelectorAll('tbody td')].filter(n=>!n.dataset.label).length};
  });
  assert.ok(data.scroll<=data.client+2,item.id+' page overflow: '+JSON.stringify(data));assert.equal(data.headers,data.cells,item.id+' missing cells');assert.ok(data.rows>0);
  if(width>640||!data.stack)assert.equal(data.rightAligned,true,item.id+' numeric alignment');
  if(width<=640&&data.stack){assert.equal(data.unlabelled,0,item.id+' mobile cell labels');assert.ok(data.contentWidth<=data.tableWidth+2,item.id+' stack overflow')}
  if(data.contentWidth>data.tableWidth+2){
   const next=table.getByRole('button',{name:/：向右查看$/});await next.click();await page.waitForFunction(selector=>document.querySelector(selector+' .atlas-table-scroll').scrollLeft>3,item.selector);
   if(width<=640){assert.equal(await table.locator('tbody tr').first().locator('td,th').first().evaluate(e=>getComputedStyle(e).position),'sticky',item.id+' pinned first column')}
   await table.locator('.atlas-table-scroll').evaluate(el=>el.scrollTo({left:0,behavior:'instant'}));
  }
  if(width!==320)await table.screenshot({path:path.join(out,item.id+'-'+width+'.png'),animations:'disabled',style:'.site-header,.reader-guide-dock{visibility:hidden!important}'});
  checks.push({id:item.id,...data});console.log('Checked '+item.id+' at '+width);
 }
 // The age module remains intentionally unavailable with the current real snapshot.
 await page.goto(origin+'/women?tab=age',{waitUntil:'networkidle'});assert.equal(await page.locator('#age-lens').count(),0);
 assert.deepEqual(errors,[]);await browser.close();fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({status:'passed',checks,conditionalAge:'kept hidden without a real snapshot',errors},null,2)+'\n');
 console.log(JSON.stringify({status:'passed',tables:cases.length,widths:[1440,390,320],checks:checks.length,errors}));
})().catch(error=>{console.error(error);process.exit(1)});
