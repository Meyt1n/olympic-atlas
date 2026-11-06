/* Capture the running application for README; never substitute mock data. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const origin=process.env.ATLAS_URL||'http://127.0.0.1:8000';
const output=path.join(__dirname,'../docs/images/tour');
const only=process.argv.find(arg=>arg.startsWith('--only='))?.slice(7).split(',');
const selected=group=>!only||only.includes(group);
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1,reducedMotion:'reduce'});
 const errors=[],pictures=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(origin))errors.push(r.status()+' '+r.url())});
 async function go(url,target='#intro h1'){
  await page.goto(origin+url,{waitUntil:'networkidle'});
  await page.locator(target).first().waitFor();
  await page.locator('.body-workbench').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.addStyleTag({content:'html{scroll-behavior:auto!important}'});
  await page.mouse.move(0,0);
 }
 async function shot(name,label,selectors){
  const targets=(Array.isArray(selectors)?selectors:[selectors]).map(s=>page.locator(s).first());
  for(const target of targets){
   await target.waitFor({state:'visible'});
   for(const chart of await target.locator('.chart-canvas').all()){
    if(!await chart.isVisible())continue;
    await chart.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await chart.locator('svg').waitFor();
   }
   for(const picture of await target.locator('img').all()){
    await picture.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await picture.evaluate(el=>el.complete&&el.naturalWidth>0?undefined:new Promise((resolve,reject)=>{el.onload=resolve;el.onerror=reject}));
   }
  }
  await targets[0].evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  await page.waitForTimeout(120);
  const rects=[];
  for(const target of targets)rects.push(await target.evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x+scrollX,y:r.y+scrollY,right:r.right+scrollX,bottom:r.bottom+scrollY}}));
  const x=Math.max(0,Math.floor(Math.min(...rects.map(r=>r.x)))),y=Math.max(0,Math.floor(Math.min(...rects.map(r=>r.y))));
  const width=Math.ceil(Math.max(...rects.map(r=>r.right)))-x,height=Math.ceil(Math.max(...rects.map(r=>r.bottom)))-y;
  if(height>4200)throw Error(name+' is too tall for a readable README image: '+height);
  const file=path.join(output,name+'.png');
  await page.screenshot({path:file,fullPage:true,clip:{x,y,width,height},animations:'disabled',caret:'hide',style:'.site-header,.selection-ribbon{visibility:hidden!important}'});
  const bytes=fs.readFileSync(file);
  if(bytes.length<4000)throw Error('Unexpectedly empty screenshot: '+name);
  pictures.push({file:'docs/images/tour/'+name+'.png',label,url:page.url().replace(origin,''),selectors,viewport:page.viewportSize(),width,height,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
  console.log('Captured '+name+' '+width+'x'+height);
 }
 if(selected('home')){
  await go('/');
  await shot('01-cover','杂志首页与原有奥运主题插画',['.cover-meta','.cover-heading','.cover-story-art']);
  await shot('02-reading-guide','问题入口、统计口径导读和全站届次概览',['.story-entry-picks','.reading-guide','.cover-visual']);
 }
 if(selected('landscape')){
  await go('/?explore=landscape#landscape');
  await shot('03-medal-landscape','当届排名与前五代表团份额',['#landscape>.section-heading','#landscape>.section-controls','#landscape>.chart-grid','#landscape>.reading-note']);
  await shot('04-medal-history','参赛覆盖、金银铜构成和八国排名走势','[data-research="landscape"]');
  await page.getByRole('button',{name:'放大八个代表团的逐届排名变化',exact:true}).click();
  await shot('55-chart-expanded','通用图表放大视图、时间缩放和图例','dialog.chart-dialog[open]');
  await page.keyboard.press('Escape');
  await shot('05-participation-gap','全部巴黎队伍与未获奖队伍的参赛规模','[data-deep="landscape"]');
  await shot('57-edition-table','当前届次全代表团金银铜统计表','#landscape>details.data-details:not(.research-panel):not(.exploration-panel)');
  await go('/?noc=NED&sport=Hockey#rank-bridge','#rank-bridge .chart-canvas');
  await shot('06-rank-bridge','荷兰双口径名次及曲棍球成员记录','[id="rank-bridge"]');
  await shot('07-medal-ledger','历届与累计奖牌簿、搜索和排序','#medal-ledger');
  await shot('08-medal-supply','正式小项、颁发结果、获奖队和前五份额',['#award-supply>.atlas-module-heading','#award-supply>.section-controls','#award-supply>.chart-grid']);
  await page.locator('.award-category-picks').waitFor();
  await shot('09-award-rules','巴黎329个小项的987＋54＋3枚结果分解',['#award-rules>.atlas-module-heading','#award-rules>.chart-figure','.award-category-picks','#award-rules>.reading-note']);
  await page.getByRole('button',{name:'看男子单杠',exact:true}).click();
  await shot('10-award-podium','并列铜牌的具体小项与获奖人',['#award-rules>.section-controls','.award-event-grid']);
  await shot('11-medal-map','奖牌世界地图、地区筛选和队伍定位','#medal-map');
 }
 if(selected('journeys')){
  await go('/#country-journeys','#country-journeys .journey-readout');
  await shot('12-country-journey','中国首秀、首奖及每届奖牌变化',['#country-journeys>.atlas-module-heading','.journey-controls','.journey-milestones','#country-journeys .chart-figure','.journey-stations','.journey-readout']);
  await page.locator('[data-exploration="journey-index"]>summary').click();
  await shot('13-journey-index','232支代表团图集、检索和首奖筛选','.journey-index');
  await go('/?noc=FIJ&journey=FIJ#country-journeys','[data-followup-country="FIJ"]');
  await shot('14-followup-fiji','斐济首奖后的两次实际参赛','#first-medal-followup');
  await go('/?noc=LCA&journey=LCA#country-journeys','[data-followup-country="LCA"]');
  await shot('15-followup-pending','圣卢西亚首奖后的观察不足','#first-medal-followup');
  await shot('16-athlete-route','阿尔弗雷德的成长与训练地点','.athlete-route');
 }
 if(selected('body')){
  await go('/?sport=Diving&panels=countries#body-atlas','[data-lq-country="CHN"]');
  await shot('17-body-atlas','固定53个色块的双人体与同一色阶',['.body-intro','.body-controls','.body-settings','.body-method','.body-workbench']);
  await shot('18-body-specialization','中国与日本跳水专攻度、分母和小样本提示','.body-specialization');
  await page.locator('.paris-podiums>summary').click();
  await page.locator('.paris-podiums tbody tr').first().waitFor();
  await shot('19-sport-podium','人体色块下的巴黎跳水小项奖牌','.paris-podiums');
  await page.locator('[data-exploration="body-context"]>summary').click();
  await shot('20-body-history','一个项目色块的历史走势','.body-history');
  await shot('21-body-culture','数据观察、文化来源、研究问题和解释边界',['.body-culture-heading','.body-case-pills','.body-culture-grid']);
  await page.getByRole('button',{name:'放大身体图谱',exact:true}).click();
  await shot('22-body-expanded','双人体放大、色阶和状态图例','.body-dialog[open]');
  await page.keyboard.press('Escape');
  await go('/?year=1988&noc=JPN&sport=Judo&bodyCompare=year&compareYear=1964&bodyBasis=records&scale=share#body-atlas');
  await shot('23-body-cross-year','同国跨届对比与统一成员记录口径',['.body-controls','.body-settings','.body-method','.body-workbench']);
  await go('/?noc=KEN&compare=JAM&sport=Athletics#body-atlas','.athletics-families');
  await page.getByRole('group',{name:'田径小项类别',exact:true}).getByRole('button',{name:/跳跃/}).click();
  await shot('24-athletics-detail','肯尼亚与牙买加田径的跑、跳、投及小项','.athletics-details');
 }
 if(selected('countries')){
  await go('/?explore=countries&panels=countries#countries');
  await shot('25-national-profile','代表团项目构成、广度、均衡度与有效项目数',['#countries>.chart-grid','#countries>.insight-feature']);
  await shot('54-country-trajectories','核心八队共用纵轴的百年获奖记录份额','[data-exploration="countries"] .exploration-content>.chart-figure');
  await shot('26-country-comparison','核心八队项目热力图和两队逐届比较','[data-research="countries"]');
  await shot('27-country-similarity','项目构成重叠、双队结构和跨届延续','[data-deep="countries"]');
  await shot('28-eight-profiles','八队精选和历史代表团独立轨迹','#eight-profiles');
  await page.locator('#athlete-archive .athlete-profile').waitFor();
  await shot('29-athlete-archive','七位已核验运动员及两位同名渡边','#athlete-archive');
 }
 if(selected('women')){
  await go('/?explore=women&panels=women#women','#women-opportunities .chart-canvas');
  await shot('30-women-overview','女性参与和获奖记录、巴西案例',['#women>.section-heading','#women>.chart-grid','#women>.event-snapshots','#women>.insight-feature']);
  await shot('31-women-projects','女性国家项目热力图和共同项目变化分解','[data-exploration="women"] .exploration-content');
  await shot('32-women-opportunities','IOC女性人数、女子小项和混合小项','#women-opportunities');
 }
 if(selected('sports')){
  await go('/?sport=Weightlifting&explore=sports&panels=sports#sports','#programme-lens .chart-canvas');
  await shot('33-sport-river','项目之河、选择项目和带宽的统计含义',['#sports>.section-heading','#sports>.section-controls','#sports>.chart-figure']);
  await shot('34-weightlifting','里约、东京和巴黎举重级别的保留与退出','#sport-programme');
  await page.getByRole('group',{name:'选择项目变迁案例',exact:true}).getByRole('button',{name:/板球/}).click();
  await shot('35-cricket-return','板球历史赛程与已确认的2028回归','#sport-programme');
  await page.getByRole('group',{name:'选择项目变迁案例',exact:true}).getByRole('button',{name:'举重级别',exact:true}).click();
  await shot('36-sport-opportunity','逐届项目参赛与巴黎附加项目机会',['#sports>.chart-grid','#sports>.reading-note']);
  await shot('37-sport-presence','项目存在矩阵和当前项目获奖代表团','[data-research="sports"]');
  await shot('38-programme-lens','IOC正式小项与课程Event文本的差异','#programme-lens');
  await shot('39-sprint-results','女子百米七个实际观测及风速筛选','#sprint-lens');
 }
 if(selected('lab')){
  await go('/?explore=lab&panels=lab#lab','#host-lens .chart-canvas');
  await shot('40-counting-lab','团体成员、机械去重和实际奖牌结果',['#lab>.section-heading','#lab>.lab-banner','#lab>.section-controls','#lab>.chart-grid']);
  await shot('41-population-medals','世界银行人口与奖牌的同届关系','.economy-block');
  await page.locator('#lab>details.data-details:not(.research-panel):not(.exploration-panel)>summary').click();
  await shot('58-economy-table','人口、GDP、人均GDP和每百万人奖牌的明细','#lab>details.data-details:not(.research-panel):not(.exploration-panel)');
  await shot('42-economy-context','记录倍数、人均GDP和每百万人奖牌','[data-research="lab"]');
  await shot('43-host-windows','九个东道主的三届成员记录份额窗口','[data-deep="lab"]');
  await shot('44-host-dual-basis','美国1996主办前中后的两种统计单位','#host-lens');
 }
 if(selected('quality')){
  await go('/?explore=quality&panels=quality#quality','#evidence-trail');
  await shot('45-data-quality','数据体检检查项、原始行和处理决定',['#quality>.section-heading','.quality-layout']);
  await shot('46-quality-coverage','问题覆盖率与原始名称和规范项目数量','[data-research="quality"]');
  await shot('47-venue-atlas','主办城市与实际赛场的空间错位','#venue-atlas');
  await shot('48-evidence-trail','检查规则、原始记录和统计变化的证据链','#evidence-trail');
  await shot('49-method-downloads','分析版本、预聚合实测和数据下载',['.method-grid','.download-row']);
  await page.locator('#evidence-trail').getByRole('button',{name:'打开原始行',exact:true}).click();
  await page.locator('.detail-modal tbody tr').first().waitFor();
  await shot('50-raw-records','带行号及精确条件的原始记录分页查询','.detail-modal');
  await page.getByRole('button',{name:'关闭记录查询',exact:true}).click();
  await page.getByRole('button',{name:/查看.*来源与引用/}).click();
  await shot('56-data-sources','来源、许可、获取日期和快照SHA-256','.source-list');
 }
 if(selected('mobile')){
  await page.setViewportSize({width:390,height:844});
  await go('/');await shot('51-mobile-reading','手机端问题入口和口径导读',['.story-entry-picks','.reading-guide']);
  await go('/?sport=Diving&panels=countries#body-atlas','[data-lq-country="CHN"]');
  await shot('52-mobile-specialization','手机端专攻度与小样本提示','.body-specialization');
  await go('/#quality');await shot('53-mobile-quality','手机端等宽数字和可读的检查标题','.quality-list');
 }
 if(errors.length)throw Error(JSON.stringify(errors));
 const version=await page.evaluate(async()=>{const response=await fetch('/api/health');return(await response.json()).version});
 await browser.close();
 const manifest={sourceRevision:execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8'}).trim(),dataVersion:version,note:'运行中的应用实拍；截图临时隐藏固定顶栏以免遮挡，未改动前端源文件、图表数值与布局。',pictures};
 if(!only)fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({captured:pictures.length,bytes:pictures.reduce((sum,p)=>sum+p.bytes,0),errors}));
})().catch(e=>{console.error(e);process.exit(1)});
