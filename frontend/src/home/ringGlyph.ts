/** 年轮的点阵：每一届奥运是一圈，圈上每个点是一个到场的代表团，带走奖牌的归入 gold。
 *  种子固定，刷新后位置不变。首屏的大年轮（hero.ts）与章节页眉的小年轮（EditionRing.vue）共用这一份。 */
import type {ComputedRef,InjectionKey} from 'vue'
import {rng} from './util'
import type {Edition} from './data'

export interface Dot{a:number;j:number}
export interface RingDots{e:Edition;grey:Dot[];gold:Dot[]}

const TAU=Math.PI*2

/** 每一届一圈：先把代表团洗牌，前 winners 个标成金色，再沿圆周均匀散开并加一点角度与径向抖动。 */
export function buildRingDots(eds:Edition[]):RingDots[]{
  return eds.map((e,i)=>{
    const rnd=rng(9000+i*131),idx=Array.from({length:e.nocs},(_,k)=>k)
    for(let k=idx.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[idx[k],idx[j]]=[idx[j],idx[k]]}
    const gold=new Uint8Array(e.nocs);for(let k=0;k<e.winners;k++)gold[idx[k]]=1
    const a0=rnd()*TAU,grey:Dot[]=[],g:Dot[]=[]
    for(let k=0;k<e.nocs;k++){
      const d={a:a0+(k/e.nocs)*TAU+(rnd()-0.5)*0.3*(TAU/e.nocs),j:rnd()-0.5}
      ;(gold[k]?g:grey).push(d)
    }
    return {e,grey,gold:g}
  })
}

/** App 把时间线（每届一条）提供给章节页眉里的小年轮。 */
export const editionsKey:InjectionKey<ComputedRef<Edition[]>>=Symbol('atlas-editions')

/* ───────── 小年轮的几何：viewBox 0 0 100 100，外圈半径 R，中心孔占外圈的 HOLE ───────── */
const R=47,HOLE=0.3

export interface Glyph{grey:string;gold:string;r0:number;dr:number}
const glyphs=new WeakMap<Edition[],Glyph>()

/** 一个点写成一段零长度的线：配上圆头线帽，就是一个圆点。一千多个点合成一条路径，比一千多个节点轻得多。 */
const dots=(list:Dot[],rr:number,spread:number)=>list.map(d=>{
  const rad=rr+d.j*spread
  return `M${(50+rad*Math.cos(d.a)).toFixed(2)} ${(50+rad*Math.sin(d.a)).toFixed(2)}h0`
}).join('')

/** 整盘年轮的灰点与金点路径；按时间线数组缓存，换章节页时不用重算。 */
export function glyphOf(eds:Edition[]):Glyph{
  let g=glyphs.get(eds)
  if(!g){
    const rings=buildRingDots(eds),r0=R*HOLE,dr=(R-r0)/Math.max(1,rings.length-1)
    let grey='',gold=''
    rings.forEach((ring,i)=>{const rr=r0+i*dr;grey+=dots(ring.grey,rr,dr*0.8);gold+=dots(ring.gold,rr,dr*0.8)})
    g={grey,gold,r0,dr};glyphs.set(eds,g)
  }
  return g
}

/** 第 i 圈的半径（用来描出当前届次）。 */
export const ringRadius=(g:Glyph,i:number)=>g.r0+i*g.dr
