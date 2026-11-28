/** 首页叙事用到的数据：全部来自站点接口，页面上的每个数字都能在别处核对。
 *  时间线与元信息取自 /api/atlas（App 已读入）；荷兰反转与百年追逐各自读一组小接口，失败只影响对应一幕。 */
import {nameOf} from '../charts'
import {readJson,type MedalGroup,type MedalLedgerData} from '../editionLens'
import {prepareRaceFrames,RACE_NAMES} from '../medalRace'
import type {JourneyData} from '../olympicStories'

export const CITY_ZH:Record<string,string>={
  Athina:'雅典',Paris:'巴黎','St. Louis':'圣路易斯',London:'伦敦',Stockholm:'斯德哥尔摩',Antwerpen:'安特卫普',
  Amsterdam:'阿姆斯特丹','Los Angeles':'洛杉矶',Berlin:'柏林',Helsinki:'赫尔辛基','Melbourne / Stockholm':'墨尔本',
  Roma:'罗马',Tokyo:'东京','Mexico City':'墨西哥城',Munich:'慕尼黑',Montreal:'蒙特利尔',Moskva:'莫斯科',
  Seoul:'首尔',Barcelona:'巴塞罗那',Atlanta:'亚特兰大',Sydney:'悉尼',Beijing:'北京','Rio de Janeiro':'里约热内卢',
}

/** 首页「五个发现」里每一条要去的地方；由 App 解释成具体的页面与筛选。 */
export type StoryId='counts'|'supply'|'first'|'host'|'growth'

/** 一届奥运：年轮里的一圈。nocs = 到场代表团数，winners = 带走奖牌的代表团数。 */
export interface Edition{year:number;city:string;nocs:number;winners:number;records:number;female:number}
export interface Boycott{participating:number;absent:number}
export interface HomeMeta{first:number;last:number;editions:number;rows:number;version:string;boycotts:Record<number,Boycott>}

export function buildEditions(d:any):Edition[]{
  return d.timeline.map((r:any)=>({
    year:r.year,city:CITY_ZH[r.cities]??r.cities,nocs:r.nocs,winners:r.winnerNocs,records:r.records,female:r.femaleRecords,
  }))
}

export function buildMeta(d:any):HomeMeta{
  const boycotts:Record<number,Boycott>={}
  for(const b of d.geopolitics?.boycotts??[])boycotts[b.year]={participating:b.participating,absent:b.absent}
  const years:number[]=d.meta.years
  return {first:years[0],last:years[years.length-1],editions:years.length,rows:d.meta.rows,version:d.meta.version,boycotts}
}

/* ───────── 荷兰反转：2024 年金牌，「条」（参赛记录）与「枚」（奖牌）两种口径的名次 ───────── */
export interface BridgeTeam{noc:string;name:string;rec:number;recRank:number;med:number;medRank:number}
export interface BridgeSport{sport:string;name:string;records:number;medals:number}
export interface BridgeData{
  year:number;focus:string;teams:BridgeTeam[];sports:BridgeSport[]
  /** 曲棍球：男、女队各有多少条金牌记录，合计对应多少枚金牌。 */
  hockey:{men:number;women:number;records:number;medals:number}
}

/** 竞争排名：同值同名次，下一名次跳过并列的人数。 */
function rankGold(rows:{noc:string;gold:number}[]){
  const out=new Map<string,{v:number;rank:number}>()
  let prev:number|undefined,rank=0
  rows.filter(r=>r.gold>0).sort((a,b)=>b.gold-a.gold).forEach((r,i)=>{
    if(r.gold!==prev){rank=i+1;prev=r.gold}
    out.set(r.noc,{v:r.gold,rank})
  })
  return out
}

export async function loadBridge(d:any,signal:AbortSignal):Promise<BridgeData>{
  const year=2024,focus='NED',base='/api/medal-ledger?year='+year+'&scope=edition&metric=gold&basis='
  const [records,medals,groups,hockeyRows]=await Promise.all([
    readJson<MedalLedgerData>(base+'records',signal),
    readJson<MedalLedgerData>(base+'medals',signal),
    readJson<{data:MedalGroup[]}>('/api/paris-medal-groups?noc='+focus,signal),
    readJson<{data:{Sex:string}[]}>('/api/records?year='+year+'&noc='+focus+'&sport=Hockey&medal=Gold&limit=100',signal),
  ])
  const rec=rankGold(records.data),med=rankGold(medals.data)
  const top8=(m:Map<string,{rank:number}>)=>[...m].filter(([,v])=>v.rank<=8).map(([noc])=>noc)
  // 任一口径的前八名，再加荷兰本身
  const shown=[...new Set([...top8(rec),...top8(med),focus])]
  const teams:BridgeTeam[]=shown.map(noc=>({
    noc,name:RACE_NAMES[noc]??nameOf(d,noc),
    rec:rec.get(noc)?.v??0,recRank:rec.get(noc)?.rank??0,med:med.get(noc)?.v??0,medRank:med.get(noc)?.rank??0,
  }))
  const sports:BridgeSport[]=groups.data
    .filter(g=>g.records.gold||g.medals.gold)
    .map(g=>({sport:g.sport,name:d.meta.sports[g.sport]??g.sport,records:g.records.gold,medals:g.medals.gold}))
    .sort((a,b)=>b.records-a.records||(a.name<b.name?-1:a.name>b.name?1:0))
  const men=hockeyRows.data.filter(r=>r.Sex==='M').length,women=hockeyRows.data.filter(r=>r.Sex==='F').length
  const ned=teams.find(t=>t.noc===focus)!
  const hockey=sports.find(s=>s.sport==='Hockey')
  // 拆解必须与总数一致，否则宁可不画这一幕，也不画一个对不上的图
  if(!hockey||sports.reduce((a,s)=>a+s.records,0)!==ned.rec||sports.reduce((a,s)=>a+s.medals,0)!==ned.med||men+women!==hockey.records)
    throw new Error('荷兰金牌的拆解与总数不一致')
  return {year,focus,teams,sports,hockey:{men,women,records:hockey.records,medals:hockey.medals}}
}

/* ───────── 百年追逐：逐届榜单（当届奖牌总数，同值保留上一届次序，与「奖牌格局」里的赛跑同一算法）───────── */
export interface RaceData{
  years:number[]
  teams:{noc:string;name:string}[]
  /** frames[届][队] = 该届该队奖牌总数；队的顺序与 teams 一致。 */
  frames:number[][]
  /** 全部代表团轨迹的条数。 */
  teamCount:number
}

export async function loadRace(d:any,signal:AbortSignal):Promise<RaceData>{
  const journeys=await readJson<JourneyData>('/api/country-journeys',signal)
  const edition=prepareRaceFrames(journeys).edition
  // 池：任一届进入前十（含并列）的代表团
  const pool=new Set<string>()
  for(const rows of edition){
    const winners=rows.filter(r=>r.value>0),cutoff=winners[Math.min(9,winners.length-1)]?.value??Infinity
    winners.filter(r=>r.value>=cutoff).forEach(r=>pool.add(r.noc))
  }
  const codes=[...pool].sort()
  const frames=edition.map(rows=>{const v=new Map(rows.map(r=>[r.noc,r.value]));return codes.map(noc=>v.get(noc)??0)})
  return {years:journeys.years,teams:codes.map(noc=>({noc,name:RACE_NAMES[noc]??nameOf(d,noc)})),frames,teamCount:journeys.teams.length}
}
