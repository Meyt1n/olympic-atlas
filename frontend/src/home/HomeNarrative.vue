<script setup lang="ts">
// 首页叙事：首屏年轮 → 问题 → 夜场「同一个荷兰，两个名次」→ 百年追逐 → 五个发现 → 六个章节入口。
// 文字与数字取自站点接口；滚动驱动的画面由 scene.ts 控制（只动 transform / opacity）。
import {computed,nextTick,onBeforeUnmount,onMounted,ref} from 'vue'
import {ArrowRight,ArrowUpRight} from 'lucide-vue-next'
import type {AtlasPage,PageId} from '../navigation'
import {buildEditions,buildMeta,loadBridge,loadRace,type BridgeData,type StoryId} from './data'
import {HomeScene} from './scene'
import {fmt} from './util'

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
const perMedal=computed(()=>{const h=hockey.value;if(!h||!h.medals)return '';const v=h.records/h.medals;return Number.isInteger(v)?String(v):v.toFixed(1)})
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

<!-- ① 首屏：标题 + 插画板 + 年轮 -->
<section id="intro" class="hm-hero" data-tone="0" aria-label="首屏">
  <div class="hm-hero-stage" data-h="hero-stage">
    <canvas data-h="rings" role="img" aria-label="三十届夏季奥运的年轮图：每一圈是一届，每一个点是一个代表团，金色表示这一届带走了奖牌"></canvas>
    <div class="hm-plate hm-rvc" data-h="plate"><div class="hm-plate-in"><img src="/media/cover-sports.webp" alt="水彩拼贴插画：希腊石柱、跑者、泳者、骑行者、击剑与跳高运动员，由赛道的曲线串起" width="1800" height="600" decoding="async" fetchpriority="high"/></div></div>
    <div class="hm-hero-tag" data-h="hero-tag"><span class="hm-rv" style="--i:5">数说奥运</span><span class="hm-rv" style="--i:6">可视分析挑战赛</span></div>
    <div class="hm-hero-top hm-gutter" data-h="hero-top">
      <p class="kicker hm-rv" style="--i:0">{{meta.first}} — {{meta.last}} · {{meta.editions}} 届夏季奥运 · {{fmt(meta.rows)}} 条参赛记录</p>
    </div>
    <div class="hm-readout" data-h="readout" aria-live="polite">
      <span class="hm-yr num" data-h="ro-yr">{{latest.year}}</span>
      <span class="hm-ct" data-h="ro-ct">{{latest.city}}</span>
      <span class="hm-st"><span><b data-h="ro-n">0</b>个代表团到场</span><span class="hm-w"><b data-h="ro-w">0</b>个带走奖牌</span></span>
    </div>
    <div class="hm-hero-copy hm-gutter" data-h="hero-copy">
      <h1 class="display hm-h1"><span class="hm-mask"><span>百年奥运</span></span><span class="hm-mask hm-l2" style="--i:1"><span class="brush">机会与版图</span></span></h1>
      <div class="hm-flourish">
        <svg class="hm-swash" viewBox="0 0 400 14" aria-hidden="true"><path d="M3 9 C90 2 210 12 396 4" pathLength="1"/></svg>
        <p class="hm-script">A century in motion</p>
      </div>
      <p class="lead hm-rv" style="--i:4">每一圈是一届奥运，每一点是一个代表团，<br/><em>金色</em>的，把奖牌带回了家。</p>
      <button type="button" class="primary-button hm-cta hm-rv" style="--i:5" @click="emit('guide')">开始5分钟导览 <ArrowRight :size="16"/></button>
    </div>
    <div class="hm-hero-stats hm-gutter" data-h="hero-stats">
      <div class="hm-stat hm-rv" style="--i:5"><span class="num" data-h="count-editions">0</span><p class="small">届夏季奥运 · {{meta.first}}—{{meta.last}}</p></div>
      <div class="hm-stat hm-rv" style="--i:6"><span class="num hm-hot" data-h="count-rows">0</span><p class="small">条运动员参赛记录</p></div>
      <div class="hm-stat hm-rv" style="--i:7"><span class="num" data-h="count-teams">0</span><p class="small">支代表团的完整轨迹</p></div>
    </div>
    <div class="hm-cue kicker hm-rv" style="--i:6" data-h="cue">向下滚动</div>
  </div>
</section>

<!-- ② 问题 -->
<section class="hm-thesis hm-gutter" data-tone="0" aria-label="问题">
  <div class="hm-wrap hm-grid12">
    <p class="kicker hm-idx hm-rv">01 / 问题</p>
    <h2 class="display hm-stmt hm-rv" style="--i:1">同一届奥运，<br/>换一种数法，<br class="hm-m"/>名次就变了</h2>
    <p class="lead hm-rv" style="--i:2">这是一份把奥运数据摊开来读的地图：每一个名次都标明口径，每一个结论都能一路追到原始记录。</p>
    <div class="hm-thesis-art hm-rv" style="--i:3"><img src="/media/navigation/story-counts.webp" alt="纸剪插画：三张运动员记录卡，用红线系在同一枚金牌上" loading="lazy" decoding="async"/></div>
  </div>
</section>

<!-- ③ 夜场：同一个荷兰，两个名次 -->
<section class="hm-scene hm-bridge" data-h="bridge" data-tone="1" style="--track:700vh" aria-label="荷兰的两个名次" :hidden="bridgeFailed">
  <div class="hm-stage">
    <div class="hm-stage-grid hm-gutter hm-wrap">
      <div class="hm-txt">
        <div class="hm-blk" data-a="0.02,0.17">
          <p class="kicker">02 / 计数口径</p>
          <h2 class="display hm-d2">同一个荷兰，<br/>两个名次</h2>
          <p class="lead">{{bridge?.year??2024}} 年巴黎奥运，按金牌计。</p>
        </div>
        <div class="hm-blk" data-a="0.17,0.35">
          <p class="kicker">两种数法</p>
          <p class="lead">左边：团体项目里，每位队员的每次夺金，各写作一条记录。右边：只数奖牌，一个团体项目，一枚。</p>
          <p class="small">取任一口径前八名的代表团，共 {{bridge?.teams.length??10}} 支。</p>
        </div>
        <div class="hm-blk" data-a="0.35,0.54">
          <p class="kicker">荷兰</p>
          <div class="hm-pair">
            <div class="hm-prow"><span class="num" data-h="n-rec">{{ned?.rec??0}}</span><span class="display hm-u">条</span><span class="hm-rk">按条数 第 {{ned?.recRank}} 名</span></div>
            <div class="hm-prow"><span class="num gold" data-h="n-med">{{ned?.med??0}}</span><span class="display hm-u gold">枚</span><span class="hm-rk">按枚数 第 {{ned?.medRank}} 名</span></div>
          </div>
          <p class="lead">同一个国家，同一届奥运，名次差了{{ned?zhNum(ned.medRank-ned.recRank):''}}位。</p>
        </div>
        <div class="hm-blk" data-a="0.56,0.82">
          <p class="kicker">拆开看</p>
          <h2 class="display hm-d2">差在团体项目</h2>
          <div class="hm-hk"><span class="num">{{hockey?.records}}</span><span class="hm-arr">→</span><span class="num gold">{{hockey?.medals}}</span></div>
          <p class="lead">曲棍球：男队 {{hockey?.men}} 条、女队 {{hockey?.women}} 条记录，各对应一枚金牌。一枚金牌，在记录里平均被写了 {{perMedal}} 次。</p>
        </div>
        <div class="hm-blk" data-a="0.84,0.94">
          <p class="kicker">所以</p>
          <div class="hm-eq num"><span>{{ned?.rec}}</span><span class="hm-ne">≠</span><span class="gold">{{ned?.med}}</span></div>
          <p class="lead">按「条」数，荷兰第 {{ned?.recRank}}；按「枚」数，荷兰第 {{ned?.medRank}}。站点里每一处排名都标明口径，并能一路追到原始记录。</p>
        </div>
      </div>
      <div class="hm-viz"><svg data-h="bridge-svg" role="img" :aria-label="bridgeLabel"></svg></div>
    </div>
  </div>
</section>

<!-- ④ 百年追逐 -->
<section id="home-race" class="hm-scene hm-race" data-h="race" data-tone="0" style="--track:560vh" aria-label="百年追逐" :hidden="raceFailed">
  <div class="hm-stage">
    <div class="hm-race-inner hm-gutter">
      <div class="hm-race-head hm-wrap">
        <div>
          <p class="kicker">03 / 百年追逐</p>
          <h2 class="display hm-d2">每一届，榜单重排一次</h2>
          <p class="small">条长 = 当届奖牌总数。滚动，或点下方刻度，逐届播放</p>
        </div>
        <div class="hm-race-art"><img src="/media/navigation/story-supply.webp" alt="纸剪插画：金银铜三枚奖牌立在领奖台上，系着蓝与红的丝带" loading="lazy" decoding="async"/></div>
        <div class="hm-race-cap"><p class="kicker" data-h="race-cap-k">当届</p><b class="display" data-h="race-city"></b><span class="small" data-h="race-nocs"></span></div>
      </div>
      <div class="hm-rw hm-wrap" data-h="race-rw">
        <div class="hm-chart" data-h="race-chart" role="img" aria-label="百年追逐：逐届展示当届奖牌总数前十的代表团，随滚动或点选刻度切换届次"></div>
        <div class="hm-ryear" data-h="ryear" aria-hidden="true"></div>
        <div class="hm-rnote" data-h="rnote"><p class="kicker" data-h="rn-k"></p><b class="display" data-h="rn-b"></b><p class="small" data-h="rn-s"></p></div>
        <div class="hm-scrub" data-h="scrub" role="group" aria-label="选择届次"></div>
      </div>
    </div>
  </div>
</section>

<!-- ⑤ 五个可以直接读的发现 -->
<section class="hm-finds hm-gutter" data-tone="0" aria-labelledby="home-finds-title">
  <div class="hm-wrap">
    <p class="kicker hm-rv">04 / 直接读</p>
    <h2 id="home-finds-title" class="display hm-d2 hm-rv" style="--i:1">五个可以直接读的发现</h2>
    <ol class="hm-find-list">
      <li class="hm-rv"><button type="button" class="hm-find" @click="emit('story','counts')"><span class="kicker">01 / 名次与口径</span><span class="display hm-find-t">荷兰的67条金牌记录，为何对应15枚金牌？</span><span class="hm-find-go">沿线索探索 <ArrowUpRight :size="15"/></span></button></li>
      <li class="hm-rv" style="--i:1"><button type="button" class="hm-find" @click="emit('story','supply')"><span class="kicker">02 / 奖牌供给</span><span class="display hm-find-t">329个小项，如何颁出1,044枚奖牌？</span><span class="hm-find-go">沿线索探索 <ArrowUpRight :size="15"/></span></button></li>
      <li class="hm-rv" style="--i:2"><button type="button" class="hm-find" @click="emit('story','first')"><span class="kicker">03 / 首奖之后</span><span class="display hm-find-t">夺得首枚奖牌后，突破如何延续？</span><span class="hm-find-go">沿线索探索 <ArrowUpRight :size="15"/></span></button></li>
      <li class="hm-rv" style="--i:3"><button type="button" class="hm-find" @click="emit('story','host')"><span class="kicker">04 / 主办窗口</span><span class="display hm-find-t">美国主办年，奖牌一定更多吗？</span><span class="hm-find-go">沿线索探索 <ArrowUpRight :size="15"/></span></button></li>
      <li class="hm-rv" style="--i:4"><button type="button" class="hm-find" @click="emit('story','growth')"><span class="kicker">05 / 增牌分解</span><span class="display hm-find-t">法国增牌，来自奖池还是份额？</span><span class="hm-find-go">沿线索探索 <ArrowUpRight :size="15"/></span></button></li>
    </ol>
  </div>
</section>

<!-- ⑥ 六个章节入口 -->
<section class="hm-gate hm-gutter" data-tone="0" aria-labelledby="directory-title">
  <div class="hm-wrap">
    <p class="kicker hm-rv">05 / CHOOSE A LENS</p>
    <h2 id="directory-title" class="display hm-d2 hm-rv" style="--i:1">你想先看哪一面？</h2>
    <nav class="hm-chapters" aria-label="主题页面">
      <a v-for="(item,i) in pages" :key="item.id" class="hm-chapter hm-rv" :style="{'--i':i%3}" :href="pageHref(item.id)" :data-chapter="item.id" @click.prevent="emit('openPage',item.id)">
        <span class="hm-chapter-no kicker">0{{i+1}}</span>
        <span class="hm-chapter-name brush">{{item.label}}</span>
        <span class="hm-chapter-q">{{item.question}}</span>
        <img class="hm-chapter-art" :src="'/media/'+item.art+'.webp'" alt="" loading="lazy" decoding="async"/>
        <ArrowRight class="hm-chapter-go" :size="20" aria-hidden="true"/>
      </a>
    </nav>
  </div>
</section>

<!-- ⑦ 收尾 -->
<section class="hm-closing hm-gutter" data-tone="0" aria-label="五分钟导览">
  <div class="hm-wrap hm-closing-in">
    <div><p class="kicker">NOT SURE WHERE TO START</p><h2 class="display hm-d2">从一条主线读起</h2><p class="small">五分钟导览，依次走过最重要的几处发现。</p></div>
    <button type="button" class="primary-button" @click="emit('guide')">开始5分钟导览 <ArrowRight :size="16"/></button>
  </div>
</section>

</div>
</template>
