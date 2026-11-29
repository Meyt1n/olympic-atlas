<script setup lang="ts">
// 奖牌格局的招牌场景：巴黎 2024 的每一枚奖牌都是一个点。
//   0–0.17   一团向日葵状的点云（金、银、铜混在一起），数字从 0 数到总枚数
//   0.17–0.45 点按代表团聚成柱（一格一格往上码，金在最底下）：前 12 队，其余的并成一块宽矮的「其余 N 队」
//   0.45–0.62 前两名与第三名的差距
//   0.52–0.76 换一种数法：银、铜淡下去，柱按金牌数重新排队
//   0.80–0.90 聚光灯落在前两名上
// 鼠标移到哪一柱，哪一队就亮起来。所有数据来自 atlas.json 的 official（法国体育主管部门巴黎小项奖牌结果）。
import {computed,ref,watch} from 'vue'
import SceneFrame from './SceneFrame.vue'
import {fmtInt,type SceneHooks,type SceneState} from './kit'
import {clamp,easeInOut,easeOut,lerp,rng,smooth} from '../home/util'

interface Team{noc:string;gold:number;silver:number;bronze:number;total:number}
const props=defineProps<{official:Team[];names:Record<string,string>}>()
const frameRef=ref<InstanceType<typeof SceneFrame>>()
const numEl=ref<HTMLElement>()

const teams=computed(()=>[...props.official].sort((a,b)=>b.total-a.total||b.gold-a.gold||a.noc.localeCompare(b.noc)))
const total=computed(()=>teams.value.reduce((s,t)=>s+t.total,0))
const nameOf=(noc:string)=>props.names[noc]??noc

/** 文案里的几个数都从数据里算：前三名的差距，以及「总数」与「金牌」两种排法下名次变化最大的一队。 */
const story=computed(()=>{
  const t=teams.value.slice(0,12)
  if(t.length<3)return {a:'',an:0,b:'',bn:0,gap:0,mover:'',rt:0,rg:0}
  const byGold=[...t].sort((x,y)=>y.gold-x.gold||y.total-x.total)
  let best=t[0],bd=-1
  t.forEach((x,i)=>{const d=Math.abs(byGold.indexOf(x)-i);if(d>bd){bd=d;best=x}})
  return {a:nameOf(t[0].noc),an:t[0].total,b:nameOf(t[1].noc),bn:t[1].total,gap:t[1].total-t[2].total,mover:nameOf(best.noc),rt:t.indexOf(best)+1,rg:byGold.indexOf(best)+1}
})

/* ───────────── 版面与点 ───────────── */
interface Group{noc:string;name:string;code:string;gold:number;silver:number;bronze:number;total:number;rest:boolean;slotB:number;slotC:number;cols:number}
interface Dot{g:number;type:0|1|2;delay:number;perm:number;bx:number;by:number;cx:number;cy:number}
let groups:Group[]=[],dots:Dot[]=[]
let K=12,pitch=10,slotW=60,vx0=0,vx1=0,vy0=0,vy1=0,restX=0,hover=-1
const TAU=Math.PI*2,GOLDEN=2.399963229728653

function build(s:SceneState){
  const all=teams.value
  if(!all.length||s.w<10)return
  K=s.narrow?10:12
  const top=all.slice(0,K),rest=all.slice(K)
  const sum=(k:'gold'|'silver'|'bronze'|'total')=>rest.reduce((a,t)=>a+t[k],0)
  vx0=s.narrow?10:s.w*0.40;vx1=s.w-10
  vy0=s.narrow?s.h*0.52:s.h*0.24;vy1=s.narrow?s.h*0.87:s.h*0.86
  // 每个柱一行放几个点：列越少柱越高、点越大，但横向要放得下；在 2…8 列里挑点最大的那个
  const maxTotal=Math.max(...top.map(t=>t.total)),restTot=sum('total')
  let cols=3,bestPitch=0
  for(let c=2;c<=8;c++){
    const mr=Math.ceil(maxTotal/c),cr=Math.max(c,Math.ceil(restTot/mr)),rs=Math.ceil(cr/c)
    const pt=Math.min(((vx1-vx0)/(K+rs))/(c+0.4),(vy1-vy0)/(mr+0.5))
    if(pt>bestPitch){bestPitch=pt;cols=c}
  }
  const maxRows=Math.ceil(maxTotal/cols)
  const colsRest=Math.max(cols,Math.ceil(restTot/maxRows))
  const restSlots=Math.ceil(colsRest/cols)
  slotW=(vx1-vx0)/(K+restSlots)
  pitch=bestPitch
  restX=vx0+K*slotW+(restSlots*slotW-colsRest*pitch)/2
  const gl:Group[]=top.map(t=>({noc:t.noc,name:nameOf(t.noc),code:t.noc,gold:t.gold,silver:t.silver,bronze:t.bronze,total:t.total,rest:false,slotB:0,slotC:0,cols}))
  gl.push({noc:'REST',name:`其余 ${rest.length} 队`,code:`+${rest.length}`,gold:sum('gold'),silver:sum('silver'),bronze:sum('bronze'),total:sum('total'),rest:true,slotB:K,slotC:K,cols:colsRest})
  gl.slice(0,K).forEach((g,i)=>{g.slotB=i})
  ;[...gl.slice(0,K)].sort((a,b)=>b.gold-a.gold||b.total-a.total).forEach((g,i)=>{g.slotC=i})
  groups=gl
  const n=gl.reduce((a,g)=>a+g.total,0),rnd=rng(2024),perm=Array.from({length:n},(_,i)=>i)
  for(let i=n-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[perm[i],perm[j]]=[perm[j],perm[i]]}
  dots=[]
  const blockX=(g:Group,slot:number)=>g.rest?restX:vx0+slot*slotW+(slotW-g.cols*pitch)/2
  gl.forEach((g,gi)=>{
    const seq:(0|1|2)[]=[...Array(g.gold).fill(0),...Array(g.silver).fill(1),...Array(g.bronze).fill(2)]
    seq.forEach((type,k)=>{
      const col=k%g.cols,row=Math.floor(k/g.cols)
      dots.push({
        g:gi,type,delay:rnd(),perm:perm[dots.length],
        bx:blockX(g,g.slotB)+(col+0.5)*pitch,by:vy1-(row+0.5)*pitch,
        cx:blockX(g,g.slotC)+(col+0.5)*pitch,cy:vy1-(row+0.5)*pitch,
      })
    })
  })
}

function frame(c:CanvasRenderingContext2D,s:SceneState){
  if(!dots.length)return
  const {p,pal}=s,N=dots.length
  const cx0=(vx0+vx1)/2,cy0=(vy0+vy1)/2,R=Math.min(vx1-vx0,vy1-vy0)*(s.narrow?0.5:0.52)
  const intro=Math.max(smooth(0,0.06,p),easeOut(clamp(s.tv/1.5))),m=smooth(0.52,0.68,p),spot=smooth(0.80,0.90,p)
  const cols=[pal.amber,pal.slate,pal.copper]
  const r0=Math.max(1.6,pitch*0.36)
  // 悬停：离鼠标最近的点属于哪一队（只在聚成柱以后才有意义）
  hover=-1
  const settled=smooth(0.34,0.42,p)
  if(s.mx!==null&&s.my!==null&&settled>0.6){
    let best=pitch*1.1
    for(const d of dots){
      const e2=easeInOut(clamp((p-0.52-d.delay*0.08)/0.14)),x=lerp(d.bx,d.cx,e2),y=lerp(d.by,d.cy,e2),dd=Math.hypot(x-s.mx,y-s.my)
      if(dd<best){best=dd;hover=d.g}
    }
  }
  const lead=[0,1]   // 总数前两名：聚光灯
  // 基线
  c.strokeStyle=pal.line;c.lineWidth=1
  c.globalAlpha=smooth(0.30,0.42,p)
  c.beginPath();c.moveTo(vx0,vy1+0.5);c.lineTo(vx1,vy1+0.5);c.stroke()
  // 点：按 (颜色, 透明度档) 分批画，一帧只有几次 fill
  const ang=s.still?0:s.t*0.045
  const px=new Float32Array(N),py=new Float32Array(N),pa=new Float32Array(N)
  for(let i=0;i<N;i++){
    const d=dots[i]
    const th=d.perm*GOLDEN+ang,rho=R*Math.sqrt((d.perm+0.5)/N)
    const ax=cx0+Math.cos(th)*rho,ay=cy0+Math.sin(th)*rho
    const e1=easeInOut(clamp((p-0.16-d.delay*0.10)/0.15)),e2=easeInOut(clamp((p-0.52-d.delay*0.08)/0.14))
    let x=lerp(ax,d.bx,e1),y=lerp(ay,d.by,e1)
    x=lerp(x,d.cx,e2);y=lerp(y,d.cy,e2)
    // 入场：从圆心「长」出来
    const grow=clamp((intro*1.25-d.delay*0.25)/0.75)
    x=lerp(cx0,x,easeInOut(grow));y=lerp(cy0,y,easeInOut(grow))
    let a=grow
    if(d.type>0)a*=lerp(1,0.16,m*e2)                    // 换成按金牌排：银、铜淡下去
    if(hover>=0)a*=d.g===hover?1:0.3
    else if(spot>0)a*=lead.includes(d.g)?1:lerp(1,0.28,spot)
    px[i]=x;py[i]=y;pa[i]=a
  }
  for(let type=0;type<3;type++){
    c.fillStyle=cols[type]
    for(const level of [0,1,2,3]){
      c.beginPath()
      let any=false
      for(let i=0;i<N;i++){
        if(dots[i].type!==type)continue
        const a=pa[i],lv=a>0.85?3:a>0.5?2:a>0.15?1:0
        if(lv!==level||a<=0.01)continue
        c.moveTo(px[i]+r0,py[i]);c.arc(px[i],py[i],r0,0,TAU);any=true
      }
      if(any){c.globalAlpha=[0.2,0.45,0.75,0.95][level];c.fill()}
    }
  }
  c.globalAlpha=1
  // 柱顶的数字与柱底的名字
  const labelA=smooth(0.30,0.42,p)
  if(labelA>0.01){
    const slotNow=(g:Group)=>lerp(g.slotB,g.slotC,easeInOut(m))
    c.textAlign='center'
    for(let gi=0;gi<groups.length;gi++){
      const g=groups[gi]
      const sx=g.rest?restX+(g.cols*pitch)/2:vx0+(slotNow(g)+0.5)*slotW
      const dim=hover>=0?(gi===hover?1:0.3):spot>0&&!lead.includes(gi)?lerp(1,0.35,spot):1
      c.globalAlpha=labelA*dim
      c.fillStyle=pal.mute;c.font=`500 ${s.narrow?10:12}px ${pal.ui}`
      c.fillText(s.narrow?g.code:g.name,sx,vy1+(s.narrow?15:19))
      const rows=Math.ceil(g.total/g.cols),top=vy1-rows*pitch-7
      c.font=`500 ${s.narrow?11:13}px ${pal.mono}`
      c.globalAlpha=labelA*dim*(1-m)
      c.fillStyle=pal.ink;c.fillText(String(g.total),sx,top)
      c.globalAlpha=labelA*dim*m
      c.fillStyle=pal.goldink;c.fillText(String(g.gold),sx,top)
    }
    c.globalAlpha=1
    // 排序方式的小标注
    c.textAlign='left';c.font=`500 12px ${pal.mono}`
    c.globalAlpha=labelA*(1-m);c.fillStyle=pal.mute;c.fillText('按奖牌总数排',vx0,vy0-30)
    c.globalAlpha=labelA*m;c.fillStyle=pal.goldink;c.fillText('按金牌数排',vx0,vy0-30)
    // 图例：三种颜色各多少枚
    c.globalAlpha=labelA;c.textAlign='right'
    const gt=groups.reduce((a,g)=>[a[0]+g.gold,a[1]+g.silver,a[2]+g.bronze],[0,0,0]),names=['金','银','铜']
    let lx=vx1
    for(let k=2;k>=0;k--){
      const txt=`${names[k]} ${gt[k]}`,w=c.measureText(txt).width
      c.fillStyle=pal.mute;c.fillText(txt,lx,vy0-30)
      c.fillStyle=cols[k];c.beginPath();c.arc(lx-w-10,vy0-34,4,0,TAU);c.fill()
      lx-=w+30
    }
    c.textAlign='left';c.globalAlpha=1
  }
  // 悬停提示：名字与三色枚数
  if(hover>=0&&s.mx!==null&&s.my!==null){
    const g=groups[hover],line1=g.name,line2=`金 ${g.gold} · 银 ${g.silver} · 铜 ${g.bronze} · 共 ${g.total}`
    c.font=`600 13px ${pal.ui}`;const w=Math.max(c.measureText(line1).width,c.measureText(line2).width)+20
    const bx=clamp(s.mx+14,6,s.w-w-6),by=clamp(s.my-48,6,s.h-50)
    c.fillStyle=pal.bg;c.strokeStyle=pal.line;c.lineWidth=1
    c.globalAlpha=0.96;c.beginPath();c.rect(bx,by,w,42);c.fill();c.stroke();c.globalAlpha=1
    c.textAlign='left';c.fillStyle=pal.fg;c.fillText(line1,bx+10,by+17)
    c.font=`500 12px ${pal.mono}`;c.fillStyle=pal.mute;c.fillText(line2,bx+10,by+34)
  }
  c.textAlign='left'
}

function dom(s:SceneState){
  const el=numEl.value
  if(el){const v=fmtInt(total.value*Math.max(smooth(0.01,0.11,s.p),easeOut(clamp(s.tv/1.6))));if(el.textContent!==v)el.textContent=v}
}

const hooks:SceneHooks={frame,resize:build,dom}
watch(()=>props.official,()=>frameRef.value?.refresh())
</script>

<template>
  <SceneFrame ref="frameRef" :hooks="hooks" :track-vh="380" :rest-p="0.78" label="巴黎 2024 的奖牌" :alt="'巴黎 2024 年共颁出 '+fmtInt(total)+' 枚奖牌，每一枚是一个点；点先聚成各代表团的柱，再按金牌数重新排序'">
    <template #copy>
      <div class="scene-blk" data-a="0,0.17">
        <p class="display">巴黎 2024，<br/>一共颁出</p>
        <div class="scene-pair"><span ref="numEl" class="num">0</span><span class="num-unit">枚奖牌</span></div>
      </div>
      <div class="scene-blk" data-a="0.17,0.45">
        <p class="display">每一枚，<br/>是一个点。</p>
        <p class="lead">金、银、铜，各属于一支代表团；点聚成柱，柱越高，奖牌越多。</p>
      </div>
      <div class="scene-blk" data-a="0.45,0.62">
        <div class="scene-pair"><span class="num">{{story.an}}</span><span class="num-unit">{{story.a}}</span></div>
        <div class="scene-pair"><span class="num acc">{{story.bn}}</span><span class="num-unit">{{story.b}}</span></div>
        <p class="lead">第二名比第三名还多 {{story.gap}} 枚。</p>
      </div>
      <div class="scene-blk" data-a="0.62,0.82">
        <p class="display">换一种数法，<br/>名次就变了。</p>
        <p class="lead">按金牌数排，{{story.mover}}从总数第 {{story.rt}} 变成第 {{story.rg}}。</p>
      </div>
      <div class="scene-blk" data-a="0.82,1.01">
        <p class="display">总数、金牌，<br/>只是两种数法。</p>
        <p class="lead">往下，是榜单、累计，与每一届。</p>
      </div>
    </template>
  </SceneFrame>
</template>
