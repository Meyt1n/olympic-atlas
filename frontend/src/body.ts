export type BodyStatus='awarded'|'unavailable'|'zero'|'absent'
export type BodyMetric='total'|'gold'|'silver'|'bronze'
export type BodyScale='count'|'share'|'pool'
export interface BodyRow {sport:string;entries:number;gold:number;silver:number;bronze:number;total:number;status:BodyStatus;sourceGap:boolean;pool:Record<BodyMetric,number>|null;specialization:Record<BodyMetric,number|null>|null}
export interface BodyProfile {year:number;noc:string;basis:'official'|'records';unit:string;participated:boolean;entries:number;totals:Record<BodyMetric,number>;sports:BodyRow[];globalTotals:Record<BodyMetric,number>|null}
export interface BodyTile {sport:string;label:string;region:string;part:string;reason:string;path:string;anchor:[number,number]}
export interface CultureCase {noc:string;sport:string;title:string;fact:string;question:string;boundary:string;publisher:string;sourceTitle:string;url:string;extraUrl?:string;published?:string;retrieved:string}
export interface BodyMeta {version:string;viewBox:string;regions:{id:string;part:string;path:string}[];tiles:BodyTile[];culture:CultureCase[];definition:string}
export const bodyMetricNames:Record<BodyMetric,string>={total:'全部获奖',gold:'金牌',silver:'银牌',bronze:'铜牌'}
export const bodyScaleNames:Record<BodyScale,string>={count:'数量',share:'队内份额',pool:'项目奖池份额'}
export function bodyValue(row:BodyRow,profile:BodyProfile,metric:BodyMetric,scale:BodyScale){
 if(scale==='count')return row[metric]
 const denominator=scale==='pool'?row.pool?.[metric]:profile.totals[metric]
 return denominator?row[metric]/denominator:0
}
export function bodyColor(value:number,max:number){
 if(!value||!max)return '#fffdf6'
 const stops=['#dcecf0','#a0c6d2','#6d9fb6','#416d94','#213f69']
 const t=Math.max(0,Math.min(1,value/max))*(stops.length-1),i=Math.min(stops.length-2,Math.floor(t)),f=t-i
 const hex=(s:string)=>[1,3,5].map(k=>parseInt(s.slice(k,k+2),16)),a=hex(stops[i]),b=hex(stops[i+1])
 return '#'+a.map((v,k)=>Math.round(v+(b[k]-v)*f).toString(16).padStart(2,'0')).join('')
}
export function bodyStatus(row:BodyRow,metric:BodyMetric,unit:string){
 if(row.status==='unavailable')return '该届资料未见此项目'
 if(row.status==='absent')return '该队未见本项目参赛记录'
 if(row[metric]===0)return metric==='total'?'有参赛记录，未获奖':'本项'+bodyMetricNames[metric]+'为0'
 return row[metric]+' '+unit+(row.sourceGap?' · 参赛来源存在缺口':'')
}
