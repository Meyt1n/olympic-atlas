<script setup lang="ts">
// 数据与方法的招牌场景：十一道检查。一条蜿蜒的线从左流到右，十一个检查点依次亮起，每亮一个，数字数出来，左边读出这一项的处理决定。
// 线上不断流过一群小点（原始记录）：过了检查点的点，颜色从石板灰渐渐变成琥珀色。
// 数据来自 atlas.json 的 quality（11 项，id / title / value / unit / decision）。节点大小按对数画，数值本身写在旁边。
import {computed,ref,watch} from 'vue'
import SceneFrame from './SceneFrame.vue'
import {fmtInt,type SceneHooks,type SceneState} from './kit'
import {clamp,easeOut,lerp,rng,smooth} from '../home/util'

const props=defineProps<{data:any}>()
const frameRef=ref<InstanceType<typeof SceneFrame>>()
const idxEl=ref<HTMLElement>(),titleEl=ref<HTMLElement>(),valEl=ref<HTMLElement>(),unitEl=ref<HTMLElement>(),decEl=ref<HTMLElement>()

interface Q{id:string;title:string;value:number;unit:string;decision:string}
const qs=computed<Q[]>(()=>props.data?.quality??[])
const raw=computed(()=>props.data?.meta?.rawRows??0)

let x0=0,x1=0,yc=0,amp=0,r0=7,r1=22,nodeX:number[]=[]
/** 蜿蜒的轨道：一条正弦曲线，1.25 个周期 */
const pathY=(x:number)=>yc+amp*Math.sin(((x-x0)/Math.max(1,x1-x0))*Math.PI*2*1.25+0.5)
function resize(s:SceneState){
  const n=qs.value.length||11
  x0=s.narrow?20:s.w*0.40;x1=s.w-(s.narrow?20:36)
  yc=s.narrow?s.h*0.70:s.h*0.50
  amp=s.narrow?s.h*0.13:s.h*0.25
  nodeX=Array.from({length:n},(_,i)=>lerp(x0,x1,(i+0.5)/n))
  r0=s.narrow?5:7;r1=s.narrow?14:24
}

const dots=(()=>{const r=rng(11),a:{t:number;dy:number;sp:number}[]=[];for(let i=0;i<150;i++)a.push({t:r(),dy:(r()-0.5)*2,sp:0.5+r()*0.8});return a})()

/** 进度 → 已经亮起的检查点数（带小数：正在亮的那一个）；开场就先亮两个，不滚动也会自己亮起来 */
const litOf=(s:SceneState)=>{const n=qs.value.length;return Math.max(smooth(0.06,0.92,s.p)*n,easeOut(clamp(s.tv/3))*Math.min(2.2,n))}

function frame(c:CanvasRenderingContext2D,s:SceneState){
  const n=qs.value.length
  if(!n)return
  const {pal}=s,lit=litOf(s),W=x1-x0
  const maxLog=Math.log10(1+Math.max(...qs.value.map(q=>q.value)))
  // 轨道：灰色细线 + 已亮的一段琥珀色
  const front=x0+Math.min(lit,n)/n*W
  const trace=(xa:number,xb:number)=>{c.beginPath();for(let x=xa;x<=xb;x+=3)x===xa?c.moveTo(x,pathY(x)):c.lineTo(x,pathY(x));c.lineTo(xb,pathY(xb))}
  c.lineJoin='round';c.lineCap='round'
  c.lineWidth=1.6;c.strokeStyle=pal.line;trace(x0,x1);c.stroke()
  c.lineWidth=2.8;c.strokeStyle=pal.amber;trace(x0,Math.min(x1,Math.max(x0+1,front)));c.stroke()
  // 流过的小点（沿轨道走，带一点上下抖动）
  const tt=s.still?0.35:s.t
  for(const d of dots){
    const u=((d.t+tt*0.05*d.sp)%1+1)%1,x=lerp(x0,x1,u),y=pathY(x)+d.dy*(s.narrow?9:15)+Math.sin(u*9+d.t*6)*2
    const passed=nodeX.reduce((a,nx,i)=>a+(x>nx&&lit>i+0.5?1:0),0)/n
    c.fillStyle=passed>0.02?pal.amber:pal.slate;c.globalAlpha=0.3+0.5*passed+0.2*(1-passed)
    c.beginPath();c.arc(x,y,s.narrow?1.7:2.2,0,Math.PI*2);c.fill()
  }
  c.globalAlpha=1
  // 检查点
  qs.value.forEach((q,i)=>{
    const on=clamp(lit-i),x=nodeX[i],y=pathY(x),r=lerp(r0,r1,Math.log10(1+q.value)/maxLog)
    const cur=lit>i&&lit<=i+1.0
    c.beginPath();c.arc(x,y,r+(cur?5:0),0,Math.PI*2)
    c.fillStyle=pal.bg;c.fill()
    c.lineWidth=cur?2.6:1.6;c.strokeStyle=on>0.5?pal.goldink:pal.line;c.stroke()
    if(on>0){c.fillStyle=pal.amber;c.globalAlpha=0.25+0.7*on;c.beginPath();c.arc(x,y,Math.max(0.1,(r-2.5)*Math.min(1,on*1.2)),0,Math.PI*2);c.fill();c.globalAlpha=1}
    // 序号（画在圆里，圆够大才画）
    if(r>=11){c.textAlign='center';c.font=`600 ${s.narrow?10:12}px ${pal.mono}`;c.fillStyle=on>0.6?pal.bg:pal.mute;c.globalAlpha=0.9;c.fillText(String(i+1),x,y+4);c.globalAlpha=1}
    // 数值：画在曲线「外侧」，免得压在轨道上
    const up=y<=yc,ty=up?y-r-(cur?12:10):y+r+(cur?24:22)
    c.textAlign='center';c.font=`600 ${s.narrow?10:12}px ${pal.mono}`
    c.globalAlpha=0.25+0.75*smooth(0,0.6,on);c.fillStyle=on>0.5?pal.fg:pal.mute
    c.fillText(fmtInt(q.value*Math.min(1,on*1.6)),x,ty)
    c.globalAlpha=0.55*smooth(0,0.6,on);c.fillStyle=pal.mute;c.font=`500 ${s.narrow?9:10}px ${pal.ui}`
    c.fillText(q.unit,x,ty+(up?-13:13))
    c.globalAlpha=1
  })
  c.textAlign='left'
}

function dom(s:SceneState){
  const n=qs.value.length
  if(!n)return
  const i=Math.min(n-1,Math.max(0,Math.ceil(litOf(s))-1)),q=qs.value[i]
  const set=(el:HTMLElement|undefined,v:string)=>{if(el&&el.textContent!==v)el.textContent=v}
  set(idxEl.value,`第 ${i+1} 项 / 共 ${n} 项`)
  set(titleEl.value,q.title)
  set(valEl.value,fmtInt(q.value))
  set(unitEl.value,q.unit)
  set(decEl.value,q.decision)
}

const hooks:SceneHooks={frame,resize,dom}
watch(()=>props.data,()=>frameRef.value?.refresh())
</script>

<template>
  <SceneFrame ref="frameRef" :hooks="hooks" :track-vh="420" :rest-p="0.97" label="十一道数据检查" alt="十一道数据检查依次亮起：空值、疑似重复、对应多个姓名的 ID、体育大类取值等，每一项都写明了处理决定">
    <template #copy>
      <div class="scene-blk" data-a="0,0.12">
        <p class="display">{{fmtInt(raw)}} 条记录，<br/>十一道检查。</p>
        <p class="lead">0 个空值，也可能算错。每一道检查都留下了统计方式与处理决定。</p>
      </div>
      <div class="scene-blk scene-check" data-a="0.12,1.01">
        <p class="scene-lead" ref="idxEl"></p>
        <p class="display" ref="titleEl"></p>
        <p class="scene-pair"><span class="num scene-val" ref="valEl"></span><span class="num-unit" ref="unitEl"></span></p>
        <p class="lead" ref="decEl"></p>
      </div>
    </template>
  </SceneFrame>
</template>
