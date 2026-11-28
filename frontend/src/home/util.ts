/** 首页动画共用的小工具：数学、伪随机、数字滚动、「减少动效」开关。 */

export type RGB=[number,number,number]

export const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
/** smoothstep：x 在 [a,b] 间由 0 平滑升到 1。 */
export const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const easeOut=(t:number)=>t>=1?1:1-Math.pow(2,-10*t)
export const easeInOut=(t:number)=>t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2
export const fmt=(n:number)=>Number(n).toLocaleString('en-US')
export const mixRGB=(a:RGB,b:RGB,t:number)=>`rgb(${Math.round(lerp(a[0],b[0],t))},${Math.round(lerp(a[1],b[1],t))},${Math.round(lerp(a[2],b[2],t))})`

/** 可复现的伪随机（mulberry32）：年轮里每个点的位置由它决定，刷新后不变。 */
export function rng(seed:number){
  let a=seed>>>0
  return ()=>{
    a=(a+0x6D2B79F5)|0
    let t=Math.imul(a^(a>>>15),1|a)
    t=(t+Math.imul(t^(t>>>7),61|t))^t
    return((t^(t>>>14))>>>0)/4294967296
  }
}

/** 减少动效：系统设置，或地址带 ?static（截图与录屏用）。开启后入场、阻尼、自转都直接到位。
 *  地址参数在模块加载时就读下来，免得稍后被应用改写地址栏。 */
const staticFlag=/[?&]static\b/.test(location.search)

/** 首屏样例开关（开发期对比用，定稿后删除）：?hero=horizon（默认，地球仪在地平线）| orbit（地球仪在年轮中心）| band（原首屏画抠图，通栏）。 */
export type HeroVariant='horizon'|'orbit'|'band'
const heroParam=new URLSearchParams(location.search).get('hero')
export const heroVariant:HeroVariant=heroParam==='orbit'||heroParam==='band'?heroParam:'horizon'
export const motion={still:false}
export function readMotion(){motion.still=staticFlag||matchMedia('(prefers-reduced-motion: reduce)').matches}

/** 指数阻尼：滚动驱动的画面以 τ 为时间常数追赶目标，不过冲。 */
export const damp=(cur:number,tgt:number,tau:number,dt:number)=>motion.still||tau<=0?tgt:cur+(tgt-cur)*(1-Math.exp(-dt/tau))

const counters=new WeakMap<HTMLElement,number>()
/** 数字从当前显示值滚动到目标值。 */
export function tween(el:HTMLElement,to:number,dur=700){
  const from=Number(String(el.textContent).replace(/,/g,''))||0
  cancelAnimationFrame(counters.get(el)??0)
  if(motion.still||dur<=0){el.textContent=fmt(to);return}
  const t0=performance.now()
  const step=(now:number)=>{
    const k=easeOut(clamp((now-t0)/dur))
    el.textContent=fmt(Math.round(lerp(from,to,k)))
    if(k<1)counters.set(el,requestAnimationFrame(step))
  }
  counters.set(el,requestAnimationFrame(step))
}
