<script setup lang="ts">
// 国家兴衰的招牌场景：八支代表团、三十届、一条条曲线随滚动画出来。
// 纵轴是「获奖记录份额」（该队获奖成员记录 / 当届全部获奖记录），横轴是三十届。每条线有一个带光晕的笔头；
// 笔头走到哪一届，左下角的年份里程表就读到哪一届，并点出这一届份额最高的一队。
// 数据来自 atlas.json 的 countryYears（未见参赛的届次留空，线在那里断开）。1904 年美国一队占了 81%，
// 会把其他线压扁，所以纵轴截在 36%，超出的点贴着顶边画出来并标上真实数值。
import {computed,ref,watch} from 'vue'
import SceneFrame from './SceneFrame.vue'
import {type SceneHooks,type SceneState} from './kit'
import {clamp,easeOut,lerp,smooth} from '../home/util'
import {representativeNOCs} from '../profiles'
import {CITY_ZH} from '../home/data'

const props=defineProps<{data:any}>()
const frameRef=ref<InstanceType<typeof SceneFrame>>()
const yearEl=ref<HTMLElement>(),cityEl=ref<HTMLElement>(),leadEl=ref<HTMLElement>()

const CAP=0.36
const years=computed<number[]>(()=>props.data?.meta?.years??[])
const nocs=representativeNOCs
const nameOf=(noc:string)=>props.data?.meta?.names?.[noc]??noc
/** series[k][i]：第 k 支队在第 i 届的份额，没参赛为 null */
const series=computed(()=>{
  if(!props.data)return [] as (number|null)[][]
  const map=new Map<string,number>()
  for(const r of props.data.countryYears)map.set(r.noc+'|'+r.year,r.share)
  return nocs.map(noc=>years.value.map(y=>map.has(noc+'|'+y)?map.get(noc+'|'+y)!:null))
})
const cityOf=(y:number)=>{const raw=String(props.data?.timeline?.find((r:any)=>r.year===y)?.cities??'');return CITY_ZH[raw]??raw}
/** 每支队份额最高的一届，场景里标成峰值 */
const peaks=computed(()=>series.value.map(s=>{let bi=-1,bv=-1;s.forEach((v,i)=>{if(v!==null&&v>bv){bv=v;bi=i}});return {i:bi,v:bv}}))
const at=(noc:string,year:number)=>{const k=nocs.indexOf(noc),i=years.value.indexOf(year);return k<0||i<0?null:series.value[k]?.[i]??null}
const p1=(v:number|null)=>v===null?'—':(v*100).toFixed(1)+'%'
/** 文案里的数都从数据里取 */
const facts=computed(()=>({
  urs:p1(at('URS',1980)),gdr:p1(at('GDR',1980)),
  chn84:p1(at('CHN',1984)),chnPeak:p1(peaks.value[nocs.indexOf('CHN')]?.v??null),chnPeakYear:years.value[peaks.value[nocs.indexOf('CHN')]?.i??0]??'',chn24:p1(at('CHN',2024)),
}))

let x0=0,x1=0,y0=0,y1=0
const palette=(pal:SceneState['pal'])=>[pal.c[0],pal.c[1],pal.c[2],pal.c[3],pal.c[4],pal.c[5],pal.c[8],pal.c[9]]

function resize(s:SceneState){
  x0=s.narrow?38:s.w*0.40;x1=s.w-(s.narrow?44:90)
  y0=s.narrow?s.h*0.50:s.h*0.14;y1=s.narrow?s.h*0.90:s.h*0.86
}

// 笔头走到的位置（0…1）：进度与届次线性对应（0.03→0.90，末尾停一段），这样文案区间能按年代对齐；不滚动时也会自己走出一小段
const openOf=(s:SceneState)=>Math.max(clamp((s.p-0.03)/0.87),easeOut(clamp(s.tv/7))*0.12)

function frame(c:CanvasRenderingContext2D,s:SceneState){
  const n=years.value.length
  if(!n||!series.value.length)return
  const {pal}=s,cols=palette(pal)
  const head=openOf(s)*(n-1)
  const X=(i:number)=>lerp(x0,x1,i/(n-1)),Y=(v:number)=>lerp(y1,y0,Math.min(v,CAP)/CAP)
  // 网格：横线 + 年份刻度
  c.lineWidth=1;c.strokeStyle=pal.line;c.fillStyle=pal.mute;c.font=`500 11px ${pal.mono}`;c.textAlign='right'
  for(const v of [0,0.1,0.2,0.3]){
    c.globalAlpha=v===0?0.9:0.55
    c.beginPath();c.moveTo(x0,Y(v)+0.5);c.lineTo(x1,Y(v)+0.5);c.stroke()
    c.globalAlpha=0.9;c.fillText(Math.round(v*100)+'%',x0-8,Y(v)+4)
  }
  c.textAlign='center'
  for(let i=0;i<n;i+=(s.narrow?6:5)){c.globalAlpha=0.9;c.fillText(String(years.value[i]),X(i),y1+18)}
  c.globalAlpha=1
  // 曲线
  const taken:number[][]=[]   // 已画出的文字的外框，峰值标签据此避让
  const tails:{k:number;x:number;y:number;a:number}[]=[]
  series.value.forEach((ser,k)=>{
    const col=cols[k%cols.length]
    c.strokeStyle=col;c.lineWidth=k<2?2.6:1.9;c.lineJoin='round';c.lineCap='round'
    c.globalAlpha=k<2?1:0.88
    let pen=false,lastX=0,lastY=0
    c.beginPath()
    for(let i=0;i<n;i++){
      const v=ser[i]
      if(v===null||i>head+1){pen=false;continue}
      const px=X(i),py=Y(v)
      if(!pen){c.moveTo(px,py);pen=true}
      else c.lineTo(lerp(lastX,px,clamp(head-i+1)),lerp(lastY,py,clamp(head-i+1)))
      lastX=px;lastY=py
    }
    c.stroke()
    // 笔头
    const hi=Math.min(n-1,Math.floor(head)),hv=ser[hi]
    if(hv!==null){
      const nv=ser[Math.min(n-1,hi+1)],f=head-hi,v=nv===null?hv:lerp(hv,nv,f)
      const hx=lerp(X(hi),X(Math.min(n-1,hi+1)),f),hy=Y(v)
      c.globalAlpha=0.18;c.fillStyle=col;c.beginPath();c.arc(hx,hy,9,0,Math.PI*2);c.fill()
      c.globalAlpha=1;c.beginPath();c.arc(hx,hy,3.6,0,Math.PI*2);c.fill()
    }
    // 线尾的名字先收集起来（笔头走过之后淡入），下面统一排开再画
    const last=ser.reduce<number>((a,v,i)=>v!==null?i:a,-1)
    if(last>=0&&head>=last-0.8)tails.push({k,x:X(last)+8,y:Y(ser[last]!)+4,a:smooth(last-0.8,last-0.1,head)})
  })
  c.globalAlpha=1
  // 线尾挤在一起的名字（2024 年前后好几支队的份额都在 5%—13%）往上下推开，免得叠成一团
  const gap=s.narrow?13:15
  for(let it=0;it<10;it++){
    for(let a=0;a<tails.length;a++)for(let b=a+1;b<tails.length;b++){
      if(Math.abs(tails[a].x-tails[b].x)>70)continue
      const lo=tails[a].y<=tails[b].y?tails[a]:tails[b],hi=lo===tails[a]?tails[b]:tails[a],d=gap-(hi.y-lo.y)
      if(d>0){lo.y-=d/2;hi.y+=d/2}
    }
  }
  c.font=`600 12px ${pal.ui}`;c.textAlign='left'
  for(const t of tails){
    const nm=nameOf(nocs[t.k]),ty=Math.min(y1+4,Math.max(y0,t.y))
    c.globalAlpha=t.a;c.lineJoin='round';c.lineWidth=3.5;c.strokeStyle=pal.bg;c.strokeText(nm,t.x,ty)
    c.fillStyle=cols[t.k%cols.length];c.fillText(nm,t.x,ty)
    taken.push([t.x-2,ty-13,t.x+c.measureText(nm).width+2,ty+4])
  }
  c.globalAlpha=1
  // 峰值标注：笔头越过峰值后淡入；超出纵轴的贴着顶边，加一个向上的小箭头
  series.value.forEach((_,k)=>{
    const pk=peaks.value[k]
    if(pk.i<0||pk.v<0.07)return
    const a=smooth(pk.i,pk.i+1.2,head)
    if(a<0.02)return
    c.globalAlpha=a;c.fillStyle=cols[k%cols.length];c.font=`600 11px ${pal.mono}`;c.textAlign=pk.i>n-4?'right':'center'
    const clipped=pk.v>CAP,txt=`${years.value[pk.i]} · ${Math.round(pk.v*100)}%${clipped?' ↑':''}`
    const tx=X(pk.i)+(pk.i>n-4?-6:0),ty=Y(pk.v)+(clipped?16:-12),tw=c.measureText(txt).width
    const rect=[(pk.i>n-4?tx-tw:tx-tw/2)-3,ty-12,(pk.i>n-4?tx:tx+tw/2)+3,ty+3]
    // 与已经画出的名字或峰值标签重叠就不画（名字优先）
    if(taken.some(r=>rect[0]<r[2]&&rect[2]>r[0]&&rect[1]<r[3]&&rect[3]>r[1]))return
    taken.push(rect);c.lineJoin='round';c.lineWidth=3.5;c.strokeStyle=pal.bg;c.strokeText(txt,tx,ty);c.fillText(txt,tx,ty)
  })
  c.globalAlpha=1
  // 笔头竖线
  const hx=X(head)
  c.strokeStyle=pal.mute;c.globalAlpha=0.35;c.setLineDash([3,4]);c.beginPath();c.moveTo(hx,y0-6);c.lineTo(hx,y1);c.stroke();c.setLineDash([]);c.globalAlpha=1
  c.textAlign='left'
}

function dom(s:SceneState){
  const n=years.value.length
  if(!n)return
  const i=Math.min(n-1,Math.round(openOf(s)*(n-1)))
  if(yearEl.value){const v=String(years.value[i]);if(yearEl.value.textContent!==v)yearEl.value.textContent=v}
  if(cityEl.value){const v=cityOf(years.value[i]);if(cityEl.value.textContent!==v)cityEl.value.textContent=v}
  if(leadEl.value){
    let bk=-1,bv=-1
    series.value.forEach((ser,k)=>{const v=ser[i];if(v!==null&&v>bv){bv=v;bk=k}})
    const t=bk>=0?`领先：${nameOf(nocs[bk])} ${(bv*100).toFixed(1)}%`:''
    if(leadEl.value.textContent!==t)leadEl.value.textContent=t
  }
}

const hooks:SceneHooks={frame,resize,dom}
watch(()=>props.data,()=>frameRef.value?.refresh())
</script>

<template>
  <SceneFrame ref="frameRef" :hooks="hooks" :track-vh="400" :rest-p="0.92" label="八支代表团的逐届轨迹" alt="八支代表团在三十届夏季奥运会上的获奖记录份额曲线：美国、中国、苏联、东德、西德、德国、日本、韩国">
    <template #copy>
      <div class="scene-blk" data-a="0,0.40">
        <p class="display">八支代表团，<br/>一百年的起落。</p>
        <p class="lead">每条线是一支代表团拿走的获奖记录份额；断开的地方，是它没有参赛。</p>
      </div>
      <div class="scene-blk" data-a="0.40,0.74">
        <p class="display">有人登顶，<br/>有人消失。</p>
        <p class="lead">1980 年，苏联一队拿走 {{facts.urs}} 的获奖记录，东德 {{facts.gdr}}；1988 年之后，这两条线都断了。</p>
      </div>
      <div class="scene-blk" data-a="0.74,1.01">
        <p class="display">有人，<br/>回来了。</p>
        <p class="lead">中国 1984 年重返奥运（{{facts.chn84}}），{{facts.chnPeakYear}} 年升到 {{facts.chnPeak}}，2024 年是 {{facts.chn24}}。</p>
      </div>
    </template>
    <div class="scene-readout" aria-hidden="true">
      <span ref="yearEl" class="num scene-year">1896</span>
      <span ref="cityEl" class="scene-city"></span>
      <span ref="leadEl" class="scene-lead"></span>
    </div>
  </SceneFrame>
</template>
