<script setup lang="ts">
// 专题研究的招牌场景：换一个分母，排名就变了。
// 同样是巴黎 2024 的奖牌，先按总数排，再除以人口、再除以 GDP：十条横条随滚动重新排队（进榜的从下面滑进来，出榜的滑下去淡掉）。
// 数据来自 atlas.json 的 economy（只含至少拿到 1 枚奖牌的代表团；人口与 GDP 来自世界银行，GDP 为 2015 年不变价美元）。
import {computed,ref,watch} from 'vue'
import SceneFrame from './SceneFrame.vue'
import {type SceneHooks,type SceneState} from './kit'
import {clamp,easeInOut,easeOut,lerp,smooth} from '../home/util'

const props=defineProps<{data:any}>()
const frameRef=ref<InstanceType<typeof SceneFrame>>()

interface Eco{noc:string;population:number;gdp:number;medals:number;perMillion:number}
/** 站点名称表里少数代表团还是英文名，场景里补上中文 */
const ZH:Record<string,string>={GRN:'格林纳达',KGZ:'吉尔吉斯斯坦',MDA:'摩尔多瓦',GEO:'格鲁吉亚',ARM:'亚美尼亚',KOS:'科索沃',BRN:'巴林',CPV:'佛得角',DMA:'多米尼克',LCA:'圣卢西亚',NZL:'新西兰',JAM:'牙买加',HUN:'匈牙利',CRO:'克罗地亚',SLO:'斯洛文尼亚',EST:'爱沙尼亚',BAH:'巴哈马',FIJ:'斐济',TJK:'塔吉克斯坦',UZB:'乌兹别克斯坦',AZE:'阿塞拜疆',MKD:'北马其顿',ALB:'阿尔巴尼亚',BUL:'保加利亚',SRB:'塞尔维亚',MNE:'黑山',LTU:'立陶宛',LAT:'拉脱维亚',CYP:'塞浦路斯',ISL:'冰岛',BAR:'巴巴多斯',TTO:'特立尼达和多巴哥',PUR:'波多黎各'}
const nameOf=(noc:string)=>{const n=props.data?.meta?.names?.[noc];return /[一-龥]/.test(n??'')?n:ZH[noc]??n??noc}

const STAGES=[
  {key:'total',unit:'奖牌总数 / 枚',val:(e:Eco)=>e.medals,fmt:(v:number)=>String(Math.round(v))},
  {key:'pop',unit:'每百万人口的奖牌 / 枚',val:(e:Eco)=>e.perMillion,fmt:(v:number)=>v.toFixed(v<10?2:1)},
  {key:'gdp',unit:'每千亿美元 GDP 的奖牌 / 枚',val:(e:Eco)=>e.gdp?e.medals/(e.gdp/1e11):0,fmt:(v:number)=>v.toFixed(v<10?2:0)},
]
const eco=computed<Eco[]>(()=>(props.data?.economy??[]).filter((e:Eco)=>e.medals>0))
const lists=computed(()=>STAGES.map(st=>[...eco.value].sort((a,b)=>st.val(b)-st.val(a)).slice(0,10)))
/** 三张榜里出现过的所有代表团；颜色按首次出现的顺序固定，眼睛才跟得住谁在换位 */
const nocs=computed(()=>[...new Set(lists.value.flat().map(e=>e.noc))])
const rec=computed(()=>new Map(eco.value.map(e=>[e.noc,e])))
const story=computed(()=>{
  const L=lists.value;if(!L[0]?.length)return null
  const usa=rec.value.get('USA'),g=L[1][0],h=L[2][0]
  return {a:nameOf(L[0][0].noc),an:L[0][0].medals,b:nameOf(L[0][1].noc),bn:L[0][1].medals,
    top:nameOf(g.noc),topV:STAGES[1].val(g).toFixed(1),usaV:usa?STAGES[1].val(usa).toFixed(2):'',gdpTop:nameOf(h.noc),gdpV:Math.round(STAGES[2].val(h)),
    n:eco.value.length}
})

let vx0=0,vx1=0,vy0=0,vy1=0,nameW=110,rowH=40
function resize(s:SceneState){
  vx0=s.narrow?8:s.w*0.40;vx1=s.w-(s.narrow?8:26)
  vy0=s.narrow?s.h*0.50:s.h*0.16;vy1=s.narrow?s.h*0.93:s.h*0.88
  nameW=s.narrow?84:116;rowH=(vy1-vy0)/10
}

/** 进度 → (阶段 a, 阶段 b, 过渡 u)：0–0.30 停在总数；0.30–0.46 过渡到人口；0.46–0.62 停；0.62–0.78 过渡到 GDP；其后停住 */
const stageOf=(p:number)=>p<0.54?{a:0,b:1,u:easeInOut(clamp((p-0.30)/0.16))}:{a:1,b:2,u:easeInOut(clamp((p-0.62)/0.16))}

function frame(c:CanvasRenderingContext2D,s:SceneState){
  const L=lists.value
  if(!L[0]?.length)return
  const {pal}=s,{a,b,u}=stageOf(s.p)
  const intro=Math.max(smooth(0,0.08,s.p),easeOut(clamp(s.tv/1.2)))
  const barX0=vx0+nameW,barW=vx1-barX0-(s.narrow?44:70)
  const rankIn=(st:number,noc:string)=>L[st].findIndex(e=>e.noc===noc)
  const maxOf=(st:number)=>STAGES[st].val(L[st][0])
  // 表头：当前分母
  c.textAlign='left';c.font=`500 12px ${pal.mono}`
  c.globalAlpha=(1-u)*intro;c.fillStyle=pal.mute;c.fillText(STAGES[a].unit,vx0,vy0-14)
  c.globalAlpha=u*intro;c.fillStyle=pal.accink;c.fillText(STAGES[b].unit,vx0,vy0-14)
  c.globalAlpha=1
  nocs.value.forEach((noc,ci)=>{
    const ra=rankIn(a,noc),rb=rankIn(b,noc)
    if(ra<0&&rb<0)return
    const e=rec.value.get(noc)!
    // 排位：不在榜上的，当作在第 11.5 位（榜外下方）
    const pa=ra<0?10.8:ra,pb=rb<0?10.8:rb
    const pos=lerp(pa,pb,u),y=vy0+(pos+0.5)*rowH
    const alpha=lerp(ra<0?0:1,rb<0?0:1,u)*intro
    if(alpha<0.01)return
    const fa=ra<0?0:STAGES[a].val(e)/maxOf(a),fb=rb<0?0:STAGES[b].val(e)/maxOf(b)
    const frac=lerp(fa,fb,u),val=lerp(ra<0?0:STAGES[a].val(e),rb<0?0:STAGES[b].val(e),u)
    const col=pal.c[ci%12],h=Math.min(rowH*0.56,s.narrow?16:24)
    c.globalAlpha=alpha
    c.fillStyle=col;c.fillRect(barX0,y-h/2,Math.max(2,barW*frac*intro),h)
    c.fillStyle=pal.fg;c.font=`500 ${s.narrow?12:14}px ${pal.ui}`;c.textAlign='right'
    c.fillText(nameOf(noc),barX0-10,y+5)
    c.font=`600 ${s.narrow?12:13}px ${pal.mono}`;c.textAlign='left'
    c.fillText((u<0.5?STAGES[a]:STAGES[b]).fmt(val),barX0+barW*frac*intro+8,y+5)
  })
  c.globalAlpha=1
  c.fillStyle=pal.mute;c.font=`500 11px ${pal.ui}`;c.textAlign='right'
  // 脚注：窄屏分两行，免得被屏幕左缘截掉
  const foot=[`只含至少拿到 1 枚奖牌的 ${eco.value.length} 支代表团`,'人口与 GDP 来自世界银行（GDP 为 2015 年不变价美元）']
  if(s.narrow){c.fillText(foot[0],vx1,vy1+16);c.fillText(foot[1],vx1,vy1+30)}
  else c.fillText(foot.join('；'),vx1,vy1+24)
  c.textAlign='left'
}

const hooks:SceneHooks={frame,resize}
watch(()=>props.data,()=>frameRef.value?.refresh())
</script>

<template>
  <SceneFrame ref="frameRef" :hooks="hooks" :track-vh="380" :rest-p="0.54" label="换一个分母" alt="同样是巴黎 2024 的奖牌：按总数、每百万人口、每千亿美元 GDP 三种分母排名，前十名的代表团大换血">
    <template #copy>
      <div class="scene-blk" data-a="0,0.30" v-if="story">
        <p class="display">谁拿的奖牌<br/>最多？</p>
        <p class="lead">按奖牌总数排：{{story.a}} {{story.an}} 枚，{{story.b}} {{story.bn}} 枚。</p>
      </div>
      <div class="scene-blk" data-a="0.30,0.62" v-if="story">
        <p class="display">换一个分母，<br/>排名全变了。</p>
        <p class="lead">除以人口：{{story.top}}每百万人 {{story.topV}} 枚，美国只有 {{story.usaV}} 枚。</p>
      </div>
      <div class="scene-blk" data-a="0.62,1.01" v-if="story">
        <p class="display">再换一个，<br/>故事又不同。</p>
        <p class="lead">除以 GDP，榜首是{{story.gdpTop}}：每千亿美元 {{story.gdpV}} 枚。分母不同，回答的是不同的问题。</p>
      </div>
    </template>
  </SceneFrame>
</template>
