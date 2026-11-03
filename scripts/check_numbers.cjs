const {chromium}=require('playwright');const fs=require('node:fs');const path=require('node:path');
const OUT=path.join(__dirname,'../artifacts/qa');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1050},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 await page.goto('http://127.0.0.1:8000/?view=numbers#quality',{waitUntil:'networkidle'});
 await page.locator('.body-svg').first().waitFor();await page.evaluate(()=>document.fonts.ready);
 const metrics=await page.evaluate(()=>{const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');ctx.font='400 32px "Atlas Numerals"';return [...'0123456789'].map(d=>{const m=ctx.measureText(d);return {digit:d,width:m.width,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent}})});
 const widths=metrics.map(r=>r.width),tops=metrics.map(r=>r.ascent),bottoms=metrics.map(r=>r.descent);
 if(Math.max(...widths)-Math.min(...widths)>.05)throw Error('数字未等宽');
 if(Math.max(...tops)-Math.min(...tops)>1.5||Math.max(...bottoms)-Math.min(...bottoms)>1.5)throw Error('数字未使用等高基线');
 async function audit(label){const report=await page.evaluate(()=>{const rows=[];for(const e of document.querySelectorAll('body *')){if(['SCRIPT','STYLE','TITLE','DESC','OPTION','OPTIONGROUP'].includes(e.tagName))continue;const text=[...e.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim();if(!/\d/.test(text))continue;const r=e.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(e).visibility==='hidden')continue;const style=getComputedStyle(e);rows.push({tag:e.tagName,text:text.slice(0,90),font:style.fontFamily,size:style.fontSize})}return {count:rows.length,missing:rows.filter(r=>!r.font.startsWith('"Atlas Numerals"')&&!r.font.startsWith('Atlas Numerals')),samples:rows.filter(r=>['STRONG','TD','SELECT','text'].includes(r.tag)).slice(0,12)}});if(report.missing.length)throw Error('数字字体漏用 '+label+' '+JSON.stringify(report.missing.slice(0,10)));return {label,...report}}
 const reports=[await audit('initial')];
 for(const q of ['identity','generic','1906','dualcity']){await page.locator('.quality-list button').filter({hasText:{identity:'对应多个姓名',generic:'近两届泛化',1906:'1906 年',dualcity:'1956 年'}[q]}).click();reports.push(await audit('quality-'+q))}
 await page.getByRole('button',{name:'放大赛场的扩大与女性参与的增长',exact:true}).click();await page.locator('dialog[open] .expanded-chart svg').waitFor();reports.push(await audit('expanded-chart'));await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'放大身体图谱',exact:true}).click();await page.locator('dialog[open] .body-svg').first().waitFor();reports.push(await audit('expanded-body'));await page.keyboard.press('Escape');
 await page.locator('.edition-picker select').selectOption('1984');await page.waitForLoadState('networkidle');reports.push(await audit('year-1984'));await page.locator('.edition-picker select').selectOption('2024');await page.waitForLoadState('networkidle');
 // 下载后的独立SVG应自带数字字体，不依赖用户电脑安装同名字体。
 const chartDownload=page.waitForEvent('download');await page.getByRole('button',{name:'导出赛场的扩大与女性参与的增长的SVG',exact:true}).click();await(await chartDownload).saveAs(path.join(OUT,'numbers-chart-export.svg'));
 const bodyDownload=page.waitForEvent('download');await page.getByRole('button',{name:'导出双人图',exact:true}).click();await(await bodyDownload).saveAs(path.join(OUT,'numbers-body-export.svg'));
 for(const name of ['numbers-chart-export.svg','numbers-body-export.svg']){if(!fs.readFileSync(path.join(OUT,name),'utf8').includes('data:font/woff2;base64,'))throw Error('导出未嵌入数字字体 '+name)}
 const sizes=[];const screenshotStyle='.site-header,.selection-ribbon{visibility:hidden!important}';
 for(const width of [1440,1024,768,640,470,390,360,320]){
  await page.setViewportSize({width,height:1050});await page.locator('.quality-list').scrollIntoViewIfNeeded();
  const layout=await page.locator('.quality-list').evaluate(e=>{const cards=[...e.querySelectorAll('button')];return {cards:cards.length,fontSizes:[...new Set(cards.map(b=>getComputedStyle(b.querySelector('strong')).fontSize))],titles:cards.map(b=>{const span=b.querySelector('span'),strong=b.querySelector('strong'),s=span.getBoundingClientRect(),n=strong.getBoundingClientRect();return {text:span.textContent,width:s.width,overlap:s.right>n.left+1,overflow:span.scrollWidth>span.clientWidth+1}})}});
  if(layout.fontSizes.length!==1)throw Error('同组卡片数字字号不一致 '+width);
  if(layout.titles.some(t=>t.width<75||t.overlap||t.overflow))throw Error('体检标签挤压 '+width+' '+JSON.stringify(layout.titles));
  const bounds=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));if(bounds.scroll>bounds.client+2)throw Error('页面溢出 '+JSON.stringify(bounds));
  sizes.push({width,...bounds,qualityFont:layout.fontSizes[0],minLabelWidth:Math.min(...layout.titles.map(t=>t.width))});
  if([1440,768,470,390].includes(width))await page.locator('.quality-list').screenshot({path:path.join(OUT,'numbers-quality-'+width+'.png'),style:screenshotStyle});
  if(width===390){await page.locator('.profile-header').screenshot({path:path.join(OUT,'numbers-profile-mobile.png'),style:screenshotStyle});await page.locator('.event-snapshots').screenshot({path:path.join(OUT,'numbers-events-mobile.png'),style:screenshotStyle});await page.locator('.body-workbench').screenshot({path:path.join(OUT,'numbers-body-mobile.png'),style:screenshotStyle});}
 }
 await page.setViewportSize({width:1440,height:1050});await page.locator('.cover-observation').screenshot({path:path.join(OUT,'numbers-cover.png'),style:screenshotStyle});await page.locator('.body-workbench').screenshot({path:path.join(OUT,'numbers-body-desktop.png'),style:screenshotStyle});
 await browser.close();const result={metrics,reports,sizes,embeddedSvgFonts:true,errors};fs.writeFileSync(path.join(OUT,'numbers-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({audits:reports.map(r=>({label:r.label,count:r.count,missing:r.missing.length})),sizes,metrics,embeddedSvgFonts:true,errors}));if(errors.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
