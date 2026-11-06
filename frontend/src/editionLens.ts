import type {BodyMetric} from './body'
import type {ProfileCase,VenueStory} from './olympicStories'

export type ResearchChapter='landscape'|'countries'|'women'|'sports'|'lab'|'quality'
export interface ResearchContext {
  year:number;country:string;sport:string;years:number[]
  names:Record<string,string>;sports:Record<string,string>
  profiles:ProfileCase[];venues?:VenueStory[]
}
export type MedalMetric='gold'|'total'
export type MedalBasis='records'|'medals'
export type LedgerScope='edition'|'cumulative'
export type MedalCounts=Record<BodyMetric,number>
export interface RankedTeam extends MedalCounts {noc:string;rank:number|null}
export interface MedalLedgerData {
  year:number;scope:LedgerScope;basis:MedalBasis;metric:MedalMetric
  data:RankedTeam[];sources:{historical:string;paris:string}
}
export interface MedalGroup {sport:string;records:MedalCounts;medals:MedalCounts;pool:MedalCounts}
export interface ProgrammeEdition {
  year:number;events:number;sports:number;athletes:number;female:number;male:number
  womenEvents:number;mixedEvents:number;records:number;femaleRecords:number;eventLabels:number;genericRows:number
  medals:number;winners:number;top5Share:number
}
export interface HostPoint {year:number;medals:number;records:number;recordShare:number;medalShare:number}
export interface HostWindow {year:number;noc:string;points:(HostPoint|null)[]}
export interface MedalMapPoint {noc:string;regionCode:string;lon:number;lat:number;medals:number}
export interface MedalMapData {source:string;points:MedalMapPoint[];unmapped:{noc:string;medals:number}[]}
export interface SprintResult {year:number;city:string;noc:string;name:string;time:number;wind:number;source:string}
export interface SprintData {windLimit:number;rules:string;finals:SprintResult[]}
export interface EditionData {
  editions:ProgrammeEdition[]
  hosts:HostWindow[]
  parisText:{page:number;womenEvents:number;mixedEvents:number}
  medalMap:MedalMapData
  sprints:SprintData
  sources:{
    programme:{url:string;page:number;version:string}
    women:{url:string;page:number;version:string}
    historical:string;paris:string
  }
}
export interface Selection {year?:number;country?:string;sport?:string}
export interface RecordsScope {
  year:number;label:string
  sport?:string;recordCity?:string;noc?:string;name?:string
  issue?:'generic'|'compound'|'duplicate'
  medal?:'Gold'|'Silver'|'Bronze'|'awarded'
}

export async function readJson<T>(path:string, signal?:AbortSignal):Promise<T>{
  const response=await fetch(path,{signal})
  if(!response.ok)throw new Error('数据接口返回 '+response.status)
  return response.json()
}

let editionRequest:Promise<EditionData>|undefined
export function readEditionData(){
  editionRequest??=readJson<EditionData>('/api/edition-lens').catch(error=>{
    editionRequest=undefined
    throw error
  })
  return editionRequest
}
