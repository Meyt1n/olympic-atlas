import {damp} from './util'

/** 年份里程表：每位数字是一条 0–9 的竖带，目标值变了就按阻尼滚过去（进位时个位先转、十位随后）。
 *  样式沿用百年追逐里的 .hm-dg / .hm-strip；字号由宿主元素的 font-size 决定。 */
export class YearRoll{
  private d:{strip:HTMLElement;v:number}[]=[]
  constructor(host:HTMLElement,n=4){
    host.replaceChildren()
    for(let k=n-1;k>=0;k--){
      const dg=document.createElement('span');dg.className='hm-dg'
      const strip=document.createElement('span');strip.className='hm-strip'
      strip.innerHTML=Array.from({length:11},(_,i)=>`<i>${i%10}</i>`).join('')
      dg.appendChild(strip);host.appendChild(dg)
      this.d[k]={strip,v:NaN}
    }
  }
  set(year:number,dt:number,tau=0.16){
    this.d.forEach((x,k)=>{
      const tv=Math.floor(year/Math.pow(10,k))
      if(Number.isNaN(x.v))x.v=tv
      x.v=damp(x.v,tv,tau,dt)
      x.strip.style.transform=`translate3d(0,${(-(((x.v%10)+10)%10)).toFixed(4)}em,0)`
    })
  }
}
