export type BodyStatus='awarded'|'unavailable'|'zero'|'absent'
export type BodyMetric='total'|'gold'|'silver'|'bronze'
export type BodyScale='count'|'share'|'pool'
export interface BodyRow {sport:string;entries:number;gold:number;silver:number;bronze:number;total:number;status:BodyStatus;sourceGap:boolean;pool:Record<BodyMetric,number>|null;specialization:Record<BodyMetric,number|null>|null}
export interface BodyProfile {year:number;noc:string;basis:'official'|'records';unit:string;participated:boolean;entries:number;totals:Record<BodyMetric,number>;sports:BodyRow[];globalTotals:Record<BodyMetric,number>|null}
export interface BodyTile {sport:string;label:string;region:string;group?:'body'|'archive';part:string;reason:string;path:string;anchor:[number,number]}
export interface BodyArtwork {href:string;x:number;y:number;width:number;height:number}
export interface BodyFrame {cx:number;cy:number;r:number;square:{x:number;y:number;width:number;height:number}}
export interface CultureCase {noc:string;sport:string;title:string;fact:string;question:string;boundary:string;publisher:string;sourceTitle:string;url:string;extraUrl?:string;published?:string;retrieved:string}
export interface BodyMeta {version:string;viewBox:string;artwork?:BodyArtwork;frame?:BodyFrame;silhouette?:string;regions:{id:string;part:string;path:string}[];tiles:BodyTile[];culture:CultureCase[];definition:string}
export const bodyMetricNames:Record<BodyMetric,string>={total:'全部获奖',gold:'金牌',silver:'银牌',bronze:'铜牌'}
export const bodyScaleNames:Record<BodyScale,string>={count:'数量',share:'队内份额',pool:'项目奖池份额'}
export const bodyMetricRamps:Record<BodyMetric,readonly string[]>={
 total:['#dcebf3','#9ec5da','#5f97be','#346998','#1e4875'],
 gold:['#f7ead0','#ebd08d','#d8ae56','#b8862d','#8e5f14'],
 silver:['#e5ebef','#bfd0db','#8fa8ba','#627d93','#3e5569'],
 bronze:['#f4e3d7','#e0b89e','#c78a65','#a6623e','#7e4323']
}
export function bodyScaleGradient(metric:BodyMetric='total'){
 return `linear-gradient(90deg,${bodyMetricRamps[metric].join(',')})`
}
export function bodyValue(row:BodyRow,profile:BodyProfile,metric:BodyMetric,scale:BodyScale){
 if(scale==='count')return row[metric]
 const denominator=scale==='pool'?row.pool?.[metric]:profile.totals[metric]
 return denominator?row[metric]/denominator:0
}
export function bodyColor(value:number,max:number,metric:BodyMetric='total'){
 if(!value||!max)return '#faf6ec'
 const stops=bodyMetricRamps[metric]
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
