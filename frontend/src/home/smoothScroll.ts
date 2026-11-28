import {clamp} from './util'

/** 滚轮惯性滚动：只接管鼠标滚轮 / 触控板的纵向滚动。
 *  目标位置累加滚轮增量，实际位置按指数阻尼追过去，每帧用 scrollTo 写回——所以所有读 scrollY 的东西
 *  （粘性舞台、IntersectionObserver、锚点跳转）看到的都是同一个值，不会各走各的。
 *  键盘、滚动条拖动、触屏、程序里的 scrollTo 一律保持原生（检测到页面被别人滚动，就把目标对齐过去）；
 *  嵌套的可滚动区域（下拉框、弹窗、表格）放行；有弹窗或菜单打开时不介入。
 *  是否启用（减少动效、?static、触屏）由调用方判断（smoothAllowed）。
 *  首页的实例由场景的帧循环调用 update（与粘性舞台同一帧读到同一个 scrollY）；章节页的全站实例 auto=true，自己用 rAF 推进，
 *  两个实例不同时工作：进出首页时由 App 把另一个 pause / resume。 */
export const smoothAllowed=()=>matchMedia('(pointer: fine)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/[?&]static\b/.test(location.search)

export class SmoothScroll{
  private tgt=0;private cur=0;private busy=false;private expect=-1e9;private max=0
  private raf=0;private last=0
  /** 关掉时不接管滚轮。 */
  enabled=true
  /** 自己用 rAF 推进（章节页）；为 false 时由外面的帧循环调用 update。 */
  auto=false

  constructor(private tau=0.085){
    this.cur=this.tgt=scrollY;this.measure()
    addEventListener('wheel',this.onWheel,{passive:false})
    addEventListener('scroll',this.onScroll,{passive:true})
    addEventListener('resize',this.measure)
  }

  pause(){this.enabled=false;this.busy=false;cancelAnimationFrame(this.raf);this.raf=0}
  resume(){this.enabled=true;this.cur=this.tgt=scrollY;this.busy=false;this.measure()}

  private tick=(now:number)=>{
    this.raf=0
    const dt=Math.min(0.05,(now-this.last)/1000);this.last=now
    this.update(dt)
    if(this.busy)this.raf=requestAnimationFrame(this.tick)
  }

  destroy(){
    cancelAnimationFrame(this.raf);this.raf=0
    removeEventListener('wheel',this.onWheel)
    removeEventListener('scroll',this.onScroll)
    removeEventListener('resize',this.measure)
  }

  private measure=()=>{this.max=Math.max(0,document.documentElement.scrollHeight-innerHeight)}

  /** 别人（键盘、滚动条、锚点、scrollTo）滚动了页面：把目标对齐到现在的位置，不跟它抢。 */
  private onScroll=()=>{
    if(this.busy&&Math.abs(scrollY-this.expect)<1.6)return
    this.cur=this.tgt=scrollY;this.busy=false
  }

  private onWheel=(e:WheelEvent)=>{
    if(!this.enabled||e.defaultPrevented||e.ctrlKey||e.metaKey)return
    if(Math.abs(e.deltaX)>Math.abs(e.deltaY)*1.5)return
    if(document.querySelector('dialog[open],.mobile-nav,.modal-backdrop'))return
    if(nestedScroller(e.target,e.deltaY))return
    e.preventDefault()
    let dy=e.deltaY
    if(e.deltaMode===1)dy*=36;else if(e.deltaMode===2)dy*=innerHeight
    if(!this.busy){this.cur=this.tgt=scrollY}
    this.measure()
    this.tgt=clamp(this.tgt+dy,0,this.max);this.busy=true
    if(this.auto&&!this.raf){this.last=performance.now();this.raf=requestAnimationFrame(this.tick)}
  }

  /** 每帧推进一步（在读 scrollY 之前调用）。 */
  update(dt:number){
    if(!this.busy)return
    const d=this.tgt-this.cur
    if(Math.abs(d)<0.3){this.cur=this.tgt;this.busy=false}
    else this.cur+=d*(1-Math.exp(-dt/this.tau))
    this.expect=this.cur
    window.scrollTo({top:this.cur,left:0,behavior:'instant'})
  }
}

/** 事件目标的祖先里，有没有一个还能朝这个方向滚的可滚动容器。 */
function nestedScroller(start:EventTarget|null,dy:number):boolean{
  for(let el=start instanceof Element?start:null;el&&el!==document.documentElement&&el!==document.body;el=el.parentElement){
    if(!/(auto|scroll)/.test(getComputedStyle(el).overflowY))continue
    if(el.scrollHeight<=el.clientHeight+1)continue
    const atTop=el.scrollTop<=0,atEnd=el.scrollTop+el.clientHeight>=el.scrollHeight-1
    if((dy<0&&!atTop)||(dy>0&&!atEnd))return true
  }
  return false
}
