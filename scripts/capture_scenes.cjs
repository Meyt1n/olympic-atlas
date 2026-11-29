/* 六章滚动场景的关键帧截图（桌面 1440×900）：滚到场景轨道上的指定进度，等阻尼落定，截整个视口。
   与 capture_readme.cjs 分开：页面导航截图用「减少动效」，场景在那里收成一屏静帧，看不出叙事；这里不减少动效，画面是滚动推进到那一刻的样子。
   输出 docs/images/scenes/*.png 与 manifest.json（数据版本、地址、进度、尺寸、哈希）。 */
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const origin=process.env.ATLAS_URL||'http://127.0.0.1:8000',out=path.resolve('docs/images/scenes')
fs.mkdirSync(out,{recursive:true})

const FRAMES=[
 ['medals-disc','/medals',0.10,'奖牌格局：1,044 枚奖牌是 1,044 个点，先聚成一个葵花盘'],
 ['medals-gold','/medals',0.84,'奖牌格局：按金牌重排，英国从总数第 3 变成第 7'],
 ['countries','/countries',0.62,'国家兴衰：1980 年苏联一队拿走 31.9% 的获奖记录，东德 19.1%'],
 ['women','/women',0.97,'她的奥运：一百个点，锈红色是女性参赛记录，2024 年 49.1%'],
 ['sports','/sports',0.62,'项目演化：项目之河，河宽是当届参赛记录数'],
 ['insights','/insights',0.45,'专题研究：换一个分母，每百万人口的奖牌榜'],
 ['methods','/methods',0.55,'数据与方法：十一道检查依次亮起'],
]

;(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})})
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),errors=[],pictures=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 for(const [name,url,p,note] of FRAMES){
  await page.goto(origin+url,{waitUntil:'networkidle'})
  await page.locator('.scene').first().waitFor({timeout:15000})
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(900)
  const geo=await page.evaluate(()=>{const s=document.querySelector('.scene'),st=s.querySelector('.scene-stage');return {top:s.getBoundingClientRect().top+scrollY,h:s.offsetHeight,stage:st.offsetHeight,hh:parseFloat(getComputedStyle(st).top)||0}})
  await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),geo.top+p*(geo.h-geo.stage)-geo.hh)
  await page.waitForTimeout(1700)   // 阻尼与入场落定
  const file=path.join(out,name+'.png');await page.screenshot({path:file})
  const bytes=fs.readFileSync(file)
  pictures.push({file:'docs/images/scenes/'+name+'.png',url,progress:p,note,viewport:page.viewportSize(),bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')})
  console.log('Captured '+name)
 }
 if(errors.length)throw Error(JSON.stringify(errors))
 const health=await page.evaluate(async()=>(await fetch('/api/health')).json())
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({dataVersion:health.version,pictures},null,2)+'\n')
 await browser.close();console.log(JSON.stringify({screenshots:pictures.length,errors}))
})().catch(e=>{console.error(e);process.exit(1)})
