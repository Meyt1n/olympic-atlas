import {medalTotal,type JourneyData,type ProfileCase} from './olympicStories'
const selected=[
 {noc:'USA',year:2024,sport:'Swimming',label:'游泳',note:'追踪大学培养网络与跨国参赛经历。'},
 {noc:'CHN',year:2024,sport:'Table Tennis',label:'乒乓球',note:'从当届小项回看乒乓外交与项目记忆。'},
 {noc:'URS',year:1988,sport:'Gymnastics',label:'体操',note:'保留苏联自身轨迹，1992年独联体队另列。'},
 {noc:'GDR',year:1988,sport:'Swimming',label:'游泳',note:'与同期西德做对照，两个代码分别保留。'},
 {noc:'FRG',year:1988,sport:'Athletics',label:'田径',note:'观察西德自己的参赛与获奖路径。'},
 {noc:'GER',year:1992,sport:'Rowing',label:'赛艇',note:'定位德国重统一后的首届夏奥。'},
 {noc:'JPN',year:1964,sport:'Judo',label:'柔道',note:'从东京主办届读柔道进入奥运的历史。'},
 {noc:'KOR',year:2000,sport:'Taekwondo',label:'跆拳道',note:'从正式奖牌项目起点追问跨国传播。'},
]
export const representativeNOCs=selected.map(profile=>profile.noc)
export function buildProfiles(data:JourneyData):ProfileCase[]{
 const teams=selected.flatMap(profile=>{const row=data.teams.find(row=>row.noc===profile.noc);return row?[{profile,row}]:[]})
 const max=Math.max(1,...teams.flatMap(({row})=>row.points.map(medalTotal)))
 return teams.map(({profile,row})=>{
  const totals=row.points.map(point=>point?medalTotal(point):null)
  const location=(index:number)=>({x:4+index*144/(totals.length-1),y:37-(totals[index]??0)/max*32})
  let drawing=false
  const path=totals.map((value,index)=>{if(value===null){drawing=false;return ''}const p=location(index),part=(drawing?'L':'M')+p.x.toFixed(1)+','+p.y.toFixed(1);drawing=true;return part}).join('')
  const winIndex=totals.findIndex(value=>(value??0)>0)
  return {profile,row,path,start:location(row.points.findIndex(p=>p!==null)),win:winIndex<0?null:location(winIndex)}
 })
}
