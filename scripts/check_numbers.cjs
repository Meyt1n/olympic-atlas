const {chromium}=require('./_evidence.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const output=path.resolve('artifacts/qa');fs.mkdirSync(output,{recursive:true});
 const b=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const p=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const origin=process.env.ATLAS_URL||'http://127.0.0.1:8000';
 async function go(url,ready='main'){await p.goto(origin+url,{waitUntil:'networkidle'});await p.locator(ready).first().waitFor();await p.evaluate(()=>document.fonts.ready)}
 await go('/methods','.quality-list');
 const metrics=await p.evaluate(()=>{const context=document.createElement('canvas').getContext('2d');context.font='400 32px "Atlas Numerals"';return [...'0123456789'].map(d=>{const m=context.measureText(d);return {digit:d,width:m.width,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent}})});
 assert.ok(Math.max(...metrics.map(r=>r.width))-Math.min(...metrics.map(r=>r.width))<.05);assert.ok(Math.max(...metrics.map(r=>r.ascent))-Math.min(...metrics.map(r=>r.ascent))<=1.5);
 const audits=[];
 // 数字只能用站点自托管、内嵌的字体渲染（不依赖用户电脑上的系统字体）：界面与图表用 Atlas Numerals，
 // A+ 版式里的大数字用 Newsreader、数据微标用 IBM Plex Mono、品牌行用 Cormorant Garamond（均见 styles/fonts.css）
 const EMBEDDED=['"Atlas Numerals"','Atlas Numerals','"IBM Plex Mono"','Newsreader','"Cormorant Garamond"'];
 for(const url of ['/','/medals','/countries','/women','/sports','/insights','/methods','/insights?tab=forecast']){
  await go(url);const audit=await p.evaluate(embedded=>{const numeric=[];for(const e of document.querySelectorAll('body *')){if(['SCRIPT','STYLE','TITLE','DESC','OPTION'].includes(e.tagName))continue;const text=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim(),r=e.getBoundingClientRect();if(!/\d/.test(text)||!r.width||!r.height||getComputedStyle(e).visibility==='hidden')continue;numeric.push({text:text.slice(0,60),font:getComputedStyle(e).fontFamily})}return {count:numeric.length,missing:numeric.filter(r=>!embedded.some(family=>r.font.startsWith(family)))}},EMBEDDED);assert.deepEqual(audit.missing,[],url);audits.push({url,count:audit.count});
 }
 await go('/methods','.quality-list');const sizes=[];
 for(const width of [1440,1024,768,640,470,390,360,320]){
  await p.setViewportSize({width,height:1000});
  const listVisible=await p.locator('.quality-list').isVisible();
  const size=await p.evaluate(visible=>{
   const list=document.querySelector('.quality-list'),picker=document.querySelector('.quality-mobile-picker select');
   return {width:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,mode:visible?'list':'picker',fonts:visible?[...new Set([...list.querySelectorAll('strong')].map(n=>getComputedStyle(n).fontSize))]:[getComputedStyle(picker).fontSize],overlaps:visible?[...list.querySelectorAll('button')].filter(b=>{const s=b.querySelector('span').getBoundingClientRect(),n=b.querySelector('strong').getBoundingClientRect();return s.right>n.left+1||s.width<75}).length:0};
  },listVisible);
  assert.ok(size.scroll<=size.client+2);assert.equal(size.fonts.length,1);assert.equal(size.overlaps,0,JSON.stringify(size));
  if(!listVisible){assert.ok(await p.getByLabel('选择数据体检项目',{exact:true}).isVisible());assert.ok(parseFloat(size.fonts[0])>=14);assert.equal(await p.locator('.quality-mobile-picker option').count(),11)}
  sizes.push(size);
 }
 await p.setViewportSize({width:1440,height:1000});await go('/medals','.chart-canvas');let download=p.waitForEvent('download');await p.getByRole('button',{name:'导出2024 年代表团前十二位的SVG',exact:true}).click();await(await download).saveAs(path.join(output,'numbers-chart-export.svg'));
 await go('/countries','.body-workbench');await p.locator('.body-advanced>summary').click();download=p.waitForEvent('download');await p.getByRole('button',{name:'导出双人图',exact:true}).click();await(await download).saveAs(path.join(output,'numbers-body-export.svg'));
 for(const file of ['numbers-chart-export.svg','numbers-body-export.svg'])assert.ok(fs.readFileSync(path.join(output,file),'utf8').includes('data:font/woff2;base64,'));
 assert.deepEqual(errors,[]);await b.close();const result={status:'passed',audits,sizes,metrics,embeddedSvgFonts:true,errors};fs.writeFileSync(path.join(output,'numbers-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exit(1)});
