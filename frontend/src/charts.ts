/** A+ 分类色板：与 styles/tokens.css 的 --c1…--c12 同值（ECharts 与 HTML 图例都需要具体色值，所以这里镜像一份）。
 *  顺序沿用旧版的位置语义：[0] 基础系列（石板蓝）、[1] 焦点（锈红）、[2] 青；旧色到新色的对应见 chartSkin.ts。 */
export const colors=['#355E7A','#AD5136','#4F8F8B','#B7A06A','#8C6A9F','#6F9A5E','#A8606E','#5E7FA8','#C98B5B','#7D93A3','#6C8C7B','#B5A99A']
export function sportColor(s:string){const map:Record<string,string>={Athletics:'#355E7A',Swimming:'#4F8F8B',Gymnastics:'#8C6A9F',Cycling:'#B7A06A',Rowing:'#6F9A5E',Shooting:'#C98B5B',Football:'#5E7FA8',Wrestling:'#A8606E',Canoeing:'#6C8C7B',Fencing:'#AD5136',Other:'#B5A99A'};return map[s]||colors[[...s].reduce((a,c)=>a+c.charCodeAt(0),0)%colors.length]}
export const nameOf=(d:any,noc:string)=>d.meta.names[noc]||noc
export const sportName=(d:any,s:string)=>d.meta.sports[s]||s
export const pct=(n:number|null,digits=1)=>n==null?'—':(n*100).toFixed(digits)+'%'
export const num=(n:number|null)=>n==null?'—':n.toLocaleString('zh-CN')
export const baseGrid={left:54,right:28,top:24,bottom:42,containLabel:true}
export function lineOption(d:any,key:string,label:string){return {tooltip:{trigger:'axis',valueFormatter:(v:number)=>key.toLowerCase().includes('share')?pct(v):num(v)},grid:baseGrid,xAxis:{type:'category',data:d.timeline.map((r:any)=>r.year),boundaryGap:false,axisLine:{lineStyle:{color:'#b5bcb3'}},axisLabel:{interval:4,showMinLabel:true,showMaxLabel:true}},yAxis:{type:'value',name:label,axisLabel:{formatter:(v:number)=>key.toLowerCase().includes('share')?(v*100).toFixed(0)+'%':num(v)},splitLine:{lineStyle:{color:'#e3e5dc'}}},series:[{type:'line',data:d.timeline.map((r:any)=>r[key]),symbol:'circle',symbolSize:5,lineStyle:{width:2.5,color:colors[0]},itemStyle:{color:colors[0]},areaStyle:{color:colors[0],opacity:.07},smooth:false}]}}
export function rankOption(rows:any[],key:string,d:any,official=false){const values=rows.slice(0,12).reverse();return {tooltip:{trigger:'axis',axisPointer:{type:'shadow'}},grid:{...baseGrid,left:12,right:50,bottom:28},xAxis:{type:'value',name:official?'枚':'条',splitLine:{lineStyle:{color:'#e4e5de'}}},yAxis:{type:'category',data:values.map(r=>nameOf(d,r.noc)),axisLine:{show:false},axisTick:{show:false}},series:[{type:'bar',barWidth:15,data:values.map(r=>({value:r[key],itemStyle:{color:r.noc==='CHN'?colors[1]:colors[0],borderRadius:[0,3,3,0]}})),label:{show:true,position:'right',fontSize:11,color:'#344439'}}]}}
export function fingerprintOption(rows:any[],d:any,official=false){const total=rows.reduce((a,r)=>a+r.count,0);const values=[...rows].sort((a,b)=>b.count-a.count).slice(0,9).reverse();return {tooltip:{trigger:'axis',formatter:(p:any)=>`${p[0].name}<br/>${p[0].value}${official?' 枚':' 条'} · ${pct(p[0].value/total)}`},grid:{left:8,right:65,top:18,bottom:28,containLabel:true},xAxis:{type:'value',name:official?'枚':'条',splitLine:{lineStyle:{color:'#e3e5dc'}}},yAxis:{type:'category',data:values.map(r=>sportName(d,r.sport)),axisLine:{show:false},axisTick:{show:false}},series:[{type:'bar',data:values.map(r=>r.count),barWidth:14,itemStyle:{color:colors[0],borderRadius:[0,3,3,0]},label:{show:true,position:'right',formatter:(p:any)=>pct(p.value/total),fontSize:11}}]}}
export function riverOption(d:any,mode:string,selected:string){
 const top=d.flow.filter((r:any)=>r.year===2024).sort((a:any,b:any)=>b.count-a.count).slice(0,10).map((r:any)=>r.sport)
 const groups=[...new Set<string>([...top,'Weightlifting','Cricket',selected].filter(Boolean)),'Other']
 const totals=Object.fromEntries(d.timeline.map((r:any)=>[r.year,r.records]))
 const grouped:Record<string,number>={}
 for(const r of d.flow){
   const sport=groups.includes(r.sport)?r.sport:'Other'
   const key=r.year+'|'+sport
   grouped[key]=(grouped[key]||0)+r.count
 }
 const label=(sport:string)=>sport==='Other'?'其他':sportName(d,sport)
 const values=d.meta.years.flatMap((year:number)=>groups.map(sport=>{
   const count=grouped[year+'|'+sport]||0
   return [Date.UTC(year,6,1),mode==='share'?100*count/totals[year]:count,label(sport)]
 }))
 return {
   color:groups.map(sportColor),
   tooltip:{trigger:'axis',formatter:(p:any)=>{
     const list=Array.isArray(p)?p:[p]
     const year=new Date(list[0]?.value?.[0]).getUTCFullYear()
     return year+'届<br/>'+list.filter((r:any)=>r.value?.[1]>0).map((r:any)=>
       r.marker+r.value[2]+': '+(mode==='share'?r.value[1].toFixed(1)+'%':num(Math.round(r.value[1]))+' 条'),
     ).join('<br/>')
   }},
   legend:{top:0,left:0,itemWidth:12,itemHeight:8,textStyle:{fontSize:11},data:groups.map(label)},
   graphic:[1896,1924,1948,1972,1996,2024].map(year=>({
     type:'text',...(year===2024?{right:'5%'}:{left:(5+(year-1896)/128*90)+'%'}),bottom:7,
     style:{text:String(year),fontFamily:'Atlas Numerals, Arial, Microsoft YaHei, sans-serif',fontSize:12,fill:'#526b77',align:year===2024?'right':'left'},
   })),
   singleAxis:{left:'5%',right:'5%',top:74,bottom:32,type:'time',min:Date.UTC(1896,6,1),max:Date.UTC(2024,6,1),axisLabel:{show:false},axisTick:{show:false},splitLine:{show:false},axisLine:{lineStyle:{color:'#c7cec1'}}},
   series:[{type:'themeRiver',data:values,emphasis:{focus:'self'},label:{show:false},itemStyle:{opacity:.85},boundaryGap:['1%','1%']}],
 }
}
