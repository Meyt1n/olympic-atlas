/** 首屏年轮的两种实现（WebGL 粒子 / 2D 画布回退）共用的元素与接口。 */
export interface HeroEls{
  stage:HTMLElement;cv:HTMLCanvasElement;ro:HTMLElement;copy:HTMLElement
  yr:HTMLElement;ct:HTMLElement;n:HTMLElement;w:HTMLElement
  /** 以下只有 WebGL 版用：泛光层，与「穿过时间隧道」时的年份读数。 */
  bloom?:HTMLElement;cue?:HTMLElement;voyage?:HTMLElement;vy?:HTMLElement;vc?:HTMLElement;vn?:HTMLElement;vw?:HTMLElement
}

export interface HeroLike{
  readonly kind:'gl'|'2d'
  init():void
  resize():void
  frame(now:number,dt:number):void
  reset():void
  destroy():void
  /** 入场展开到这个比例（0–1）之后，标题与导语才开始进场；2D 版恒为 1。 */
  readonly introProgress:number
}
