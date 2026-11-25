"""迁移旧版答卷的课程轨迹、阅读路径和预测诊断。"""
from pathlib import Path
import argparse
import json
import math
import shutil
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.ticker import PercentFormatter
from docx import Document
from docx.shared import Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]


def refresh(body_image=None):
    atlas=json.loads((ROOT/'data/processed/atlas.json').read_text('utf-8'))
    deep=json.loads((ROOT/'data/processed/deep.json').read_text('utf-8'))
    output=ROOT/'.local/tmp/repair-20261111';output.mkdir(parents=True,exist_ok=True)
    original=ROOT/'deliverables/数说奥运_答卷_百年奥运.docx'
    document=Document(original)
    if any(p.text.startswith('图4B') for p in document.paragraphs):
        raise SystemExit('此脚本用于旧版迁移。修订答卷的图4B可用 scripts/plot_medal_trajectories.py 复绘。')
    backup=output/'answer-before.docx'
    if not backup.exists():shutil.copy2(original,backup)
    font=Path('C:/Windows/Fonts/msyh.ttc')
    if font.exists():font_manager.fontManager.addfont(str(font));plt.rcParams['font.family']=font_manager.FontProperties(fname=str(font)).get_name()
    plt.rcParams['axes.unicode_minus']=False
    years=atlas['meta']['years'];nocs=['USA','CHN','URS','GDR','FRG','GER','JPN','KOR']
    index={(r['noc'],r['year']):r for r in atlas['countryYears']}
    maximum=math.ceil(max(r['share'] for r in atlas['countryYears'] if r['noc'] in nocs)*10)/10
    fig,axes=plt.subplots(4,2,figsize=(9.17,7.295),sharex=True,sharey=True)
    fig.patch.set_facecolor('#fffdf8')
    for ax,noc in zip(axes.flat,nocs):
        values=[index.get((noc,year),{}).get('share',float('nan')) for year in years]
        ax.set_facecolor('#fffdf8');ax.plot(years,values,color='#e57452' if noc=='CHN' else '#3d7894',lw=1.9,marker='o',ms=2.5)
        ax.set_title(atlas['meta']['names'][noc]+' '+noc,loc='left',fontsize=14,pad=5,color='#28495b')
        ax.set_ylim(0,maximum);ax.set_yticks([0,maximum/2,maximum]);ax.yaxis.set_major_formatter(PercentFormatter(1,decimals=0))
        ax.set_xlim(1894,2027);ax.set_xticks([1896,1956,2024]);ax.tick_params(labelsize=12,labelbottom=True,length=0,pad=4)
        ax.grid(axis='y',color='#dce4df',lw=.7);ax.spines[['top','right','left']].set_visible(False);ax.spines['bottom'].set_color('#b6c6bd')
    fig.supylabel('占当届全部获奖记录的份额',fontsize=14,x=.022,color='#28495b')
    fig.subplots_adjust(left=.092,right=.985,top=.95,bottom=.065,hspace=.8,wspace=.22)
    figure=output/'course-trajectories.png';fig.savefig(figure,dpi=200,facecolor=fig.get_facecolor());plt.close(fig)
    def replace_paragraph(prefix,text):
        paragraph=next((p for p in document.paragraphs if p.text.startswith(prefix)),None)
        if paragraph is None:paragraph=next(p for p in document.paragraphs if p.text==text)
        for run in paragraph.runs:
            if run.text:run.text=''
        run=paragraph.runs[0] if paragraph.runs else paragraph.add_run()
        run.text=text
        return paragraph
    for p in document.paragraphs:
        for run in p.runs:
            if '2026-11-10-v1' in run.text:run.text=run.text.replace('2026-11-10-v1',atlas['meta']['version'])
    replace_paragraph('在锁定历史表的归属口径下','在锁定历史表的归属口径下，美国累计2,782枚，苏联1,010枚，英国995枚，中国727枚、列第六；巴黎中国91枚、列第二。累计榜受参赛历史长度影响，两德与德国分别保留，不把合并总量与独立代码比较。课程记录独立对照：巴黎法国187条获奖成员记录、中国168条；外部小项结果为64与91枚。统计单位改变排序，课程记录不被外部数值覆盖。[1–3]')
    replace_paragraph('图4　','图4　八支代表团的逐届获奖记录份额')
    replace_paragraph('口径：小项结果总奖牌，团体计一枚；1896','口径：课程CSV获奖成员记录／当届全部获奖记录；1896–2024，不含1906。八图共用纵轴，空缺不连线，0为参赛未获奖。团体成员分别计条，历史NOC独立。来源：[1]。')
    replace_paragraph('美国的曲线贯穿长时段','课程数据直接支持八队参赛窗口与获奖记录份额的比较。美国的早期高份额与现代多队竞争并不处于相同赛场规模；苏联、东德、西德的参赛断点分别保留，不接到后继国家名下。中国、日本和韩国的后期变化可与各自项目构成继续对读。份额提高表示本队获奖成员记录相对增加，不能直接解释为小项奖牌增多，更不能单独归因于投入或主办。缺席留空与参赛零奖牌的区别，使历史事件不会被画成普通的成绩下降。')
    replace_paragraph('网站为232支代表团','外部核验：历史奖牌表与巴黎政府结果补充“小项奖牌枚数”的另一种读法，图1–3与相关专题均单独标注来源。课程CSV曲线不依赖这两份外部表；网页“国家指纹→项目结构”可点选曲线联动届次与代表团，再查成员记录及项目构成。')
    image=document.inline_shapes[3];rel=image._inline.graphic.graphicData.pic.blipFill.blip.embed;document.part.related_parts[rel]._blob=figure.read_bytes()
    if body_image:
        image=document.inline_shapes[11];rel=image._inline.graphic.graphicData.pic.blipFill.blip.embed;document.part.related_parts[rel]._blob=Path(body_image).read_bytes()
        with Image.open(body_image) as pixels:image.height=round(image.width*pixels.height/pixels.width)
    replace_paragraph('网站保留原杂志风格','网站以首页及六个主题组织内容。首屏五分钟导览依次经过数据问题、双口径、课程八国轨迹、女性参与、项目变化与人体图谱；每站给出发现和口径入口。人体图谱先列双方数量前三，再按需展开统计单位与颜色读法。主要专题筛选可随链接恢复，支持本页及全部重置；图例与缩放另有本图复位。SVG导出附数据版本与观察链接。可选专题独立加载、失败单独重试。')
    summary=replace_paragraph('28届共2,751个可评估队次','28届共2,751个可评估队次，其中1,521个具备经验范围，滚动命中率93.7%。1,188个零基线队次无乘法范围，其中120次后来获奖。总体误差会受大量零或低奖牌队次影响，网站另列正基线、零基线及实际获奖≥20枚的诊断。美国2028范围0.0–610.5枚过宽，预测留在探索性附录，默认先展示回测基线。')
    existing=any('加权外推MAE' in cell.text for t in document.tables for row in t.rows for cell in row.cells)
    if not existing:
        table=document.add_table(rows=1,cols=3);table.autofit=False
        for cell,title in zip(table.rows[0].cells,['相同可评估队次','加权外推MAE／枚','沿用上次MAE／枚']):cell.text=title
        for row in deep['forecast2028']['benchmarks']['rows'][:3]:
            for cell,value in zip(table.add_row().cells,[row['label'],f"{row['modelMAE']:.3f}",f"{row['lastEditionMAE']:.3f}"]):cell.text=value
        for ri,row in enumerate(table.rows):
            for cell in row.cells:
                for p in cell.paragraphs:
                    p.paragraph_format.space_before=Pt(4);p.paragraph_format.space_after=Pt(4)
                    for run in p.runs:run.font.size=Pt(9);run.font.bold=ri==0;run.font.color.rgb=RGBColor.from_string('000000')
                if ri==0:
                    shading=OxmlElement('w:shd');shading.set(qn('w:fill'),'E8ECEA');cell._tc.get_or_add_tcPr().append(shading)
        borders=OxmlElement('w:tblBorders')
        for side in ['top','left','bottom','right','insideH','insideV']:
            edge=OxmlElement('w:'+side);edge.set(qn('w:val'),'single');edge.set(qn('w:sz'),'4');edge.set(qn('w:color'),'D9D9D9');borders.append(edge)
        table._tbl.tblPr.append(borders);summary._p.addprevious(table._tbl)
    replace_paragraph('验证仅限已实际参赛队次','基线对照在相同队次上沿用本队上一次实际参赛奖牌数，不给缺席补零。全样本与1988年以来，加权外推未优于朴素基线，2024单届误差较低，整体稳定优势尚未建立。验证使用当前修订快照；2028资格、阵容与小项设置未纳入，经验范围不保证未来覆盖概率。')
    document.save(original)
    shutil.copy2(original,ROOT.parent/original.name)
    print(json.dumps({'version':atlas['meta']['version'],'figures':len(document.inline_shapes),'tables':len(document.tables)},ensure_ascii=False))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--body-image',type=Path)
    refresh(parser.parse_args().body_image)
