import {computed,inject,reactive,type InjectionKey,type WritableComputedRef} from 'vue'
import type {BodyMetric,BodyScale} from './body'
import type {LedgerScope,MedalBasis,MedalMetric} from './editionLens'
import {getPage,firstTopic,readLocation,type PageId} from './navigation'

export interface Observation {
 page:PageId;topic:string;reading:boolean
 year:number;country:string;sport:string;basis:'records'|'official';rankBasis:'records'|'official';rankMetric:MedalMetric
 compareMode:'country'|'year';compareCountry:string;compareYear:number;bodyBasis:'records'|'official';bodyMetric:BodyMetric;bodyScale:BodyScale
 ledgerScope:LedgerScope;ledgerBasis:MedalBasis;ledgerMetric:MedalMetric;bridgeMetric:MedalMetric;journeyMetric:BodyMetric;journeyCountry:string
 anchor:string;explorations:string[];lenses:Record<string,Record<string,string|number|boolean>>
}
export const defaults:Observation={page:'home',topic:'',reading:false,year:2024,country:'CHN',sport:'Swimming',basis:'official',rankBasis:'records',rankMetric:'total',compareMode:'country',compareCountry:'JPN',compareYear:2016,bodyBasis:'official',bodyMetric:'total',bodyScale:'count',ledgerScope:'cumulative',ledgerBasis:'medals',ledgerMetric:'total',bridgeMetric:'gold',journeyMetric:'total',journeyCountry:'',anchor:'intro',explorations:[],lenses:{}}
export const lensDefaults={
 overview:{riverMode:'share',qualityOpen:'duplicates',experimentMetric:'gold'},
 host:{selected:1996,measure:'count'},growth:{start:2000,end:2024},
 trajectory:{since:1896},
 research:{since:1984,comparison:'USA',measure:'share',heatMode:'share',sportMode:'recent',economicMeasure:'total'},
 deep:{interval:'2016-2024',minSample:20,neighbor:'USA'},
 award:{category:'double-bronze',sport:'all',page:0},audit:{query:'',code:'O',page:0},
 journeys:{query:'',filter:'all',page:1},ledger:{query:''},
 race:{mode:'cumulative'},map:{winnersOnly:true,region:'world'},
 athlete:{chosen:'watanabe-badminton',chosenYear:2024},evidence:{active:'event'},
 sprint:{withinLimit:false,selected:1988},venue:{selected:2024},
 mapCountry:{tab:'history',metric:'total',year:2024,sport:''},athletics:{family:''},programme:{chosen:'',gender:'men'},
} as const
const allowed:Record<string,Array<string|number|boolean>>={
 'host.selected':[1988,1992,1996,2000,2004,2008,2012,2016,2020,2024],'host.measure':['count','share'],
 'overview.riverMode':['share','count'],'overview.experimentMetric':['gold','total'],
 'race.mode':['cumulative','edition'],
 'trajectory.since':[1896,1948],
}
const key:InjectionKey<Observation>=Symbol('olympic-observation')
export const observationKey=key
export function useObservation(){return inject(key,()=>reactive({...defaults,explorations:[],lenses:{}}),true)}
/** 专题控件与全站状态共用一个来源；刷新、前进后退和重置会同时更新控件。 */
export function useLensState<T extends Record<string,string|number|boolean>>(id:keyof typeof lensDefaults,initial:T,observation:Observation=useObservation()){
 const fields={} as {[K in keyof T]:WritableComputedRef<T[K]>}
 for(const field of Object.keys(initial) as (keyof T)[]){
  fields[field]=computed({get:()=>((observation.lenses[id]?.[String(field)]??initial[field]) as T[typeof field]),set:(value)=>{
   if(value===initial[field]){if(observation.lenses[id]){delete observation.lenses[id]![String(field)];if(!Object.keys(observation.lenses[id]!).length)delete observation.lenses[id]}}
   else{observation.lenses[id]??={};observation.lenses[id]![String(field)]=value}
  }})
 }
 return fields
}
const parameters:Record<keyof Omit<Observation,'anchor'|'explorations'|'page'|'topic'|'lenses'|'reading'>,string>={year:'year',country:'noc',sport:'sport',basis:'basis',rankBasis:'rankBasis',rankMetric:'rankMetric',compareMode:'bodyCompare',compareCountry:'compare',compareYear:'compareYear',bodyBasis:'bodyBasis',bodyMetric:'medal',bodyScale:'scale',ledgerScope:'ledgerScope',ledgerBasis:'ledgerBasis',ledgerMetric:'ledgerMetric',bridgeMetric:'bridgeMetric',journeyMetric:'journeyMetric',journeyCountry:'journey'}
const choices:Partial<Record<keyof Observation,string[]>>={basis:['records','official'],rankBasis:['records','official'],rankMetric:['gold','total'],compareMode:['country','year'],bodyBasis:['records','official'],bodyMetric:['gold','silver','bronze','total'],bodyScale:['count','share','pool'],ledgerScope:['edition','cumulative'],ledgerBasis:['records','medals'],ledgerMetric:['gold','total'],bridgeMetric:['gold','total'],journeyMetric:['gold','silver','bronze','total']}
export function readObservation(url:URL):Observation {
 const state={...defaults,explorations:[],lenses:{}} as Observation
 for(const [field,param] of Object.entries(parameters)){
  const value=url.searchParams.get(param)
  if(value===null)continue
  if(field==='year'||field==='compareYear'){
   const number=Number(value);if(Number.isInteger(number)&&number>=1896&&number<=2024)(state as any)[field]=number
  }else if(choices[field as keyof Observation]){
   if(choices[field as keyof Observation]!.includes(value))(state as any)[field]=value
  }else if(['country','compareCountry','journeyCountry'].includes(field)){
   if(/^[A-Z]{3}$/.test(value))(state as any)[field]=value
  }else if(field==='sport'&&value.length<70)state.sport=value
 }
 const savedLenses=url.searchParams.get('lenses')??''
 if(savedLenses.length<=16000)try{
  const values=JSON.parse(savedLenses)
  for(const [id,fields] of Object.entries(lensDefaults)){
   for(const [field,fallback] of Object.entries(fields)){
    const value=values?.[id]?.[field],options=allowed[id+'.'+field]
    if(typeof value!==typeof fallback||value===fallback)continue
    if(typeof value==='string'&&value.length>200)continue
    if(typeof value==='number'&&(!Number.isFinite(value)||value<0||value>10000))continue
    if(options&&!options.includes(value))continue
    state.lenses[id]??={};state.lenses[id]![field]=value
   }
  }
 }catch{/* 无效的专题参数不会阻止页面打开。 */}
 // 兼容旧版增长分解链接，写回时统一迁移到专题状态。
 for(const [param,field] of [['growthStart','start'],['growthEnd','end']]){
  if(!url.searchParams.has(param!))continue
  const value=Number(url.searchParams.get(param!))
  if(Number.isInteger(value)&&value>=1896&&value<=2024){state.lenses.growth??={};state.lenses.growth[field!]=value}
 }
 let anchor=''
 try{anchor=decodeURIComponent(url.hash.slice(1))}catch{/* 非法编码忽略，仍能打开页面。 */}
 if(/^[a-z][a-z0-9-]{0,70}$/.test(anchor))state.anchor=anchor
 state.explorations=(url.searchParams.get('explore')??'').split(',').filter(s=>['landscape','countries','lab','journey-index','journey-waiting','lab-counts'].includes(s))
 Object.assign(state,readLocation(url,/^[a-z][a-z0-9-]{0,70}$/.test(anchor)?anchor:''))
 state.reading=state.page!=='home'&&url.searchParams.get('read')==='1'
 return state
}
export function observationURL(state:Observation,panels:string[],base=location.href){
 const url=new URL(base)
 url.pathname=getPage(state.page).path
 url.searchParams.delete('view')
 url.searchParams.delete('growthStart');url.searchParams.delete('growthEnd')
 if(state.reading&&state.page!=='home')url.searchParams.set('read','1');else url.searchParams.delete('read')
 if(state.topic&&state.topic!==firstTopic(state.page))url.searchParams.set('tab',state.topic);else url.searchParams.delete('tab')
 for(const [field,param] of Object.entries(parameters)){
  const value=state[field as keyof Observation]
  if(value===defaults[field as keyof Observation])url.searchParams.delete(param)
  else url.searchParams.set(param,String(value))
 }
 if(state.explorations.length)url.searchParams.set('explore',state.explorations.join(','));else url.searchParams.delete('explore')
 if(Object.keys(state.lenses).length)url.searchParams.set('lenses',JSON.stringify(state.lenses));else url.searchParams.delete('lenses')
 if(panels.length)url.searchParams.set('panels',panels.join(','));else url.searchParams.delete('panels')
 url.hash=state.anchor===getPage(state.page).anchor?'':state.anchor
 return url
}
