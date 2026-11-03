// 与numeric.css一致。仅数字/标点使用该字体，其余字符继续回退到原文字字体。
export const NUMERIC_FAMILY='Atlas Numerals'
export const CHART_FONT_FAMILY='"Atlas Numerals", Arial, "Microsoft YaHei", sans-serif'
let fontData:Promise<string>|undefined
export async function embedSvgNumerals(svg:Element){
 const ns='http://www.w3.org/2000/svg'
 if(!fontData)fontData=fetch('/media/fonts/atlas-numerals.woff2').then(async r=>{if(!r.ok)throw Error('数字字体未加载');const bytes=new Uint8Array(await r.arrayBuffer());return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))})
 const style=document.createElementNS(ns,'style')
 try{const data=await fontData;style.textContent=`@font-face{font-family:"Atlas Numerals";src:url(data:font/woff2;base64,${data}) format("woff2");font-weight:400 600;font-style:normal;unicode-range:U+0025,U+002B-003A}text{font-variant-numeric:lining-nums tabular-nums}`}
 catch{fontData=undefined;style.textContent='text{font-variant-numeric:lining-nums tabular-nums}'}
 svg.prepend(style)
}
