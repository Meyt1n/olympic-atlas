// 暂时隐藏的功能开关。
//
// 五分钟导览（首页首屏的「开始5分钟导览」与页尾「从一条主线读起」）先隐藏——它是旧版仪表盘时代的路线：23 站、每站 12 秒，
// 导览模式下章节场景不渲染，导览条的小字又和新的大标题重复（见 docs/设计方向.md 第 13 节「五分钟导览：先隐藏」）。
// 路线（readingRoute.ts）、导览条与讲稿都保留，重做之前只是不再对外露出入口。
//
// 打开：地址带 ?guide（会记进 localStorage，之后不用再带）；关闭：?guide=0。
// 不影响：首页「五个发现」的第一条（四站专题导读）与带 ?read=1 的老链接。
const KEY='atlas-guide'

function read(){
  try{
    const asked=new URLSearchParams(location.search).get('guide')
    if(asked!==null){
      const on=asked!=='0'
      localStorage.setItem(KEY,on?'1':'0')
      return on
    }
    return localStorage.getItem(KEY)==='1'
  }catch{return false}   // 隐私模式下读不到存储：保持隐藏
}

export const guideEntry=read()
