// 检查脚本用的 playwright 外壳：让每个新建的浏览器上下文一开始就带着两个开关（localStorage，在页面脚本执行前写入）：
// ① atlas-evidence=1「口径与证据」：站点默认把图下的来源行、证据边界、范围说明收起（frontend/src/evidence.ts），而各套检查核对的恰好是这些文字；
// ② atlas-guide=1 五分钟导览入口：首页的「开始5分钟导览」暂时隐藏（frontend/src/features.ts），而阅读与视觉检查要从它进入导览。
// 两者默认状态本身分别由 check_evidence.cjs、check_guide.cjs 用不带外壳的 playwright 单独检查。
const {chromium}=require('playwright')
const on=()=>{try{localStorage.setItem('atlas-evidence','1');localStorage.setItem('atlas-guide','1')}catch(e){}}
const launch=chromium.launch.bind(chromium)
chromium.launch=async(...args)=>{
  const browser=await launch(...args)
  const newContext=browser.newContext.bind(browser)   // browser.newPage() 内部也走这里
  browser.newContext=async(...a)=>{const context=await newContext(...a);await context.addInitScript(on);return context}
  return browser
}
module.exports={chromium}
