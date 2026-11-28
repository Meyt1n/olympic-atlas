import {clamp,damp,lerp,smooth} from './util'
import type {Boycott,Edition,RaceData} from './data'
import {view as S} from './view'

/* 百年追逐：每一届，榜单重排一次。
   滚动进度映射到「届次」（可带小数），相邻两届的奖牌数线性插值，行的纵向位置按名次用指数阻尼追赶；
   停止滚动 260ms 后吸附到最近的真实届次，保证静止时显示的永远是一届真实的奥运。 */

interface Row{
  noc:string;i:number;el:HTMLElement;bar:HTMLElement;val:HTMLElement
  y:number;v:number;rank:number;txt:string;lead:boolean
}
export interface RaceEls{
  sec:HTMLElement;rw:HTMLElement;chart:HTMLElement;ryear:HTMLElement;scrub:HTMLElement;note:HTMLElement
  noteK:HTMLElement;noteB:HTMLElement;noteS:HTMLElement;capK:HTMLElement;capCity:HTMLElement;capNocs:HTMLElement
}

const BAR=0.3          // 条高占行高的比例
const SHOWN=10         // 同时显示的行数

export class Race{
  top=0;range=1
  private data:RaceData|null=null
  private byYear:Map<number,Edition>
  private rows:Row[]=[];private ticks:HTMLButtonElement[]=[]
  private digits:{strip:HTMLElement;v:number}[]=[]
  private N=0;private idx=0;private tIdx=0;private axis=40;private rowh=52;private namew=124;private barmax=600
  private primed=false;private curI=-1;private noteKey='';private ro:ResizeObserver

  constructor(private el:RaceEls,eds:Edition[],private boycotts:Record<number,Boycott>,private scrollTo:(y:number)=>void){
    this.byYear=new Map(eds.map(e=>[e.year,e]))
    // 题注、字体或视口变化会改变榜单可用的高度；容器尺寸一变就重算行高
    this.ro=new ResizeObserver(()=>this.layout())
    this.ro.observe(el.rw)
  }

  destroy(){this.ro.disconnect()}

  setData(data:RaceData){
    this.data=data;this.N=data.years.length
    this.el.chart.replaceChildren();this.el.ryear.replaceChildren();this.el.scrub.replaceChildren()
    this.rows=data.teams.map((t,i)=>{
      const el=document.createElement('div');el.className='hm-rrow'
      const name=document.createElement('div');name.className='hm-rn';name.textContent=t.name
      const bar=document.createElement('div');bar.className='hm-rbar'
      const val=document.createElement('div');val.className='hm-rval'
      el.append(name,bar,val);this.el.chart.appendChild(el)
      return {noc:t.noc,i,el,bar,val,y:11.5,v:0,rank:i,txt:'',lead:false}
    })
    // 年份里程表：四位数字，每位是一条 0–9 的竖带
    this.digits=[]
    for(let k=3;k>=0;k--){
      const dg=document.createElement('span');dg.className='hm-dg'
      const strip=document.createElement('span');strip.className='hm-strip'
      strip.innerHTML=Array.from({length:11},(_,n)=>`<i>${n%10}</i>`).join('')
      dg.appendChild(strip);this.el.ryear.appendChild(dg)
      this.digits[k]={strip,v:NaN}
    }
    // 刻度：每一届一格，点击跳到该届
    this.ticks=data.years.map((y,i)=>{
      const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',y+' 年')
      if(i%6===0||i===this.N-1){const s=document.createElement('span');s.textContent=String(y);b.appendChild(s)}
      b.addEventListener('click',()=>this.scrollTo(this.top+(0.035+(i/(this.N-1))*0.93)*this.range))
      this.el.scrub.appendChild(b)
      return b
    })
    this.idx=this.tIdx=this.N-1;this.primed=false;this.curI=-1
    this.caption(this.N-1)   // 先填好题注：窄屏下它占一块高度，行高要在它就位之后再算
    this.layout()
  }

  /** 当前届次的题注：年份、举办城市、代表团数（窄屏再补缺席数）。 */
  private caption(ni:number){
    const year=this.data!.years[ni],e=this.byYear.get(year),{capK,capCity,capNocs}=this.el
    capK.textContent='当届 · '+year;capCity.textContent=e?.city??'';capNocs.textContent=e?`${e.nocs} 个代表团参赛`:''
    const bo=this.boycotts[year]
    if(bo&&S.narrow){const sp=document.createElement('span');sp.className='acc';sp.textContent=` · ${bo.absent} 个缺席`;capNocs.appendChild(sp)}
  }

  /** 量出行高与条长；尺寸或字体变化后调用。 */
  layout(){
    if(!this.data)return
    const {rw,chart}=this.el,h=rw.clientHeight,W=rw.clientWidth,st=rw.style
    this.rowh=clamp(Math.floor((h-44-(S.narrow?36:0)-24-14)/SHOWN),28,58)
    st.setProperty('--rowh',this.rowh+'px')
    st.setProperty('--barh',Math.max(8,Math.round(this.rowh*BAR))+'px')
    this.namew=chart.querySelector<HTMLElement>('.hm-rn')?.offsetWidth||124
    this.barmax=Math.max(120,W-this.namew-72)
    st.setProperty('--barmax',this.barmax+'px')
  }

  frame(dt:number,now:number){
    const data=this.data
    if(!data)return
    const p=clamp((S.y-this.top)/this.range)
    const f=clamp((p-0.035)/0.93)*(this.N-1)
    this.tIdx=now-S.lastScroll>260?Math.round(f):f
    if(!this.primed){this.primed=true;this.idx=this.tIdx}
    this.idx=damp(this.idx,this.tIdx,0.17,dt)
    const i0=Math.min(this.N-1,Math.floor(this.idx)),i1=Math.min(this.N-1,i0+1),fr=this.idx-i0
    const A=data.frames[i0],B=data.frames[i1]
    let maxV=0
    for(const r of this.rows){r.v=lerp(A[r.i],B[r.i],fr);if(r.v>maxV)maxV=r.v}
    const order=this.rows.slice().sort((a,b)=>b.v-a.v||a.rank-b.rank)
    order.forEach((r,k)=>{r.rank=k})
    this.axis=damp(this.axis,Math.max(24,maxV*1.06),0.22,dt)
    const rh=this.rowh
    for(const r of this.rows){
      r.y=damp(r.y,r.rank<SHOWN?r.rank:11.5,0.16,dt)
      const o=(1-smooth(9.1,9.95,r.y))*smooth(0.3,1.6,r.v),w=clamp(r.v/this.axis,0,1)
      r.el.style.transform=`translate3d(0,${(r.y*rh).toFixed(1)}px,0)`
      r.el.style.opacity=o.toFixed(3)
      r.bar.style.transform=`scaleX(${w.toFixed(4)})`
      r.val.style.transform=`translate3d(${(w*this.barmax).toFixed(1)}px,0,0)`
      const txt=String(Math.round(r.v));if(txt!==r.txt){r.txt=txt;r.val.textContent=txt}
      const lead=r.rank===0&&o>0.5;if(lead!==r.lead){r.lead=lead;r.el.classList.toggle('is-lead',lead)}
    }
    // 年份里程表
    const ni=Math.round(this.idx),year=data.years[ni]
    this.digits.forEach((d,k)=>{
      const tv=Math.floor(year/Math.pow(10,k))
      if(Number.isNaN(d.v))d.v=tv
      d.v=damp(d.v,tv,0.2,dt)
      d.strip.style.transform=`translate3d(0,${(-(((d.v%10)+10)%10)).toFixed(4)}em,0)`
    })
    if(this.curI!==ni){
      this.curI=ni;this.caption(ni)
      this.ticks.forEach((b,i)=>b.classList.toggle('on',i===ni))
    }
    // 1980 / 1984 的缺席标注
    let no=0,nk='',nb='',ns=''
    for(const y of [1980,1984]){
      const i=data.years.indexOf(y),b=this.boycotts[y],e=this.byYear.get(y)
      if(i<0||!b||!e)continue
      const k=1-smooth(0.2,0.5,Math.abs(this.idx-i))
      if(k>no){no=k;nk=`${y} · ${e.city}`;nb=`${b.absent} 个代表团缺席`;ns=`共 ${b.participating} 个参赛。缺席：前后两届都参赛，这一届没来`}
    }
    const {note,noteK,noteB,noteS}=this.el
    if(no>0.002&&this.noteKey!==nk){this.noteKey=nk;noteK.textContent=nk;noteB.textContent=nb;noteS.textContent=ns}
    note.style.opacity=no.toFixed(3);note.style.transform=`translate3d(0,${((1-no)*14).toFixed(1)}px,0)`
  }
}
