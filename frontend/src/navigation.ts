export type PageId='home'|'landscape'|'countries'|'women'|'sports'|'lab'|'quality'
export interface Topic {id:string;label:string;description:string}
export interface AtlasPage {id:PageId;path:string;anchor:string;label:string;question:string;art:string;topics:Topic[]}
export const pages:AtlasPage[]=[
 {id:'home',path:'/',anchor:'intro',label:'首页',question:'从一个问题开始，认识百年奥运。',art:'cover-sports',topics:[]},
 {id:'landscape',path:'/medals',anchor:'landscape',label:'奖牌版图',question:'谁在领奖台上，榜单又怎样变化？',art:'chapter-medals',topics:[
  {id:'overview',label:'榜单与累计',description:'先选届次和计数单位，再比较当届排名与历史累计。'},
  {id:'compare',label:'名次为何换位',description:'把成员记录与实际奖牌连起来，沿项目解释差异。'},
  {id:'supply',label:'奖牌供给',description:'看赛程扩容，以及双铜牌和并列结果怎样形成总量。'},
  {id:'history',label:'百年追逐',description:'逐届播放榜单；更多历史排名和参赛覆盖可按需展开。'},
  {id:'map',label:'奖牌地图',description:'从世界或地区定位代表团，再进入它的奥运时间轴。'}]},
 {id:'countries',path:'/countries',anchor:'countries',label:'国家指纹',question:'每支代表团，都有怎样的运动画像？',art:'chapter-countries',topics:[
  {id:'body',label:'人体图谱',description:'选两队或两个届次，点色块读项目，再沿小项与文化证据追问。'},
  {id:'journey',label:'首秀与首奖',description:'从第一次到场看到首次获奖，再观察突破后的两次实际参赛。'},
  {id:'structure',label:'项目结构',description:'比较获奖来源、广度与均衡度，更多结构对照可按需展开。'},
  {id:'people',label:'人物档案',description:'从经过核验的运动员、代表团和项目路线进入具体故事。'}]},
 {id:'women',path:'/women',anchor:'women',label:'她的奥运',question:'人数、记录与机会，各自怎样变化？',art:'chapter-women',topics:[
  {id:'opportunities',label:'参与与机会',description:'将实际女性人数、参赛记录比例和女子／混合小项分开阅读。'},
  {id:'structure',label:'国家与项目',description:'看不同代表团与项目的女性参与，再拆解共同项目内的变化。'},
  {id:'age',label:'年龄画像',description:'沿年龄分布与不同项目的领奖台，观察参赛者的另一面。'}]},
 {id:'sports',path:'/sports',anchor:'sports',label:'项目之河',question:'赛场的边界，如何被一代代改写？',art:'chapter-sports',topics:[
  {id:'river',label:'项目之河',description:'先读河流带宽，再按需展开项目覆盖和获奖代表团。'},
  {id:'programme',label:'小项变迁',description:'从正式赛程下钻举重级别与板球回归，区分已举办结果和未来赛程。'},
  {id:'dynasty',label:'连冠与传承',description:'沿实际届次追踪连续夺金，保留历史代码与覆盖边界。'},
  {id:'sprints',label:'成绩对读',description:'把冠军计时、比赛风速与实际年份放在同一张图上。'}]},
 {id:'lab',path:'/insights',anchor:'lab',label:'专题研究',question:'换一个分母，能看见怎样的新问题？',art:'chapter-lab',topics:[
  {id:'counting',label:'计数口径',description:'理解团体成员计数与奖牌枚数，以及机械去重的边界。'},
  {id:'host',label:'主办窗口',description:'对照主办前、中、后三届的成员记录、奖牌和当届份额。'},
  {id:'economy',label:'人口与资源',description:'将同届奖牌放回人口与经济规模，保留零奖牌样本与匹配缺口。'},
  {id:'history',label:'缺席与变迁',description:'观察参赛断点和历史代码，在限定窗口中阅读时代变化。'},
  {id:'forecast',label:'历史外推',description:'单独阅读探索性基线、经验区间和历史误差，区分估计和真实结果。'}]},
 {id:'quality',path:'/methods',anchor:'quality',label:'数据与方法',question:'每个发现，怎样回到可以核验的证据？',art:'chapter-quality',topics:[
  {id:'audit',label:'数据体检',description:'先看问题与处理决定；规则代码、样例与辅助图表按需展开。'},
  {id:'evidence',label:'证据追踪',description:'从规则到原始行，再回到图表；也能追查实际赛场。'},
  {id:'sources',label:'来源与下载',description:'查询来源、口径与版本，下载分析结果和项目映射。'}]},
]
export const getPage=(id:PageId)=>pages.find(page=>page.id===id)!
export const firstTopic=(page:PageId)=>getPage(page).topics[0]?.id??''
export const topicValid=(page:PageId,topic:string)=>getPage(page).topics.some(row=>row.id===topic)
const anchors:Record<string,[PageId,string]>={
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
