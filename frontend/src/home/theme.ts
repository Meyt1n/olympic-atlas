import {lerp,smooth,type RGB} from './util'

/** 参与插值的令牌名；两端色值在 styles/tokens.css 里以 --p0-*（日场）/ --p1-*（夜场）定义。 */
export const TOKENS=['bg','fg','mute','line','acc','accink','rec','gold','goldink','brand'] as const
export type Token=typeof TOKENS[number]
type Palette=Record<Token,RGB>

const hexToRGB=(h:string):RGB=>{h=h.trim();return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)) as RGB}
const relLum=(c:RGB)=>{
  const f=(v:number)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}
  return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2])
}

/** 日场（水彩纸）↔ 夜场（深石板蓝）：按滚动位置在两端色板间插值，把「活色」写回 :root。
 *  页眉、背景晕染（--tone）、图表都只读 --bg / --fg 等令牌，所以会自动跟着变。
 *  底色与细线平滑过渡；正文与次要文字在中点处快速翻转，避免中间灰度下出现「灰字落灰底」。 */
export class Theme{
  p0={} as Palette
  p1={} as Palette
  live={} as Palette
  tone=-1
  private root=document.documentElement

  read(){
    const cs=getComputedStyle(this.root)
    for(const k of TOKENS){this.p0[k]=hexToRGB(cs.getPropertyValue('--p0-'+k));this.p1[k]=hexToRGB(cs.getPropertyValue('--p1-'+k))}
    this.tone=-1
  }

  set(t:number){
    if(Math.abs(t-this.tone)<0.002)return
    this.tone=t
    const st=this.root.style,flip=smooth(0.42,0.58,t)
    for(const k of TOKENS){
      const a=this.p0[k],b=this.p1[k],u=k==='fg'||k==='mute'?flip:t
      const c=[0,1,2].map(i=>Math.round(lerp(a[i],b[i],u))) as RGB
      this.live[k]=c
      st.setProperty('--'+k,`rgb(${c[0]},${c[1]},${c[2]})`)
    }
    st.setProperty('--tone',t.toFixed(3))
    st.colorScheme=relLum(this.live.bg)<0.25?'dark':'light'
    this.root.toggleAttribute('data-night',t>0.5)
  }

  rgba(k:Token,a:number){
    const c=this.live[k]||this.p0[k]
    return `rgba(${c[0]},${c[1]},${c[2]},${a})`
  }

  /** 离开首页时清掉写在 :root 上的活色，其余页面回到日场。 */
  reset(){
    const st=this.root.style
    for(const k of TOKENS)st.removeProperty('--'+k)
    st.removeProperty('--tone')
    st.colorScheme=''
    this.root.removeAttribute('data-night')
    this.tone=-1
  }
}
