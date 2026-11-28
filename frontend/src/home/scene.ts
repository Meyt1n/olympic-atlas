import {Theme} from './theme'
import {Hero} from './hero'
import {HeroGL} from './heroGL'
import type {HeroEls,HeroLike} from './heroTypes'
import {Bridge} from './bridge'
import {Race} from './race'
import {SmoothScroll} from './smoothScroll'
import {GateReveal} from './gateReveal'
import {glOff,lerp,motion,readMotion,smooth,tween} from './util'
import {COMPACT_QUERY,NARROW,resetView,view as S} from './view'
import type {BridgeData,Edition,HomeMeta,RaceData} from './data'

/* 首页叙事的总控：一个 requestAnimationFrame 循环——先推进惯性滚动，再读滚动位置，驱动年轮（粒子 / 隧道）、
   荷兰反转、百年追逐，并在夜场与天亮之间插值底色。
   原则：DOM 只动 transform / opacity；每个场景只有一个主动作；所有阻尼都与帧率无关；
   惯性滚动只接管滚轮，键盘、滚动条、触屏、锚点保持原生。 */

interface Band{tone:number;top:number;pinned:boolean}

// 动画里用到的字体：等它们就绪后再量尺寸，免得用后备字体量出错位的布局
const FACES=['500 40px "Newsreader"','500 40px "Noto Serif SC"','400 40px "Ma Shan Zheng"','500 30px "Caveat"','500 12px "IBM Plex Mono"']
const SAMPLE='百年奥运机会与版图0123456789ABC'

export class HomeScene{
  readonly theme=new Theme()
  private hero:HeroLike;private bridge:Bridge;private race:Race
  private smooth?:SmoothScroll;private gate?:GateReveal
  private secs:{bridge:HTMLElement;race:HTMLElement}
  private teamsEl:HTMLElement
  private bands:Band[]=[];private toneKeys:{tone:number;y:number}[]=[]
  private raf=0;private last=0;private dead=false;private rz=0;private heroShown=false
  private observers:IntersectionObserver[]=[];private ro?:ResizeObserver
  private targets=new Map<HTMLElement,number>();private seen=new Set<HTMLElement>();private counted=new Set<HTMLElement>()

  constructor(private root:HTMLElement,eds:Edition[],meta:HomeMeta){
    readMotion();resetView()
    const q=<T extends Element=HTMLElement>(name:string)=>root.querySelector(`[data-h="${name}"]`) as T
    this.theme.read()
    this.hero=this.makeHero({
      stage:q('hero-stage'),cv:q<HTMLCanvasElement>('rings'),ro:q('readout'),copy:q('hero-copy'),
      yr:q('ro-yr'),ct:q('ro-ct'),n:q('ro-n'),w:q('ro-w'),
      bloom:q<HTMLElement>('bloom'),cue:q<HTMLElement>('cue'),voyage:q<HTMLElement>('voyage'),vy:q<HTMLElement>('vy'),vc:q<HTMLElement>('vc'),vn:q<HTMLElement>('vn'),vw:q<HTMLElement>('vw'),
    },eds)
    this.secs={bridge:q('bridge'),race:q('race')}
    this.bridge=new Bridge({sec:this.secs.bridge,svg:q<SVGSVGElement>('bridge-svg'),nRec:q('n-rec'),nMed:q('n-med')},this.theme)
    this.race=new Race({
      sec:this.secs.race,rw:q('race-rw'),chart:q('race-chart'),ryear:q('ryear'),scrub:q('scrub'),note:q('rnote'),
      noteB:q('rn-b'),noteS:q('rn-s'),capCity:q('race-city'),capNocs:q('race-nocs'),
    },eds,meta.boycotts,y=>window.scrollTo({top:y,behavior:motion.still?'auto':'smooth'}))
    this.teamsEl=q('count-teams')
    this.targets.set(q('count-editions'),meta.editions);this.targets.set(q('count-rows'),meta.rows)
  }

  /** 优先用 WebGL 粒子年轮；没有 WebGL2、着色器编译失败或地址带 ?gl=0 时，回退到 2D 画布版。 */
  private makeHero(els:HeroEls,eds:Edition[]):HeroLike{
    if(!glOff){
      try{
        const gl=new HeroGL(els,eds,this.theme)
        els.stage.parentElement?.classList.add('hm-hero--gl')
        return gl
      }catch(err){
        console.warn('WebGL 年轮不可用，改用 2D 画布：',err)
        // 画布一旦拿过 webgl2 上下文，就不能再拿 2d：换一块新的
        const fresh=els.cv.cloneNode(false) as HTMLCanvasElement
        els.cv.replaceWith(fresh);els.cv=fresh
      }
    }
    return new Hero(els,eds,this.theme)
  }

  async start(){
    this.theme.set(this.initialTone())
    // 入场效果先就位（内容从隐藏开始），再等字体：这样不会先闪出内容再消失
    this.root.classList.toggle('is-still',motion.still)
    this.root.classList.add('is-ready')
    this.observe()
    addEventListener('scroll',this.onScroll,{passive:true})
    addEventListener('resize',this.onResize)
    await Promise.race([Promise.all(FACES.map(f=>document.fonts.load(f,SAMPLE).catch(()=>null))),new Promise(r=>setTimeout(r,2500))])
    if(this.dead)return
    this.measure();this.hero.init()
    if(!motion.still&&!S.compact&&matchMedia('(pointer: fine)').matches)this.smooth=new SmoothScroll()
    const gate=this.root.querySelector<HTMLElement>('[data-h="gate"]')
    if(gate)this.gate=new GateReveal(gate)
    this.ro=new ResizeObserver(()=>this.onResize());this.ro.observe(document.body)
    void document.fonts.ready.then(()=>{if(!this.dead)this.measure()})
    this.raf=requestAnimationFrame(this.frame)
  }

  /** 区块显隐或页面高度变化后，重新量位置。 */
  refresh(){if(!this.dead)this.measure()}
  setBridge(data:BridgeData){this.bridge.setData(data)}
  setRace(data:RaceData){
    this.race.setData(data)
    this.setCount(this.teamsEl,data.teamCount)
  }

  destroy(){
    this.dead=true
    cancelAnimationFrame(this.raf);clearTimeout(this.rz)
    removeEventListener('scroll',this.onScroll);removeEventListener('resize',this.onResize)
    this.ro?.disconnect();this.observers.forEach(o=>o.disconnect())
    this.smooth?.destroy();this.gate?.destroy()
    this.hero.destroy();this.race.destroy()
    this.theme.reset()
  }

  /** 进入页面时的底色：首屏、问题、荷兰是夜场，从页面中段刷新回来时由第一帧校正。矮屏一律日场。 */
  private initialTone(){return matchMedia(COMPACT_QUERY).matches?0:scrollY<innerHeight*3?1:0}

  /** 入场（.hm-rv 等）与数字滚动：元素进入视口时才触发。首屏的元素不在这里：它们等年轮展开到三成再进场。 */
  private observe(){
    const reveal=new IntersectionObserver(es=>{
      for(const e of es)if(e.isIntersecting){e.target.classList.add('in');reveal.unobserve(e.target)}
    },{rootMargin:'0px 0px -6% 0px',threshold:0.05})
    this.root.querySelectorAll('.hm-rv,.hm-mask,.hm-rvc,.hm-flourish,.hm-line').forEach(n=>{if(!n.closest('.hm-hero'))reveal.observe(n)})
    const count=new IntersectionObserver(es=>{
      for(const e of es)if(e.isIntersecting){this.seen.add(e.target as HTMLElement);this.flush(e.target as HTMLElement);count.unobserve(e.target)}
    },{threshold:0.5})
    this.root.querySelectorAll<HTMLElement>('[data-h^="count-"]').forEach(n=>count.observe(n))
    this.observers.push(reveal,count)
  }

  private showHero(){
    this.heroShown=true
    this.root.querySelectorAll('.hm-hero .hm-rv,.hm-hero .hm-mask,.hm-hero .hm-flourish').forEach(n=>n.classList.add('in'))
  }

  private setCount(el:HTMLElement,v:number){this.targets.set(el,v);this.flush(el)}
  /** 数字已经进入视口、且目标值已知时才开始滚动；两个条件谁后到都行。 */
  private flush(el:HTMLElement){
    const v=this.targets.get(el)
    if(!v||!this.seen.has(el)||this.counted.has(el))return
    this.counted.add(el);tween(el,v,1800)
  }

  private onScroll=()=>{S.lastScroll=performance.now()}
  private onResize=()=>{clearTimeout(this.rz);this.rz=window.setTimeout(()=>{if(!this.dead)this.measure()},140)}

  /** 量出各场景的位置、日夜过渡的触发点，并让年轮、SVG、榜单按当前尺寸重排。 */
  private measure(){
    S.vw=innerWidth;S.vh=innerHeight;S.narrow=S.vw<NARROW;S.compact=matchMedia(COMPACT_QUERY).matches
    if(S.compact){ // 矮屏：不固定舞台、不插值，一律日场；顺着页面读
      this.bands=[];this.toneKeys=[]
      this.hero.reset();this.theme.set(0)
      return
    }
    for(const [s,sec] of [[this.bridge,this.secs.bridge],[this.race,this.secs.race]] as const){
      const r=sec.getBoundingClientRect();s.top=r.top+scrollY;s.range=Math.max(1,r.height-S.vh)
    }
    // 被隐藏的区块（数据读取失败）高度为 0，不参与日夜过渡
    this.bands=Array.from(this.root.querySelectorAll<HTMLElement>('[data-tone]')).filter(n=>n.offsetHeight>0).map(n=>{
      const r=n.getBoundingClientRect()
      return {tone:Number(n.dataset.tone),top:r.top+scrollY,pinned:n.classList.contains('hm-scene')}
    })
    this.toneKeys=[]
    for(let i=1;i<this.bands.length;i++){
      const b=this.bands[i],prev=this.bands[i-1]
      if(b.tone===prev.tone)continue
      this.toneKeys.push({tone:b.tone,y:prev.pinned?b.top-S.vh:b.pinned?b.top:b.top-S.vh*0.5})
    }
    this.hero.resize();this.bridge.build();this.race.layout()
  }

  /** 过渡发生在「视口里没有可读内容」的时刻：进入固定舞台时，等舞台盖满屏幕；离开固定舞台时，等它已淡出。 */
  private toneAt(){
    if(!this.bands.length)return 0
    const band=S.vh*0.22
    let t=this.bands[0].tone
    for(const k of this.toneKeys)t=lerp(t,k.tone,smooth(k.y-band,k.y+band,S.y))
    return t
  }

  private frame=(now:number)=>{
    if(this.dead)return
    const dt=Math.min(0.05,(now-this.last)/1000);this.last=now
    this.smooth?.update(dt)
    S.y=scrollY
    if(S.compact){
      if(!this.heroShown)this.showHero()
      this.raf=requestAnimationFrame(this.frame);return
    }
    this.theme.set(this.toneAt())
    this.hero.frame(now,dt)
    if(!this.heroShown&&this.hero.introProgress>=0.32)this.showHero()
    if(S.y>this.bridge.top-S.vh&&S.y<this.bridge.top+this.bridge.range+S.vh)this.bridge.frame(dt)
    if(S.y>this.race.top-S.vh&&S.y<this.race.top+this.race.range+S.vh)this.race.frame(dt,now)
    this.gate?.frame(dt)
    this.raf=requestAnimationFrame(this.frame)
  }
}
