import {colors} from './charts'

type Series=Record<string,any>
const list=(value:any):Series[]=>Array.isArray(value)?value:value?[value]:[]

/** Shape and color are presentation only; values, stacking, scales and interpolation are preserved. */
export function liquidChartIdentity(option:any){
  const series=list(option.series),types=new Set(series.map(s=>s.type))
  if(types.has('themeRiver'))return {kind:'river',label:'项目之河',path:'M2 8C10 0 16 17 30 7M2 14C12 4 19 23 30 13M2 20C14 11 20 28 30 19'}
  if(types.has('heatmap'))return {kind:'matrix',label:'光谱矩阵',path:'M3 3h6v6H3zM13 3h6v6h-6zM23 3h6v6h-6zM3 13h6v6H3zM13 13h6v6h-6zM23 13h6v6h-6z'}
  if(types.has('scatter'))return {kind:'scatter',label:'分布透镜',path:'M7 17a3 3 0 1 0 .01 0M18 6a4 4 0 1 0 .01 0M25 18a2 2 0 1 0 .01 0'}
  if(types.has('bar')&&types.has('line'))return {kind:'mixed',label:'双重观察',path:'M4 22V12h5v10M14 22V7h5v15M24 22V3h5v19M3 9l12-5 12 5'}
  if(types.has('bar')){
    const stacked=series.some(s=>s.stack)
    return {kind:stacked?'stacked':'bar',label:stacked?'结构对照':'数量对照',path:stacked?'M3 5h26v5H3zM3 15h26v5H3zM13 5v5M21 15v5':'M4 22V12h5v10zM14 22V7h5v15zM24 22V3h5v19z'}
  }
  if(types.has('line'))return {kind:series.some(s=>s.areaStyle)?'area':'line',label:'时间走势',path:'M2 21l7-8 6 3L24 5l6 3M2 25h28'}
  return {kind:'custom',label:'关系观察',path:'M5 6h7v7H5zM21 16h7v7h-7zM12 9h12v7M8 13v7h13'}
}

function mix(color:unknown,white:number,alpha?:number){
  if(typeof color!=='string'||!/^#[\da-f]{6}$/i.test(color))return color
  const value=parseInt(color.slice(1),16),target=white>=0?255:0,amount=Math.abs(white)
  const rgb=[value>>16,(value>>8)&255,value&255].map(c=>Math.round(c+(target-c)*amount))
  return alpha===undefined?'#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join(''):`rgba(${rgb.join(',')},${alpha})`
}
function prism(color:unknown,horizontal=false){
  if(typeof color!=='string'||!/^#[\da-f]{6}$/i.test(color))return color
  return {type:'linear',x:0,y:0,x2:horizontal?0:1,y2:horizontal?1:0,colorStops:[
    {offset:0,color:mix(color,.38)},{offset:.4,color},{offset:.58,color:mix(color,.16)},{offset:1,color:mix(color,-.1)},
  ]}
}
function lens(color:unknown){
  if(typeof color!=='string'||!/^#[\da-f]{6}$/i.test(color))return color
  return {type:'radial',x:.3,y:.24,r:.85,colorStops:[
    {offset:0,color:mix(color,.58)},{offset:.38,color:mix(color,.15)},{offset:1,color:mix(color,-.15)},
  ]}
}
function styleData(data:any,paint:(color:unknown)=>unknown){
  if(!Array.isArray(data))return data
  return data.map(item=>item&&typeof item==='object'&&!Array.isArray(item)&&item.itemStyle?.color
    ?{...item,itemStyle:{...item.itemStyle,color:paint(item.itemStyle.color)}}:item)
}

export function liquidChart(option:any){
  const palette=option.color??colors
  return {...option,series:list(option.series).map((series,index)=>{
    const fallback=Array.isArray(palette)?palette[index%palette.length]:colors[index%colors.length]
    const colour=series.itemStyle?.color??series.lineStyle?.color??fallback
    const item=series.itemStyle??{},emphasis=series.emphasis??{}
    if(series.type==='bar'){
      const horizontal=list(option.yAxis).some(axis=>axis.type==='category')
      const paint=(value:unknown)=>prism(value,horizontal)
      return {...series,
        itemStyle:{borderRadius:series.stack?2:horizontal?[0,5,5,0]:[5,5,0,0],borderColor:'#ffffff70',borderWidth:.6,
          shadowBlur:4,shadowColor:'#37557b18',shadowOffsetY:2,...item,...(!option.visualMap?{color:paint(colour)}:{})},
        data:styleData(series.data,paint),
        emphasis:{focus:'self',...emphasis,itemStyle:{shadowBlur:10,shadowColor:'#37557b32',...emphasis.itemStyle}},
      }
    }
    if(series.type==='scatter')return {...series,
      itemStyle:{borderColor:'#ffffffc9',borderWidth:1,shadowBlur:5,shadowColor:'#37557b20',...item,...(!option.visualMap?{color:lens(colour)}:{})},
      data:styleData(series.data,lens),
      emphasis:{...emphasis,itemStyle:{shadowBlur:12,shadowColor:'#37557b38',...emphasis.itemStyle}},
    }
    if(series.type==='line'){
      const areaColour=series.areaStyle?.color??colour
      return {...series,
        lineStyle:{width:2.6,shadowBlur:3,shadowColor:mix(colour,0,.17),shadowOffsetY:2,...series.lineStyle},
        itemStyle:{borderWidth:1,borderColor:'#fff',...item},
        ...(series.areaStyle?{areaStyle:{...series.areaStyle,color:typeof areaColour==='string'&&/^#[\da-f]{6}$/i.test(areaColour)
          ?{type:'linear',x:0,y:0,x2:0,y2:1,colorStops:[{offset:0,color:mix(areaColour,.12,.68)},{offset:1,color:mix(areaColour,.2,.06)}]}:areaColour}}:{}),
      }
    }
    if(series.type==='heatmap')return {...series,itemStyle:{borderColor:'#ffffff8c',borderWidth:1,...item},
      emphasis:{...emphasis,itemStyle:{borderColor:'#fff',borderWidth:2,shadowBlur:8,shadowColor:'#37557b40',...emphasis.itemStyle}}}
    if(series.type==='themeRiver')return {...series,itemStyle:{borderColor:'#ffffff90',borderWidth:.75,...item},
      emphasis:{focus:'self',...emphasis,itemStyle:{shadowBlur:10,shadowColor:'#37557b30',...emphasis.itemStyle}}}
    return series
  })}
}
