import {clamp,damp,mixRGB,motion,readMotion,type RGB} from '../home/util'

/* 章节页的「招牌场景」框架。
   和首页同一套思路：一条很长的轨道（track）里装着一个 sticky 的舞台（stage），滚动位置换算成进度 p（0→1），
   画布与文案按 p 推进；p 用指数阻尼追目标，不过冲，帧率无关。区别是这里的场景数据来自 atlas.json，由各场景自己画。
   只在轨道进入视口附近时才跑 rAF；系统「减少动效」或地址带 ?static 时不固定舞台，停在一帧好看的静态画面上。 */

export interface Palette{
  bg:string;fg:string;mute:string;line:string;acc:string;accink:string;gold:string;goldink:string;rec:string;silver:string;bronze:string
  c:string[];ui:string;num:string;display:string;mono:string
  /** 画布里用的「实」色：令牌色偏淡，点太小会看不清，这里按需要加深 / 提亮 */
  amber:string;slate:string;copper:string;ink:string
}

const hex=(h:string):RGB=>{h=h.trim();if(h.startsWith('rgb')){const m=h.match(/\d+/g)!.map(Number);return [m[0],m[1],m[2]]}return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)) as RGB}

/** 从 <html> 上读当前生效的令牌：纸色与备用的夜色主题都能用。 */
export function readPalette():Palette{
  const cs=getComputedStyle(document.documentElement),g=(n:string)=>cs.getPropertyValue(n).trim()
  const night=document.documentElement.dataset.theme==='night'
  const gold=g('--gold'),rec=g('--rec'),fg=g('--fg'),bronze=g('--bronze')
  return {
    bg:g('--bg'),fg,mute:g('--mute'),line:g('--line'),acc:g('--acc'),accink:g('--accink'),gold,goldink:g('--goldink'),rec,silver:g('--silver'),bronze,
    c:Array.from({length:12},(_,i)=>g('--c'+(i+1))),
    ui:g('--f-ui'),num:g('--f-num'),display:g('--f-display'),mono:g('--f-mono'),
    amber:night?gold:mixRGB(hex(gold),[240,186,48],0.38),
    slate:night?rec:mixRGB(hex(rec),hex(fg),0.38),
    copper:night?bronze:mixRGB(hex(bronze),hex(g('--acc')),0.25),
    ink:fg,
  }
}

export interface SceneState{
  /** 阻尼后的进度 0…1 */
  p:number
  /** 距上一帧的秒数（静态时为 0） */
  dt:number
  /** 场景开始后的秒数，做微动用 */
  t:number
  /** 场景第一次进入视口以来的秒数（没进过视口是 0）：入场动画用它，这样不滚动也能看到场景自己动起来 */
  tv:number
  /** 舞台的 CSS 像素尺寸 */
  w:number;h:number
  dpr:number
  narrow:boolean
  still:boolean
  pal:Palette
  /** 鼠标在画布里的位置（CSS 像素），不在画布上时为 null */
  mx:number|null;my:number|null
}

export interface SceneHooks{
  /** 画一帧。画布已清空、已按 dpr 缩放，坐标单位是 CSS 像素。 */
  frame(c:CanvasRenderingContext2D,s:SceneState):void
  /** 尺寸或字体变化后重排。 */
  resize?(s:SceneState):void
  /** 画布之外的 DOM（文案块、数字）每帧推进。 */
  dom?(s:SceneState):void
}

const NARROW=860

export class ScrollScene{
  readonly s:SceneState
  private ctx:CanvasRenderingContext2D
  private raf=0;private last=0;private t=0;private active=false;private visible=false;private seen=false
  private ro?:ResizeObserver;private io?:IntersectionObserver
  private off:(()=>void)[]=[]

  constructor(readonly track:HTMLElement,readonly stage:HTMLElement,readonly cv:HTMLCanvasElement,private hooks:SceneHooks,private opts:{tau?:number;restP?:number}={}){
    readMotion()
    this.ctx=cv.getContext('2d')!
    this.s={p:0,dt:0,t:0,tv:this.opts.restP!==undefined&&motion.still?99:0,w:0,h:0,dpr:1,narrow:false,still:motion.still,pal:readPalette(),mx:null,my:null}
    if(this.s.still)this.s.p=opts.restP??0.62
    this.measure()
    this.ro=new ResizeObserver(()=>{this.measure();this.draw()})
    this.ro.observe(stage)
    if(!this.s.still){
      this.io=new IntersectionObserver(es=>{this.visible=es.some(e=>e.isIntersecting);if(this.visible)this.seen=true;this.visible?this.start():this.stop()},{rootMargin:'160px 0px 160px 0px'})
      this.io.observe(track)
      const move=(e:PointerEvent)=>{const r=cv.getBoundingClientRect();this.s.mx=e.clientX-r.left;this.s.my=e.clientY-r.top}
      const leave=()=>{this.s.mx=null;this.s.my=null}
      cv.addEventListener('pointermove',move);cv.addEventListener('pointerleave',leave)
      this.off.push(()=>{cv.removeEventListener('pointermove',move);cv.removeEventListener('pointerleave',leave)})
    }
    void document.fonts.ready.then(()=>{this.measure();this.draw()})
    this.draw()
  }

  destroy(){
    this.stop();this.ro?.disconnect();this.io?.disconnect();this.off.forEach(f=>f());this.off=[]
  }

  /** 数据到达或换届次后：重新量尺寸、重排、重画一帧。 */
  refresh(){this.measure();this.draw()}

  /** 量尺寸：画布铺满舞台，按设备像素比放大（最多 2 倍）。 */
  private measure(){
    const r=this.stage.getBoundingClientRect(),s=this.s
    s.w=Math.max(1,Math.round(r.width));s.h=Math.max(1,Math.round(r.height))
    s.dpr=Math.min(2,window.devicePixelRatio||1)
    this.cv.width=Math.round(s.w*s.dpr);this.cv.height=Math.round(s.h*s.dpr)
    s.narrow=innerWidth<NARROW
    s.pal=readPalette()
    this.hooks.resize?.(s)
  }

  /** 轨道的滚动进度：舞台刚固定住时是 0，轨道走完时是 1。 */
  private progress(){
    const r=this.track.getBoundingClientRect(),range=r.height-this.stage.offsetHeight
    if(range<=1)return this.opts.restP??0.62
    const top=parseFloat(getComputedStyle(this.stage).top)||0
    return clamp((top-r.top)/range)
  }

  private start(){
    if(this.active||this.s.still)return
    this.active=true;this.last=performance.now()
    this.raf=requestAnimationFrame(this.tick)
  }
  private stop(){this.active=false;cancelAnimationFrame(this.raf);this.raf=0}

  private tick=(now:number)=>{
    this.raf=0
    const dt=Math.min(0.05,(now-this.last)/1000);this.last=now;this.t+=dt
    const s=this.s
    s.p=damp(s.p,this.progress(),this.opts.tau??0.12,dt)
    s.dt=dt;s.t=this.t
    if(this.seen)s.tv+=dt
    this.draw()
    if(this.active)this.raf=requestAnimationFrame(this.tick)
  }

  private draw(){
    const {ctx,s}=this
    ctx.setTransform(s.dpr,0,0,s.dpr,0,0)
    ctx.clearRect(0,0,s.w,s.h)
    this.hooks.frame(ctx,s)
    this.hooks.dom?.(s)
  }
}

export const fmtInt=(n:number)=>Math.round(n).toLocaleString('en-US')
