"""用锁定的时间轴数据复绘答卷图4B。"""

import argparse
import json
import math
from pathlib import Path
import sys

import matplotlib

matplotlib.use("Agg")
from matplotlib import font_manager, pyplot as plt
from matplotlib.ticker import MaxNLocator

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.country_journeys import build_country_journeys

TEAMS = ("USA", "CHN", "URS", "GDR", "FRG", "GER", "JPN", "KOR")


def find_chinese_font():
    for family in ("Microsoft YaHei", "Noto Sans CJK SC", "PingFang SC"):
        try:
            path = font_manager.findfont(family, fallback_to_default=False)
        except ValueError:
            continue
        return font_manager.FontProperties(fname=path).get_name()
    return None


def plot(output: Path):
    atlas = json.loads((ROOT / "data/processed/atlas.json").read_text(encoding="utf-8"))
    journeys = build_country_journeys(atlas)
    years = journeys["years"]
    teams = {team["noc"]: team for team in journeys["teams"]}
    counts = {
        noc: [sum(point["medals"]) if point is not None else math.nan
              for point in teams[noc]["points"]]
        for noc in TEAMS
    }
    maximum = 50 * math.ceil(max(v for row in counts.values() for v in row if math.isfinite(v)) / 50)
    font = find_chinese_font()
    rc = {"axes.unicode_minus": False}
    if font:
        rc["font.family"] = font

    paper = "#fffdf8"
    ink = "#28495b"
    with plt.rc_context(rc):
        fig, axes = plt.subplots(4, 2, figsize=(7.5, 5.75), sharex=True, sharey=True)
        fig.patch.set_facecolor(paper)
        for ax, noc in zip(axes.flat, TEAMS):
            ax.set_facecolor(paper)
            ax.plot(years, counts[noc], color="#b95134" if noc == "CHN" else "#346786",
                    lw=1.8, marker="o", ms=2.7, zorder=3)
            title = f"{teams[noc]['name']} {noc}" if font else noc
            ax.set_title(title, loc="left", color=ink, fontsize=11, pad=4)
            ax.set_xlim(years[0] - 2, years[-1] + 3)
            # 底部留少量空间以便看清参赛但零奖牌的点。
            ax.set_ylim(-8, maximum + 7)
            ax.set_xticks([1896, 1956, 2024])
            ax.yaxis.set_major_locator(MaxNLocator(nbins=3, integer=True))
            ax.tick_params(labelsize=10, labelbottom=True, length=0, pad=3)
            ax.grid(axis="y", color="#dce4df", lw=0.7)
            for side in ("top", "right", "left"):
                ax.spines[side].set_visible(False)
            ax.spines["bottom"].set_color("#b6c6bd")
        fig.supylabel("每届奖牌总数（枚）" if font else "Medals per edition",
                     fontsize=10.5, x=0.024, color=ink)
        fig.subplots_adjust(left=0.10, right=0.98, top=0.961, bottom=0.07, hspace=0.77, wspace=0.18)
        output.parent.mkdir(parents=True, exist_ok=True)
        fig.savefig(output, dpi=240, facecolor=paper)
        plt.close(fig)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / ".local/figures/medal-trajectories.png")
    plot(parser.parse_args().output)
