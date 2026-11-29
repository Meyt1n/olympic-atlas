import {clamp,damp,easeInOut,lerp,mixRGB,smooth} from './util'
import type {Theme} from './theme'
import type {BridgeData,BridgeTeam} from './data'
import {view as S} from './view'

/* 夜场：同一个荷兰，两个名次。
   滚动进度 p（0→1）驱动五个节拍：开场 → 两种数法 → 67 对 15 → 拆开看（点汇入奖牌）→ 小结。
   左侧文字块按 data-a="起,止" 的区间淡入淡出；右侧 SVG 先是名次对照斜线（荷兰那条垫一层光迹），再是荷兰金牌的拆解：
   记录点汇入发光的金色圆盘，汇满的一刻光晕涨一下再落回——与首屏的粒子年轮是同一种发光语言，页面里没有栅格插画。 */

const NS='http://www.w3.org/2000/svg'
const TAU=0.14                                    // 滚动驱动画面的阻尼时间常数（秒）
const LW=1.4,LWF=3.2                              // 斜线粗细：普通 / 聚焦

function svgEl<K extends keyof SVGElementTagNameMap>(tag:K,attrs:Record<string,string|number>,parent?:Element){
  const n=document.createElementNS(NS,tag)
  for(const k in attrs)n.setAttribute(k,String(attrs[k]))
  if(parent)parent.appendChild(n)
  return n
}

interface SlopeItem{
  t:BridgeTeam;ned:boolean;path:SVGPathElement;glow:SVGPathElement|null;cl:SVGCircleElement;cr:SVGCircleElement
  txtL:SVGTextElement;txtR:SVGTextElement;fl:SVGTextElement|null;fr:SVGTextElement|null;spans:SVGTSpanElement[]
}
interface Disc{cx:number;cy:number;ring:SVGCircleElement;halo:SVGCircleElement;medal:SVGGElement;n:number;v:number}
interface DotItem{x0:number;y0:number;dot:SVGCircleElement;k:number;bulge:number}
interface LedgerRow{n:number;t0:number;c2:SVGTSpanElement;discs:Disc[];dots:DotItem[];tags:SVGTextElement[]}
export interface BridgeEls{sec:HTMLElement;svg:SVGSVGElement;nRec:HTMLElement;nMed:HTMLElement}

export class Bridge{
  top=0;range=1
  private blocks:{el:HTMLElement;a:number;b:number}[]
  private data:BridgeData|null=null
  private ned:BridgeTeam|null=null
  private pv=0;private last='';private W=0;private H=0
  private sl:{items:SlopeItem[]}|null=null
  private lg:{rows:LedgerRow[];dotR:number;discR:number;hrN:SVGTSpanElement}|null=null
  private gS!:SVGGElement;private gL!:SVGGElement

  constructor(private el:BridgeEls,private theme:Theme){
    this.blocks=Array.from(el.sec.querySelectorAll<HTMLElement>('.hm-blk')).map(b=>{
      const [a,z]=(b.dataset.a??'0,1').split(',').map(Number)
      return {el:b,a,b:z}
    })
  }

  setData(data:BridgeData){
    this.data=data
    this.ned=data.teams.find(t=>t.noc===data.focus)??null
    this.build()
  }

  /** 按容器当前尺寸重画 SVG；尺寸或字体变化后调用。 */
  build(){
    if(!this.data)return
    const box=this.el.svg.parentElement!,W=Math.round(box.clientWidth),H=Math.round(box.clientHeight)
    if(!W||!H)return
    this.W=W;this.H=H
    const narrow=W<480
    this.el.svg.setAttribute('viewBox',`0 0 ${W} ${H}`);this.el.svg.replaceChildren()
    this.buildSlope(this.data,W,H,narrow);this.buildLedger(this.data,W,H,narrow)
    this.last=''
  }

  private buildSlope(data:BridgeData,W:number,H:number,narrow:boolean){
    const g=(this.gS=svgEl('g',{},this.el.svg))
    const T=data.teams.slice().sort((a,b)=>a.recRank-b.recRank)
    const labelW=narrow?92:132,gap=narrow?10:16,rkW=narrow?14:20
    const axL=rkW+labelW+gap,axR=W-rkW-labelW-gap,top=narrow?70:88,bot=H-30
    const MR=Math.max(10,...T.map(t=>Math.max(t.recRank,t.medRank)))
    const Y=(r:number)=>top+((r-1)*(bot-top))/(MR-1)
    const head=(x:number,anchor:string,t:string)=>{svgEl('text',{x,y:top-30,'text-anchor':anchor,class:'hm-sl-head'},g).textContent=t}
    head(axL,'end','按记录条数')
    head(axR,'start','按奖牌枚数')
    ;[axL,axR].forEach(x=>svgEl('line',{x1:x,x2:x,y1:Y(1)-14,y2:Y(MR)+14,stroke:'var(--line)','stroke-width':1},g))
    new Set(T.map(t=>t.recRank)).forEach(r=>{svgEl('text',{x:0,y:Y(r)+4,class:'hm-sl-rk'},g).textContent=String(r)})
    new Set(T.map(t=>t.medRank)).forEach(r=>{svgEl('text',{x:W,y:Y(r)+4,'text-anchor':'end',class:'hm-sl-rk'},g).textContent=String(r)})
    const tie:Record<number,number>={},seen:Record<number,number>={}
    T.forEach(t=>{tie[t.medRank]=(tie[t.medRank]||0)+1})
    // 荷兰最后画，叠在其他线之上
    const order=T.filter(t=>t.noc!==data.focus).concat(T.filter(t=>t.noc===data.focus))
    const items:SlopeItem[]=order.map(t=>{
      const ned=t.noc===data.focus,yl=Y(t.recRank);let yr=Y(t.medRank)
      if(tie[t.medRank]>1)yr+=(seen[t.medRank]=(seen[t.medRank]||0)+1)===1?-9:9
      const dd=`M${axL} ${yl}L${axR} ${yr}`
      // 荷兰那条线下面垫一条更宽、更淡的同形线，当光晕
      const glow=ned?svgEl('path',{d:dd,pathLength:1,fill:'none','stroke-linecap':'round','stroke-width':16},g):null
      if(glow){glow.style.strokeDasharray='1';glow.style.strokeDashoffset='1';glow.style.opacity='0'}
      const path=svgEl('path',{d:dd,pathLength:1,fill:'none','stroke-linecap':'round'},g)
      path.style.strokeDasharray='1';path.style.strokeDashoffset='1'
      const cl=svgEl('circle',{cx:axL,cy:yl,r:ned?5:3.2},g),cr=svgEl('circle',{cx:axR,cy:yr,r:ned?5:3.2},g)
      const txtL=svgEl('text',{x:axL-gap,y:yl+4.5,'text-anchor':'end'},g)
      const nL=svgEl('tspan',{class:'hm-sl-name'},txtL);nL.textContent=t.name
      const vL=svgEl('tspan',{class:'hm-sl-val',dx:8},txtL);vL.textContent=String(t.rec)
      const txtR=svgEl('text',{x:axR+gap,y:yr+4.5},g)
      const vR=svgEl('tspan',{class:'hm-sl-val'},txtR);vR.textContent=String(t.med)
      const nR=svgEl('tspan',{class:'hm-sl-name',dx:8},txtR);nR.textContent=t.name
      let fl:SVGTextElement|null=null,fr:SVGTextElement|null=null
      if(ned){
        fl=svgEl('text',{x:axL-gap,y:yl+20,'text-anchor':'end',class:'hm-sl-focus-val'},g);fl.textContent=`第 ${t.recRank} 名`
        fr=svgEl('text',{x:axR+gap,y:yr+20,class:'hm-sl-focus-val'},g);fr.textContent=`第 ${t.medRank} 名`
      }
      return {t,ned,path,glow,cl,cr,txtL,txtR,fl,fr,spans:[nL,vL,vR,nR]}
    })
    this.sl={items}
  }

  private buildLedger(data:BridgeData,W:number,H:number,narrow:boolean){
    const g=(this.gL=svgEl('g',{},this.el.svg)),sp=data.sports,split=data.hockey,cols=narrow?8:12
    const nameW=narrow?68:86,discR=narrow?10:19,discGap=8,flow=narrow?20:60,maxM=Math.max(...sp.map(s=>s.medals))
    const top=narrow?70:92,rowGap=narrow?12:22,nRows=sp.reduce((a,s)=>a+Math.ceil(s.records/cols),0)
    let pitch=Math.floor((W-nameW-6-flow-maxM*(2*discR+discGap))/cols)
    pitch=clamp(Math.min(pitch,Math.floor((H-top-30-(sp.length-1)*rowGap)/nRows)),11,34)
    const dotR=pitch*0.3,dotL=nameW+6,dotRight=dotL+cols*pitch,discL=dotRight+flow
    const gG=svgEl('g',{},g),gD=svgEl('g',{},g),gP=svgEl('g',{},g)
    // 发光的金色圆盘：高光偏左上的径向渐变 + 一圈外晕
    const defs=svgEl('defs',{},g)
    const gold=svgEl('radialGradient',{id:'hm-gold',cx:'35%',cy:'30%',r:'80%'},defs)
    for(const [o,c] of [['0','#FFF1C4'],['0.45','#EBBE55'],['1','#9C6F14']])svgEl('stop',{offset:o,'stop-color':c},gold)
    const halo=svgEl('radialGradient',{id:'hm-halo'},defs)
    for(const [o,a] of [['0','0.55'],['0.55','0.16'],['1','0']])svgEl('stop',{offset:o,'stop-color':'#EBBE55','stop-opacity':a},halo)
    svgEl('text',{x:dotL,y:top-36,class:'hm-sl-head'},g).textContent=`参赛记录 ${this.ned?.rec??0} 条`
    const hr=svgEl('text',{x:discL,y:top-36,class:'hm-sl-head'},g)
    const hrN=svgEl('tspan',{class:'hm-lg-gold'},hr);hrN.textContent='0'
    svgEl('tspan',{},hr).textContent=' 枚奖牌'
    const t0s=[0,0.1,0.18,0.25,0.31,0.36,0.4]
    let y=top;const rows:LedgerRow[]=[]
    sp.forEach((s,si)=>{
      const nr=Math.ceil(s.records/cols),h=nr*pitch,cy=y+h/2
      let c2:SVGTSpanElement
      if(narrow){ // 窄屏：名称与条数同一行，不再展示「→ 枚」
        const nm=svgEl('text',{x:0,y:cy+4.5,class:'hm-lg-name'},g);nm.textContent=s.name
        svgEl('tspan',{class:'hm-lg-num',dx:5},nm).textContent=String(s.records)
        c2=svgEl('tspan',{},nm);c2.style.display='none'
      }else{
        const nm=svgEl('text',{x:0,y:cy-2,class:'hm-lg-name'},g);nm.textContent=s.name
        const cnt=svgEl('text',{x:0,y:cy+15,class:'hm-lg-num'},g)
        svgEl('tspan',{},cnt).textContent=String(s.records)
        c2=svgEl('tspan',{class:'hm-lg-num-acc'},cnt);c2.textContent=' → '+s.medals;c2.style.opacity='0'
      }
      const discs:Disc[]=[],dots:DotItem[]=[],tags:SVGTextElement[]=[]
      for(let k=0;k<s.medals;k++){
        const cx=discL+k*(2*discR+discGap)+discR
        if(s.sport==='Hockey'&&!narrow){
          const tg=svgEl('text',{x:cx,y:cy+discR+17,'text-anchor':'middle',class:'hm-lg-num'},g)
          tg.textContent=k===0?'男 '+split.men:'女 '+split.women;tg.style.opacity='0';tags.push(tg)
        }
        const ring=svgEl('circle',{cx,cy,r:discR,fill:'none','stroke-width':1.5},gD);ring.style.stroke='var(--gold)';ring.style.opacity='0.5'
        // 汇满之前只有一圈空位；汇进记录点时，圆盘由小变大、由淡变实，外晕跟着亮起
        const haloC=svgEl('circle',{cx,cy,r:discR*2.4,fill:'url(#hm-halo)'},gD);haloC.style.opacity='0'
        const medal=svgEl('g',{},gD);medal.style.opacity='0'
        svgEl('circle',{cx,cy,r:discR,fill:'url(#hm-gold)'},medal)
        svgEl('circle',{cx,cy,r:discR*0.74,fill:'none',stroke:'#FFF4D6','stroke-opacity':0.5,'stroke-width':1},medal)
        svgEl('ellipse',{cx:cx-discR*0.28,cy:cy-discR*0.36,rx:discR*0.34,ry:discR*0.18,fill:'#FFFFFF','fill-opacity':0.34,transform:`rotate(-28 ${cx-discR*0.28} ${cy-discR*0.36})`},medal)
        discs.push({cx,cy,ring,halo:haloC,medal,n:0,v:0})
      }
      for(let j=0;j<s.records;j++){
        const x0=dotL+(j%cols)*pitch+pitch/2,y0=y+Math.floor(j/cols)*pitch+pitch/2
        const gh=svgEl('circle',{cx:x0,cy:y0,r:dotR,fill:'none','stroke-width':1},gG);gh.style.stroke='var(--line)'
        const dot=svgEl('circle',{cx:x0,cy:y0,r:dotR},gP)
        const k=s.sport==='Hockey'?(j<split.men?0:1):Math.floor((j*s.medals)/s.records)
        discs[k].n++
        dots.push({x0,y0,dot,k,bulge:((j*37)%7-3)*5})
      }
      rows.push({n:s.records,t0:t0s[si]??t0s[t0s.length-1],c2,discs,dots,tags})
      y+=h+rowGap
    })
    this.lg={rows,dotR,discR,hrN}
  }

  frame(dt:number){
    const t=clamp((S.y-this.top)/this.range)
    this.pv=damp(this.pv,t,TAU,dt)
    const p=this.pv,key=p.toFixed(4)+'|'+this.theme.tone.toFixed(2)+'|'+this.W
    if(key===this.last||!this.sl||!this.ned)return
    this.last=key
    const L=this.theme.live,exit=1-smooth(0.935,0.965,p)
    for(const b of this.blocks){
      const inn=smooth(b.a,b.a+0.035,p),out=smooth(b.b-0.035,b.b,p),o=inn*(1-out)*exit
      b.el.style.opacity=o.toFixed(3);b.el.style.visibility=o<0.004?'hidden':'visible'
      b.el.style.transform=`translate3d(0,${((1-inn)*28-out*28).toFixed(1)}px,0)`
    }
    this.el.nRec.textContent=String(Math.round(this.ned.rec*smooth(0.36,0.43,p)))
    this.el.nMed.textContent=String(Math.round(this.ned.med*smooth(0.39,0.47,p)))
    // 名次对照
    const sA=smooth(0.03,0.09,p)*(1-smooth(0.53,0.6,p))*exit,fo=smooth(0.35,0.42,p),lA=smooth(0.55,0.62,p)*exit
    this.gS.style.opacity=sA.toFixed(3);this.gL.style.opacity=lA.toFixed(3)
    if(sA>0.003){
      this.sl.items.forEach((it,k)=>{
        const d=easeInOut(clamp((p-(0.09+k*0.012))/0.08)),dim=it.ned?1:lerp(1,this.theme.tone<0.5?0.24:0.14,fo)   // 纸色里淡到 14% 几乎看不见，留 24%
        const col=it.ned?mixRGB(L.rec,L.acc,fo):`rgb(${L.rec})`
        it.path.style.strokeDashoffset=(1-d).toFixed(4)
        if(it.glow){it.glow.style.strokeDashoffset=(1-d).toFixed(4);it.glow.style.stroke=col;it.glow.style.opacity=((0.1+0.16*fo)*d).toFixed(3)}
        it.path.style.stroke=col;it.path.setAttribute('stroke-width',String(it.ned?lerp(LW,LWF,fo):LW))
        it.path.style.opacity=dim.toFixed(3)
        it.cl.style.fill=it.cr.style.fill=col
        it.cl.style.opacity=it.cr.style.opacity=(dim*smooth(0.09+k*0.012,0.11+k*0.012,p)).toFixed(3)
        const lo=(dim*smooth(0.12+k*0.012,0.16+k*0.012,p)).toFixed(3)
        it.txtL.style.opacity=it.txtR.style.opacity=lo
        if(it.ned&&it.fl&&it.fr){
          it.fl.style.opacity=it.fr.style.opacity=fo.toFixed(3)
          const names=mixRGB(L.fg,L.accink,fo),vals=mixRGB(L.mute,L.accink,fo)
          it.spans.forEach((s,n)=>{s.style.fill=n===0||n===3?names:vals;s.style.fontWeight=fo>0.5?'700':''})
        }
      })
    }
    // 拆解：记录点汇入奖牌
    if(lA>0.003&&this.lg){
      const q=clamp((p-0.62)/0.19),lg=this.lg;let medalsNow=0
      for(const row of lg.rows){
        for(const d of row.discs)d.v=0
        let lastU=0
        row.dots.forEach((dd,j)=>{
          const u=clamp((q-row.t0-(j/row.n)*0.27)/0.33),e=easeInOut(u),disc=row.discs[dd.k]
          if(j===row.n-1)lastU=u
          const x=lerp(dd.x0,disc.cx,e),y=lerp(dd.y0,disc.cy,e)-Math.sin(Math.PI*e)*dd.bulge
          dd.dot.setAttribute('cx',x.toFixed(1));dd.dot.setAttribute('cy',y.toFixed(1))
          dd.dot.setAttribute('r',(lg.dotR*(1-0.55*e)).toFixed(2))
          dd.dot.style.fill=mixRGB(L.rec,L.gold,smooth(0.15,0.85,e))
          dd.dot.style.opacity=(1-smooth(0.82,1,e)).toFixed(3)
          disc.v+=smooth(0.75,1,e)
        })
        for(const d of row.discs){
          const f=d.n?d.v/d.n:0;medalsNow+=f
          // 金色圆盘：随汇入的记录数由小变大、由淡变实；汇满的一刻外晕涨一下再落回
          d.medal.setAttribute('transform',`translate(${d.cx} ${d.cy}) scale(${(0.4+0.6*Math.sqrt(f)).toFixed(3)}) translate(${-d.cx} ${-d.cy})`)
          d.medal.style.opacity=smooth(0.02,0.4,f).toFixed(3);d.ring.style.opacity=(0.5*(1-f)).toFixed(3)
          const pulse=1+0.45*Math.sin(Math.PI*clamp((lastU-0.82)/0.18))
          d.halo.setAttribute('transform',`translate(${d.cx} ${d.cy}) scale(${(pulse*(0.6+0.4*f)).toFixed(3)}) translate(${-d.cx} ${-d.cy})`)
          d.halo.style.opacity=(smooth(0.45,1,f)*0.95).toFixed(3)
        }
        row.c2.style.opacity=smooth(0.9,1,lastU).toFixed(3)
        for(const tg of row.tags)tg.style.opacity=smooth(0.85,1,lastU).toFixed(3)
      }
      lg.hrN.textContent=String(Math.round(medalsNow))
    }
  }
}
