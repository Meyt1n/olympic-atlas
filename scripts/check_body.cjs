const {chromium}=require('./_evidence.cjs');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const OUT=path.join(__dirname,'../artifacts/qa');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1100},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 const origin=process.env.ATLAS_URL||'http://127.0.0.1:8000';
 await page.goto(origin+'/?view=body#countries',{waitUntil:'networkidle'});
 const body=page.locator('.country-body-atlas');await body.locator('.body-svg').first().waitFor();
 const context=body.getByRole('region',{name:'项目历史走势与文化脉络'});
 await context.locator('.body-history .chart-figure').waitFor();
 await context.getByRole('heading',{name:'项目历史走势与文化脉络'}).click();
 if(!await context.locator('.body-history .chart-figure').isVisible())throw Error('项目历史走势应常驻展开');
 await body.locator('.body-advanced>summary').click();
 await body.scrollIntoViewIfNeeded();await page.evaluate(()=>document.fonts.ready);
 if(await body.locator('.body-patch').count()!==106)throw Error('两幅人体应包含106个固定项目色块');
 await page.locator('select[aria-label="身体图谱选择项目"]').selectOption('Table Tennis');
 await page.waitForFunction(()=>document.querySelector('.body-selection h4')?.textContent.includes('乒乓球'));
 const first=body.locator('[data-body-figure="body-a"]'),second=body.locator('[data-body-figure="body-b"]');
 if(await first.locator('[data-sport="Table Tennis"]')?.getAttribute('data-count')!=='6')throw Error('中国乒乓球枚数错误');
 if(await second.locator('[data-sport="Judo"]')?.getAttribute('data-count')!=='8')throw Error('日本柔道枚数错误');
 await first.locator('[data-sport="Judo"]').press('Enter');
 await page.waitForFunction(()=>document.querySelector('select[aria-label="身体图谱选择项目"]').value==='Judo');
 await page.waitForURL(url=>url.searchParams.get('sport')==='Judo');
 await first.locator('[data-sport="Swimming"]').click();
 await page.waitForFunction(()=>document.querySelector('select[aria-label="身体图谱选择项目"]').value==='Swimming');
 await page.locator('select[aria-label="身体图谱选择项目"]').selectOption('Table Tennis');
 await page.mouse.move(1,1);await body.screenshot({style:'.site-header,.reader-guide-dock{visibility:hidden!important}',path:path.join(OUT,'body-atlas-desktop.png')});
 await body.locator('.body-workbench').screenshot({style:'.site-header,.reader-guide-dock{visibility:hidden!important}',path:path.join(OUT,'body-pair-desktop.png')});
 await body.locator('.body-culture-grid').screenshot({style:'.site-header,.reader-guide-dock{visibility:hidden!important}',path:path.join(OUT,'body-culture-desktop.png')});
 await page.locator('select[aria-label="身体图谱对照国家"]').selectOption('CHN');await page.waitForFunction(()=>document.querySelectorAll('.body-patch').length===106);
 const colorA=await first.locator('[data-sport="Swimming"]').getAttribute('fill'),colorB=await second.locator('[data-sport="Swimming"]').getAttribute('fill');
 if(colorA!==colorB)throw Error('相同国家数量没有使用相同颜色');
 await page.locator('select[aria-label="身体图谱奖牌范围"]').selectOption('gold');
 await page.waitForFunction(()=>document.querySelector('[data-body-figure="body-a"] [data-sport="Table Tennis"]')?.getAttribute('data-count')==='5');
 await page.locator('select[aria-label="身体图谱奖牌范围"]').selectOption('total');
 await page.locator('select[aria-label="身体图谱对照方式"]').selectOption('year');
 await page.waitForFunction(()=>document.querySelector('[data-body-figure="body-b"] figcaption')?.textContent.includes('2016'));
 if(await page.locator('select[aria-label="身体图谱统计口径"]').inputValue()!=='records')throw Error('跨届没有统一为记录口径');
 if(!await page.locator('select[aria-label="身体图谱统计口径"]').isDisabled())throw Error('历史官方口径未禁用');
 if(!await first.locator('figcaption').innerText().then(t=>t.includes('168')))throw Error('跨届中国2024获奖记录错误');
 await body.locator('.body-workbench').screenshot({style:'.site-header,.reader-guide-dock{visibility:hidden!important}',path:path.join(OUT,'body-time-comparison.png')});
 await page.locator('select[aria-label="身体图谱观察届次"]').selectOption('1896');
 await page.waitForFunction(()=>document.querySelector('[data-body-figure="body-a"] .body-no-entry'));
 await page.locator('select[aria-label="身体图谱观察届次"]').selectOption('2024');
 await page.locator('select[aria-label="身体图谱对照方式"]').selectOption('country');
 await page.locator('select[aria-label="身体图谱统计口径"]').selectOption('official');
 await page.locator('select[aria-label="身体图谱观察国家"]').selectOption('NGR');
 await page.waitForFunction(()=>document.querySelector('[data-body-figure="body-a"] figcaption')?.textContent.includes('NGR'));
 if(await first.locator('[data-status="zero"]').count()<1||await first.locator('[data-status="absent"]').count()<1||await first.locator('[data-status="unavailable"]').count()<1)throw Error('未区分三类非获奖状态');
 await body.getByRole('button',{name:'队内份额',exact:true}).click();
 assert.equal(await first.locator('.body-callout.current .body-callout-value').textContent(),'—');
 await page.locator('select[aria-label="身体图谱观察国家"]').selectOption('CHN');
 await page.locator('select[aria-label="身体图谱对照国家"]').selectOption('JPN');
 await page.waitForFunction(()=>document.querySelector('[data-body-figure="body-a"] figcaption')?.textContent.includes('CHN')&&document.querySelector('[data-body-figure="body-b"] figcaption')?.textContent.includes('JPN'));
 await body.getByLabel('身体图谱选择项目',{exact:true}).selectOption('Swimming');
 const callout=first.locator('.body-callout.current .body-callout-value');
 assert.equal(await callout.textContent(),'13.2%（12/91 枚）');
 assert.equal(await second.locator('.body-callout.current .body-callout-value').textContent(),'2.2%（1/45 枚）');
 assert.match(await first.locator('[data-sport="Swimming"]').getAttribute('aria-label'),/占本队13\.2%/);
 assert.match(await body.locator('.body-scale').innerText(),/队内份额[\s\S]*24\.4%/);
 const artwork='**/media/vitruvian-body.webp';
 let finishArtwork;
 const artworkHold=new Promise(resolve=>{finishArtwork=resolve});
 await page.route(artwork,async route=>{await artworkHold;await route.continue()});
 const artworkRequest=page.waitForRequest(request=>request.url().endsWith('/media/vitruvian-body.webp'));
 const downloadWait=page.waitForEvent('download');
 try {
  await body.getByRole('button',{name:'导出双人图',exact:true}).click();
  await artworkRequest;
  await body.getByRole('button',{name:'数量',exact:true}).click();
 } finally {
  finishArtwork();
 }
 const download=await downloadWait;
 await page.unroute(artwork);
 await download.saveAs(path.join(OUT,'body-export.svg'));
 const svg=fs.readFileSync(path.join(OUT,'body-export.svg'),'utf8');
 const exported=await page.evaluate(source=>{
  const document=new DOMParser().parseFromString(source,'image/svg+xml');
  return {
   valid:!document.querySelector('parsererror'),
   patches:document.querySelectorAll('.body-patch').length,
   art:[...document.querySelectorAll('image.body-engraving')].map(node=>node.getAttribute('href')?.startsWith('data:')),
   labels:[...document.querySelectorAll('.body-callout.current .body-callout-value')].map(node=>node.textContent)
  };
 },svg);
 assert.deepEqual(exported,{valid:true,patches:106,art:[true,true],labels:['13.2%（12/91 枚）','2.2%（1/45 枚）']});
 assert.equal((await callout.textContent()).replace(/\s/g,''),'12枚');
 await page.locator('select[aria-label="身体图谱观察届次"]').selectOption('2016');await page.waitForFunction(()=>document.querySelector('[data-body-figure="body-a"] figcaption')?.textContent.includes('2016'));
 await page.getByRole('button',{name:'播放身体图谱届次变化',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('select[aria-label="身体图谱观察届次"]').value==='2020');await page.getByRole('button',{name:'暂停身体图谱届次播放',exact:true}).click();
 await page.locator('select[aria-label="身体图谱观察届次"]').selectOption('2024');await page.locator('select[aria-label="身体图谱统计口径"]').selectOption('official');
 await page.waitForFunction(()=>document.querySelector('[data-body-figure="body-a"] figcaption')?.textContent.includes('91'));
 await page.getByRole('button',{name:'放大身体图谱',exact:true}).click();
 await page.locator('dialog[open] [data-body-figure="body-zoom-a"]').waitFor();
 if(await page.locator('dialog[open] .body-patch').count()!==106)throw Error('放大图谱缺少项目');
 await page.locator('dialog[open]').screenshot({path:path.join(OUT,'body-expanded-desktop.png')});await page.keyboard.press('Escape');
 if(await page.locator('dialog[open]').count())throw Error('身体图谱ESC未关闭');

 const sizes=[];
 for(const width of [1024,768,390,360]){await page.setViewportSize({width,height:1000});await body.scrollIntoViewIfNeeded();const size=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));if(size.scroll>size.client+2)throw Error('响应式溢出 '+width);sizes.push(size);if(width===390){await body.locator('.body-controls').screenshot({style:'.site-header,.reader-guide-dock{visibility:hidden!important}',path:path.join(OUT,'body-controls-mobile.png')});await body.locator('.body-workbench').screenshot({style:'.site-header,.reader-guide-dock{visibility:hidden!important}',path:path.join(OUT,'body-pair-mobile.png')});await body.locator('.body-culture-grid').screenshot({style:'.site-header,.reader-guide-dock{visibility:hidden!important}',path:path.join(OUT,'body-culture-mobile.png')});await page.getByRole('button',{name:'放大身体图谱',exact:true}).click();await page.locator('dialog[open]').screenshot({path:path.join(OUT,'body-expanded-mobile.png')});await page.keyboard.press('Escape');}}
 await browser.close();const result={patches:106,conservation:'passed',keyboard:'passed',pointer:'passed',zoom:'passed',sameColor:'passed',units:'passed',absence:'passed',playback:'passed',svg:'passed',sizes,errors};fs.writeFileSync(path.join(OUT,'body-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(errors.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
