export type PageId='home'|'landscape'|'countries'|'women'|'sports'|'lab'|'quality'
export interface Topic {id:string;label:string;description?:string}
export interface AtlasPage {id:PageId;path:string;anchor:string;label:string;question:string;art:string;topics:Topic[]}
export const pages:AtlasPage[]=[
 {id:'home',path:'/',anchor:'intro',label:'首页',question:'从一个问题出发，重读百年奥运。',art:'cover-sports',topics:[]},
 {id:'landscape',path:'/medals',anchor:'landscape',label:'奖牌格局',question:'谁在领奖台上，榜单如何更替？',art:'chapter-medals',topics:[
  {id:'overview',label:'榜单与累计',description:'选择届次与统计口径，对照当届排名与历史累计。'},
  {id:'compare',label:'名次为何换位',description:'对照成员记录与奖牌枚数，按项目拆解名次差异。'},
  {id:'supply',label:'奖牌供给与增长',description:'从全球奖池到本队份额，分解颁发总量与国家奖牌变化。'},
  {id:'history',label:'百年追逐',description:'逐届播放百年榜单，按需展开历史排名与参赛覆盖。'},
  {id:'map',label:'奖牌地图',description:'按区域定位代表团，进入其奥运时间轴。'}]},
 {id:'countries',path:'/countries',anchor:'countries',label:'国家兴衰',question:'每支代表团，各有怎样的竞技画像？',art:'chapter-countries',topics:[
  {id:'body',label:'人体图谱'},
  {id:'journey',label:'首秀与首奖',description:'追踪首次亮相与首夺奖牌，再观察突破后的两次实际参赛。'},
  {id:'structure',label:'项目结构',description:'比较获奖来源、覆盖广度与分布均衡度。'},
  {id:'people',label:'人物档案',description:'从经核验的运动员赛历切入，连接代表团与项目脉络。'}]},
 {id:'women',path:'/women',anchor:'women',label:'她的奥运',question:'人数、记录与机会，各自怎样变化？',art:'chapter-women',topics:[
  {id:'opportunities',label:'参与与机会'},
  {id:'structure',label:'国家与项目',description:'对比代表团与项目的女性参与，拆解共同项目内的结构变化。'},
  {id:'age',label:'年龄画像',description:'对照历史获奖记录的年龄分布，观察项目之间的年龄结构。'}]},
 {id:'sports',path:'/sports',anchor:'sports',label:'项目演化',question:'赛场的边界，如何被一代代改写？',art:'chapter-sports',topics:[
  {id:'river',label:'项目之河'},
  {id:'programme',label:'小项变迁'},
  {id:'dynasty',label:'连冠与传承'},
  {id:'sprints',label:'成绩对读'}]},
 {id:'lab',path:'/insights',anchor:'lab',label:'专题研究',question:'换一个统计分母，能看见怎样的新问题？',art:'chapter-lab',topics:[
  {id:'counting',label:'计数口径'},
  {id:'host',label:'主办窗口'},
  {id:'economy',label:'人口与资源'},
  {id:'history',label:'缺席与变迁'},
  {id:'forecast',label:'历史外推'}]},
 {id:'quality',path:'/methods',anchor:'quality',label:'数据与方法',question:'每一项发现，如何追溯至可核验的证据？',art:'chapter-quality',topics:[
  {id:'audit',label:'数据体检'},
  {id:'evidence',label:'证据追踪'},
  {id:'sources',label:'来源与下载',description:'查阅来源、统计口径与版本，下载分析快照及项目映射。'}]},
]
/** 章节页页眉文案：序号、英文眉题、副题、导语与插画说明；页面名与插画文件取自 pages。 */
export interface ChapterHeadCopy {no:string;kicker:string;sub:string;lead:string;alt:string}
export const chapterHeads:Record<Exclude<PageId,'home'>,ChapterHeadCopy>={
 landscape:{no:'01',kicker:'THE MEDAL LANDSCAPE',sub:'规模之外，看份额。',lead:'赛程规模会影响奖牌总量。比较跨届表现时，还要看各代表团占当届总量的份额。',alt:'奖牌与领奖台主题插画'},
 countries:{no:'02',kicker:'NATIONAL FINGERPRINTS',sub:'不同代表团，不同的获奖路径。',lead:'将获奖表现拆回具体项目：广度表示覆盖多少项目组，均衡度描述获奖分布是否依赖少数项目。',alt:'不同运动项目主题插画'},
 women:{no:'03',kicker:'HER GAMES',sub:'总体接近半数，内部结构各异。',lead:'全球女性参赛记录占比已逼近 50%，但各代表团与各项目间的演进并不均衡。辨析统计分母，是读懂性别结构的前提。',alt:'女性运动员主题插画'},
 sports:{no:'04',kicker:'A RIVER OF SPORTS',sub:'赛场的边界，在百年间不断重塑。',lead:'从早期的拔河、艺术竞赛，到当代的滑板、攀岩与霹雳舞。河流带宽呈现各项目的参赛记录结构，项目的加入与退出另作赛程核验。',alt:'历史与新增运动项目主题插画'},
 lab:{no:'05',kicker:'CHANGE THE UNIT',sub:'转换分母，重看赛场格局。',lead:'一枚团体奖牌可衍生出数十条队员记录；一个国家的奖牌总量亦可放入人口与经济规模中重估。转换统计分母，往往能揭示被总量掩盖的结构特征。',alt:'奖牌与观察方法主题插画'},
 quality:{no:'06',kicker:'TRUST THE PROCESS',sub:'0 个空值，也可能算错。',lead:'对记录负责，才能对结论负责。每项检查都保留统计方式、处理决定和可追溯样例。',alt:'数据体检主题插画'},
}
export const getPage=(id:PageId)=>pages.find(page=>page.id===id)!
export const firstTopic=(page:PageId)=>getPage(page).topics[0]?.id??''
export const topicValid=(page:PageId,topic:string)=>getPage(page).topics.some(row=>row.id===topic)
const anchors:Record<string,[PageId,string]>={
 'country-record-trajectories':['countries','structure'],
 'medal-growth':['landscape','supply'],'gender-event-audit':['women','opportunities'],
 'rank-bridge':['landscape','compare'],'medal-ledger':['landscape','overview'],'award-supply':['landscape','supply'],'award-rules':['landscape','supply'],'medal-map':['landscape','map'],'medal-race':['landscape','history'],
 'body-atlas':['countries','body'],'country-journeys':['countries','journey'],'first-medal-followup':['countries','journey'],'watchmen-board':['countries','journey'],'athlete-archive':['countries','people'],
 'women-opportunities':['women','opportunities'],'women-country-projects':['women','structure'],'age-lens':['women','age'],
 'sport-river':['sports','river'],'sport-programme':['sports','programme'],'programme-lens':['sports','programme'],'dynasty-board':['sports','dynasty'],'sprint-lens':['sports','sprints'],
 'paris-counting':['lab','counting'],'host-lens':['lab','host'],'population-medals':['lab','economy'],'efficiency-lens':['lab','counting'],'dilution-lens':['lab','counting'],'geopolitics-lens':['lab','history'],'forecast-lens':['lab','forecast'],
 'quality-checks':['quality','audit'],'evidence-trail':['quality','evidence'],'venue-atlas':['quality','evidence'],'method-sources':['quality','sources'],
 'research-landscape':['landscape','compare'],'research-countries':['countries','people'],'research-women':['women','opportunities'],'research-sports':['sports','programme'],'research-lab':['lab','host'],'research-quality':['quality','evidence'],
}
export function anchorDestination(anchor:string):{page:PageId;topic:string}|undefined {
 const specific=anchors[anchor]
 if(specific)return {page:specific[0],topic:specific[1]}
 const main=pages.find(page=>page.anchor===anchor)
 return main?{page:main.id,topic:firstTopic(main.id)}:undefined
}
export function readLocation(url:URL,anchor:string){
 if(anchor==='eight-profiles')anchor='athlete-archive'
 if(anchor==='name-traps')anchor='quality'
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
