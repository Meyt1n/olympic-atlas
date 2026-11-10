<script setup lang="ts">
import {ref,computed,onMounted,onBeforeUnmount,watch,nextTick,useId} from 'vue'
import * as echarts from 'echarts'
import {Download,Maximize2,X,RotateCcw} from 'lucide-vue-next'
import {CHART_FONT_FAMILY,NUMERIC_FAMILY,embedSvgNumerals} from '../typography'
import {fitChart} from '../chartPresentation'
const props=withDefaults(defineProps<{option:any;label:string;height?:number;source?:string;reading?:string;interaction?:string;minWidth?:number;compact?:boolean}>(),{height:350,source:'赛题 CSV · 排除1906 · 记录口径',minWidth:0,compact:false})
const emit=defineEmits<{select:[params:any]}>()
const el=ref<HTMLElement>();let chart:echarts.ECharts|undefined;let observer:ResizeObserver|undefined
const dialog=ref<HTMLDialogElement>(),expandedEl=ref<HTMLElement>();let expandedChart:echarts.ECharts|undefined
const scroll=ref<HTMLElement>(),scrollable=ref(false)
let visibility:IntersectionObserver|undefined
const readingId=useId()
const colourScale=computed(()=>props.minWidth&&props.option.visualMap?.inRange?.color?props.option.visualMap:undefined)
const empty=computed(()=>Array.isArray(props.option.series)&&props.option.series.length>0
 &&props.option.series.every((series:any)=>Array.isArray(series.data)&&!series.data.some((value:any)=>value!=null)))
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
function options(instance:echarts.ECharts,large=false){
 const option=fitChart(props.option,instance.getWidth(),props.compact&&!large)
 if(colourScale.value&&!large)option.visualMap={...option.visualMap,show:false}
 return {
  backgroundColor:'transparent',animation:!reduced,animationDurationUpdate:400,...option,
  textStyle:{fontSize:large?13:12,color:'#5b685f',...option.textStyle,fontFamily:CHART_FONT_FAMILY},
  tooltip:{...option.tooltip,confine:true,textStyle:{...option.tooltip?.textStyle,fontFamily:CHART_FONT_FAMILY}},
 }
}
function update(){
 if(chart)chart.setOption(options(chart),true)
 if(expandedChart)expandedChart.setOption(options(expandedChart,true),true)
}
function resize(){
 scrollable.value=Boolean(scroll.value&&scroll.value.scrollWidth>scroll.value.clientWidth+2)
 if(chart){chart.resize();chart.setOption(options(chart))}
 if(expandedChart){expandedChart.resize();expandedChart.setOption(options(expandedChart,true))}
}
function initialize(){
 if(chart||!el.value?.clientWidth)return
 chart=echarts.init(el.value!,undefined,{renderer:'svg'})
 update()
 chart.on('click',p=>emit('select',p))
 visibility?.disconnect()
}
onMounted(()=>{
 visibility=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))initialize()},{rootMargin:'500px'})
 visibility.observe(el.value!)
 observer=new ResizeObserver(resize)
 observer.observe(el.value!)
 observer.observe(scroll.value!)
 document.fonts.load(`400 12px "${NUMERIC_FAMILY}"`,'0123456789').then(()=>{if(chart&&!chart.isDisposed())resize()})
})
watch(()=>props.option,()=>nextTick(update),{deep:true})
onBeforeUnmount(()=>{visibility?.disconnect();observer?.disconnect();chart?.dispose();expandedChart?.dispose()})
async function expand(){dialog.value?.showModal();await nextTick();expandedChart=echarts.init(expandedEl.value!,undefined,{renderer:'svg'});expandedChart.setOption(options(expandedChart,true));expandedChart.on('click',p=>emit('select',p));observer?.observe(expandedEl.value!)}
function close(){if(expandedEl.value)observer?.unobserve(expandedEl.value);expandedChart?.dispose();expandedChart=undefined;dialog.value?.close()}
function restore(){chart?.dispatchAction({type:'restore'})}
async function download(){
 initialize()
 if(!chart)return;
 await document.fonts.ready
 const uri=chart.getDataURL({type:'svg',backgroundColor:'#faf8f2'});
 const doc=new DOMParser().parseFromString(decodeURIComponent(uri.slice(uri.indexOf(',')+1)),'image/svg+xml');
 const svg=doc.documentElement,w=chart.getWidth(),h=chart.getHeight();
 const context=document.createElement('canvas').getContext('2d')!
 function wrap(value:string,size:number){context.font=`${size}px ${CHART_FONT_FAMILY}`;const lines:string[]=[];let line='';for(const char of Array.from(value)){if(char==='\n'||(line&&context.measureText(line+char).width>w-24)){lines.push(line);line=char==='\n'?'':char}else line+=char}if(line)lines.push(line);return lines}
 const titles=wrap(props.label,15),sources=wrap(props.source,10),top=20+titles.length*22,total=top+h+22+sources.length*16
 const group=doc.createElementNS('http://www.w3.org/2000/svg','g');group.setAttribute('transform',`translate(0 ${top})`);
 while(svg.firstChild)group.appendChild(svg.firstChild);svg.appendChild(group);
 svg.setAttribute('height',String(total));svg.setAttribute('viewBox',`0 0 ${w} ${total}`);
 const background=doc.createElementNS('http://www.w3.org/2000/svg','rect');background.setAttribute('width',String(w));background.setAttribute('height',String(total));background.setAttribute('fill','#faf8f2');svg.prepend(background)
 for(const [lines,y,size,step] of [[titles,25,15,22],[sources,top+h+20,10,16]] as const)lines.forEach((text,index)=>{const t=doc.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('x','12');t.setAttribute('y',String(y+index*step));t.setAttribute('fill','#253e32');t.setAttribute('font-family',CHART_FONT_FAMILY);t.setAttribute('font-size',String(size));t.textContent=text;svg.appendChild(t)})
 await embedSvgNumerals(svg);
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=props.label+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
defineExpose({getInstance:()=>chart})
</script>
<template>
 <figure class="chart-figure">
  <div class="chart-heading"><figcaption>{{label}}</figcaption><div class="chart-tools">
   <button class="icon-button" @click="restore" :aria-label="'重置'+label" title="重置图表"><RotateCcw :size="13"/></button>
   <button class="icon-button" @click="expand" :aria-label="'放大'+label" title="放大查看"><Maximize2 :size="14"/></button>
   <button class="icon-button" @click="download" :aria-label="'导出'+label+'的SVG'" title="导出 SVG"><Download :size="14"/></button>
  </div></div>
  <p v-if="reading" :id="readingId" class="chart-reading"><span>看什么</span>{{reading}}</p>
  <p v-if="empty" class="chart-empty" role="status">当前范围没有可绘制的记录，可切换届次、代表团或项目。</p>
  <div ref="scroll" class="chart-scroll" :tabindex="scrollable?0:undefined" :aria-label="scrollable?label+'，可横向滚动':undefined">
   <div ref="el" class="chart-canvas" :style="{height:height+'px',minWidth:minWidth?minWidth+'px':undefined}" role="img" :aria-label="label" :aria-describedby="reading?readingId:undefined"></div>
  </div>
  <div v-if="colourScale" class="chart-colour-key">
   <span>{{colourScale.text?.[1]??colourScale.min}}</span>
   <i :style="{background:'linear-gradient(90deg,'+colourScale.inRange.color.join(',')+')'}"></i>
   <span>{{colourScale.text?.[0]??colourScale.max}}</span>
  </div>
  <p class="chart-action"><span v-if="scrollable">← 横向滑动可看全图 → · </span>{{interaction||'触碰图形查看数值 · 右上角可放大'}}</p>
  <p class="chart-source">{{source}}</p>
  <dialog ref="dialog" class="chart-dialog" @cancel="close">
   <div class="modal-heading"><h2>{{label}}</h2><button class="icon-button" @click="close" aria-label="关闭放大图表"><X :size="22"/></button></div>
   <p v-if="reading" class="chart-reading">{{reading}}</p>
   <div ref="expandedEl" class="expanded-chart" role="img" :aria-label="label+'放大视图'"></div><p class="chart-source">{{source}}</p>
  </dialog>
 </figure>
</template>
