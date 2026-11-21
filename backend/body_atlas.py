"""维特鲁威人体图谱的项目映射与逐届计数。38个现代项目按运动解剖发力排布于肌群，15个早期停办项目收纳于外环历史弧。"""
from functools import lru_cache
from pathlib import Path
import json
import math
import re
import duckdb
from backend.paris_medals import paris_medal_index
from backend.rules import SPORT_NAMES

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data/processed'

# 1024×1024 纯雕塑底图映射到 1024×1060 维特鲁威铜版画幅的精确仿射变换
SCALE = 0.82
CX_IMG = 510.5
X_OFF = 93.8
Y_OFF = 84.0
CX_SVG = round(CX_IMG * SCALE + X_OFF, 2)  # 512.41

# 完整无裁切矢量维特鲁威圆与方框几何参数
FRAME_CX = 511.9
FRAME_CY = 486.3
FRAME_R = 450.1
FRAME_SQUARE = {'x': 103.2, 'y': 147.6, 'width': 817.6, 'height': 747.0}

# 由纯净维特鲁威经典雕塑底图精确提取的封闭外轮廓（261 顶点），用于肌群色块亚像素级裁切。
BODY_SILHOUETTE = (
    'M488.2 84.0L499.7 84.0L500.5 85.6L504.6 85.6L505.4 84.0L535.0 84.0L536.6 87.3'
    'L544.0 89.7L557.1 104.5L557.9 111.9L562.8 116.8L563.7 130.7L562.0 131.6L562.0 138.1'
    'L558.7 140.6L558.7 149.6L555.5 149.6L551.4 153.7L550.5 160.3L547.3 163.5L544.8 171.7'
    'L540.7 174.2L540.7 188.1L543.2 193.9L550.5 200.4L562.8 205.4L580.1 216.0L589.9 214.4'
    'L624.3 215.2L637.5 219.3L651.4 228.3L681.7 227.5L695.7 230.0L699.8 232.4L711.3 232.4'
    'L725.2 226.7L735.9 225.0L784.2 226.7L820.3 219.3L828.5 216.0L837.5 204.5L850.7 198.8'
    'L851.5 195.5L854.8 194.7L856.4 197.2L858.9 197.2L863.8 193.9L876.9 190.6L880.2 193.1'
    'L879.4 200.4L875.3 204.5L867.1 206.2L866.2 207.8L868.7 210.3L884.3 211.1L908.9 208.6'
    'L911.3 210.3L911.3 214.4L917.9 218.5L917.1 223.4L913.0 225.0L910.5 230.0L901.5 232.4'
    'L898.2 237.3L892.5 239.0L890.8 243.1L888.4 243.9L884.3 242.3L872.0 245.5L858.0 246.4'
    'L826.9 245.5L805.6 252.1L772.8 266.0L755.5 270.1L715.4 272.6L708.0 269.3L695.7 269.3'
    'L663.7 275.9L641.6 275.9L621.1 271.0L609.6 271.8L600.6 281.6L589.9 317.7L583.3 328.4'
    'L581.7 338.2L576.8 348.9L575.1 356.2L575.1 365.3L578.4 377.6L576.8 395.6L590.7 430.0'
    'L598.1 465.3L608.8 485.0L618.6 508.8L626.8 540.7L627.6 574.4L625.2 597.3L626.8 612.9'
    'L630.9 623.6L634.2 643.2L642.4 660.5L662.1 691.6L670.3 712.1L672.7 726.9L672.7 748.2'
    'L675.2 758.0L676.8 796.6L681.7 826.9L689.9 840.9L692.4 853.2L710.4 872.0L726.8 881.0'
    'L733.4 890.1L731.8 896.6L654.7 895.8L653.0 877.8L655.5 862.2L651.4 854.0L651.4 839.2'
    'L644.0 811.3L636.6 793.3L626.8 776.1L622.7 763.0L611.2 750.7L604.7 739.2L598.1 713.8'
    'L597.3 694.1L593.2 669.5L575.1 643.2L553.8 586.7L528.4 535.8L519.4 507.9L515.3 493.2'
    'L512.0 493.2L498.1 535.0L473.5 583.4L466.1 604.7L455.4 626.8L451.3 641.6L444.8 653.9'
    'L431.6 671.1L425.9 719.5L421.0 738.4L414.4 750.7L404.6 760.5L400.5 772.0L386.5 797.4'
    'L375.9 825.3L373.4 837.6L373.4 854.0L369.3 862.2L369.3 872.0L371.8 880.2L370.1 895.8'
    'L295.5 896.6L294.7 891.7L292.2 890.1L293.1 886.0L294.7 886.8L300.4 878.6L311.1 874.5'
    'L320.1 867.1L333.2 852.3L334.9 840.9L339.8 835.1L344.7 822.0L348.8 791.7L352.9 718.7'
    'L360.3 697.4L384.1 657.2L391.5 640.0L400.5 599.0L400.5 585.8L398.0 574.4L398.0 548.9'
    'L400.5 531.7L411.1 498.1L427.5 466.1L434.1 435.0L450.5 394.0L448.9 389.9L448.9 375.1'
    'L451.3 367.7L449.7 348.0L444.8 339.0L443.9 330.8L434.9 315.2L425.1 282.4L414.4 271.8'
    'L403.8 271.0L382.4 275.9L361.9 275.9L325.9 269.3L316.0 269.3L307.8 272.6L275.0 271.0'
    'L256.2 266.9L197.1 245.5L185.6 243.9L170.1 246.4L152.8 245.5L140.5 242.3L135.6 243.1'
    'L131.5 239.0L125.8 237.3L122.5 232.4L112.7 229.1L111.8 225.9L106.9 223.4L106.9 216.8'
    'L111.0 215.2L115.1 208.6L140.5 211.1L154.5 210.3L156.1 207.0L147.9 203.7L143.8 198.8'
    'L143.8 193.1L146.3 190.6L160.2 193.9L165.1 197.2L167.6 194.7L170.9 195.5L171.7 198.8'
    'L177.4 199.6L187.3 205.4L195.5 216.0L211.1 221.8L231.6 225.9L249.6 226.7L279.9 224.2'
    'L294.7 225.9L313.6 232.4L324.2 232.4L327.5 230.0L340.6 227.5L373.4 228.3L387.4 219.3'
    'L400.5 215.2L447.2 215.2L457.9 207.8L475.9 199.6L480.8 195.5L484.1 188.1L484.1 175.8'
    'L475.9 168.5L473.5 160.3L469.4 156.2L469.4 152.9L463.6 149.6L463.6 143.9L460.3 138.9'
    'L457.9 127.5L459.5 125.0L459.5 115.2L465.3 110.2L465.3 105.3L468.5 102.9L469.4 98.8'
    'L479.2 88.9L484.1 88.1Z'
)

ROMAN = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ', 'Ⅺ', 'Ⅻ', 'ⅩⅢ', 'ⅩⅣ', 'ⅩⅤ']


def _tx(x: float) -> float:
    return round(x * SCALE + X_OFF, 2)


def _ty(y: float) -> float:
    return round(y * SCALE + Y_OFF, 2)


def _mx(x_svg: float) -> float:
    return round(2 * CX_SVG - x_svg, 2)


def _transform_path(d_img: str) -> str:
    tokens = re.findall(r'[MLCQZmlcqz]|-?\d*\.?\d+', d_img)
    out = []
    i = 0
    cmd = ''
    while i < len(tokens):
        t = tokens[i]
        if t.isalpha():
            cmd = t
            out.append(cmd)
            i += 1
            continue
        if cmd in ('M', 'L'):
            x, y = float(tokens[i]), float(tokens[i + 1])
            out.append(f'{_tx(x)} {_ty(y)}')
            i += 2
        elif cmd == 'Q':
            x1, y1, x2, y2 = map(float, tokens[i:i + 4])
            out.append(f'{_tx(x1)} {_ty(y1)} {_tx(x2)} {_ty(y2)}')
            i += 4
        elif cmd == 'C':
            x1, y1, x2, y2, x3, y3 = map(float, tokens[i:i + 6])
            out.append(f'{_tx(x1)} {_ty(y1)} {_tx(x2)} {_ty(y2)} {_tx(x3)} {_ty(y3)}')
            i += 6
        else:
            raise ValueError(f'Unsupported SVG command: {cmd}')
    return ' '.join(out)


def _mirror_path(d_svg: str) -> str:
    tokens = re.findall(r'[MLCQZmlcqz]|-?\d*\.?\d+', d_svg)
    out = []
    i = 0
    cmd = ''
    while i < len(tokens):
        t = tokens[i]
        if t.isalpha():
            cmd = t
            out.append(cmd)
            i += 1
            continue
        if cmd in ('M', 'L'):
            x, y = float(tokens[i]), float(tokens[i + 1])
            out.append(f'{_mx(x)} {y}')
            i += 2
        elif cmd == 'Q':
            x1, y1, x2, y2 = map(float, tokens[i:i + 4])
            out.append(f'{_mx(x1)} {y1} {_mx(x2)} {y2}')
            i += 4
        elif cmd == 'C':
            x1, y1, x2, y2, x3, y3 = map(float, tokens[i:i + 6])
            out.append(f'{_mx(x1)} {y1} {_mx(x2)} {y2} {_mx(x3)} {y3}')
            i += 6
        else:
            raise ValueError(f'Unsupported SVG command: {cmd}')
    return ' '.join(out)


def _arc_tile(cx: float, cy: float, r_in: float, r_out: float, a0_deg: float, a1_deg: float):
    a0 = math.radians(a0_deg)
    a1 = math.radians(a1_deg)
    x0_out, y0_out = cx + r_out * math.cos(a0), cy + r_out * math.sin(a0)
    x1_out, y1_out = cx + r_out * math.cos(a1), cy + r_out * math.sin(a1)
    x1_in, y1_in = cx + r_in * math.cos(a1), cy + r_in * math.sin(a1)
    x0_in, y0_in = cx + r_in * math.cos(a0), cy + r_in * math.sin(a0)
    am = math.radians((a0_deg + a1_deg) / 2)
    rm = (r_in + r_out) / 2
    path = (
        f'M{x0_out:.2f} {y0_out:.2f}'
        f'A{r_out:.2f} {r_out:.2f} 0 0 1 {x1_out:.2f} {y1_out:.2f}'
        f'L{x1_in:.2f} {y1_in:.2f}'
        f'A{r_in:.2f} {r_in:.2f} 0 0 0 {x0_in:.2f} {y0_in:.2f}Z'
    )
    return path, [round(cx + rm * math.cos(am), 1), round(cy + rm * math.sin(am), 1)]


HISTORICAL_ARCHIVE = [
    ('Racquets', '早期室内持拍项目（1908），并非现代壁球记录，按历史档案收纳于外环。'),
    ('Jeu De Paume', '早期掌球/古典网球项目（1908），按历史档案保留独立外环刻度。'),
    ('Basque Pelota', '早期巴斯克回力球项目（1900），按历史档案单列于外环。'),
    ('Cricket', '早期奥运板球记录（1900），历史上仅单届计牌，收纳于外环历史弧。'),
    ('Croquet', '早期奥运槌球项目（1900），按历史档案单列于外环。'),
    ('Roque', '早期美式槌球项目（1904），与槌球区分保留，收纳于外环历史弧。'),
    ('Lacrosse', '早期奥运棍网球记录（1904、1908），按历史档案收纳于外环。'),
    ('Tug-Of-War', '早期奥运拔河项目（1900–1920），作为历史团队项目收纳于外环。'),
    ('Polo', '早期奥运马球项目（1900–1936），独立于现代马术，收纳于外环历史弧。'),
    ('Alpinism', '早期奥运登山特别奖（1924–1936），非现代攀岩，收纳于外环历史弧。'),
    ('Aeronautics', '1936年航空特别记录，仅此一届，按历史档案收纳于外环。'),
    ('Motorboating', '1908年摩托艇项目，为历史机动类遗珠，收纳于外环历史弧。'),
    ('Figure Skating', '本夏奥数据保留的早期花样滑冰记录（1908、1920），并非冬奥全量数据。'),
    ('Ice Hockey', '本夏奥数据保留的1920年早期冰球记录，并非冬奥全量数据。'),
    ('Art Competitions', '1912–1948年奥运艺术竞赛，非体能项目，按历史档案收纳于外环。'),
]


def _build_tiles():
    tiles = []

    def add_body(sport: str, part: str, reason: str, d_img: str, ax: float, ay: float):
        tiles.append({
            'sport': sport,
            'label': SPORT_NAMES[sport],
            'region': 'body',
            'group': 'body',
            'part': part,
            'reason': reason,
            'path': _transform_path(d_img),
            'anchor': [round(_tx(ax), 1), round(_ty(ay), 1)],
        })

    def add_pair(
        left: tuple[str, str, str],
        right: tuple[str, str, str],
        d_img: str,
        ax: float,
        ay: float,
    ):
        d_left = _transform_path(d_img)
        ax_s, ay_s = round(_tx(ax), 1), round(_ty(ay), 1)
        tiles.append({
            'sport': left[0],
            'label': SPORT_NAMES[left[0]],
            'region': 'body',
            'group': 'body',
            'part': left[1],
            'reason': left[2],
            'path': d_left,
            'anchor': [ax_s, ay_s],
        })
        tiles.append({
            'sport': right[0],
            'label': SPORT_NAMES[right[0]],
            'region': 'body',
            'group': 'body',
            'part': right[1],
            'reason': right[2],
            'path': _mirror_path(d_left),
            'anchor': [round(_mx(ax_s), 1), ay_s],
        })

    # 1. 头部与视觉中枢（2）
    add_body(
        'Shooting', '额眉与视觉中枢',
        '以额眉与视线象征极致的光学瞄准与神经稳定；射击同样依赖呼吸与全身静力控制。',
        'M440 -4 L582 -4 L582 54 Q510.5 60 440 54 Z', 510.5, 34,
    )
    add_body(
        'Archery', '颧颌与瞄准锚点',
        '以面部靠位锚点与视线对准作解剖联想；射箭同时高度依赖肩背拉弓发力。',
        'M440 54 Q510.5 60 582 54 L574 114 Q510.5 120 447 114 Z', 510.5, 84,
    )

    # 2. 颈肩与斜方肌带（2，左右对称）
    l_trap = 'M510.5 108 L510.5 173 Q466 164 422 167 L412 148 Q462 134 472 108 Z'
    add_pair(
        ('Weightlifting', '图左斜方肌与锁骨', '以颈肩斜方肌与锁骨架位象征抓举挺举的极限承重支撑；并非实际肌电测量。'),
        ('Rowing', '图右斜方肌与肩背', '以宽厚斜方肌与上背肩带象征长距离拉桨牵引；赛艇同样高度依赖下肢蹬伸。'),
        l_trap, 470, 148,
    )

    # 3. 三角肌（2，左右对称）
    l_delt = 'M422 167 Q380 154 342 168 L342 188 Q376 200 414 218 L422 167 Z'
    add_pair(
        ('Canoeing', '图左三角肌', '以肩部三角肌旋转推进象征连续划桨动作；不区分静水与激流具体肌群。'),
        ('Volleyball', '图右三角肌', '以肩关节高举挥臂扣杀与网口拦网作解剖联想；排球也包含起跳与步法。'),
        l_delt, 384, 184,
    )

    # 4. 上臂肱二/肱三头肌（4，左右对称）
    l_bicep = 'M344 164 Q304 168 262 174 L262 200 Q304 199 344 188 Z'
    l_tricep = 'M344 188 Q304 199 262 200 L262 224 Q316 230 388 220 L414 218 Q376 200 344 188 Z'
    add_pair(
        ('Boxing', '图左肱二头肌', '以上臂爆发伸屈象征直摆勾拳推进；拳击同时依赖步法移动与核心转体。'),
        ('Basketball', '图右肱二头肌', '以上臂举球、投篮伸臂与传接动作作联想；不代表仅靠上肢完成比赛。'),
        l_bicep, 306, 185,
    )
    add_pair(
        ('Handball', '图左肱三头肌', '以肱三头肌鞭打伸肘象征高速跳投掷球；手球同样包含冲刺与对抗。'),
        ('Beach Volleyball', '图右肱三头肌', '与室内排球相邻，以上臂挥击和沙地托举作联想，保留独立研究组色块。'),
        l_tricep, 316, 208,
    )

    # 5. 前臂伸屈肌群（4，左右对称）
    l_fa_up = 'M262 174 Q196 166 130 160 L130 180 Q196 192 262 200 Z'
    l_fa_lo = 'M262 200 Q196 192 130 180 L130 202 Q196 220 262 224 Z'
    add_pair(
        ('Badminton', '图左前臂伸肌', '以前臂内旋外展与闪腕鞭打象征高远杀球与网前搓放。'),
        ('Table Tennis', '图右前臂伸肌', '以前臂高频快收与腕部摩擦控球作联想；不意味着只练前臂。'),
        l_fa_up, 198, 182,
    )
    add_pair(
        ('Tennis', '图左前臂屈肌', '以前臂强力旋前抽击与截击控拍作解剖联想。'),
        ('Sport Climbing', '图右前臂屈肌', '以前臂指屈肌群极限耐力抓握与锁臂引体作解剖联想；攀岩也依赖足尖与核心。'),
        l_fa_lo, 200, 200,
    )

    # 6. 腕掌与指力（4，左右对称）
    l_wrist = 'M130 132 L78 132 L78 206 L130 206 Z'
    l_fingers = 'M78 124 L10 124 L10 206 L78 206 Z'
    add_pair(
        ('Fencing', '图左腕掌', '以持械手腕与精细指力象征剑尖控制与瞬间格挡；击剑同样依靠弓步突刺。'),
        ('Baseball/Softball', '图右腕掌', '以扣指投球与双手握棒挥击作联想；棒垒球按既有研究规则合并计组。'),
        l_wrist, 104, 170,
    )
    add_pair(
        ('Golf', '图左掌指', '以双手精细握杆与下杆释腕作联想；高尔夫本质上是全身旋转发力。'),
        ('Hockey', '图右掌指', '以握持曲棍拨球、控球与挥击作联想；不能将区域表现归结为手部体质。'),
        l_fingers, 54, 164,
    )

    # 7. 躯干肌群（9，完整胸大肌 + 三段腹直肌 + 肋侧前锯肌 + 腹外斜肌，严格对称）
    l_pec = (
        'M422 167 Q466 164 510.5 173 L510.5 232 '
        'C496 242 480 248 468 248 C442 248 424 236 414 218 Z'
    )
    add_pair(
        ('Swimming', '图左胸大肌', '以宽阔胸大肌与背阔划水推进象征水中竞速；游泳研究组含马拉松游泳。'),
        ('Water Polo', '图右胸大肌', '与游泳对称分布，以胸肩水中对抗、踩水托举与大力射门作联想。'),
        l_pec, 462, 208,
    )
    add_body(
        'Modern Pentathlon', '上腹心肺中枢',
        '以躯干中轴心肺区象征游泳、击剑、骑乘/障碍与激光跑的多系统整合，综合项目不拆分计数。',
        'M510.5 232 C496 242 480 248 468 248 C467 266 468 284 470 300 '
        'Q510.5 305 551 300 C553 284 554 266 553 248 C541 248 525 242 510.5 232 Z',
        510.5, 274,
    )
    add_body(
        'Gymnastics', '中腹直肌',
        '以核心腹直肌象征腾跃、倒立支撑与高难姿态控制；竞技、艺术体操与蹦床按研究组归一。',
        'M470 300 Q510.5 305 551 300 C551 318 550 336 547 351 '
        'Q510.5 356 474 351 C471 336 470 318 470 300 Z',
        510.5, 328,
    )
    add_body(
        'Diving', '下腹直肌',
        '以下腹核心象征空中高速抱膝折叠、转体打开与压水花入水控制。',
        'M474 351 Q510.5 356 547 351 C545 380 541 404 536 424 '
        'Q510.5 430 485 424 C480 404 476 380 474 351 Z',
        510.5, 390,
    )
    l_rib = (
        'M414 218 C424 236 442 248 468 248 '
        'C467 278 470 318 474 351 C454 348 438 344 424 338 C418 298 414 256 414 218 Z'
    )
    add_pair(
        ('Sailing', '图左肋侧前锯肌', '以胸肋侧链压舷倾侧与抗风平衡作解剖联想。'),
        ('Wrestling', '图右肋侧前锯肌', '以胸肋抱摔锁控与近身躯干抗衡作解剖联想。'),
        l_rib, 448, 294,
    )
    l_obl = (
        'M424 338 C438 344 454 348 474 351 '
        'C476 380 480 404 485 424 C464 416 444 405 428 388 C432 370 430 354 424 338 Z'
    )
    add_pair(
        ('Artistic Swimming', '图左腹外斜肌', '以腰腹侧链象征水中旋转、倒立托举与艺术造型控制。'),
        ('Judo', '图右腹外斜肌', '以拧腰转体、借力背负投和重心控制作联想，并非民族身体特征。'),
        l_obl, 456, 384,
    )

    # 8. 骨盆与髋部（3，左/中/右对称）
    add_body(
        'Breaking', '骨盆重心轴',
        '以骨盆与核心重心轴象征地板旋转、定格支撑与身体律动控制。',
        'M485 424 Q510.5 430 536 424 C534 452 527 478 510.5 496 C494 478 487 452 485 424 Z',
        510.5, 458,
    )
    l_hip = (
        'M428 388 C444 405 464 416 485 424 '
        'C487 452 494 478 502 492 C476 478 458 464 446 454 C430 460 416 466 400 470 C408 440 418 412 428 388 Z'
    )
    add_pair(
        ('Equestrian', '图左髋髂肌', '以髋部坐姿随动、骨盆缓冲与人马协同平衡作联想。'),
        ('Rugby', '图右髋髂肌', '以低重心髋部冲撞、变向推进与持球对抗作联想；同样涉及上肢对抗。'),
        l_hip, 446, 440,
    )

    # 9. 大腿肌群（4，沿真实缝匠肌/股四头肌轮廓左右对称）
    l_quad = (
        'M400 470 C416 466 430 460 446 454 '
        'C454 504 450 554 434 600 C426 620 418 638 412 646 '
        'C396 644 382 642 366 640 C374 580 386 522 400 470 Z'
    )
    l_adduct = (
        'M446 454 C462 468 482 482 502 492 '
        'L458 588 L436 654 L412 646 C418 638 426 620 434 600 C450 554 454 504 446 454 Z'
    )
    add_pair(
        ('Athletics', '图左股四头肌', '以大腿爆发蹬伸象征跑、跳与全能；田径同时含投掷项目，不能据此简化为纯下肢。'),
        ('Football', '图右股四头肌', '以大腿摆腿射门、急停变向与全场奔跑作解剖联想。'),
        l_quad, 408, 558,
    )
    add_pair(
        ('Cycling', '图左大腿内侧肌', '以下肢高频率持续踩踏推进作联想；场地、公路与山地等自行车分项合并计组。'),
        ('Taekwondo', '图右大腿内侧肌', '以髋腿灵活外展与高位鞭踢发力作联想，不代表民族身体天赋。'),
        l_adduct, 456, 540,
    )

    # 10. 小腿肌群（2，左右对称）
    l_calf = 'M366 640 Q402 648 436 654 L344 918 Q314 916 284 912 Z'
    add_pair(
        ('Triathlon', '图左小腿腓肠肌', '以小腿耐力续航象征游泳、骑行与长跑三项连续转换；综合项目仅占单一色块。'),
        ('Karate', '图右小腿腓肠肌', '以低弓步扎根、迅捷步法弹动与扫踢发力作联想，也包含上肢技法。'),
        l_calf, 358, 780,
    )

    # 11. 踝足（2，左右对称）
    l_foot = 'M284 912 Q314 916 344 918 L342 996 L236 996 Z'
    add_pair(
        ('Skateboarding', '图左踝足', '以踝关节细腻控板、点板腾跃与落地平衡作解剖联想。'),
        ('Surfing', '图右踝足', '以双足抓板微调、浪壁转向与动态重心平衡作解剖联想。'),
        l_foot, 298, 956,
    )

    # 12. 15 个早期历史停办项目 —— 维特鲁威外环底部历史拱廊（干净落在方框底线之下）
    start_deg, end_deg = 119.5, 60.5
    n = len(HISTORICAL_ARCHIVE)
    step = (start_deg - end_deg) / n
    gap = 0.45
    for idx, (sport, reason) in enumerate(HISTORICAL_ARCHIVE):
        a1 = start_deg - idx * step - gap / 2
        a0 = start_deg - (idx + 1) * step + gap / 2
        path, anchor = _arc_tile(FRAME_CX, FRAME_CY, 470.0, 502.0, a0, a1)
        tiles.append({
            'sport': sport,
            'label': SPORT_NAMES[sport],
            'region': 'archive',
            'group': 'archive',
            'part': f'外环历史弧 · {ROMAN[idx]}',
            'reason': reason,
            'path': path,
            'anchor': anchor,
        })

    return tiles


@lru_cache(maxsize=1)
def body_meta():
    tiles = _build_tiles()
    assert len(tiles) == len(SPORT_NAMES) and {t['sport'] for t in tiles} == set(SPORT_NAMES)
    culture = json.loads((ROOT / 'config/body_culture.json').read_text(encoding='utf-8'))
    return {
        'version': 'body-map-v2',
        'viewBox': '0 0 1024 1060',
        'artwork': {'href': '/media/vitruvian-body.webp', 'x': X_OFF, 'y': Y_OFF, 'width': round(1024 * SCALE, 2), 'height': round(1024 * SCALE, 2)},
        'frame': {'cx': FRAME_CX, 'cy': FRAME_CY, 'r': FRAME_R, 'square': FRAME_SQUARE},
        'silhouette': BODY_SILHOUETTE,
        'regions': [
            {'id': 'body', 'part': '维特鲁威人体肌群（38项现代/近现代项目）', 'path': BODY_SILHOUETTE},
            {'id': 'archive', 'part': '维特鲁威外环历史弧（15项早期停办项目）', 'path': ''},
        ],
        'tiles': tiles,
        'culture': culture,
        'definition': '38个现代/近现代研究组按运动解剖发力映射于维特鲁威人体肌群，15个早期停办历史项目收纳于底部外环历史弧；部位、左右与面积为视觉与解剖联想约定，不是肌电测量或民族身体特性。',
    }


@lru_cache(maxsize=256)
def body_profile(year: int, noc: str, basis: str):
    with duckdb.connect(str(DATA / 'atlas.duckdb'), read_only=True) as con:
        rows = con.execute(
            """SELECT sport_group,count(*),
          count(*) FILTER(WHERE Medal='Gold'),count(*) FILTER(WHERE Medal='Silver'),count(*) FILTER(WHERE Medal='Bronze')
          FROM records WHERE Year=? AND NOC=? GROUP BY sport_group""",
            [year, noc],
        ).fetchall()
        available = {r[0] for r in con.execute('SELECT DISTINCT sport_group FROM records WHERE Year=?', [year]).fetchall()}
    by_sport = {sport: {'entries': entries, 'gold': gold, 'silver': silver, 'bronze': bronze} for sport, entries, gold, silver, bronze in rows}
    official, pool = {}, {}
    if basis == 'official':
        by_team, pool, _ = paris_medal_index()
        official = by_team.get(noc, {})
        available.update(pool)
    sports = []
    team_totals = {k: sum(counts.get(k, 0) for counts in official.values()) for k in ['gold', 'silver', 'bronze', 'total']}
    global_totals = {k: sum(counts[k] for counts in pool.values()) for k in ['gold', 'silver', 'bronze', 'total']}
    for sport in SPORT_NAMES:
        observed = by_sport.get(sport, {})
        counts = official.get(sport, {}) if basis == 'official' else observed
        medal = {k: int(counts.get(k, 0)) for k in ['gold', 'silver', 'bronze']}
        total = sum(medal.values())
        entries = int(observed.get('entries', 0))
        status = 'awarded' if total else 'unavailable' if sport not in available else 'zero' if entries else 'absent'
        specialization = None
        if basis == 'official':
            quantities = {**medal, 'total': total}
            specialization = {
                k: (quantities[k] / team_totals[k]) / (pool[sport][k] / global_totals[k])
                if sport in pool and pool[sport][k] and team_totals[k] and global_totals[k]
                else None
                for k in quantities
            }
        sports.append({
            'sport': sport,
            'entries': entries,
            **medal,
            'total': total,
            'status': status,
            'sourceGap': bool(total and not entries),
            'pool': pool.get(sport),
            'specialization': specialization,
        })
    return {
        'year': year,
        'noc': noc,
        'basis': basis,
        'unit': '枚' if basis == 'official' else '条',
        'participated': bool(rows),
        'sports': sports,
        'entries': sum(r['entries'] for r in sports),
        'totals': {k: sum(r[k] for r in sports) for k in ['gold', 'silver', 'bronze', 'total']},
        'globalTotals': global_totals if basis == 'official' else None,
    }
