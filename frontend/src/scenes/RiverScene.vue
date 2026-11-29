<script setup lang="ts">
// 项目演化的招牌场景：项目之河。河宽是当届的参赛记录数，每条色带是一个项目（前 14 个单独成带，其余并成「其他」）。
// 滚动时「现在」的竖线从 1896 年走到 2024 年，河在它身后展开；拔河、艺术竞赛、滑板这类来去匆匆的项目会被点名。
// 数据来自 atlas.json 的 flow（年 × 项目 × 参赛记录条数）；项目的中文名来自 meta.sports。
import {computed,ref,watch} from 'vue'
import SceneFrame from './SceneFrame.vue'
import {type SceneHooks,type SceneState} from './kit'
import {clamp,easeOut,lerp,smooth} from '../home/util'

const props=defineProps<{data:any}>()
const frameRef=ref<InstanceType<typeof SceneFrame>>()
const yearEl=ref<HTMLElement>(),countEl=ref<HTMLElement>(),leadEl=ref<HTMLElement>()

const years=computed<number[]>(()=>props.data?.meta?.years??[])
const zh=(s:string)=>props.data?.meta?.sports?.[s]??s
const TOP=14

/** 各项目的总量、首末届；按总量取前 TOP 个，其余并成「其他」 */
const model=computed(()=>{
  if(!props.data)return null
  const ys=years.value,idx=new Map(ys.map((y,i)=>[y,i]))
  const tot=new Map<string,number>(),span=new Map<string,[number,number]>(),cell=new Map<string,number[]>()
  for(const r of props.data.flow){
    tot.set(r.sport,(tot.get(r.sport)??0)+r.count)
    const s=span.get(r.sport);span.set(r.sport,s?[Math.min(s[0],r.year),Math.max(s[1],r.year)]:[r.year,r.year])
    if(!cell.has(r.sport))cell.set(r.sport,Array(ys.length).fill(0))
    cell.get(r.sport)![idx.get(r.year)!]=r.count
  }
  const order=[...tot.entries()].sort((a,b)=>b[1]-a[1]).map(e=>e[0])
  const top=order.slice(0,TOP),rest=order.slice(TOP)
  const bands=top.map(s=>({sport:s,name:zh(s),v:cell.get(s)!,span:span.get(s)!}))
  const other=ys.map((_,i)=>rest.reduce((a,s)=>a+cell.get(s)![i],0))
  bands.push({sport:'OTHER',name:'其他项目',v:other,span:[ys[0],ys[ys.length-1]]})
  const totals=ys.map((_,i)=>bands.reduce((a,b)=>a+b.v[i],0))
  return {bands,totals,span,tot}
})

/** 来去匆匆的项目：只存在过几届、早已退出；以及 2020 年之后才出现的。文案和标注都从数据里取。 */
const notes=computed(()=>{
  const m=model.value;if(!m)return null
  const g=(s:string)=>m.span.get(s)
  return {tug:g('Tug-Of-War'),art:g('Art Competitions'),skate:g('Skateboarding'),climb:g('Sport Climbing'),surf:g('Surfing'),brk:g('Breaking'),n2024:props.data.flow.filter((r:any)=>r.year===2024).length,n1896:props.data.flow.filter((r:any)=>r.year===1896).length,
    r1896:(props.data.timeline.find((r:any)=>r.year===1896)?.records??0).toLocaleString('en-US'),r2024:(props.data.timeline.find((r:any)=>r.year===2024)?.records??0).toLocaleString('en-US')}
})

/** 堆叠位置：对称基线（河居中），以当届总量最大值为尺度 */
let pos:{y0:number[];y1:number[]}[]=[]
let x0=0,x1=0,yc=0,scaleY=1,labelAt:number[]=[]
function resize(s:SceneState){
  const m=model.value
  x0=s.narrow?12:s.w*0.40;x1=s.w-(s.narrow?12:24)
  const top=s.narrow?s.h*0.50:s.h*0.10,bot=s.narrow?s.h*0.92:s.h*0.90
  yc=(top+bot)/2
  if(!m)return
  const maxT=Math.max(...m.totals)
  scaleY=(bot-top)*0.96/maxT
  pos=m.bands.map(()=>({y0:[],y1:[]}))
  m.totals.forEach((t,i)=>{
    let y=yc-t*scaleY/2
    m.bands.forEach((b,k)=>{pos[k].y0[i]=y;y+=b.v[i]*scaleY;pos[k].y1[i]=y})
  })
  // 每条带最宽的那一届，放名字
  labelAt=m.bands.map(b=>{let bi=0,bv=-1;b.v.forEach((v,i)=>{if(v>bv){bv=v;bi=i}});return bi})
}

const headOf=(s:SceneState)=>Math.max(clamp((s.p-0.02)/0.88),easeOut(clamp(s.tv/6))*0.1)*(years.value.length-1)

/** 把 (x,y) 序列画成平滑曲线（Catmull-Rom → 贝塞尔） */
function curve(c:CanvasRenderingContext2D,xs:number[],ys:number[],upTo:number,reverse=false,move=true){
  const n=Math.min(xs.length-1,Math.ceil(upTo))
  const pts:number[][]=[]
  for(let i=0;i<=n;i++){
    // 最后一个点按小数位置内插，让河口随笔头平滑展开
    const t=i===n&&upTo<n?upTo-(n-1):1
    if(i===n&&upTo<n)pts.push([lerp(xs[n-1],xs[n],t),lerp(ys[n-1],ys[n],t)])
    else pts.push([xs[i],ys[i]])
  }
  if(reverse)pts.reverse()
  if(move)c.moveTo(pts[0][0],pts[0][1]);else c.lineTo(pts[0][0],pts[0][1])
  for(let i=0;i<pts.length-1;i++){
    const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)]
    c.bezierCurveTo(p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6,p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6,p2[0],p2[1])
  }
}

function frame(c:CanvasRenderingContext2D,s:SceneState){
  const m=model.value,n=years.value.length
  if(!m||!n||!pos.length)return
  const {pal}=s,head=headOf(s)
  const xs=years.value.map((_,i)=>lerp(x0,x1,i/(n-1)))
  const colors=m.bands.map((b,k)=>b.sport==='OTHER'?pal.line:pal.c[k%12])
  // 河：每条带一个多边形（上缘正向、下缘反向），描一圈纸色细线把相邻的带分开
  m.bands.forEach((b,k)=>{
    c.beginPath()
    curve(c,xs,pos[k].y0,head)
    curve(c,xs,pos[k].y1,head,true,false)
    c.closePath()
    c.fillStyle=colors[k];c.globalAlpha=b.sport==='OTHER'?0.55:0.86;c.fill()
    c.globalAlpha=1;c.strokeStyle=pal.bg;c.lineWidth=1;c.stroke()
  })
  // 项目名：写在最宽处，笔头走过之后淡入
  c.textAlign='center';c.font=`600 12px ${pal.ui}`
  m.bands.forEach((b,k)=>{
    const i=labelAt[k]
    if(b.sport==='OTHER'||i>head)return
    const th=(pos[k].y1[i]-pos[k].y0[i])
    if(th<14)return
    c.globalAlpha=smooth(i,i+1,head)
    c.fillStyle=pal.bg;c.fillText(b.name,xs[i],(pos[k].y0[i]+pos[k].y1[i])/2+4)
  })
  c.globalAlpha=1
  // 年份轴
  c.fillStyle=pal.mute;c.font=`500 11px ${pal.mono}`
  for(let i=0;i<n;i+=(s.narrow?7:5)){c.fillText(String(years.value[i]),xs[i],yc+Math.max(...m.totals)*scaleY/2+22)}
  // 「现在」竖线
  const hx=lerp(x0,x1,head/(n-1))
  c.strokeStyle=pal.fg;c.globalAlpha=0.55;c.lineWidth=1;c.setLineDash([3,4])
  c.beginPath();c.moveTo(hx,yc-Math.max(...m.totals)*scaleY/2-16);c.lineTo(hx,yc+Math.max(...m.totals)*scaleY/2+8);c.stroke();c.setLineDash([]);c.globalAlpha=1
  c.textAlign='left'
}

function dom(s:SceneState){
  const m=model.value,n=years.value.length
  if(!m||!n)return
  const i=Math.min(n-1,Math.round(headOf(s))),y=years.value[i]
  if(yearEl.value){const v=String(y);if(yearEl.value.textContent!==v)yearEl.value.textContent=v}
  if(countEl.value){const k=m.bands.filter(b=>b.v[i]>0).length+0;const v=`${props.data.flow.filter((r:any)=>r.year===y).length} 个项目 · ${m.totals[i].toLocaleString('en-US')} 条参赛记录`;void k;if(countEl.value.textContent!==v)countEl.value.textContent=v}
  if(leadEl.value)leadEl.value.textContent=''
}

const hooks:SceneHooks={frame,resize,dom}
watch(()=>props.data,()=>frameRef.value?.refresh())
</script>

<template>
  <SceneFrame ref="frameRef" :hooks="hooks" :track-vh="400" :rest-p="0.96" label="项目之河" alt="项目之河：河宽是当届参赛记录数，每条色带是一个项目，从 1896 年的少数几项流到 2024 年">
    <template #copy>
      <div class="scene-blk" data-a="0,0.14" v-if="notes">
        <p class="display">一条河，<br/>装下一百年的项目。</p>
        <p class="lead">河宽是当届的参赛记录数，每条色带是一个项目。</p>
      </div>
      <div class="scene-blk" data-a="0.14,0.44" v-if="notes&&notes.tug&&notes.art">
        <p class="display">有的项目，<br/>流了一阵就断了。</p>
        <p class="lead">拔河只在 {{notes.tug[0]}}—{{notes.tug[1]}} 年有赛果，艺术竞赛 {{notes.art[0]}}—{{notes.art[1]}} 年颁过奖牌。</p>
      </div>
      <div class="scene-blk" data-a="0.44,0.84" v-if="notes">
        <p class="display">河越流越宽。</p>
        <p class="lead">{{notes.n1896}} 个项目起步，到 2024 年有 {{notes.n2024}} 个；参赛记录从 {{notes.r1896}} 条涨到 {{notes.r2024}} 条。</p>
      </div>
      <div class="scene-blk" data-a="0.84,1.01" v-if="notes&&notes.skate&&notes.brk">
        <p class="display">有的项目，<br/>刚刚汇入。</p>
        <p class="lead">{{notes.skate[0]}} 年起，滑板、攀岩、冲浪汇入；{{notes.brk[0]}} 年又添了霹雳舞。</p>
      </div>
    </template>
    <div class="scene-readout" aria-hidden="true">
      <span ref="yearEl" class="num scene-year">1896</span>
      <span ref="countEl" class="scene-lead"></span>
      <span ref="leadEl" class="scene-city"></span>
    </div>
  </SceneFrame>
</template>
