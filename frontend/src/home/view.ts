/** 首页动画共享的视口状态：滚动位置、视口尺寸、是否窄屏 / 矮屏。每次进入首页时重置。 */
export interface View{y:number;lastY:number;vw:number;vh:number;narrow:boolean;compact:boolean;lastScroll:number}

export const NARROW=860
/** 视口矮于它（如手机横屏）时，固定舞台装不下内容：改用顺着页面往下读的静态版本。与 home.css 里的媒体查询一致。 */
export const COMPACT_QUERY='(max-height: 520px)'
export const view:View={y:0,lastY:0,vw:0,vh:0,narrow:false,compact:false,lastScroll:-1e9}

export function resetView(){
  Object.assign(view,{y:window.scrollY,lastY:window.scrollY,vw:innerWidth,vh:innerHeight,narrow:innerWidth<NARROW,compact:matchMedia(COMPACT_QUERY).matches,lastScroll:-1e9})
}

/** 页眉实际高度：首页版式里的各处偏移都以它为基准。 */
export function headerHeight(from:Element){
  return parseFloat(getComputedStyle(from).getPropertyValue('--atlas-header-height'))||76
}
