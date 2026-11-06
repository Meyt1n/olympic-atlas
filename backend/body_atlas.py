"""人体图谱的项目映射与逐届计数。部位为设计隐喻，不是生物力学测量。"""
from functools import lru_cache
from pathlib import Path
import json
import duckdb
from backend.paris_medals import paris_medal_index
from backend.rules import SPORT_NAMES

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'data/processed'

# 每个研究组占一个独立色块；左右为画面左右，不表示惯用手、性别或国民体质。
REGIONS=[
 ('head','头部',(148,18,212,82),'M180 18C162 18 151 30 151 48C151 68 162 82 180 82C198 82 209 68 209 48C209 30 198 18 180 18Z',[
  ('Art Competitions','额部','以额部象征创作构思；历史艺术竞赛不是身体能力指标。'),
  ('Shooting','眼部','以视线象征瞄准与精度；不代表只使用眼部。'),
  ('Archery','面部','以专注与对准作视觉联想；射箭同时依赖肩臂和全身。')]),
 ('neck','颈部',(163,82,197,105),'M166 80Q180 86 194 80L196 105Q180 113 164 105Z',[
  ('Aeronautics','颈部','以朝向象征操控和空间定向；仅为历史项目的位置约定。')]),
 ('shoulder-left','图左肩',(114,103,173,143),'M164 103Q137 102 118 117L108 142Q133 149 156 137L173 117Z',[
  ('Weightlifting','图左肩上','以肩带象征负重支撑；不测量实际肌肉负荷。'),
  ('Tug-Of-War','图左肩下','以肩带象征协同牵拉；历史项目保留固定位置。')]),
 ('shoulder-right','图右肩',(187,103,246,143),'M196 103Q223 102 242 117L252 142Q227 149 204 137L187 117Z',[
  ('Rowing','图右肩上','以肩臂象征划桨发力；赛艇也依靠腿和躯干。'),
  ('Canoeing','图右肩下','以肩臂象征持桨动作；不区分具体分项肌群。')]),
 ('upper-left','图左上臂',(88,138,131,211),'M108 136Q119 139 130 144L113 211Q101 218 88 209L96 162Z',[
  ('Boxing','图左上臂上','以手臂象征出拳；拳击还包含步法和躯干。'),
  ('Handball','图左上臂下','以手臂象征投掷动作。')]),
 ('upper-right','图右上臂',(229,138,272,211),'M252 136Q241 139 230 144L247 211Q259 218 272 209L264 162Z',[
  ('Basketball','图右上臂上','以手臂象征投篮与传球；并非全部动作。'),
  ('Volleyball','图右上臂中','以手臂象征击球与拦网。'),
  ('Beach Volleyball','图右上臂下','与排球相邻，保留独立研究组色块。')]),
 ('fore-left','图左前臂',(68,210,114,279),'M88 209Q99 215 113 211L96 277Q81 286 68 277L76 241Z',[
  ('Badminton','图左前臂上','以持拍手臂象征挥拍。'),
  ('Tennis','图左前臂中','以持拍手臂象征挥拍。'),
  ('Racquets','图左前臂下','历史持拍项目，与网球相邻；并非现代壁球记录。')]),
 ('fore-right','图右前臂',(246,210,292,279),'M272 209Q261 215 247 211L264 277Q279 286 292 277L284 241Z',[
  ('Table Tennis','图右前臂上','以腕臂象征触球精度；不意味着只练手腕。'),
  ('Basque Pelota','图右前臂中','以臂部象征击球或投掷，历史项目单列。'),
  ('Jeu De Paume','图右前臂下','以掌球动作作联想，保留历史项目身份。')]),
 ('hand-left','图左手',(56,277,98,327),'M68 277Q81 283 96 277L92 304Q89 318 80 326Q68 334 59 324Q53 317 58 301Z',[
  ('Fencing','图左手上','以持械手象征剑尖控制。'),
  ('Golf','图左手中上','以握杆象征操控；高尔夫是全身动作。'),
  ('Croquet','图左手中下','以握槌象征历史槌球。'),
  ('Roque','图左手下','与槌球相邻，保留不同历史项目。')]),
 ('hand-right','图右手',(262,277,304,327),'M292 277Q279 283 264 277L268 304Q271 318 280 326Q292 334 301 324Q307 317 302 301Z',[
  ('Baseball/Softball','图右手上','以投接和握棒作联想；棒垒球按既有规则合组。'),
  ('Cricket','图右手中上','以握棒与投球动作作联想。'),
  ('Lacrosse','图右手中下','以持网杆动作作联想。'),
  ('Hockey','图右手下','以持杆动作作联想；不能将文化解释为手部特性。')]),
 ('torso','躯干',(127,136,233,291),'M133 136Q180 149 227 136Q235 174 224 222L232 278Q211 294 180 292Q149 294 128 278L136 222Q125 174 133 136Z',[
  ('Swimming','图左胸','以胸廓与全身推进象征水中运动；仅为位置隐喻。'),
  ('Water Polo','胸部中央','与游泳相邻，水球保持独立色块。'),
  ('Sailing','图右胸','以躯干姿态象征水上平衡和操控。'),
  ('Wrestling','图左腹上','以躯干象征贴身对抗和控制。'),
  ('Gymnastics','腹部中央','以躯干象征姿态控制；体操分项按研究组归一。'),
  ('Judo','图右腹上','以重心与躯干控制作联想，不是日本身体特征。'),
  ('Artistic Swimming','图左腹下','以躯干象征水中姿态控制。'),
  ('Diving','腹部下方','以躯干象征空中姿态和入水控制。'),
  ('Modern Pentathlon','图右腹下','综合项目放在躯干，避免拆分重复计数。')]),
 ('pelvis','髋部',(128,279,232,332),'M129 278Q180 293 231 278L233 314Q215 329 195 330L180 313L165 330Q145 329 127 314Z',[
  ('Equestrian','图左髋','以骑乘姿态与平衡作联想。'),
  ('Breaking','髋部中央','以重心、节奏与旋转作联想。'),
  ('Polo','图右髋','历史骑乘项目，与马术相邻。')]),
 ('thigh-left','图左大腿',(121,316,175,411),'M128 315Q148 328 166 324L175 354L164 412Q148 420 126 410L121 353Z',[
  ('Athletics','图左大腿上','以行进与跑跳作联想；田径也含投掷，不能据此说只用腿。'),
  ('Cycling','图左大腿中','以踩踏推进作联想；各自行车分项按既有规则合组。'),
  ('Triathlon','图左大腿下','综合项目只保留一个色块，不拆游泳骑车跑步。')]),
 ('thigh-right','图右大腿',(185,316,239,411),'M232 315Q212 328 194 324L185 354L196 412Q212 420 234 410L239 353Z',[
  ('Football','图右大腿上','以踢球和步法作联想。'),
  ('Rugby','图右大腿中','以持球推进和跑动联想；也涉及上肢对抗。'),
  ('Taekwondo','图右大腿下','以腿法作联想，不代表民族天赋。')]),
 ('lower-left','图左小腿与足',(102,409,165,536),'M126 409Q144 419 164 411L157 467L153 514Q145 528 122 535L104 535Q99 525 110 519L124 508L120 463Z',[
  ('Alpinism','图左膝下','以登高步伐象征历史登山项目。'),
  ('Sport Climbing','图左小腿','以攀登支撑作联想；攀岩也高度依赖手指和躯干。'),
  ('Skateboarding','图左踝','以板上站姿和平衡作联想。'),
  ('Surfing','图左足','以板上站姿作联想；色块不表示足部能力。')]),
 ('lower-right','图右小腿与足',(195,409,258,536),'M234 409Q216 419 196 411L203 467L207 514Q215 528 238 535L256 535Q261 525 250 519L236 508L240 463Z',[
  ('Karate','图右膝下','以步法和腿法作联想，也包含上肢技法。'),
  ('Figure Skating','图右小腿','本夏奥数据保留的早期花样滑冰记录；不是冬奥数据。'),
  ('Ice Hockey','图右踝','本夏奥数据保留的早期冰球记录；以冰上移动联想。'),
  ('Motorboating','图右足','历史机动项目为版面约定，不宣称以足部发力。')]),
]

def tile_path(x0,y0,x1,y1):
    mid=(x0+x1)/2
    return f'M{x0} {y0}Q{mid} {y0+2} {x1} {y0}L{x1} {y1}Q{mid} {y1+2} {x0} {y1}Z'

@lru_cache(maxsize=1)
def body_meta():
    regions=[];tiles=[]
    for rid,part,bounds,path,sports in REGIONS:
        regions.append({'id':rid,'part':part,'path':path})
        x0,y0,x1,y1=bounds
        cols=3 if rid in {'torso','pelvis'} else 1
        rows=(len(sports)+cols-1)//cols
        for i,(sport,location,reason) in enumerate(sports):
            col=i%cols;row=i//cols
            a=x0+(x1-x0)*col/cols;b=x0+(x1-x0)*(col+1)/cols
            c=y0+(y1-y0)*row/rows;d=y0+(y1-y0)*(row+1)/rows
            tiles.append({'sport':sport,'label':SPORT_NAMES[sport],'region':rid,'part':location,'reason':reason,'path':tile_path(a,c,b,d),'anchor':[(a+b)/2,(c+d)/2]})
    assert len(tiles)==len(SPORT_NAMES) and {t['sport'] for t in tiles}==set(SPORT_NAMES)
    culture=json.loads((ROOT/'config/body_culture.json').read_text(encoding='utf-8'))
    return {'version':'body-map-v1','viewBox':'0 0 360 555','regions':regions,'tiles':tiles,'culture':culture,
            'definition':'每个研究项目组固定一个色块；部位、面积及左右为设计隐喻，不是医学分区、实际发力测量或民族身体特性。'}

@lru_cache(maxsize=256)
def body_profile(year:int,noc:str,basis:str):
    with duckdb.connect(str(DATA/'atlas.duckdb'),read_only=True) as con:
        rows=con.execute("""SELECT sport_group,count(*),
          count(*) FILTER(WHERE Medal='Gold'),count(*) FILTER(WHERE Medal='Silver'),count(*) FILTER(WHERE Medal='Bronze')
          FROM records WHERE Year=? AND NOC=? GROUP BY sport_group""",[year,noc]).fetchall()
        available={r[0] for r in con.execute('SELECT DISTINCT sport_group FROM records WHERE Year=?',[year]).fetchall()}
    by_sport={sport:{'entries':entries,'gold':gold,'silver':silver,'bronze':bronze} for sport,entries,gold,silver,bronze in rows}
    official, pool = {}, {}
    if basis=='official':
        by_team, pool, _ = paris_medal_index()
        official = by_team.get(noc, {})
        available.update(pool)
    sports=[]
    team_totals={k:sum(counts.get(k,0) for counts in official.values()) for k in ['gold','silver','bronze','total']}
    global_totals={k:sum(counts[k] for counts in pool.values()) for k in ['gold','silver','bronze','total']}
    for sport in SPORT_NAMES:
        observed=by_sport.get(sport,{})
        counts=official.get(sport,{}) if basis=='official' else observed
        medal={k:int(counts.get(k,0)) for k in ['gold','silver','bronze']}
        total=sum(medal.values());entries=int(observed.get('entries',0))
        status='awarded' if total else 'unavailable' if sport not in available else 'zero' if entries else 'absent'
        specialization=None
        if basis=='official':
            quantities={**medal,'total':total}
            specialization={k:(quantities[k]/team_totals[k])/(pool[sport][k]/global_totals[k])
                            if sport in pool and pool[sport][k] and team_totals[k] and global_totals[k] else None
                            for k in quantities}
        sports.append({'sport':sport,'entries':entries,**medal,'total':total,'status':status,'sourceGap':bool(total and not entries),
                       'pool':pool.get(sport), 'specialization':specialization})
    return {'year':year,'noc':noc,'basis':basis,'unit':'枚' if basis=='official' else '条',
            'participated':bool(rows),'sports':sports,'entries':sum(r['entries'] for r in sports),
            'totals':{k:sum(r[k] for r in sports) for k in ['gold','silver','bronze','total']},
            'globalTotals':global_totals if basis=='official' else None}
