const {chromium}=require('playwright');const fs=require('node:fs');const path=require('node:path');
const OUT=path.join(__dirname,'../artifacts/qa');
fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 await page.goto('http://127.0.0.1:8000/?view=color',{waitUntil:'networkidle'});
 await page.locator('[data-deep="countries"] .chart-canvas svg').first().waitFor();
 await page.locator('#country-journeys .chart-canvas svg').waitFor();
 const figures=await page.locator('.chart-figure').count();
 if(figures<35)throw Error('图表视图不足 '+figures);
 const chapters=['landscape','countries','women','sports','lab','quality'];
 for(const id of chapters){await page.locator('#'+id+' .section-heading').scrollIntoViewIfNeeded();await page.waitForFunction(id=>{const im=document.querySelector('#'+id+' .chapter-art');return im.complete&&im.naturalWidth>0},id);await page.locator('#'+id+' .section-heading').screenshot({path:path.join(OUT,'color-'+id+'-header.png')});}
 const images=await page.locator('img[src^="/media/"]').evaluateAll(els=>els.map(e=>({src:e.getAttribute('src'),loaded:e.complete&&e.naturalWidth>0})));
 if(images.length!==7||images.some(r=>!r.loaded))throw Error('插画加载失败');
 await page.getByRole('button',{name:'重置选择',exact:true}).click();
 const heat=page.locator('[data-deep="countries"] .chart-canvas').first();await heat.scrollIntoViewIfNeeded();const b=await heat.boundingBox();
 // 第2行(CHN)、第3列(GBR)：ECharts类目Y轴自下向上。
 await page.mouse.click(b.x+73+(b.width-88)*2.5/8,b.y+13+(355-13-85)*6.5/8);
 await page.waitForFunction(()=>document.querySelector('select[aria-label="项目构成对照国家"]')?.value==='GBR');
 if(!await page.locator('.selection-ribbon').innerText().then(t=>t.includes('中国')))throw Error('矩阵联动国家失败');
 // 第3行(GBR)、第4列(FRA)，同时更改两国，检查watch不覆盖对照值。
 await page.mouse.click(b.x+73+(b.width-88)*3.5/8,b.y+13+(355-13-85)*5.5/8);
 await page.waitForFunction(()=>document.querySelector('select[aria-label="项目构成对照国家"]')?.value==='FRA'&&document.querySelector('.selection-ribbon').textContent.includes('英国'));
 await page.locator('select[aria-label="项目构成对照国家"]').selectOption('NED');
 await page.locator('select[aria-label="项目延续最小样本"]').selectOption('1');
 await page.waitForFunction(()=>[...document.querySelectorAll('[data-deep="countries"] > figure svg text')].some(e=>e.textContent==='印度'));
 await page.locator('select[aria-label="项目延续比较届次"]').selectOption('2012-2016');
 await page.locator('[data-deep="countries"]').screenshot({path:path.join(OUT,'color-deep-countries.png')});
 await page.locator('select[aria-label="项目延续最小样本"]').selectOption('20');
 await page.locator('select[aria-label="项目延续比较届次"]').selectOption('2016-2024');
 for(const id of ['landscape','lab'])await page.locator('[data-deep="'+id+'"]').screenshot({path:path.join(OUT,'color-deep-'+id+'.png')});
 await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(OUT,'color-desktop.png')});
 const mobile=[];
 for(const width of [390,360]){await page.setViewportSize({width,height:844});const size=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));if(size.scroll>size.client+2)throw Error('手机端溢出 '+width);mobile.push(size);}
 await page.setViewportSize({width:390,height:844});
 for(const id of chapters){await page.locator('#'+id+' .section-heading').screenshot({path:path.join(OUT,'color-mobile-'+id+'-header.png')});}
 for(const id of ['countries','lab'])await page.locator('[data-deep="'+id+'"]').screenshot({path:path.join(OUT,'color-mobile-deep-'+id+'.png')});
 await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(OUT,'color-mobile.png')});
 await browser.close();const result={figures,images,mobile,errors,interactions:'passed'};fs.writeFileSync(path.join(OUT,'color-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(errors.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
