import {clamp,damp,easeInOut,easeOut,lerp,motion,rng,smooth,tween} from './util'
import type {Theme} from './theme'
import type {Edition} from './data'
import {headerHeight,view as S} from './view'

/* 首屏：三十圈年轮。每一圈是一届奥运，每一点是一个代表团，金色 = 这一届带走了奖牌。
   右上是插画板，年轮用它下面剩下的空间；窄屏时自上而下排标题、插画板、年轮。 */

interface Dot{a:number;j:number}
interface Ring{e:Edition;grey:Dot[];gold:Dot[];w:number}
export interface HeroEls{
  stage:HTMLElement;cv:HTMLCanvasElement;ro:HTMLElement;copy:HTMLElement;top:HTMLElement;cue:HTMLElement
  plate:HTMLElement;tag:HTMLElement;stats:HTMLElement
  yr:HTMLElement;ct:HTMLElement;n:HTMLElement;w:HTMLElement
}

const R0=0.36   // 内圈半径占外圈的比例
const DOT=1.3   // 点的整体放大系数
const TAU=Math.PI*2

export class Hero{
  /** 英雄区之后的滚动位置（px）；超过它就不再绘制。 */
  end=1
  private ctx:CanvasRenderingContext2D
  private W=0;private H=0;private dpr=1
  private rings:Ring[]
  private cx=0;private cy=0;private r0=0;private r1=0;private dr=0;private dotR=2
  private t0=0;private hover=-1;private focus=-1;private fw:number[]
  private tx=0;private ty=0;private px=0;private py=0
  private timer=0
  private off:(()=>void)[]=[]

  constructor(private el:HeroEls,private eds:Edition[],private theme:Theme){
    this.ctx=el.cv.getContext('2d')!
    const N=eds.length
    this.rings=eds.map((e,i)=>{
      const rnd=rng(9000+i*131),idx=Array.from({length:e.nocs},(_,k)=>k)
      for(let k=idx.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[idx[k],idx[j]]=[idx[j],idx[k]]}
      const gold=new Uint8Array(e.nocs);for(let k=0;k<e.winners;k++)gold[idx[k]]=1
      const a0=rnd()*TAU,grey:Dot[]=[],g:Dot[]=[]
      for(let k=0;k<e.nocs;k++){
        const d={a:a0+(k/e.nocs)*TAU+(rnd()-0.5)*0.3*(TAU/e.nocs),j:rnd()-0.5}
        ;(gold[k]?g:grey).push(d)
      }
      return {e,grey,gold:g,w:(i%2?1:-1)*(0.03+0.07*(1-i/(N-1)))}
    })
    this.fw=new Array(N).fill(0)
  }

  init(){
    const {stage}=this.el,N=this.eds.length
    this.t0=motion.still?-1e9:performance.now()+350
    const move=(e:PointerEvent)=>this.pointer(e)
    const leave=()=>{this.hover=-1;this.tx=0;this.ty=0}
    stage.addEventListener('pointermove',move);stage.addEventListener('pointerdown',move);stage.addEventListener('pointerleave',leave)
    this.off.push(()=>{stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerdown',move);stage.removeEventListener('pointerleave',leave)})
    this.el.n.textContent='0';this.el.w.textContent='0'
    this.setFocus(N-1,true)
    this.timer=window.setTimeout(()=>this.countRead(),motion.still?0:1800)
  }

  /** 进入矮屏的静态版本时，清掉滚动离场动画写在元素上的行内样式。 */
  reset(){
    const {cv,copy,top,cue,ro,plate,tag,stats}=this.el
    for(const e of [cv,copy,top,cue,ro,plate,tag,stats]){e.style.opacity='';e.style.transform=''}
  }

  destroy(){
    clearTimeout(this.timer)
    this.off.forEach(f=>f())
    this.off=[]
  }

  private countRead(){
    const e=this.eds[this.focus]
    tween(this.el.n,e.nocs,900);tween(this.el.w,e.winners,1100)
  }

  /** 量出画布与年轮的几何；尺寸、字体或布局变化后调用。 */
  resize(){
    const {stage,cv,ro,copy}=this.el,r=stage.getBoundingClientRect(),N=this.eds.length
    this.W=r.width;this.H=r.height;this.dpr=Math.min(2,window.devicePixelRatio||1)
    cv.width=Math.round(this.W*this.dpr);cv.height=Math.round(this.H*this.dpr)
    const hdr=headerHeight(stage),gut=Math.min(104,Math.max(20,S.vw*0.054)),sty=stage.style
    if(S.narrow){
      const pw=this.W-2*gut,top=copy.offsetTop+copy.offsetHeight+12,bottom=top+pw/3
      sty.setProperty('--pw',pw+'px');sty.setProperty('--plate-top',top+'px')
      this.r1=Math.max(60,Math.min(this.W*0.34,(this.H-bottom-14-104)/2))   // 104 = 圈下方留给读数的高度
      this.cx=this.W/2;this.cy=bottom+14+this.r1;this.r0=this.r1*0.3
    }else{
      const pw=clamp(this.W*0.52,420,760),top=hdr+28,bottom=top+pw/3
      sty.setProperty('--pw',pw+'px');sty.setProperty('--plate-top',top+'px')
      this.r1=Math.min((this.H-bottom-14-34)/2,pw/2)
      this.cx=this.W-gut-pw/2;this.cy=bottom+14+this.r1;this.r0=this.r1*R0
    }
    this.dr=(this.r1-this.r0)/(N-1)
    this.dotR=clamp(this.r1/190,1.05,2.5)
    const st=ro.style
    ro.classList.toggle('is-below',S.narrow)
    if(S.narrow){
      st.setProperty('--rx',this.cx+'px');st.setProperty('--ry',this.cy+this.r1+26+'px')
      st.setProperty('--rw',Math.min(320,this.W-40)+'px');st.setProperty('--ryr','34px')
    }else{
      st.setProperty('--rx',this.cx+'px');st.setProperty('--ry',this.cy+'px')
      st.setProperty('--rw',this.r0*1.7+'px');st.setProperty('--ryr',Math.min(76,this.r0*0.6)+'px')
    }
    cv.style.transformOrigin=`${this.cx}px ${this.cy}px`
    this.end=stage.parentElement!.offsetHeight
  }

  private pointer(e:PointerEvent){
    const r=this.el.stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
    this.tx=(x/this.W-0.5)*2;this.ty=(y/this.H-0.5)*2
    const d=Math.hypot(x-this.cx,y-this.cy)
    if(d>=this.r0-this.dr*0.6&&d<=this.r1+this.dr*0.8){
      this.hover=clamp(Math.round((d-this.r0)/this.dr),0,this.eds.length-1)
      this.setFocus(this.hover)
    }else{this.hover=-1;this.setFocus(this.eds.length-1)}
  }

  private setFocus(i:number,silent=false){
    if(i===this.focus)return
    this.focus=i
    const e=this.eds[i]
    this.el.yr.textContent=String(e.year);this.el.ct.textContent=e.city
    if(!silent){tween(this.el.n,e.nocs,500);tween(this.el.w,e.winners,500)}
  }

  frame(now:number,dt:number){
    const h=clamp(S.y/(S.vh*0.7))
    if(S.y>this.end+40)return
    const ctx=this.ctx,N=this.rings.length,t=(now-this.t0)/1000,L=this.theme.live
    if(!L.bg)return
    ctx.setTransform(this.dpr,0,0,this.dpr,0,0)
    ctx.clearRect(0,0,this.W,this.H)
    this.px=damp(this.px,this.tx,0.3,dt);this.py=damp(this.py,this.ty,0.3,dt)
    const f=this.hover>=0?this.hover:N-1
    for(let i=0;i<N;i++)this.fw[i]=damp(this.fw[i],i===f?1:0,0.12,dt)
    for(let i=0;i<N;i++){
      const ring=this.rings[i],e=motion.still?1:easeOut(clamp((now-this.t0-i*55)/1500))
      if(e<=0.001)continue
      const fw=this.fw[i],rr=(this.r0+i*this.dr)*(0.55+0.45*e),depth=0.25+0.75*(i/(N-1))
      const ox=this.cx+this.px*9*depth,oy=this.cy+this.py*9*depth
      ctx.beginPath();ctx.arc(ox,oy,rr,0,TAU);ctx.lineWidth=1;ctx.strokeStyle=this.theme.rgba('line',0.55*e);ctx.stroke()
      if(fw>0.03){ctx.beginPath();ctx.arc(ox,oy,rr,0,TAU);ctx.lineWidth=1.2;ctx.strokeStyle=this.theme.rgba('fg',0.5*fw*e);ctx.stroke()}
      const ang=(motion.still?0:t*ring.w)+(1-e)*1.4*(ring.w>0?1:-1)
      const s=this.dotR*(0.85+0.3*(i/(N-1)))*(1+0.32*fw)*DOT,fm=0.55*fw
      // 未获奖的代表团
      ctx.fillStyle=`rgba(${Math.round(lerp(L.rec[0],L.fg[0],fm))},${Math.round(lerp(L.rec[1],L.fg[1],fm))},${Math.round(lerp(L.rec[2],L.fg[2],fm))},${(0.9*e).toFixed(3)})`
      ctx.beginPath()
      for(const d of ring.grey){const a=d.a+ang,rad=rr+d.j*1.6,x=ox+rad*Math.cos(a),y=oy+rad*Math.sin(a);ctx.moveTo(x+s,y);ctx.arc(x,y,s,0,TAU)}
      ctx.fill()
      // 带走奖牌的代表团：金色
      ctx.fillStyle=this.theme.rgba('gold',e);ctx.beginPath()
      for(const d of ring.gold){const a=d.a+ang,rad=rr+d.j*1.6,x=ox+rad*Math.cos(a),y=oy+rad*Math.sin(a);ctx.moveTo(x+s*1.1,y);ctx.arc(x,y,s*1.1,0,TAU)}
      ctx.fill()
    }
    // 滚动离场：年轮放大淡出，文字上浮
    const {cv,copy,top,cue,ro,plate,tag,stats}=this.el,k=easeInOut(h),co=1-smooth(0.05,0.55,h)
    cv.style.transform=`scale(${(1+0.9*k).toFixed(3)})`
    cv.style.opacity=(1-0.94*smooth(0.3,1,h)).toFixed(3)
    copy.style.opacity=co.toFixed(3);copy.style.transform=`translate3d(0,${(-k*80).toFixed(1)}px,0)`
    top.style.opacity=co.toFixed(3);cue.style.opacity=(1-smooth(0,0.15,h)).toFixed(3)
    ro.style.opacity=(1-smooth(0.02,0.4,h)).toFixed(3)
    plate.style.opacity=(1-smooth(0,0.5,h)).toFixed(3);plate.style.transform=`translate3d(0,${(-k*60).toFixed(1)}px,0)`
    tag.style.opacity=co.toFixed(3)
    stats.style.opacity=co.toFixed(3);stats.style.transform=`translate3d(0,${(-k*40).toFixed(1)}px,0)`
  }
}
