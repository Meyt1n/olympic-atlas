/* 章节过渡：用浏览器自带的 View Transitions 切换页面（见 App.vue 的 openPage）。
   从首页点进某一章时，那一行的章名与插画临时借用共享名字，浏览器把它们平移放大成章节页眉里的章名与插画；
   其余切换只淡入。浏览器不支持、系统开了「减少动效」、或地址带 ?static（截图与录屏用）时，直接切换。
   共享名字的样式与动画时长在 styles/chapter.css 末尾。
   过渡进行期间 <html> 带 vt 类：页眉据此不再放自己的入场动画与指针视差（否则新旧画面对不上）。 */

interface Transition{ready:Promise<void>;updateCallbackDone:Promise<void>;finished:Promise<void>}
type Starter=(update:()=>Promise<void>)=>Transition

const still=/[?&]static\b/.test(location.search)
// 截图与录屏（?static）：章节页的漂浮、视差、渐显都停住，画面是确定的（样式在 styles/chapter.css 里按 html.is-static 关掉）
if(still)document.documentElement.classList.add('is-static')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')

function starter():Starter|undefined{
  const d=document as unknown as {startViewTransition?:Starter}
  return still||reduce.matches||!d.startViewTransition?undefined:d.startViewTransition.bind(document)
}

/** 首页章节行里要和章节页眉成对的两样东西：章名与插画。 */
const PAIRS:[selector:string,name:string][]=[['.hm-chapter-name','chapter-name'],['.hm-chapter-art','chapter-art']]

/** 只有那一行在屏幕里才借名字：从屏幕外飞进来反而奇怪。返回借出去的元素，过渡结束后要还。 */
function lend(row:Element):HTMLElement[]{
  const box=row.getBoundingClientRect()
  if(box.bottom<0||box.top>innerHeight)return []
  const lent:HTMLElement[]=[]
  for(const [selector,name] of PAIRS){
    const el=row.querySelector<HTMLElement>(selector)
    if(el){el.style.setProperty('view-transition-name',name);lent.push(el)}
  }
  return lent
}

/** 等页眉里的插画解码完：它刚在首页那一行里显示过，通常已在缓存里；最多等 250ms，免得慢网下一直停在旧画面。 */
async function headArtReady(){
  const img=document.querySelector<HTMLImageElement>('.chapter-art img')
  if(img)await Promise.race([img.decode().catch(()=>{}),new Promise(done=>setTimeout(done,250))])
}

/** 把「换页」这一步包进过渡里。update 改完页面状态并等 DOM 更新；本函数在页面已是新状态时返回（动画还在继续，不挡后续操作）。
 *  row：被点的首页章节行；没有（或不在屏幕里）就不借名字，只做淡入。 */
export async function morph(update:()=>Promise<void>,row?:Element|null){
  const start=starter()
  if(!start){await update();return}
  const lent=row?lend(row):[]
  const root=document.documentElement
  root.classList.add('vt')
  const t=start(async()=>{await update();if(lent.length)await headArtReady()})
  // 被新的切换打断时 ready 会以 AbortError 拒绝：这是正常的，不让它变成控制台里的未处理拒绝
  t.ready.catch(()=>{})
  t.finished.catch(()=>{}).finally(()=>{lent.forEach(el=>el.style.removeProperty('view-transition-name'));root.classList.remove('vt')})
  await t.updateCallbackDone
}
