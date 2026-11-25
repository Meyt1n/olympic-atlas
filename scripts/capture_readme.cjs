/* Current page navigation screenshots. Historical detail images stay in tour/. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const origin=process.env.ATLAS_URL||'http://127.0.0.1:8000',out=path.resolve('docs/images/pages');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[],pictures=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const routes=[['home','/'],['medals','/medals'],['countries','/countries'],['journeys','/countries?tab=journey'],['country-structure','/countries?tab=structure'],['women','/women'],['sports','/sports'],['insights','/insights'],['methods','/methods'],['sources','/methods?tab=sources'],['history','/insights?tab=history'],['dynasty','/sports?tab=dynasty']];
 async function go(url){await page.goto(origin+url,{waitUntil:'networkidle'});await page.locator('main>.chapter').waitFor();await page.locator('.page-backdrop__art').evaluate(e=>e.decode());await page.evaluate(()=>document.fonts.ready);for(const figure of await page.locator('main .chart-canvas').all()){if(!await figure.isVisible())continue;await figure.scrollIntoViewIfNeeded();await figure.locator('svg').waitFor()}await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.waitForTimeout(150)}
 async function save(name,target,current=page){const file=path.join(out,name+'.png');if(target)await current.locator(target).screenshot({path:file,animations:'disabled',style:'.site-header,.reader-guide-dock{visibility:hidden!important}'});else await current.screenshot({path:file,animations:'disabled'});const bytes=fs.readFileSync(file);pictures.push({file:'docs/images/pages/'+name+'.png',url:current.url().replace(origin,''),viewport:current.viewportSize(),bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});console.log('Captured '+name)}
 for(const [name,url] of routes){await go(url);await save(name)}
 const bodyPage=await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:2,reducedMotion:'reduce'});
 await bodyPage.goto(origin+'/countries?scale=share',{waitUntil:'networkidle'});
 await bodyPage.locator('.body-svg .body-engraving').first().waitFor();
 await bodyPage.evaluate(()=>document.fonts.ready);
 await save('body-atlas','.body-workbench',bodyPage);
 await bodyPage.close();
 await go('/');for(const img of await page.locator('.page-directory img').all()){await img.scrollIntoViewIfNeeded();await img.evaluate(e=>e.complete&&e.naturalWidth?undefined:new Promise(resolve=>e.onload=resolve))}await save('directory','.page-directory');
 await go('/methods');await page.getByRole('button',{name:'页面工具',exact:true}).click();await page.locator('#reader-tools-panel').waitFor();await save('reader-tools');
 await go('/');await page.evaluate(()=>scrollTo({top:450,behavior:'instant'}));await page.waitForFunction(()=>document.querySelector('.site-header').hasAttribute('data-scrolled'));await save('nav-glass');
 await page.setViewportSize({width:390,height:950});await go('/');await page.getByLabel('展开页面导航',{exact:true}).click();await save('mobile-menu');await go('/countries');await save('mobile-countries');
 await go('/sports');await page.evaluate(()=>scrollTo({top:400,behavior:'instant'}));await page.waitForFunction(()=>document.querySelector('.site-header').hasAttribute('data-scrolled'));await save('mobile-nav-glass');
 await go('/countries');await save('mobile-body-overview','.body-workbench .body-pair');
 await go('/methods');await save('mobile-audit');
 await go('/');await page.locator('.cover-heading').getByRole('button',{name:'开始5分钟导览',exact:true}).click();await page.locator('.reader-guide-dock').waitFor();await page.waitForTimeout(200);await save('mobile-guide');
 if(errors.length)throw Error(JSON.stringify(errors));const health=await page.evaluate(async()=>{const r=await fetch('/api/health');return r.json()});
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({dataVersion:health.version,pictures},null,2)+'\n');await browser.close();console.log(JSON.stringify({screenshots:pictures.length,errors}));
})().catch(e=>{console.error(e);process.exit(1)});
