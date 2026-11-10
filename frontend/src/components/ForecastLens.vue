<script setup lang="ts">
import {computed} from 'vue'
import Chart from './Chart.vue'
import AtlasTable from './AtlasTable.vue'
import {colors,nameOf,num} from '../charts'

const props=defineProps<{deep:any;d:any}>()
const forecast=computed(()=>props.deep?.forecast2028??null)

const chart=computed(()=>{
  const data=forecast.value
  if(!data)return {}
  const rows=[...data.rows].slice(0,12).reverse()
  return {
    tooltip:{trigger:'item',formatter:(p:any)=>{
      const row=p.data?.row
      if(!row)return ''
      const lines=[`${nameOf(props.d,row.noc)}（${row.noc}）`,
        `2024 实际 ${row.total2024} 枚`,
        `2028 基线 ${row.baseline} → 预测 ${row.prediction} 枚`,
        `80% 中央经验范围 ${row.lo10} – ${row.hi90} 枚`]
      if(row.hostBoost)lines.push(`含东道主乘数 ×${data.hostBoost.factor}`)
      return lines.join('<br/>')
    }},
    legend:{top:0,left:2,data:['基线预测','80% 范围下沿','80% 范围上沿'],itemWidth:12,itemHeight:8,textStyle:{fontSize:11}},
    grid:{left:8,right:66,top:44,bottom:28,containLabel:true},
    xAxis:{type:'value',name:'枚',max:Math.ceil(Math.max(...rows.map(r=>r.hi90))*1.12),splitLine:{lineStyle:{color:'#e4e5de'}}},
    yAxis:{type:'category',data:rows.map(r=>nameOf(props.d,r.noc)),axisTick:{show:false},axisLine:{show:false},axisLabel:{fontSize:12,color:'#334d3e'}},
    series:[
      {name:'基线预测',type:'bar',barWidth:16,data:rows.map(r=>({value:r.prediction,row:r,itemStyle:{color:r.hostBoost?colors[1]:colors[0],borderRadius:[0,3,3,0],opacity:.92}})),
        label:{show:true,position:'insideRight',formatter:(p:any)=>p.value>=55?num(p.value):'',fontSize:10.5,color:'#fffdf6'}},
      {name:'80% 范围下沿',type:'scatter',color:'#5b685f',symbol:'rect',symbolSize:[3,12],data:rows.map(r=>({value:r.lo10,row:r,itemStyle:{color:'#5b685f'}}))},
      {name:'80% 范围上沿',type:'scatter',color:'#5b685f',symbol:'rect',symbolSize:[3,12],data:rows.map(r=>({value:r.hi90,row:r,itemStyle:{color:'#5b685f'}}))},
    ],
  }
})

const backtest=computed(()=>forecast.value?.backtest)
const rowsTop=computed(()=>forecast.value?.rows.slice(0,8)??[])
const usa=computed(()=>forecast.value?.rows.find((row:any)=>row.noc==='USA'))
const cname=(noc:string)=>nameOf(props.d,noc)
</script>

<template>
  <section id="forecast-lens" class="atlas-module forecast-lens" aria-labelledby="forecast-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">LOOK AHEAD / 2028 洛杉矶</p><h3 id="forecast-title">用最透明的方法，给一个诚实的区间。</h3></div>
      <p>每队最近最多三次实际参赛，按 1:2:3 加权。用早于被测届次的“实际／预测”误差构造80%中央经验范围，先看这套方法在过去表现怎样。</p>
    </div>
    <div v-if="!forecast" class="empty-state">当前快照未包含预测结果。</div>
    <template v-else>
      <div class="forecast-stats" role="group" aria-label="回测指标">
        <div><strong>{{num(forecast.backtest.pairs)}}</strong><span>队次回测（含零奖牌）</span></div>
        <div><strong>{{forecast.backtest.editions}}</strong><span>覆盖届次</span></div>
        <div><strong>{{(backtest.coverage80*100).toFixed(1)}}%</strong><span>80%范围滚动命中率</span></div>
        <div><strong>{{backtest.mae.toFixed(1)}}<small> 枚</small></strong><span>平均绝对误差</span></div>
        <div><strong>×{{forecast.hostBoost.factor}}</strong><span>东道主乘数（{{forecast.hostBoost.windows}}窗口中位）</span></div>
      </div>
      <div class="analysis-split">
        <div>
          <p class="eyebrow">怎么读这张图</p>
          <h3>先看过去的误差，再看2028。</h3>
          <p v-if="usa">美国最近参赛的加权基线为 {{usa.baseline}} 枚，乘以东道主乘数得到 {{usa.prediction}} 枚，80%中央经验范围为 {{usa.lo10}}–{{usa.hi90}} 枚。这是历史外推，尚未吸收2028赛程与参赛名单变化。</p>
          <p class="small-note">10%至90%分位覆盖中央80%的校准误差；滚动命中率是在 {{num(backtest.intervalPairs)}} 个可构造范围的队次上实测，二者含义不同。范围不保证未来有80%概率落入。</p>
          <details class="method-details"><summary>方法、假设与验证</summary>
            <p>{{forecast.definition}}</p>
            <p>{{forecast.method}}</p>
            <p>先预测某届，再把该届误差加入后续校准。热身阶段 {{num(backtest.warmupPairs)}} 个正预测队次只评估点误差；{{num(backtest.coldStartPairs)}} 个零基线队次没有乘法范围，其中 {{num(backtest.coldStartBreakthroughs)}} 个后来获奖。这类首次突破是本方法的盲区。</p>
            <p>{{forecast.sample.note}}</p>
            <div class="forecast-validation"><span v-for="r in backtest.validation" :key="r.year" :title="`校准资料最晚${r.trainingLastYear??'无'}年；${r.intervalPairs}个范围`">{{r.year}} <b>{{r.coverage80===null?'热身':(r.coverage80*100).toFixed(0)+'%'}}</b></span></div>
          </details>
        </div>
        <Chart reading="横条是2028基线预测，美国橙色条含东道主乘数；两侧细竖线是10%至90%分位对应的80%中央经验范围。所有队共用历史误差分位，范围宽度随预测量成比例变化，不是各队单独估计的风险。" interaction="触碰查看 2024 实际、基线与范围" :option="chart" label="2028 洛杉矶奖牌基线预测 · 前十二" :height="360" :min-width="560" source="历史奖牌表与巴黎政府结果 · 仅过去届次滚动验证 · 不含赛程变化"/>
      </div>
      <details class="data-details"><summary>查看前八名预测明细</summary>
        <AtlasTable title="历史外推 · 基线与经验区间" kicker="OUTLOOK / EXPLORATORY" meta="枚 · 前8队" :min-width="800" note="2028是探索性估计；与2024实际结果分列，不是已发生的赛果。"><table role="table" class="table-fixed">
          <thead><tr><th>代表团</th><th data-numeric>2024实际 / 枚</th><th data-numeric>基线 / 枚</th><th data-numeric>2028预测 / 枚</th><th data-numeric>80%中央经验范围 / 枚</th><th>备注</th></tr></thead>
          <tbody><tr v-for="r in rowsTop" :key="r.noc">
            <td class="table-key">{{cname(r.noc)}} <small>{{r.noc}}</small></td><td data-numeric>{{r.total2024}}</td><td data-numeric>{{r.baseline}}</td><td data-numeric class="table-key">{{r.prediction}}</td><td data-numeric class="table-interval">{{r.lo10}} – {{r.hi90}}</td>
            <td><span class="table-status table-status--note">{{r.hostBoost?'东道主乘数':'—'}}</span></td>
          </tr></tbody>
        </table></AtlasTable>
      </details>
    </template>
  </section>
</template>
