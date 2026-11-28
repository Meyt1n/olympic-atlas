/** 图表的 A+ 皮肤：扁平填充、角色化配色、细线网格。
 *
 *  取代原来的「液态玻璃」皮肤（渐变高光、圆角、投影、白描边、高饱和色板）。数值、堆叠、刻度与插值都不动，只改外观。
 *  集中处理最终的图表选项：各组件里写死的十六进制不用逐个改，统一在这里按角色重映射。
 *
 *  配色规则与首页一致：墨 = 文字；锈红 = 焦点；金 = 只给奖牌；石板灰 = 「记录」；多系列分类色取 --c1…--c12。
 *  颜色在运行时从 styles/tokens.css 读取当前生效的令牌（--bg / --fg / --mute / --line / --acc / --rec / --gold 与 --c1…--c12 分类色板），
 *  所以全站默认的夜色、备用的纸色主题都能用；下面的常量只是读不到时的兜底（夜色）。令牌按 <html data-theme> 缓存，切换主题后新画的图自动用新色（已经画好的图要等下一次 setOption）。 */

import {colors} from './charts'

type Obj=Record<string,any>

const list=(value:any):Obj[]=>Array.isArray(value)?value:value?[value]:[]

/** 图的类型与图标（图表标题旁的小标注用）。 */
export function chartIdentity(option:any){
  const series=list(option.series),types=new Set(series.map(s=>s.type))
  if(types.has('themeRiver'))return {kind:'river',label:'项目之河',path:'M2 8C10 0 16 17 30 7M2 14C12 4 19 23 30 13M2 20C14 11 20 28 30 19'}
  if(types.has('heatmap'))return {kind:'matrix',label:'光谱矩阵',path:'M3 3h6v6H3zM13 3h6v6h-6zM23 3h6v6h-6zM3 13h6v6H3zM13 13h6v6h-6zM23 13h6v6h-6z'}
  if(types.has('scatter'))return {kind:'scatter',label:'分布透镜',path:'M7 17a3 3 0 1 0 .01 0M18 6a4 4 0 1 0 .01 0M25 18a2 2 0 1 0 .01 0'}
  if(types.has('bar')&&types.has('line'))return {kind:'mixed',label:'双重观察',path:'M4 22V12h5v10M14 22V7h5v15M24 22V3h5v19M3 9l12-5 12 5'}
  if(types.has('bar')){
    const stacked=series.some(s=>s.stack)
    return {kind:stacked?'stacked':'bar',label:stacked?'结构对照':'数量对照',path:stacked?'M3 5h26v5H3zM3 15h26v5H3zM13 5v5M21 15v5':'M4 22V12h5v10zM14 22V7h5v15zM24 22V3h5v19z'}
  }
  if(types.has('line'))return {kind:series.some(s=>s.areaStyle)?'area':'line',label:'时间走势',path:'M2 21l7-8 6 3L24 5l6 3M2 25h28'}
  return {kind:'custom',label:'关系观察',path:'M5 6h7v7H5zM21 16h7v7h-7zM12 9h12v7M8 13v7h13'}
}

/* ───────────── 令牌 ───────────── */

interface Tokens{bg:string;fg:string;mute:string;line:string;axis:string;acc:string;rec:string;gold:string;silver:string;bronze:string;c:string[];keep:Set<string>;day:Record<string,string>}
/** 纸色主题（日色）的分类色板：组件里按纸色写下的这些色值，要落到当前主题的同位次分类色。 */
const DAY_C=['#355E7A','#AD5136','#4F8F8B','#8C6A9F','#6F9A5E','#C98B5B','#7D93A3','#B7A06A','#5E7FA8','#A8606E','#6C8C7B','#B5A99A']
const FALLBACK_C=['#8FB6CE','#EE8F6A','#6FC1B5','#B79BD6','#9CCB7F','#E6B27A','#7F97A6','#D9C277','#7FA0D9','#D98A98','#8DB8A2','#B9AFA3']
let cache:Tokens|undefined,cacheTheme=''
/** 主题切换后丢掉缓存的令牌，下一次 skinChart 会重新读。 */
export function resetChartTokens(){cache=undefined}   // 一般不用手动调：令牌按 <html data-theme> 缓存，换了主题下一次取色会自动重读

function tokens():Tokens{
  const theme=document.documentElement.dataset.theme??''
  if(cache&&cacheTheme===theme)return cache
  cacheTheme=theme
  const cs=getComputedStyle(document.documentElement),get=(name:string,fallback:string)=>cs.getPropertyValue(name).trim()||fallback
  const line=get('--line','#2D4351'),mute=get('--mute','#A9B7BE')
  const t:Tokens={
    bg:get('--bg','#14232E'),fg:get('--fg','#F6EAD2'),mute,line,axis:mixHex(line,mute,0.3),
    acc:get('--acc','#EE8F6A'),rec:get('--rec','#7F97A6'),gold:get('--gold','#EBBE55'),
    silver:get('--silver','#B8C3CA'),bronze:get('--bronze','#D79866'),
    c:FALLBACK_C.map((fallback,i)=>get('--c'+(i+1),fallback)),keep:new Set(),day:{},
  }
  // 已经是 A+ 角色色 / 分类色的颜色，重映射时原样放过（否则会被下面的「去饱和」规则当成旧色再洗一遍）
  for(const color of [t.bg,t.fg,t.mute,t.line,t.axis,t.acc,t.rec,t.gold,...t.c]){const p=parse(color);if(p)t.keep.add(hexKey(p))}
  // 按纸色（日色）写下的令牌色值 → 当前主题的对应角色色：比如 #AD5136（纸上的锈红）在夜里要变成珊瑚，而不是被「去饱和」洗成一块闷色
  const day:[string,string][]=[
    ['#FAF2E3',t.bg],['#263D4B',t.fg],['#4D616E',t.mute],['#D9D1BD',t.line],['#AD5136',t.acc],['#A04A30',t.acc],
    ['#7D93A3',t.rec],['#B98A1F',t.gold],['#8A6410',t.gold],['#8798A4',t.silver],['#A9683F',t.bronze],
    ...DAY_C.map((c,i):[string,string]=>[c,t.c[i]]),
  ]
  for(const [d,live] of day){const p=parse(d);if(p)t.day[hexKey(p)]=live}
  return cache=t
}

/** 供图表组件取用（tooltip、文字色）。 */
export function chartTheme(){const t=tokens();return {paper:t.bg,fg:t.fg,mute:t.mute,line:t.line}}

/* ───────────── 颜色工具 ───────────── */

interface Rgba{r:number;g:number;b:number;a:number}
const hex2=(n:number)=>Math.round(Math.max(0,Math.min(255,n))).toString(16).padStart(2,'0')

function parse(value:string):Rgba|null{
  const s=value.trim()
  let m=/^#([\da-f]{3})$/i.exec(s)
  if(m){const h=m[1];return {r:parseInt(h[0]+h[0],16),g:parseInt(h[1]+h[1],16),b:parseInt(h[2]+h[2],16),a:1}}
  m=/^#([\da-f]{6})([\da-f]{2})?$/i.exec(s)
  if(m){const n=parseInt(m[1],16);return {r:n>>16,g:(n>>8)&255,b:n&255,a:m[2]?parseInt(m[2],16)/255:1}}
  m=/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/i.exec(s)
  if(m){const a=m[4]===undefined?1:m[4].endsWith('%')?parseFloat(m[4])/100:parseFloat(m[4]);return {r:+m[1],g:+m[2],b:+m[3],a}}
  return null
}
const hexKey=(c:Rgba)=>'#'+hex2(c.r)+hex2(c.g)+hex2(c.b)
const css=(c:Rgba)=>c.a>=0.999?'#'+hex2(c.r)+hex2(c.g)+hex2(c.b):`rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${+c.a.toFixed(3)})`
const withAlpha=(color:string,a:number)=>{const p=parse(color);return p?css({...p,a:p.a*a}):color}

function mixHex(a:string,b:string,t:number){
  const x=parse(a),y=parse(b)
  if(!x||!y)return a
  return css({r:x.r+(y.r-x.r)*t,g:x.g+(y.g-x.g)*t,b:x.b+(y.b-x.b)*t,a:1})
}
function lum({r,g,b}:Rgba){
  const f=(v:number)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}
  return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
}
function toHsl({r,g,b}:Rgba){
  const R=r/255,G=g/255,B=b/255,mx=Math.max(R,G,B),mn=Math.min(R,G,B),l=(mx+mn)/2,d=mx-mn
  if(d===0)return {h:0,s:0,l}
  const s=l>0.5?d/(2-mx-mn):d/(mx+mn)
  const h=mx===R?((G-B)/d+(G<B?6:0)):mx===G?((B-R)/d+2):((R-G)/d+4)
  return {h:h*60,s,l}
}
function fromHsl(h:number,s:number,l:number,a:number):Rgba{
  const k=(n:number)=>(n+h/30)%12,f=(n:number)=>l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)))
  return {r:f(0)*255,g:f(8)*255,b:f(4)*255,a}
}

/* ───────────── 旧色 → A+ 角色色 ───────────── */

/** 旧版 12 色分类色板与按运动项目着色表的一一对应；表里没有的色，走下面的「中性归档 / 去饱和」规则。 */
function legacyTable(t:Tokens):Record<string,string>{
  const [c1,c2,c3,c4,c5,c6,c7,c8,c9,c10,c11,c12]=t.c
  return {
    '#315fc5':c1,'#e66b46':c2,'#13a0a7':c3,'#d5a133':c8,'#8b6cc8':c4,'#50a27f':c5,'#ca6ba3':c10,'#6e8dcc':c9,'#bd8e57':c6,'#72adbb':c7,'#b5b06b':c11,'#b5aca0':c12,
    '#e48b60':c6,'#4cabab':c11,'#d16a64':c2,
  }
}

/** 单个颜色重映射：表内旧色 → 角色色；低饱和的灰绿 → 纸 / 网格线 / 轴线 / 次要文字 / 墨；其余饱和色 → 向纸色去饱和。保留透明度。 */
function recolor(value:string):string{
  const p=parse(value)
  if(!p)return value
  const t=tokens(),key=hexKey(p)
  if(t.keep.has(key))return value
  const role=t.day[key]
  if(role)return withAlpha(role,p.a)
  const known=legacyTable(t)[key]
  if(known)return withAlpha(known,p.a)
  const {h,s,l}=toHsl(p)
  if(s<0.22){
    const y=lum(p)
    // 浅 → 纸 / 网格线；中浅 → 轴线；中深（旧的灰绿文字色）→ 次要文字；最深 → 墨
    const target=y>0.93?t.bg:y>0.7?t.line:y>0.38?t.axis:y>0.085?t.mute:t.fg
    return withAlpha(target,p.a)
  }
  return css(fromHsl(h,s*0.55,Math.max(0.28,Math.min(0.78,l*0.92+0.04)),p.a))
}

/* ───────────── 递归处理 ───────────── */

const COLOR_KEYS=new Set(['color','borderColor','backgroundColor','fill','stroke','textBorderColor','fillerColor'])
const DROP_KEYS=new Set(['shadowBlur','shadowColor','shadowOffsetX','shadowOffsetY','textShadowBlur','textShadowColor','textShadowOffsetX','textShadowOffsetY'])
const plain=(v:any)=>v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype
const primitives=(a:any[])=>a.every(v=>v==null||typeof v!=='object')

/** 渐变一律压成纯色（取最靠中间的一档）。 */
function solid(gradient:Obj):any{
  const stops=gradient.colorStops as Obj[],mid=stops[Math.floor((stops.length-1)/2)]
  return typeof mid?.color==='string'?recolor(mid.color):mid?.color
}

function walk(node:any,key=''):any{
  if(typeof node==='string')return COLOR_KEYS.has(key)?recolor(node):node
  if(Array.isArray(node)){
    if(key!=='color'&&primitives(node))return node          // 纯数值数据不复制
    return node.map(item=>walk(item,key==='color'?key:''))
  }
  if(plain(node)){
    if(Array.isArray(node.colorStops))return solid(node)
    const out:Obj={}
    for(const k in node){
      if(DROP_KEYS.has(k))continue
      out[k]=k==='borderRadius'?0:walk(node[k],k)
    }
    return out
  }
  return node
}

/* ───────────── 按系列与坐标轴补默认样式 ───────────── */

function flatSeries(s0:Obj,t:Tokens):Obj{
  // 标签没写颜色时，ECharts 默认用 #333（深灰），在夜色里看不见，还带白色描边：给系列级标签补上前景色
  // （逐个数据点写的 label 会继承系列级的，所以散点图里「中国」这类点名标签也一并修好）；
  // 散点的标签压在点上，描边改成底色；悬停 / 聚焦时的标签（emphasis.label）同理
  const s:Obj={...s0}
  s.label={color:t.fg,...(s0.type==='scatter'?{textBorderColor:t.bg,textBorderWidth:3}:{}),...s0.label}
  if(s0.emphasis?.label)s.emphasis={...s0.emphasis,label:{color:t.fg,textBorderColor:t.bg,textBorderWidth:3,...s0.emphasis.label}}
  const item=s.itemStyle??{}
  switch(s.type){
    case 'bar':return {...s,itemStyle:{borderWidth:0,...item,borderRadius:0}}
    case 'line':return {...s,
      lineStyle:{width:2.2,...s.lineStyle},
      itemStyle:{borderColor:t.bg,borderWidth:1.5,...item},
      ...(s.areaStyle?{areaStyle:{opacity:0.12,...s.areaStyle}}:{})}
    case 'scatter':return {...s,itemStyle:{borderColor:t.bg,borderWidth:1,opacity:0.9,...item}}
    case 'heatmap':return {...s,itemStyle:{borderColor:t.bg,borderWidth:1.5,...item}}
    case 'themeRiver':return {...s,itemStyle:{borderColor:t.bg,borderWidth:0.75,opacity:0.92,...item}}
    default:return s
  }
}

/** 坐标轴：轴线、刻度、网格线的颜色全站统一（各图原来各用一种灰绿，深浅不一）；线宽、线型与显隐仍听各图的。
 *  文字色只给默认值，允许图里自己指定（比如用锈红强调某个标签）。 */
function axisDefaults(a:Obj,t:Tokens):Obj{
  return {...a,
    axisLine:{...a.axisLine,lineStyle:{...a.axisLine?.lineStyle,color:t.axis}},
    axisTick:{...a.axisTick,lineStyle:{...a.axisTick?.lineStyle,color:t.axis}},
    axisLabel:{color:t.mute,...a.axisLabel},
    splitLine:{...a.splitLine,lineStyle:{...a.splitLine?.lineStyle,color:t.line}},
    nameTextStyle:{color:t.mute,...a.nameTextStyle}}
}

/** 缩放滑块：ECharts 默认是薰衣草蓝，改成石板灰的细条。 */
function zoomDefaults(z:Obj,t:Tokens):Obj{
  if(z.type&&z.type!=='slider')return z
  return {backgroundColor:'transparent',borderColor:t.line,fillerColor:withAlpha(t.rec,0.18),...z,
    handleStyle:{color:t.rec,borderColor:t.bg,borderWidth:1,...z.handleStyle},
    moveHandleStyle:{color:t.rec,...z.moveHandleStyle},
    dataBackground:{lineStyle:{color:t.axis},areaStyle:{color:t.line},...z.dataBackground},
    selectedDataBackground:{lineStyle:{color:t.rec},areaStyle:{color:withAlpha(t.rec,0.3)},...z.selectedDataBackground},
    textStyle:{color:t.mute,...z.textStyle}}
}

/** 连续色阶：纸色 → 角色色。红橙色相归锈红，黄色相归浅金卡其，其余（绿 / 青 / 蓝 / 紫）归石板蓝。 */
function rampOf(vm:Obj,t:Tokens):Obj{
  const colors=vm.inRange?.color
  if(!Array.isArray(colors)||colors.length<2)return vm
  const last=parse(String(colors[colors.length-1])),{h}=last?toHsl(last):{h:200}
  const end=h<=50||h>=330?t.acc:h<75?t.c[7]:t.c[0]
  const tint=mixHex(t.bg,t.line,0.6)
  const stops=colors.length===2?[tint,end]:[tint,mixHex(tint,end,0.5),end]
  return {...vm,inRange:{...vm.inRange,color:stops},textStyle:{color:t.mute,...vm.textStyle}}
}

/** 单个 visualMap 的 A+ 色阶（Chart.vue 在窄屏把色阶画成 HTML 图例，必须与图里的格子同色）。 */
export const skinVisualMap=(vm:Obj)=>rampOf(vm,tokens())

/** 套上 A+ 皮肤。返回新对象，不改传入的选项。 */
export function skinChart(option:any):any{
  const t=tokens(),out:Obj=walk(option)
  out.textStyle={color:t.fg,...out.textStyle}   // 全局文字默认色（ECharts 自带的是深灰）
  for(const k of ['legend','title']){
    if(!out[k])continue
    const add=(c:Obj):Obj=>({...c,textStyle:{color:t.fg,...c.textStyle},...(k==='title'?{subtextStyle:{color:t.mute,...c.subtextStyle}}:{})})
    out[k]=Array.isArray(out[k])?out[k].map(add):add(out[k])
  }
  if(!out.color)out.color=[...colors]          // 没写调色板的图，用 A+ 分类色，而不是 ECharts 自带的蓝紫色
  // 项目之河这类大面积色块：向纸色提亮一档，让纸纹透出来（像水彩铺色），不然深石板色会压得很沉
  if(list(out.series).some(s=>s.type==='themeRiver'))out.color=out.color.map((c:string)=>mixHex(c,t.bg,0.24))
  if(out.series)out.series=Array.isArray(out.series)?out.series.map((s:Obj)=>flatSeries(s,t)):flatSeries(out.series,t)
  for(const k of ['xAxis','yAxis','singleAxis','radiusAxis','angleAxis']){
    if(out[k])out[k]=Array.isArray(out[k])?out[k].map((a:Obj)=>axisDefaults(a,t)):axisDefaults(out[k],t)
  }
  if(out.visualMap)out.visualMap=Array.isArray(out.visualMap)?out.visualMap.map((v:Obj)=>rampOf(v,t)):rampOf(out.visualMap,t)
  if(out.dataZoom)out.dataZoom=Array.isArray(out.dataZoom)?out.dataZoom.map((z:Obj)=>zoomDefaults(z,t)):zoomDefaults(out.dataZoom,t)
  return out
}
