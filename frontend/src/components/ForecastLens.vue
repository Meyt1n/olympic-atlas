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
        `90% 经验区间 ${row.lo10} – ${row.hi90} 枚`]
      if(row.hostBoost)lines.push(`含东道主乘数 ×${data.hostBoost.factor}`)
      return lines.join('<br/>')
    }},
    legend:{top:0,left:2,data:['基线预测','90% 经验区间下沿','90% 经验区间上沿'],itemWidth:12,itemHeight:8,textStyle:{fontSize:11}},
    grid:{left:8,right:66,top:44,bottom:28,containLabel:true},
    xAxis:{type:'value',name:'枚',max:Math.ceil(Math.max(...rows.map(r=>r.hi90))*1.12),splitLine:{lineStyle:{color:'#e4e5de'}}},
    yAxis:{type:'category',data:rows.map(r=>nameOf(props.d,r.noc)),axisTick:{show:false},axisLine:{show:false},axisLabel:{fontSize:12,color:'#334d3e'}},
    series:[
      {name:'基线预测',type:'bar',barWidth:16,data:rows.map(r=>({value:r.prediction,row:r,itemStyle:{color:r.hostBoost?colors[1]:colors[0],borderRadius:[0,3,3,0],opacity:.92}})),
        label:{show:true,position:'insideRight',formatter:(p:any)=>p.value>=55?num(p.value):'',fontSize:10.5,color:'#fffdf6'}},
      {name:'90% 经验区间下沿',type:'scatter',color:'#5b685f',symbol:'rect',symbolSize:[3,12],data:rows.map(r=>({value:r.lo10,row:r,itemStyle:{color:'#5b685f'}}))},
      {name:'90% 经验区间上沿',type:'scatter',color:'#5b685f',symbol:'rect',symbolSize:[3,12],data:rows.map(r=>({value:r.hi90,row:r,itemStyle:{color:'#5b685f'}}))},
    ],
  }
})

const backtest=computed(()=>forecast.value?.backtest)
const rowsTop=computed(()=>forecast.value?.rows.slice(0,8)??[])
const cname=(noc:string)=>nameOf(props.d,noc)
</script>

<template>
  <section id="forecast-lens" class="atlas-module forecast-lens" aria-labelledby="forecast-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">LOOK AHEAD / 2028 洛杉矶</p><h3 id="forecast-title">用最透明的方法，给一个诚实的区间。</h3></div>
      <p>基线＝每队最近最多三个有奖牌届次枚数的加权均值（1:2:3）；区间来自历届"预测/实际"比率的经验分位。不用黑盒模型，先公布方法和它的失败率。</p>
    </div>
    <div v-if="!forecast" class="empty-state">当前快照未包含预测结果。</div>
    <template v-else>
      <div class="forecast-stats" role="group" aria-label="回测指标">
        <div><strong>{{num(forecast.backtest.pairs)}}</strong><span>队次回测</span></div>
        <div><strong>{{forecast.backtest.editions}}</strong><span>覆盖届次</span></div>
        <div><strong>{{(backtest.coverageIQR*100).toFixed(1)}}%</strong><span>四分位区间命中率</span></div>
        <div><strong>{{(backtest.mape*100).toFixed(1)}}%</strong><span>平均相对误差</span></div>
        <div><strong>×{{forecast.hostBoost.factor}}</strong><span>东道主乘数（9窗口中位）</span></div>
      </div>
      <div class="analysis-split">
        <div>
          <p class="eyebrow">怎么读这张图</p>
          <h3>美国是东道主，也是历史最大的不确定来源。</h3>
          <p>美国 2028 的基线 120.8 枚乘以东道主乘数得到 203.5 枚，但 90% 经验区间宽达 97.7–433.4 枚——回测显示这种朴素方法在单届可以偏离一倍以上。区间宽不是缺陷，是这份方法对自己误差的如实转述。</p>
          <p class="small-note">预测不吸收 2028 赛程变化（板球回归、举重级别调整等），也不预测具体小项。四分位区间只覆盖约一半的历史偏差：把它当"典型范围"，不要当"范围"。</p>
          <details class="method-details"><summary>方法、假设与验证</summary>
            <p>{{forecast.definition}}</p>
            <p>{{forecast.method}}</p>
            <p>验证方式：对 1908 年以来每个可用届次做"留一届"回测——用其余届次的比率分位给该届构造区间，统计命中率（{{(backtest.coverageIQR*100).toFixed(1)}}%），不做训练集内自评。</p>
          </details>
        </div>
        <Chart reading="横条是 2028 基线预测（东道主美国用橙色并含东道主乘数），两侧细竖线是 90% 经验区间；区间越宽说明该方法对该队的历史误差越大。" interaction="触碰查看 2024 实际、基线与区间" :option="chart" label="2028 洛杉矶奖牌基线预测 · 前十二" :height="360" :min-width="560" source="历史奖牌表与巴黎政府结果 · 加权基线 × 经验区间 · 不含赛程变化"/>
      </div>
      <details class="data-details"><summary>查看前八名预测明细</summary>
        <AtlasTable title="历史外推 · 基线与经验区间" kicker="OUTLOOK / EXPLORATORY" meta="枚 · 前8队" :min-width="800" note="2028是探索性估计；与2024实际结果分列，不是已发生的赛果。"><table role="table" class="table-fixed">
          <thead><tr><th>代表团</th><th data-numeric>2024实际 / 枚</th><th data-numeric>基线 / 枚</th><th data-numeric>2028预测 / 枚</th><th data-numeric>90%经验区间 / 枚</th><th>备注</th></tr></thead>
          <tbody><tr v-for="r in rowsTop" :key="r.noc">
            <td class="table-key">{{cname(r.noc)}} <small>{{r.noc}}</small></td><td data-numeric>{{r.total2024}}</td><td data-numeric>{{r.baseline}}</td><td data-numeric class="table-key">{{r.prediction}}</td><td data-numeric class="table-interval">{{r.lo10}} – {{r.hi90}}</td>
            <td><span class="table-status table-status--note">{{r.hostBoost?'东道主乘数':'—'}}</span></td>
          </tr></tbody>
        </table></AtlasTable>
      </details>
    </template>
  </section>
</template>
