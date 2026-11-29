// 检查脚本用的 playwright 外壳：让每个新建的浏览器上下文一开始就带着「口径与证据」开关。
// 站点默认把图下的来源行、证据边界、范围说明收起（frontend/src/evidence.ts），而各套检查核对的恰好是这些文字；
// 开关是 localStorage 里的 atlas-evidence=1，在页面脚本执行前写入。收起状态本身由 check_evidence.cjs 单独检查。
const {chromium}=require('playwright')
const on=()=>{try{localStorage.setItem('atlas-evidence','1')}catch(e){}}
const launch=chromium.launch.bind(chromium)
chromium.launch=async(...args)=>{
  const browser=await launch(...args)
  const newContext=browser.newContext.bind(browser)   // browser.newPage() 内部也走这里
  browser.newContext=async(...a)=>{const context=await newContext(...a);await context.addInitScript(on);return context}
  return browser
}
module.exports={chromium}
