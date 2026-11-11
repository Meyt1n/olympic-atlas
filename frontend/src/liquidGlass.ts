/** Shared glass surfaces for existing modules and asynchronously opened research cards. */
const surfaces=[
  '.chart-figure','.atlas-table','.cover-observation','.cover-start',
  '.insight-feature','.editorial-aside','.lab-banner','.profile-header',
  '.athlete-profile','.athlete-index>button','.curated-card','.trap-card',
  '.country-body-atlas','.body-figure','.body-comparison-summary','.body-culture-card','.body-specialization',
  '.body-reading','.body-leaders','.body-no-entry','.lq-values>article',
  '.supplement-stats>article','.journey-milestones>article','.forecast-stats>div','.forecast-stats>article',
  '.era-notes>div','.event-snapshots>article','.event-snapshots>div',
  '.award-category-picks>button','.audit-category-strip>button','.award-event','.followup-stop','.journey-grid>button',
  '.journey-readout','.journey-route','.bridge-readout','.sprint-readout',
  '.growth-summary','.growth-endpoints>div','.audit-comparison',
  '.quality-detail','.quality-mobile-picker','.method-grid>article','.source-list>article',
  '.reading-guide','.exploration-panel','.research-panel','.evidence-boundary',
  '.map-country-lens','.map-lens-edition','.map-lens-podiums>article',
  '.map-team-list>button','.medal-map-stage','.race-canvas','.ledger-summary',
  '.venue-readout','.venue-detail','.route-readout','.dynasty-evidence',
  '.efficiency-readout','.forecast-benchmark','.host-readout','.geopolitics-readout',
  '.athletics-entry','.athlete-passport','.programme-summary','.programme-headings>div',
  '.programme-lanes','.cricket-return','.watchman-row','.dynasty-scroll','.merge-bars',
  '.venue-layout>figure','.athlete-route>figure','.venue-reading','.first-medal-notes',
].join(',')

const controls=[
  'button.primary-button','a.primary-button','.outline-button','.icon-button',
  '.segmented>button','.topic-navigation a','.country-pills>button',
  '.body-case-pills>button','.race-play','.award-category-picks>button',
  '.athlete-index>button','.reader-guide-next','.reader-guide-back',
  '.map-lens-tabs>button','.reading-return','.programme-classes>button','.journey-grid>button','.audit-category-strip>button',
].join(',')

export function installLiquidGlass(root:HTMLElement){
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  const events=new AbortController(),animations=new Map<HTMLElement,Animation>()

  function decorate(node:HTMLElement){
    if(node.closest('svg,.chart-canvas,.expanded-chart'))return
    if(node.matches(surfaces))node.classList.add('liquid-glass')
    node.querySelectorAll(surfaces).forEach(el=>{if(el instanceof HTMLElement)el.classList.add('liquid-glass')})
  }
  function click(event:MouseEvent){
    if(media.matches||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
    if(!(event.target instanceof Element)||event.target.closest('.motion-card'))return
    const button=event.target.closest<HTMLElement>(controls)
    if(!button||button.matches(':disabled,[aria-disabled=true]'))return
    animations.get(button)?.cancel()
    const bounce=button.animate([
      {translate:'0 2px',scale:'.96',offset:0},
      {translate:'0 -5px',scale:'1.035',offset:.38},
      {translate:'0 1px',scale:'.99',offset:.68},
      {translate:'0 -1px',scale:'1.008',offset:.86},
      {translate:'0 0',scale:'1',offset:1},
    ],{duration:380,easing:'cubic-bezier(.22,.65,.35,1)'})
    animations.set(button,bounce)
    void bounce.finished.catch(()=>{}).finally(()=>{if(animations.get(button)===bounce)animations.delete(button)})
  }
  function syncMotion(){if(media.matches)animations.forEach(a=>a.finish())}
  decorate(root)
  const observer=new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes)if(node instanceof HTMLElement)decorate(node)
  })
  observer.observe(root,{childList:true,subtree:true})
  root.addEventListener('click',click,{capture:true,signal:events.signal})
  media.addEventListener('change',syncMotion)
  const dispose=()=>{
    observer.disconnect();events.abort();animations.forEach(a=>a.cancel());animations.clear()
    media.removeEventListener('change',syncMotion)
  }
  if(import.meta.hot)import.meta.hot.dispose(dispose)
  return dispose
}
