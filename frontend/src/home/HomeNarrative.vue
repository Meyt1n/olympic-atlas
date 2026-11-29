<script setup lang="ts">
// 首页叙事（全程同一个底色，与其余页面同一套语言）：首屏（粒子年轮 → 穿过时间隧道）→ 问题 → 「同一个荷兰，两个名次」→
// 百年追逐 → 五个发现 → 六个章节入口 → 收尾。
// 版面做减法：每一屏只留大标题、关键数字和必要的一句话，不放小字标题与静态插画（章节插画只在悬停时浮出）。
// 文字与数字取自站点接口；滚动驱动的画面由 scene.ts 控制（DOM 只动 transform / opacity，粒子在 WebGL 里）。
import {computed,nextTick,onBeforeUnmount,onMounted,ref} from 'vue'
import {ArrowRight,ArrowUpRight} from 'lucide-vue-next'
import type {AtlasPage,PageId} from '../navigation'
import {buildEditions,buildMeta,loadBridge,loadRace,type BridgeData,type StoryId} from './data'
import {HomeScene} from './scene'
import {guideEntry} from '../features'   // 五分钟导览的入口暂时隐藏（features.ts）

const props=defineProps<{d:any;pages:AtlasPage[];pageHref:(id:PageId)=>string}>()
const emit=defineEmits<{guide:[];story:[id:StoryId];openPage:[id:PageId]}>()

const editions=computed(()=>buildEditions(props.d))
const meta=computed(()=>buildMeta(props.d))
const latest=computed(()=>editions.value[editions.value.length-1])
const root=ref<HTMLElement>()
const bridge=ref<BridgeData|null>(null)
const bridgeFailed=ref(false),raceFailed=ref(false)
let scene:HomeScene|undefined,request:AbortController|undefined

const ned=computed(()=>bridge.value?.teams.find(t=>t.noc===bridge.value!.focus))
const hockey=computed(()=>bridge.value?.hockey)
const zhNum=(n:number)=>['零','一','二','三','四','五','六','七','八','九'][n]??String(n)
const bridgeLabel=computed(()=>{
  const b=bridge.value,n=ned.value
  return b&&n?`${b.year} 年金牌：${b.teams.length} 支代表团按记录条数与按奖牌枚数的两种名次，荷兰从第 ${n.recRank} 名变为第 ${n.medRank} 名；荷兰曲棍球 ${b.hockey.records} 条记录对应 ${b.hockey.medals} 枚金牌`:'荷兰金牌的两种名次'
})

onMounted(()=>{
  scene=new HomeScene(root.value!,editions.value,meta.value)
  void scene.start()
  const ctl=(request=new AbortController())
  const settle=(failed:()=>void)=>(error:unknown)=>{
    if(ctl.signal.aborted)return
    console.warn('首页数据读取失败：',error)
    failed()
    void nextTick(()=>scene?.refresh())
  }
  loadRace(props.d,ctl.signal).then(data=>{if(!ctl.signal.aborted)scene?.setRace(data)},settle(()=>{raceFailed.value=true}))
  loadBridge(props.d,ctl.signal).then(data=>{if(ctl.signal.aborted)return;bridge.value=data;scene?.setBridge(data)},settle(()=>{bridgeFailed.value=true}))
})
onBeforeUnmount(()=>{request?.abort();scene?.destroy();scene=undefined})
</script>

<template>
<div ref="root" class="home" aria-label="首页">

<!-- ① 首屏：粒子年轮 → 往下滚，年轮拉伸成隧道，镜头从 1896 穿到 2024 -->
<section id="intro" class="hm-hero" aria-label="首屏">
  <div class="hm-hero-stage" data-h="hero-stage">
    <canvas data-h="rings" role="img" aria-label="三十届夏季奥运的年轮图：每一圈是一届，每一个点是一个代表团，金色表示这一届带走了奖牌；向下滚动，镜头会从 1896 年一路穿过每一届，到 2024 年"></canvas>
    <div class="hm-bloom" data-h="bloom" aria-hidden="true"></div>
    <div class="hm-cue" data-h="cue" aria-hidden="true"><i></i></div>
    <div class="hm-readout" data-h="readout" aria-live="polite">
      <span class="hm-yr num" data-h="ro-yr">{{latest.year}}</span>
      <span class="hm-ct" data-h="ro-ct">{{latest.city}}</span>
      <span class="hm-st"><span><b data-h="ro-n">0</b>个代表团到场</span><span class="hm-w"><b data-h="ro-w">0</b>个带走奖牌</span></span>
    </div>
    <div class="hm-voyage" data-h="voyage" aria-hidden="true">
      <div class="hm-vy" data-h="vy"></div>
      <span class="hm-vc" data-h="vc"></span>
      <div class="hm-vs"><span><b data-h="vn">0</b>个代表团</span><span class="hm-w"><b data-h="vw">0</b>个带走奖牌</span></div>
    </div>
    <div class="hm-hero-copy hm-gutter" data-h="hero-copy">
      <h1 class="display hm-h1"><span class="hm-mask"><span>百年奥运</span></span><span class="hm-mask hm-l2" style="--i:1"><span class="brush">机会与版图</span></span></h1>
      <div class="hm-flourish">
        <svg class="hm-swash" viewBox="0 0 400 14" aria-hidden="true"><path d="M3 9 C90 2 210 12 396 4" pathLength="1"/></svg>
      </div>
      <p class="lead hm-rv" style="--i:4">每一圈是一届奥运，每一点是一个代表团，<br/><em>金色</em>的，把奖牌带回了家。</p>
      <button v-if="guideEntry" type="button" class="primary-button hm-cta hm-rv" style="--i:5" @click="emit('guide')">开始5分钟导览 <ArrowRight :size="16"/></button>
    </div>
  </div>
</section>

<!-- ② 问题 -->
<section class="hm-thesis hm-gutter" aria-label="问题">
  <div class="hm-wrap hm-grid12">
    <h2 class="display hm-stmt"><span class="hm-mask"><span>同一届奥运，</span></span><span class="hm-mask" style="--i:1"><span>换一种数法，</span></span><span class="hm-mask" style="--i:2"><span>名次就变了</span></span></h2>
    <p class="lead hm-rv" style="--i:2">每一个名次都标明口径，每一个结论都能追到原始记录。</p>
    <div class="hm-stats hm-line">
      <div class="hm-stat hm-rv" style="--i:3"><span class="num" data-h="count-editions">0</span><p class="small">届夏季奥运</p></div>
      <div class="hm-stat hm-rv" style="--i:4"><span class="num hm-hot" data-h="count-rows">0</span><p class="small">条参赛记录</p></div>
      <div class="hm-stat hm-rv" style="--i:5"><span class="num" data-h="count-teams">0</span><p class="small">支代表团</p></div>
    </div>
  </div>
</section>

<!-- ③ 同一个荷兰，两个名次 -->
<section class="hm-scene hm-bridge" data-h="bridge" style="--track:700vh" aria-label="荷兰的两个名次" :hidden="bridgeFailed">
  <div class="hm-stage">
    <div class="hm-stage-grid hm-gutter hm-wrap">
      <div class="hm-txt">
        <div class="hm-blk" data-a="0.02,0.17">
          <h2 class="display hm-d2">同一个荷兰，<br/>两个名次</h2>
          <p class="lead">{{bridge?.year??2024}} 年巴黎奥运，按金牌计。</p>
        </div>
        <div class="hm-blk" data-a="0.17,0.35">
          <p class="lead">左边，团体项目里每位队员各算一条记录；右边，一个团体项目只算一枚奖牌。</p>
        </div>
        <div class="hm-blk" data-a="0.35,0.54">
          <div class="hm-pair">
            <div class="hm-prow"><span class="num" data-h="n-rec">{{ned?.rec??0}}</span><span class="display hm-u">条</span><span class="hm-rk">第 {{ned?.recRank}} 名</span></div>
            <div class="hm-prow"><span class="num gold" data-h="n-med">{{ned?.med??0}}</span><span class="display hm-u gold">枚</span><span class="hm-rk">第 {{ned?.medRank}} 名</span></div>
          </div>
          <p class="lead">同一个国家，同一届奥运，名次差了{{ned?zhNum(ned.medRank-ned.recRank):''}}位。</p>
        </div>
        <div class="hm-blk" data-a="0.56,0.82">
          <h2 class="display hm-d2">差在团体项目</h2>
          <div class="hm-hk"><span class="num">{{hockey?.records}}</span><span class="hm-arr">→</span><span class="num gold">{{hockey?.medals}}</span></div>
          <p class="lead">曲棍球：男队 {{hockey?.men}} 条、女队 {{hockey?.women}} 条记录，各对应一枚金牌。</p>
        </div>
        <div class="hm-blk" data-a="0.84,0.94">
          <div class="hm-eq num"><span>{{ned?.rec}}</span><span class="hm-ne">≠</span><span class="gold">{{ned?.med}}</span></div>
          <p class="lead">按「条」数，荷兰第 {{ned?.recRank}}；按「枚」数，荷兰第 {{ned?.medRank}}。</p>
        </div>
      </div>
      <div class="hm-viz"><svg data-h="bridge-svg" role="img" :aria-label="bridgeLabel"></svg></div>
    </div>
  </div>
</section>

<!-- ④ 百年追逐 -->
<section id="home-race" class="hm-scene hm-race" data-h="race" style="--track:560vh" aria-label="百年追逐" :hidden="raceFailed">
  <div class="hm-stage">
    <div class="hm-race-inner hm-gutter">
      <div class="hm-race-head hm-wrap">
        <h2 class="display hm-d2">每一届，榜单重排一次</h2>
        <div class="hm-race-cap"><b class="display" data-h="race-city"></b><span class="small" data-h="race-nocs"></span></div>
      </div>
      <div class="hm-rw hm-wrap" data-h="race-rw">
        <div class="hm-chart" data-h="race-chart" role="img" aria-label="百年追逐：逐届展示当届奖牌总数前十的代表团，随滚动或点选刻度切换届次"></div>
        <div class="hm-ryear" data-h="ryear" aria-hidden="true"></div>
        <div class="hm-rnote" data-h="rnote"><b class="display" data-h="rn-b"></b><p class="small" data-h="rn-s"></p></div>
        <div class="hm-scrub" data-h="scrub" role="group" aria-label="选择届次"></div>
      </div>
    </div>
  </div>
</section>

<!-- ⑤ 五个可以直接读的发现 -->
<section class="hm-finds hm-gutter" aria-labelledby="home-finds-title">
  <div class="hm-wrap">
    <h2 id="home-finds-title" class="display hm-d2 hm-rv">五个可以直接读的发现</h2>
    <ol class="hm-find-list">
      <li class="hm-rv"><button type="button" class="hm-find" @click="emit('story','counts')"><span class="display hm-find-t">荷兰的67条金牌记录，为何对应15枚金牌？</span><ArrowUpRight class="hm-find-go" :size="22" aria-hidden="true"/></button></li>
      <li class="hm-rv" style="--i:1"><button type="button" class="hm-find" @click="emit('story','supply')"><span class="display hm-find-t">329个小项，如何颁出1,044枚奖牌？</span><ArrowUpRight class="hm-find-go" :size="22" aria-hidden="true"/></button></li>
      <li class="hm-rv" style="--i:2"><button type="button" class="hm-find" @click="emit('story','first')"><span class="display hm-find-t">夺得首枚奖牌后，突破如何延续？</span><ArrowUpRight class="hm-find-go" :size="22" aria-hidden="true"/></button></li>
      <li class="hm-rv" style="--i:3"><button type="button" class="hm-find" @click="emit('story','host')"><span class="display hm-find-t">美国主办年，奖牌一定更多吗？</span><ArrowUpRight class="hm-find-go" :size="22" aria-hidden="true"/></button></li>
      <li class="hm-rv" style="--i:4"><button type="button" class="hm-find" @click="emit('story','growth')"><span class="display hm-find-t">法国增牌，来自奖池还是份额？</span><ArrowUpRight class="hm-find-go" :size="22" aria-hidden="true"/></button></li>
    </ol>
  </div>
</section>

<!-- ⑥ 六个章节入口：有鼠标时，悬停那一行，那一章的插画跟着光标浮出来 -->
<section class="hm-gate hm-gutter" aria-labelledby="directory-title">
  <div class="hm-wrap">
    <h2 id="directory-title" class="display hm-d2 hm-rv">你想先看哪一面？</h2>
    <nav class="hm-chapters" data-h="gate" aria-label="主题页面">
      <a v-for="(item,i) in pages" :key="item.id" class="hm-chapter hm-rv" :style="{'--i':i%3}" :href="pageHref(item.id)" :data-chapter="item.id" @click.prevent="emit('openPage',item.id)">
        <span class="hm-chapter-name brush">{{item.label}}</span>
        <span class="hm-chapter-q">{{item.question}}</span>
        <img class="hm-chapter-art" :src="'/media/'+item.art+'.webp'" alt="" loading="lazy" decoding="async"/>
        <ArrowRight class="hm-chapter-go" :size="20" aria-hidden="true"/>
      </a>
    </nav>
  </div>
</section>

<!-- ⑦ 收尾 -->
<section v-if="guideEntry" class="hm-closing hm-gutter" aria-label="五分钟导览">
  <div class="hm-wrap hm-closing-in">
    <h2 class="display hm-d2">从一条主线读起</h2>
    <button type="button" class="primary-button" @click="emit('guide')">开始5分钟导览 <ArrowRight :size="16"/></button>
  </div>
</section>

</div>
</template>
