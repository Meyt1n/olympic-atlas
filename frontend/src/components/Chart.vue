<script setup lang="ts">
import {ref,onMounted,onBeforeUnmount,watch,nextTick} from 'vue'
import * as echarts from 'echarts'
import {Download,Maximize2,X,RotateCcw} from 'lucide-vue-next'
import {CHART_FONT_FAMILY,NUMERIC_FAMILY,embedSvgNumerals} from '../typography'
const props=withDefaults(defineProps<{option:any;label:string;height?:number;source?:string}>(),{height:350,source:'赛题 CSV · 排除1906 · 记录口径'})
const emit=defineEmits<{select:[params:any]}>()
const el=ref<HTMLElement>();let chart:echarts.ECharts|undefined;let observer:ResizeObserver|undefined
const dialog=ref<HTMLDialogElement>(),expandedEl=ref<HTMLElement>();let expandedChart:echarts.ECharts|undefined
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
function options(large=false){return {backgroundColor:'transparent',animation:!reduced,animationDurationUpdate:400,...props.option,textStyle:{fontSize:large?13:12,color:'#5b685f',...props.option.textStyle,fontFamily:CHART_FONT_FAMILY},tooltip:{...props.option.tooltip,textStyle:{...props.option.tooltip?.textStyle,fontFamily:CHART_FONT_FAMILY}}}}
function update(){chart?.setOption(options(),true);expandedChart?.setOption(options(true),true);}
onMounted(()=>{chart=echarts.init(el.value!,undefined,{renderer:'svg'});update();chart.on('click',p=>emit('select',p));observer=new ResizeObserver(()=>chart?.resize());observer.observe(el.value!);document.fonts.load(`400 12px "${NUMERIC_FAMILY}"`,'0123456789').then(()=>{if(chart&&!chart.isDisposed()){chart.resize();update()}});})
watch(()=>props.option,()=>nextTick(update),{deep:true})
onBeforeUnmount(()=>{observer?.disconnect();chart?.dispose();expandedChart?.dispose()})
async function expand(){dialog.value?.showModal();await nextTick();expandedChart=echarts.init(expandedEl.value!,undefined,{renderer:'svg'});expandedChart.setOption(options(true));expandedChart.on('click',p=>emit('select',p));}
function close(){expandedChart?.dispose();expandedChart=undefined;dialog.value?.close()}
function restore(){chart?.dispatchAction({type:'restore'})}
async function download(){
 if(!chart)return;
 const uri=chart.getDataURL({type:'svg',backgroundColor:'#faf8f2'});
 const doc=new DOMParser().parseFromString(decodeURIComponent(uri.slice(uri.indexOf(',')+1)),'image/svg+xml');
 const svg=doc.documentElement,w=chart.getWidth(),h=chart.getHeight();
 const group=doc.createElementNS('http://www.w3.org/2000/svg','g');group.setAttribute('transform','translate(0 43)');
 while(svg.firstChild)group.appendChild(svg.firstChild);svg.appendChild(group);
 svg.setAttribute('height',String(h+100));svg.setAttribute('viewBox',`0 0 ${w} ${h+100}`);
 for(const [text,y,size] of [[props.label,25,15],[props.source,h+70,10]] as const){const t=doc.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('x','12');t.setAttribute('y',String(y));t.setAttribute('fill','#253e32');t.setAttribute('font-family',CHART_FONT_FAMILY);t.setAttribute('font-size',String(size));t.textContent=text;svg.appendChild(t);}
 await embedSvgNumerals(svg);
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=props.label+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
defineExpose({getInstance:()=>chart})
</script>
<template><figure class="chart-figure"><div class="chart-heading"><figcaption>{{label}}</figcaption><div class="chart-tools"><button class="icon-button" @click="restore" :aria-label="'重置'+label" title="重置图表"><RotateCcw :size="13"/></button><button class="icon-button" @click="expand" :aria-label="'放大'+label" title="放大查看"><Maximize2 :size="14"/></button><button class="icon-button" @click="download" :aria-label="'导出'+label+'的SVG'" title="导出 SVG"><Download :size="14"/></button></div></div><div ref="el" class="chart-canvas" :style="{height:height+'px'}" role="img" :aria-label="label"></div><p class="chart-source">{{source}}</p><dialog ref="dialog" class="chart-dialog" @cancel="close"><div class="modal-heading"><h2>{{label}}</h2><button class="icon-button" @click="close" aria-label="关闭放大图表"><X :size="22"/></button></div><div ref="expandedEl" class="expanded-chart" role="img" :aria-label="label+'放大视图'"></div><p class="chart-source">{{source}}</p></dialog></figure></template>
