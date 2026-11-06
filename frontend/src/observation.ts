import {inject,reactive,type InjectionKey} from 'vue'
import type {BodyMetric,BodyScale} from './body'
import type {LedgerScope,MedalBasis,MedalMetric} from './editionLens'
import {getPage,firstTopic,readLocation,type PageId} from './navigation'

export interface Observation {
 page:PageId;topic:string
 year:number;country:string;sport:string;basis:'records'|'official';rankBasis:'records'|'official';rankMetric:MedalMetric
 compareMode:'country'|'year';compareCountry:string;compareYear:number;bodyBasis:'records'|'official';bodyMetric:BodyMetric;bodyScale:BodyScale
 ledgerScope:LedgerScope;ledgerBasis:MedalBasis;ledgerMetric:MedalMetric;bridgeMetric:MedalMetric;journeyMetric:BodyMetric;journeyCountry:string
 anchor:string;explorations:string[]
}
export const defaults:Observation={page:'home',topic:'',year:2024,country:'CHN',sport:'Swimming',basis:'official',rankBasis:'records',rankMetric:'total',compareMode:'country',compareCountry:'JPN',compareYear:2016,bodyBasis:'official',bodyMetric:'total',bodyScale:'count',ledgerScope:'cumulative',ledgerBasis:'medals',ledgerMetric:'total',bridgeMetric:'gold',journeyMetric:'total',journeyCountry:'',anchor:'intro',explorations:[]}
const key:InjectionKey<Observation>=Symbol('olympic-observation')
export const observationKey=key
export function useObservation(){return inject(key,()=>reactive({...defaults,explorations:[]}),true)}
const parameters:Record<keyof Omit<Observation,'anchor'|'explorations'|'page'|'topic'>,string>={year:'year',country:'noc',sport:'sport',basis:'basis',rankBasis:'rankBasis',rankMetric:'rankMetric',compareMode:'bodyCompare',compareCountry:'compare',compareYear:'compareYear',bodyBasis:'bodyBasis',bodyMetric:'medal',bodyScale:'scale',ledgerScope:'ledgerScope',ledgerBasis:'ledgerBasis',ledgerMetric:'ledgerMetric',bridgeMetric:'bridgeMetric',journeyMetric:'journeyMetric',journeyCountry:'journey'}
const choices:Partial<Record<keyof Observation,string[]>>={basis:['records','official'],rankBasis:['records','official'],rankMetric:['gold','total'],compareMode:['country','year'],bodyBasis:['records','official'],bodyMetric:['gold','silver','bronze','total'],bodyScale:['count','share','pool'],ledgerScope:['edition','cumulative'],ledgerBasis:['records','medals'],ledgerMetric:['gold','total'],bridgeMetric:['gold','total'],journeyMetric:['gold','silver','bronze','total']}
export function readObservation(url:URL):Observation {
 const state={...defaults,explorations:[]} as Observation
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
 let anchor=''
 try{anchor=decodeURIComponent(url.hash.slice(1))}catch{/* 非法编码忽略，仍能打开页面。 */}
 if(/^[a-z][a-z0-9-]{0,70}$/.test(anchor))state.anchor=anchor
 state.explorations=(url.searchParams.get('explore')??'').split(',').filter(s=>['landscape','countries','women','sports','lab','quality','body-context','journey-index','journey-waiting','profiles','lab-counts','host-more','quality-identity'].includes(s))
 Object.assign(state,readLocation(url,/^[a-z][a-z0-9-]{0,70}$/.test(anchor)?anchor:''))
 return state
}
export function observationURL(state:Observation,panels:string[],base=location.href){
 const url=new URL(base)
 url.pathname=getPage(state.page).path
 url.searchParams.delete('view')
 if(state.topic&&state.topic!==firstTopic(state.page))url.searchParams.set('tab',state.topic);else url.searchParams.delete('tab')
 for(const [field,param] of Object.entries(parameters)){
  const value=state[field as keyof Observation]
  if(value===defaults[field as keyof Observation])url.searchParams.delete(param)
  else url.searchParams.set(param,String(value))
 }
 if(state.explorations.length)url.searchParams.set('explore',state.explorations.join(','));else url.searchParams.delete('explore')
 if(panels.length)url.searchParams.set('panels',panels.join(','));else url.searchParams.delete('panels')
 url.hash=state.anchor===getPage(state.page).anchor?'':state.anchor
 return url
}
