export type PageId='home'|'landscape'|'countries'|'women'|'sports'|'lab'|'quality'
export interface Topic {id:string;label:string;description:string}
export interface AtlasPage {id:PageId;path:string;anchor:string;label:string;question:string;art:string;topics:Topic[]}
export const pages:AtlasPage[]=[
 {id:'home',path:'/',anchor:'intro',label:'首页',question:'从一个问题出发，重读百年奥运。',art:'cover-sports',topics:[]},
 {id:'landscape',path:'/medals',anchor:'landscape',label:'奖牌版图',question:'谁在领奖台上，榜单如何更替？',art:'chapter-medals',topics:[
  {id:'overview',label:'榜单与累计',description:'选择届次与统计口径，对照当届排名与历史累计。'},
  {id:'compare',label:'名次为何换位',description:'对照成员记录与奖牌枚数，按项目拆解名次差异。'},
  {id:'supply',label:'奖牌供给与增长',description:'从全球奖池到本队份额，分解颁发总量与国家奖牌变化。'},
  {id:'history',label:'百年追逐',description:'逐届播放百年榜单，按需展开历史排名与参赛覆盖。'},
  {id:'map',label:'奖牌地图',description:'按区域定位代表团，进入其奥运时间轴。'}]},
 {id:'countries',path:'/countries',anchor:'countries',label:'国家指纹',question:'每支代表团，各有怎样的竞技画像？',art:'chapter-countries',topics:[
  {id:'body',label:'人体图谱',description:'对照代表团与届次，点击色块下钻项目明细，再查文化背景证据。'},
  {id:'journey',label:'首秀与首奖',description:'追踪首次亮相与首夺奖牌，再观察突破后的两次实际参赛。'},
  {id:'structure',label:'项目结构',description:'比较获奖来源、覆盖广度与分布均衡度。'},
  {id:'people',label:'人物档案',description:'从经核验的运动员赛历切入，连接代表团与项目脉络。'}]},
 {id:'women',path:'/women',anchor:'women',label:'她的奥运',question:'人数、记录与机会，各自怎样变化？',art:'chapter-women',topics:[
  {id:'opportunities',label:'参与与机会',description:'区分女性人数、记录与小项机会，逐项核验巴黎329项分类。'},
  {id:'structure',label:'国家与项目',description:'对比代表团与项目的女性参与，拆解共同项目内的结构变化。'},
  {id:'age',label:'年龄画像',description:'对照历史获奖记录的年龄分布，观察项目之间的年龄结构。'}]},
 {id:'sports',path:'/sports',anchor:'sports',label:'项目之河',question:'赛场的边界，如何被一代代改写？',art:'chapter-sports',topics:[
  {id:'river',label:'项目之河',description:'观察参赛记录的河流带宽，按需展开项目覆盖与获奖分布。'},
  {id:'programme',label:'小项变迁',description:'下钻举重级别调整与板球回归，区分已举办结果和未来赛程。'},
  {id:'dynasty',label:'连冠与传承',description:'追踪单一小项的连续夺金，保留历史代表团代码与数据覆盖边界。'},
  {id:'sprints',label:'成绩对读',description:'同图对照百米冠军计时、比赛风速与实际举办年份。'}]},
 {id:'lab',path:'/insights',anchor:'lab',label:'专题研究',question:'换一个统计分母，能看见怎样的新问题？',art:'chapter-lab',topics:[
  {id:'counting',label:'计数口径',description:'辨析团体成员记录与奖牌枚数的差异，以及机械去重边界。'},
  {id:'host',label:'主办窗口',description:'对照主办前、中、后三届的成员记录、奖牌枚数与全球份额。'},
  {id:'economy',label:'人口与资源',description:'对照同届奖牌与人口、经济规模，保留零奖牌样本及匹配缺口。'},
  {id:'history',label:'缺席与变迁',description:'观察参赛断点与历史代表团代码，在限定窗口中阅读时代变化。'},
  {id:'forecast',label:'历史外推',description:'单独查看探索性基线、经验区间与回测误差，区分估计和真实结果。'}]},
 {id:'quality',path:'/methods',anchor:'quality',label:'数据与方法',question:'每一项发现，如何追溯至可核验的证据？',art:'chapter-quality',topics:[
  {id:'audit',label:'数据体检',description:'先看数据异常与处理决定，按需展开检验规则、样例与辅助图表。'},
  {id:'evidence',label:'证据追踪',description:'从规则追溯原始数据行，再回到图表，也能核对赛场归属。'},
  {id:'sources',label:'来源与下载',description:'查阅来源、统计口径与版本，下载分析快照及项目映射。'}]},
]
export const getPage=(id:PageId)=>pages.find(page=>page.id===id)!
export const firstTopic=(page:PageId)=>getPage(page).topics[0]?.id??''
export const topicValid=(page:PageId,topic:string)=>getPage(page).topics.some(row=>row.id===topic)
const anchors:Record<string,[PageId,string]>={
 'country-record-trajectories':['countries','structure'],
 'medal-growth':['landscape','supply'],'gender-event-audit':['women','opportunities'],
 'rank-bridge':['landscape','compare'],'medal-ledger':['landscape','overview'],'award-supply':['landscape','supply'],'award-rules':['landscape','supply'],'medal-map':['landscape','map'],'medal-race':['landscape','history'],
 'body-atlas':['countries','body'],'country-journeys':['countries','journey'],'first-medal-followup':['countries','journey'],'watchmen-board':['countries','journey'],'eight-profiles':['countries','people'],'athlete-archive':['countries','people'],
 'women-opportunities':['women','opportunities'],'age-lens':['women','age'],
 'sport-programme':['sports','programme'],'programme-lens':['sports','programme'],'dynasty-board':['sports','dynasty'],'sprint-lens':['sports','sprints'],
 'host-lens':['lab','host'],'efficiency-lens':['lab','counting'],'dilution-lens':['lab','counting'],'geopolitics-lens':['lab','history'],'forecast-lens':['lab','forecast'],
 'evidence-trail':['quality','evidence'],'venue-atlas':['quality','evidence'],'name-traps':['quality','audit'],
 'research-landscape':['landscape','compare'],'research-countries':['countries','people'],'research-women':['women','opportunities'],'research-sports':['sports','programme'],'research-lab':['lab','host'],'research-quality':['quality','evidence'],
}
export function anchorDestination(anchor:string):{page:PageId;topic:string}|undefined {
 const specific=anchors[anchor]
 if(specific)return {page:specific[0],topic:specific[1]}
 const main=pages.find(page=>page.anchor===anchor)
 return main?{page:main.id,topic:firstTopic(main.id)}:undefined
}
export function readLocation(url:URL,anchor:string){
 const path=url.pathname.replace(/\/$/,'')||'/'
 const requested=pages.find(page=>page.path===path)
 if(path==='/'&&!anchor){
  const legacy:Record<string,[PageId,string]>={body:['countries','body'],research:['landscape','compare'],numbers:['quality','audit']}
  const old=legacy[url.searchParams.get('view')??'']
  if(old)return {page:old[0],topic:old[1],anchor:getPage(old[0]).anchor}
 }
 const target=anchorDestination(anchor)
 const page=target?.page??requested?.id??'home'
 const tab=url.searchParams.get('tab')??''
 const mainAnchor=anchor===getPage(page).anchor
 const topic=topicValid(page,tab)&&(!target||mainAnchor)?tab:target?.topic??(topicValid(page,tab)?tab:firstTopic(page))
 return {page,topic,anchor:anchor||getPage(page).anchor}
}
