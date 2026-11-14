<script setup lang="ts">
import {ref,computed,inject,onMounted,onBeforeUnmount,watch,nextTick,useId,type Ref} from 'vue'
import * as echarts from '../chartEngine'
import {Download,Maximize2,X,RotateCcw} from 'lucide-vue-next'
import {CHART_FONT_FAMILY,NUMERIC_FAMILY,embedSvgNumerals} from '../typography'
import {fitChart} from '../chartPresentation'
import {liquidChart,liquidChartIdentity} from '../liquidCharts'
const props=withDefaults(defineProps<{option:any;label:string;height?:number;source?:string;reading?:string;interaction?:string|false;minWidth?:number;compact?:boolean}>(),{height:350,source:'赛题 CSV · 排除1906 · 记录口径',interaction:undefined,minWidth:0,compact:false})
const emit=defineEmits<{select:[params:any];ready:[instance:echarts.ECharts]}>()
const el=ref<HTMLElement>();let chart:echarts.ECharts|undefined;let observer:ResizeObserver|undefined
const dialog=ref<HTMLDialogElement>(),expandedEl=ref<HTMLElement>();let expandedChart:echarts.ECharts|undefined
const scroll=ref<HTMLElement>(),scrollable=ref(false)
let visibility:IntersectionObserver|undefined
const readingId=useId()
const exporting=ref(false),exportError=ref('')
const version=inject<Ref<string>>('atlas-version',ref(''))
const colourScale=computed(()=>props.minWidth&&props.option.visualMap?.inRange?.color?props.option.visualMap:undefined)
const empty=computed(()=>Array.isArray(props.option.series)&&props.option.series.length>0
 &&props.option.series.every((series:any)=>Array.isArray(series.data)&&!series.data.some((value:any)=>value!=null)))
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
const identity=computed(()=>liquidChartIdentity(props.option))
function options(instance:echarts.ECharts,large=false){
 const option=liquidChart(fitChart(props.option,instance.getWidth(),props.compact&&!large))
 if(colourScale.value&&!large)option.visualMap={...option.visualMap,show:false}
 return {
  backgroundColor:'transparent',animationDuration:760,animationDurationUpdate:460,animationEasing:'cubicOut',...option,animation:!reduced,
  textStyle:{fontSize:large?13:12,color:'#5b685f',...option.textStyle,fontFamily:CHART_FONT_FAMILY},
  tooltip:{backgroundColor:'#f9fcfff0',borderColor:'#ffffff',padding:[10,12],...option.tooltip,confine:true,extraCssText:'max-width:min(350px,calc(100vw - 58px));white-space:normal;overflow-wrap:anywhere;line-height:1.8;border-radius:14px;backdrop-filter:blur(18px) saturate(145%);box-shadow:inset 0 1px 1px #fff,0 8px 28px #253d4b24;',textStyle:{fontSize:13,color:'#355265',...option.tooltip?.textStyle,fontFamily:CHART_FONT_FAMILY}},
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
 emit('ready',chart)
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
async function expand(){dialog.value?.showModal();await nextTick();expandedChart=echarts.init(expandedEl.value!,undefined,{renderer:'svg'});expandedChart.setOption(options(expandedChart,true));expandedChart.on('click',p=>emit('select',p));emit('ready',expandedChart);observer?.observe(expandedEl.value!)}
function close(){if(expandedEl.value)observer?.unobserve(expandedEl.value);expandedChart?.dispose();expandedChart=undefined;dialog.value?.close()}
function restore(){chart?.dispatchAction({type:'restore'})}
async function download(){
 if(exporting.value)return
 exporting.value=true;exportError.value=''
 try{
 initialize()
 if(!chart)throw Error('图表尚未就绪')
 await document.fonts.ready
 await nextTick()
 chart.getZr().flush()
 // 浏览器已正确转义DOM属性。直接序列化实际SVG，避免再次解析库拼接的XML字符串。
 const rendered=el.value?.querySelector('svg')
 if(!rendered)throw Error('图形尚未绘制')
 const doc=new DOMParser().parseFromString(new XMLSerializer().serializeToString(rendered),'image/svg+xml');
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw Error('图形格式无效')
 const svg=doc.documentElement,w=chart.getWidth(),h=chart.getHeight();
 const context=document.createElement('canvas').getContext('2d')!
 function wrap(value:string,size:number){context.font=`${size}px ${CHART_FONT_FAMILY}`;const lines:string[]=[];let line='';for(const char of Array.from(value)){if(char==='\n'||(line&&context.measureText(line+char).width>w-24)){lines.push(line);line=char==='\n'?'':char}else line+=char}if(line)lines.push(line);return lines}
 const sourceWithVersion=[props.source,version.value&&'数据版本 '+version.value].filter(Boolean).join(' · ')
 const titles=wrap(props.label,15),sources=wrap(sourceWithVersion,12),top=20+titles.length*22,total=top+h+22+sources.length*18
 const group=doc.createElementNS('http://www.w3.org/2000/svg','g');group.setAttribute('transform',`translate(0 ${top})`);
 while(svg.firstChild)group.appendChild(svg.firstChild);svg.appendChild(group);
 svg.setAttribute('width',String(w));svg.setAttribute('height',String(total));svg.setAttribute('viewBox',`0 0 ${w} ${total}`);
 const background=doc.createElementNS('http://www.w3.org/2000/svg','rect');background.setAttribute('width',String(w));background.setAttribute('height',String(total));background.setAttribute('fill','#faf8f2');svg.prepend(background)
 for(const [lines,y,size,step] of [[titles,25,15,22],[sources,top+h+20,12,18]] as const)lines.forEach((text,index)=>{const t=doc.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('x','12');t.setAttribute('y',String(y+index*step));t.setAttribute('fill','#253e32');t.setAttribute('font-family',CHART_FONT_FAMILY);t.setAttribute('font-size',String(size));t.textContent=text;svg.appendChild(t)})
 for(const [tag,value] of [['title',props.label],['desc',[props.reading,props.source].filter(Boolean).join('；')],['metadata',JSON.stringify({url:location.href,version:version.value})]]){const node=doc.createElementNS('http://www.w3.org/2000/svg',tag!);node.textContent=value!;svg.prepend(node)}
 await embedSvgNumerals(svg);
 const serialized=new XMLSerializer().serializeToString(svg)
 if(new DOMParser().parseFromString(serialized,'image/svg+xml').querySelector('parsererror'))throw Error('导出文件未通过格式检查')
 const url=URL.createObjectURL(new Blob([serialized],{type:'image/svg+xml;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=props.label.replace(/[<>:"/\\|?*]/g,'_')+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch{exportError.value='图表导出暂未完成，请稍后重试。'}finally{exporting.value=false}
}
defineExpose({getInstance:()=>chart})
</script>
<template>
 <figure class="chart-figure" :data-chart-kind="identity.kind" :class="{'chart-figure--compact':compact}">
  <div class="chart-heading"><div class="chart-title"><span class="chart-mark" aria-hidden="true"><img :src="'/media/chart-emblems/'+identity.kind+'.webp'" alt="" width="96" height="96" loading="lazy" decoding="async"/></span><div><figcaption>{{label}}</figcaption><span v-if="!compact" class="chart-kind">{{identity.label}}</span></div></div><div class="chart-tools">
   <button class="icon-button" @click="restore" :aria-label="'重置'+label" title="重置本图图例与缩放"><RotateCcw :size="13"/></button>
   <button class="icon-button" @click="expand" :aria-label="'放大'+label" title="放大查看"><Maximize2 :size="14"/></button>
   <button class="icon-button" @click="download" :disabled="exporting" :aria-label="'导出'+label+'的SVG'" title="导出 SVG"><Download :size="14"/></button>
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
  <p v-if="interaction!==false" class="chart-action"><span v-if="scrollable">← 横向滑动可看全图 → · </span>{{interaction||'触碰图形查看数值 · 右上角可放大'}}</p>
  <p v-if="source" class="chart-source">{{source}}</p>
  <p v-if="exportError" class="api-error" role="alert">{{exportError}}</p>
  <dialog ref="dialog" class="chart-dialog" @cancel="close" @click="($event.target===dialog)&&close()">
   <div class="modal-heading"><h2>{{label}}</h2><button class="icon-button" @click="close" aria-label="关闭放大图表"><X :size="22"/></button></div>
   <p v-if="reading" class="chart-reading">{{reading}}</p>
   <div ref="expandedEl" class="expanded-chart" role="img" :aria-label="label+'放大视图'"></div><p v-if="source" class="chart-source">{{source}}</p>
  </dialog>
 </figure>
</template>
