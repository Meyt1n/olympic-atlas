// 「口径与证据」开关：图下的来源行、证据边界、范围说明这类注记默认收起，让每个页面先只剩「一句话 + 一幅图」；
// 打开后全部展开。收起不是删除——每一条仍在 DOM 里，开关状态记在 localStorage，换页、刷新都保持。
// 状态落在 <html data-evidence>，样式（styles/acts.css）据此显示或隐藏，所以任何组件都不用知道它。
import {ref,watch} from 'vue'

const KEY='atlas-evidence'
function read(){try{return localStorage.getItem(KEY)==='1'}catch{return false}}

export const evidence=ref(read())

watch(evidence,on=>{
  document.documentElement.toggleAttribute('data-evidence',on)
  try{localStorage.setItem(KEY,on?'1':'0')}catch{/* 隐私模式下写不进去也没关系 */}
},{immediate:true})

export const toggleEvidence=()=>{evidence.value=!evidence.value}
