<script setup lang="ts">
// 她的奥运的招牌场景：一百个点，每个点是 1% 的参赛记录。滚动穿过三十届，锈红色的点（女性）像潮水一样从底部涨上来。
// 下面是一条细线：各届女性参赛记录占比，笔头跟着当前这一届走。
// 数据来自 atlas.json 的 timeline（femaleShare = 女性参赛记录 / 全部参赛记录，兼项与团体成员分别计数，不是独立人数）。
import {computed,ref,watch} from 'vue'
import SceneFrame from './SceneFrame.vue'
import {fmtInt,type SceneHooks,type SceneState} from './kit'
import {clamp,easeOut,lerp,smooth} from '../home/util'
import {CITY_ZH} from '../home/data'

const props=defineProps<{data:any}>()
const frameRef=ref<InstanceType<typeof SceneFrame>>()
const yearEl=ref<HTMLElement>(),cityEl=ref<HTMLElement>(),leadEl=ref<HTMLElement>()

const rows=computed<any[]>(()=>props.data?.timeline??[])
const first=computed(()=>rows.value.find(r=>r.femaleShare>0))
const firstOver=(x:number)=>rows.value.find(r=>r.femaleShare>=x)
const last=computed(()=>rows.value[rows.value.length-1])
const pc=(v:number)=>(v*100).toFixed(1)+'%'

let wx=0,wy=0,wS=0,gx0=0,gx1=0,gy0=0,gy1=0
function resize(s:SceneState){
  const vx0=s.narrow?10:s.w*0.46,vx1=s.w-(s.narrow?10:30)
  const vy0=s.narrow?s.h*0.50:s.h*0.10,vy1=s.narrow?s.h*0.94:s.h*0.92
  const sparkH=s.narrow?58:84
  wS=Math.min(vx1-vx0,vy1-vy0-sparkH-26)
  wx=(vx0+vx1)/2-wS/2;wy=vy0
  gx0=wx;gx1=wx+wS;gy1=vy1-18;gy0=gy1-sparkH
}

const idxOf=(s:SceneState)=>{
  const n=rows.value.length
  return n?Math.max(clamp((s.p-0.02)/0.88),easeOut(clamp(s.tv/3.5))*0.06)*(n-1):0
}
const shareAt=(idx:number)=>{
  const n=rows.value.length,i=Math.min(n-1,Math.floor(idx)),j=Math.min(n-1,i+1)
  return lerp(rows.value[i].femaleShare,rows.value[j].femaleShare,idx-i)
}

function frame(c:CanvasRenderingContext2D,s:SceneState){
  const n=rows.value.length
  if(!n)return
  const {pal}=s,idx=idxOf(s),share=shareAt(idx)
  const cell=wS/10,r=cell*0.34
  // 一百个点：从底部一行行涨上来，最前面那个点是半透明的
  for(let k=0;k<100;k++){
    const row=9-Math.floor(k/10),col=k%10
    const fill=clamp(share*100-k)
    const x=wx+(col+0.5)*cell,y=wy+(row+0.5)*cell
    const pop=fill>0&&fill<1?Math.sin(Math.PI*fill)*0.22:0
    c.fillStyle=pal.slate;c.globalAlpha=0.75*(1-fill)+0.0
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
    if(fill>0){
      c.fillStyle=pal.acc;c.globalAlpha=clamp(fill*1.4)
      c.beginPath();c.arc(x,y,r*(1+pop),0,Math.PI*2);c.fill()
    }
  }
  c.globalAlpha=1
  // 下方的细线：各届占比
  const X=(i:number)=>lerp(gx0,gx1,i/(n-1)),Y=(v:number)=>lerp(gy1,gy0,v/0.5)
  c.lineWidth=1;c.strokeStyle=pal.line;c.fillStyle=pal.mute;c.font=`500 11px ${pal.mono}`
  c.setLineDash([3,4]);c.beginPath();c.moveTo(gx0,Y(0.5)+0.5);c.lineTo(gx1,Y(0.5)+0.5);c.stroke();c.setLineDash([])
  c.beginPath();c.moveTo(gx0,gy1+0.5);c.lineTo(gx1,gy1+0.5);c.stroke()
  c.textAlign='right';c.fillText('50%',gx1,Y(0.5)-5)
  c.textAlign='left';c.fillText(String(rows.value[0].year),gx0,gy1+14);c.textAlign='right';c.fillText(String(last.value.year),gx1,gy1+14)
  c.strokeStyle=pal.acc;c.lineWidth=2.2;c.lineJoin='round';c.lineCap='round'
  c.beginPath()
  const head=Math.min(idx,n-1)
  for(let i=0;i<=Math.floor(head);i++){const x=X(i),y=Y(rows.value[i].femaleShare);i?c.lineTo(x,y):c.moveTo(x,y)}
  c.lineTo(X(head),Y(share));c.stroke()
  c.fillStyle=pal.acc;c.globalAlpha=0.2;c.beginPath();c.arc(X(head),Y(share),8,0,Math.PI*2);c.fill()
  c.globalAlpha=1;c.beginPath();c.arc(X(head),Y(share),3.6,0,Math.PI*2);c.fill()
  c.textAlign='left'
}

function dom(s:SceneState){
  const n=rows.value.length
  if(!n)return
  const i=Math.min(n-1,Math.round(idxOf(s))),r=rows.value[i]
  if(yearEl.value){const v=String(r.year);if(yearEl.value.textContent!==v)yearEl.value.textContent=v}
  if(cityEl.value){const v=CITY_ZH[r.cities]??r.cities;if(cityEl.value.textContent!==v)cityEl.value.textContent=v}
  if(leadEl.value){const v=`女性记录占 ${pc(r.femaleShare)} · ${fmtInt(r.femaleRecords)} / ${fmtInt(r.records)} 条`;if(leadEl.value.textContent!==v)leadEl.value.textContent=v}
}

const hooks:SceneHooks={frame,resize,dom}
watch(()=>props.data,()=>frameRef.value?.refresh())
</script>

<template>
  <SceneFrame ref="frameRef" :hooks="hooks" :track-vh="380" :rest-p="0.97" label="女性参赛记录占比，逐届" alt="一百个点，锈红色的是女性参赛记录占比；随届次推进，从 1896 年的 0 涨到 2024 年的 49.1%">
    <template #copy>
      <div class="scene-blk" data-a="0,0.26">
        <p class="display">一百条参赛记录，<br/>有几条属于她？</p>
        <p class="lead">每个点是 1% 的参赛记录，锈红色的，是女性。</p>
      </div>
      <div class="scene-blk" data-a="0.26,0.88" v-if="first&&firstOver(0.3)&&firstOver(0.4)">
        <p class="display">一届一届，<br/>涨上来。</p>
        <p class="lead">{{first.year}} 年，100 条记录里不到 {{Math.ceil(first.femaleShare*100)}} 条；{{firstOver(0.3)!.year}} 年过了三成；{{firstOver(0.4)!.year}} 年超过四成。</p>
      </div>
      <div class="scene-blk" data-a="0.88,1.01" v-if="last">
        <p class="display">{{last.year}} 年，<br/>{{pc(last.femaleShare)}}。</p>
        <p class="lead">差一点，就是一半。</p>
      </div>
    </template>
    <div class="scene-readout" aria-hidden="true">
      <span ref="yearEl" class="num scene-year">1896</span>
      <span ref="cityEl" class="scene-city"></span>
      <span ref="leadEl" class="scene-lead"></span>
    </div>
  </SceneFrame>
</template>
