import {CHART_FONT_FAMILY} from './typography'

const measure=document.createElement('canvas').getContext('2d')!

/** Keep axes, legends and labels inside the available drawing area. */
export function fitChart(option:any,width:number,compact=false){
  const result={...option}
  const list=(value:any)=>Array.isArray(value)?value:[value]
  const singleGrid=option.grid&&!Array.isArray(option.grid)
  let legendHeight=0

  if(option.legend){
    const legends=list(option.legend).map((legend:any)=>{
      const size=Math.max(legend.textStyle?.fontSize??12,compact?11:12)
      measure.font=size+'px '+CHART_FONT_FAMILY
      const names=legend.data??list(option.series??[]).filter((series:any)=>series.name).map((series:any)=>series.name)
      let rows=1,used=0
      for(const item of names){
        const name=typeof item==='string'?item:item.name
        const itemWidth=measure.measureText(name).width+(legend.itemWidth??12)+18
        if(used&&used+itemWidth>width-24){rows++;used=0}
        used+=itemWidth
      }
      legendHeight=Math.max(legendHeight,rows*22)
      return {
        ...legend,type:'plain',left:0,right:10,top:0,itemGap:12,
        textStyle:{...legend.textStyle,fontSize:size,fontFamily:CHART_FONT_FAMILY},
      }
    })
    result.legend=Array.isArray(option.legend)?legends:legends[0]
  }

  for(const key of ['xAxis','yAxis']){
    if(!option[key])continue
    const axes=list(option[key]).map((axis:any)=>{
      const fitted={...axis,axisLabel:{...axis.axisLabel,fontSize:Math.max(axis.axisLabel?.fontSize??12,compact?11:12),hideOverlap:true}}
      if(axis.type==='value'||axis.type==='log'){
        fitted.axisLabel.showMinLabel=true
        fitted.axisLabel.showMaxLabel=true
      }
      if(singleGrid&&axis.name){
        if(key==='xAxis'){
          fitted.nameLocation='middle'
          fitted.nameGap=32
        }else if(!axis.nameLocation||axis.nameLocation==='end'){
          fitted.nameTextStyle={...axis.nameTextStyle,align:'left'}
        }
      }
      return fitted
    })
    result[key]=Array.isArray(option[key])?axes:axes[0]
  }

  if(singleGrid){
    const grid=option.grid
    const xNamed=list(option.xAxis??[]).some((axis:any)=>axis.name)
    const slider=list(option.dataZoom??[]).some((zoom:any)=>zoom.type==='slider')
    result.grid={
      ...grid,
      top:Math.max(Number(grid.top)||0,option.legend?legendHeight+34:compact?12:38),
      right:Math.max(Number(grid.right)||0,compact?14:32),
      bottom:Math.max(Number(grid.bottom)||0,xNamed?58:compact?24:32,slider?64:0),
      containLabel:true,
    }
  }
  if(option.singleAxis&&option.legend){
    result.singleAxis={...option.singleAxis,top:legendHeight+18}
  }

  result.series=list(option.series??[]).map((series:any)=>{
    if(series.type!=='scatter')return series
    return {
      ...series,
      labelLayout:{moveOverlap:'shiftY',hideOverlap:true,...series.labelLayout},
      emphasis:{...series.emphasis,label:{show:true,...series.emphasis?.label}},
    }
  })
  if(width<460&&result.grid&&!Array.isArray(result.grid)){
    result.grid.left=Math.min(Number(result.grid.left)||12,46)
    if(list(result.yAxis??[]).some((axis:any)=>axis.nameLocation==='middle'))result.grid.left=54
  }
  return result
}
