import {medalTotal,type JourneyData} from './olympicStories'

export type RaceMode='cumulative'|'edition'
export interface RaceRow {noc:string;value:number;rank:number}
export interface RaceFrames {codes:string[];cumulative:RaceRow[][];edition:RaceRow[][]}

/** Prefix sums once; ties retain the previous edition's order, separately for each mode. */
export function prepareRaceFrames(data:JourneyData):RaceFrames{
 const codes=data.teams.map(team=>team.noc).sort(),pool=new Set<string>()
 const result:RaceFrames={codes:[],cumulative:[],edition:[]}
 for(const mode of ['cumulative','edition'] as const){
  let order=new Map(codes.map((noc,index)=>[noc,index]))
  const totals=new Map(codes.map(noc=>[noc,0]))
  for(let i=0;i<data.years.length;i++){
   const rows=data.teams.map(team=>{
    const count=medalTotal(team.points[i]),value=mode==='cumulative'?totals.get(team.noc)!+count:count
    totals.set(team.noc,value)
    return {noc:team.noc,value,rank:0}
   }).sort((a,b)=>b.value-a.value||order.get(a.noc)!-order.get(b.noc)!)
   rows.forEach((row,index)=>row.rank=index)
   const winners=rows.filter(row=>row.value>0),cutoff=winners[Math.min(9,winners.length-1)]?.value??Infinity
   winners.filter(row=>row.value>=cutoff).forEach(row=>pool.add(row.noc))
   result[mode].push(rows)
   order=new Map(rows.map(row=>[row.noc,row.rank]))
  }
 }
 result.codes=[...pool].sort()
 return result
}

// Each NOC owns its colour, independently of rank, edition and counting window.
export const RACE_COLOURS:Record<string,string>={
 USA:'#4e79a7',CHN:'#c75f4b',URS:'#9e566a',GBR:'#448c89',GER:'#b08a3f',FRA:'#8873b0',ITA:'#689363',
 AUS:'#4c98ae',SWE:'#be9848',HUN:'#8b8956',RUS:'#6389a0',JPN:'#bb809c',NED:'#d18a50',CAN:'#a9664f',
 FIN:'#657eaf',NOR:'#aa7a68',DEN:'#8b6f82',SUI:'#ae695f',KOR:'#648eaa',GDR:'#746aa1',CUB:'#4f9478',
 BEL:'#97804c',POL:'#b97683',ROU:'#938953',ESP:'#c19353',UKR:'#6077a6',AUT:'#a66a77',TCH:'#658c96',
 EUN:'#a16f9a',ANZ:'#647e6b',MIX:'#8b9794',GRE:'#5a9fa7',BUL:'#798f53',FRG:'#9b895e',ROC:'#7c8fa4',
}
const flags:Record<string,string>={ANZ:'anz',AUS:'au',AUT:'at',BEL:'be',BUL:'bg',CAN:'ca',CHN:'cn',CUB:'cu',DEN:'dk',ESP:'es',EUN:'olympic',FIN:'fi',FRA:'fr',FRG:'de',GBR:'gb',GDR:'gdr',GER:'de',GRE:'gr',HUN:'hu',ITA:'it',JPN:'jp',KOR:'kr',MIX:'mixed',NED:'nl',NOR:'no',POL:'pl',ROC:'roc',ROU:'ro',RUS:'ru',SUI:'ch',SWE:'se',TCH:'cz',UKR:'ua',URS:'urs',USA:'us'}
export const raceFlag=(noc:string)=>'/media/flags/'+(flags[noc]??'mixed')+'.svg'
export const RACE_NAMES:Record<string,string>={ANZ:'澳新联合队',BUL:'保加利亚',MIX:'混合队',TCH:'捷克斯洛伐克',ROC:'俄奥委会'}

export function raceAxis(maximum:number){
 if(maximum<=0)return {max:1,ticks:[0,1]}
 const raw=maximum/5,power=10**Math.floor(Math.log10(raw)),unit=[1,2,2.5,5,10].find(value=>value*power>=raw)!
 const step=unit*power,max=Math.ceil(maximum/step)*step
 return {max,ticks:Array.from({length:Math.round(max/step)+1},(_,i)=>i*step)}
}
