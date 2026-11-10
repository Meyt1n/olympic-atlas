import {readJson,type MedalGroup} from './editionLens'
import type {Journey,JourneyData} from './olympicStories'

export interface CountryMapData {
 team:Journey;years:number[];cities:string[];groups:MedalGroup[]
 sources:{historical:string;paris:string};version:string
}
interface VersionedJourneys extends JourneyData {version:string}
let journeys:Promise<VersionedJourneys>|undefined
const groups=new Map<string,{data:MedalGroup[];source:string}>()
export async function readCountryMapData(noc:string,signal:AbortSignal):Promise<CountryMapData>{
 journeys??=readJson<VersionedJourneys>('/api/country-journeys').catch(error=>{journeys=undefined;throw error})
 const [history,projectData]=await Promise.all([
  journeys,
  groups.get(noc)??readJson<{data:MedalGroup[];source:string}>('/api/paris-medal-groups?'+new URLSearchParams({noc}),signal),
 ])
 if(signal.aborted)throw new DOMException('已切换代表团','AbortError')
 const team=history.teams.find(row=>row.noc===(history.aliases[noc]??noc))
 if(!team)throw Error('该代表团尚无可匹配的历史奖牌轨迹')
 groups.set(noc,projectData)
 return {team,years:history.years,cities:history.cities,groups:projectData.data,sources:history.sources,version:history.version}
}
export interface MapPodium {event:string;discipline:string;noc:string;medal:1|2|3;name:string}
const podiums=new Map<string,{data:MapPodium[];source:string}>()
export async function readMapPodium(sport:string,signal:AbortSignal){
 const cached=podiums.get(sport)
 if(cached)return cached
 const result=await readJson<{data:MapPodium[];source:string}>('/api/paris-sport-podium?'+new URLSearchParams({sport}),signal)
 if(!signal.aborted)podiums.set(sport,result)
 return result
}
