/* 六章的滚动场景（frontend/src/scenes/）：
   ① 每章默认页签上有且只有一个场景，其余页签没有；② 滚到轨道的几个进度，画布真的画了东西、文案块依次出现；
   ③ 文案里的数字与 /api/atlas 的数据一致（场景文字全部从数据里取）；④ 减少动效与 ?static 下场景收成一屏、停在一帧；
   ⑤ 三种宽度下都没有横向溢出；控制台没有报错。 */
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const base=process.env.ATLAS_URL||'http://127.0.0.1:8000',out=path.resolve('artifacts/qa/scenes')
fs.mkdirSync(out,{recursive:true})

const ROUTES=[
 {path:'/medals',name:'medals',other:'/medals?tab=compare'},
 {path:'/countries',name:'countries',other:'/countries?tab=journey'},
 {path:'/women',name:'women',other:'/women?tab=structure'},
 {path:'/sports',name:'sports',other:'/sports?tab=programme'},
 {path:'/insights',name:'insights',other:'/insights?tab=host'},
 {path:'/methods',name:'methods',other:'/methods?tab=evidence'},
]

;(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})})
 const errors=[]
 const watch=page=>{page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||(m.type()==='warning'&&!/GPU stall|willReadFrequently/.test(m.text())))errors.push(m.type()+': '+m.text().slice(0,160))})}
 const newPage=async(viewport,opts={})=>{const context=await browser.newContext({viewport,...opts});const page=await context.newPage();watch(page);return page}
 const go=async(page,url)=>{await page.goto(base+url,{waitUntil:'networkidle'});await page.waitForTimeout(500)}
 const geometry=page=>page.evaluate(()=>{const s=document.querySelector('.scene'),st=s.querySelector('.scene-stage');return {top:s.getBoundingClientRect().top+scrollY,h:s.offsetHeight,stage:st.offsetHeight,hh:parseFloat(getComputedStyle(st).top)||0}})
 const toProgress=async(page,geo,p)=>{await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),geo.top+p*(geo.h-geo.stage)-geo.hh);await page.waitForTimeout(1500)}
 /** 画布上有颜色的像素个数（隔 7 个采样一次） */
 const inked=page=>page.evaluate(()=>{const cv=document.querySelector('.scene-cv'),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=3;i<d.length;i+=28)if(d[i]>16)n++;return n})
 const blocks=page=>page.evaluate(()=>[...document.querySelectorAll('.scene-blk')].filter(e=>Number(getComputedStyle(e).opacity)>0.85&&getComputedStyle(e).visibility!=='hidden').map(e=>e.innerText.replace(/\s+/g,' ').trim()))

 // ── 数据：与场景文字对照 ──
 const probe=await newPage({width:1440,height:900})
 await go(probe,'/')
 const data=await probe.evaluate(()=>fetch('/api/atlas').then(r=>r.json()))
 await probe.context().close()
 const official=data.official,sum=k=>official.reduce((a,r)=>a+r[k],0)
 assert.equal(official.reduce((a,r)=>a+r.total,0),1044,'官方奖牌总数是 1,044')
 assert.deepEqual([sum('gold'),sum('silver'),sum('bronze')],[329,330,385],'金银铜合计')
 const tl=data.timeline,first=f=>tl.find(f)
 const y30=first(r=>r.femaleShare>=0.3).year,y40=first(r=>r.femaleShare>=0.4).year,lastRow=tl[tl.length-1]
 const share=(noc,y)=>data.countryYears.find(r=>r.noc===noc&&r.year===y).share
 const eco=data.economy.filter(e=>e.medals>0).sort((a,b)=>b.perMillion-a.perMillion),usa=data.economy.find(e=>e.noc==='USA')
 const flow=y=>data.flow.filter(r=>r.year===y).length

 // ── ① 默认页签有场景、其余没有；② 逐个进度的画面；③ 文案与数据 ──
 const desktop=await newPage({width:1440,height:900})
 for(const r of ROUTES){
  await go(desktop,r.path)
  await desktop.locator('.scene').first().waitFor({timeout:15000})
  assert.equal(await desktop.locator('.scene').count(),1,r.name+'：默认页签有且只有一个场景')
  assert.ok(await desktop.locator('.scene-cv').first().getAttribute('aria-label'),r.name+'：画布有文字说明')
  assert.ok(await desktop.locator('section.scene').first().getAttribute('aria-label'),r.name+'：场景有标签')
  const geo=await geometry(desktop)
  assert.ok(geo.h>geo.stage*2.4,r.name+'：轨道够长 '+JSON.stringify(geo))
  const seen=[]
  for(const p of [0.06,0.5,0.96]){
   await toProgress(desktop,geo,p)
   const ink=await inked(desktop),visible=await blocks(desktop)
   assert.ok(ink>150,`${r.name} p=${p}：画布画了东西（${ink}）`)
   assert.ok(visible.length>=1&&visible.every(t=>t.length>6),`${r.name} p=${p}：有文案块 ${JSON.stringify(visible)}`)
   seen.push(visible.join('｜'))
   await desktop.screenshot({path:path.join(out,`${r.name}-p${Math.round(p*100)}.png`)})
  }
  assert.notEqual(seen[0],seen[2],r.name+'：开头和结尾的文案不同，叙事在推进')

  if(r.name==='women'){
   await toProgress(desktop,geo,0.5);const t=(await blocks(desktop)).join(' ')
   assert.ok(t.includes(`${y30} 年过了三成`)&&t.includes(`${y40} 年超过四成`),'她的奥运：里程碑年份取自数据 '+t)
   await toProgress(desktop,geo,0.98);const end=(await blocks(desktop)).join(' ')
   assert.ok(end.includes((lastRow.femaleShare*100).toFixed(1)+'%'),'她的奥运：末尾读数 '+end)
  }
  if(r.name==='countries'){
   await toProgress(desktop,geo,0.62);const t=(await blocks(desktop)).join(' ')
   assert.ok(t.includes(`苏联一队拿走 ${(share('URS',1980)*100).toFixed(1)}%`)&&t.includes(`东德 ${(share('GDR',1980)*100).toFixed(1)}%`),'国家兴衰：1980 年的份额取自数据 '+t)
  }
  if(r.name==='insights'){
   await toProgress(desktop,geo,0.45);const t=(await blocks(desktop)).join(' ')
   assert.ok(t.includes(`每百万人 ${eco[0].perMillion.toFixed(1)} 枚`)&&t.includes(`美国只有 ${usa.perMillion.toFixed(2)} 枚`),'专题研究：人均数取自数据 '+t)
  }
  if(r.name==='sports'){
   await toProgress(desktop,geo,0.6);const t=(await blocks(desktop)).join(' ')
   assert.ok(t.includes(`${flow(1896)} 个项目起步`)&&t.includes(`到 2024 年有 ${flow(2024)} 个`),'项目演化：项目数取自数据 '+t)
  }
  if(r.name==='methods'){
   for(const p of [0.3,0.7]){
    await toProgress(desktop,geo,p)
    const t=(await blocks(desktop)).join(' '),k=Number((t.match(/第 (\d+) 项 \/ 共 (\d+) 项/)||[])[1]),n=Number((t.match(/共 (\d+) 项/)||[])[1])
    assert.equal(n,data.quality.length,'数据体检：共 '+data.quality.length+' 项')
    assert.ok(k>=1&&t.includes(data.quality[k-1].title)&&t.includes(data.quality[k-1].value.toLocaleString('en-US')),`数据体检 p=${p}：第 ${k} 项的标题与数值取自数据 `+t)
   }
  }
  // 其余页签没有场景
  await go(desktop,r.other)
  await desktop.locator('.topic-content').first().waitFor()
  assert.equal(await desktop.locator('.scene').count(),0,r.name+'：其他页签没有场景')
 }
 await desktop.context().close()

 // ── ④ 减少动效 / ?static：场景收成一屏，停在一帧 ──
 const still=await newPage({width:1440,height:900},{reducedMotion:'reduce'})
 for(const r of ROUTES){
  await go(still,r.path);await still.locator('.scene').first().waitFor()
  const geo=await geometry(still)
  assert.ok(geo.h<=geo.stage*1.2+8,`${r.name}：减少动效下场景不再是长轨道 ${JSON.stringify(geo)}`)
  assert.ok(await inked(still)>150,r.name+'：减少动效下画布画了一帧')
  assert.ok((await blocks(still)).length>=1,r.name+'：减少动效下至少有一块文案')
 }
 await still.context().close()
 const flat=await newPage({width:1440,height:900})
 await go(flat,'/women?static');await flat.locator('.scene').first().waitFor()
 assert.equal(await flat.evaluate(()=>document.documentElement.classList.contains('is-static')),true)
 const sg=await geometry(flat);assert.ok(sg.h<=sg.stage*1.2+8,'?static 下场景收成一屏 '+JSON.stringify(sg));assert.ok(await inked(flat)>150)
 await flat.context().close()

 // ── ⑤ 三种宽度：没有横向溢出；手机上场景照常画 ──
 for(const [w,h] of [[1440,900],[1024,768],[390,844]]){
  const page=await newPage({width:w,height:h},w===390?{deviceScaleFactor:2,isMobile:true,hasTouch:true}:{})
  for(const r of ROUTES){
   await go(page,r.path);await page.locator('.scene').first().waitFor()
   const over=await page.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:innerWidth}))
   assert.ok(over.sw<=over.iw+1,`${r.name}@${w}：横向溢出 ${JSON.stringify(over)}`)
   const geo=await geometry(page);await toProgress(page,geo,0.55)
   assert.ok(await inked(page)>100,`${r.name}@${w}：画布画了东西`)
   if(w===390)await page.screenshot({path:path.join(out,`${r.name}-phone.png`)})
  }
  await page.context().close()
 }

 assert.deepEqual([...new Set(errors)],[],'控制台没有报错')
 console.log('scenes ok')
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
