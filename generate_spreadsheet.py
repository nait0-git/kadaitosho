#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import openpyxl
from openpyxl.styles import (
    PatternFill, Font, Alignment, Border, Side
)
from openpyxl.utils import get_column_letter

# ── データ定義 ──────────────────────────────────────────────
HEADERS = ["月", "内藤", "小關さん", "松本さん", "奥田さん", "安藤さん", "樋口さん", "熊田さん", "杉山さん", "萬代さん"]

DATA = [
    ["2024年11月", "", "", "", "書斎の鍵", "", "", "", "", ""],
    ["2024年12月",
     "あなたの会社が90日で儲かる！", "",
     "",
     "チーズはどこへ消えた\n頂はどこにある？",
     "",
     "考え方",
     "", "", ""],
    ["2025年1月",
     "マネージャーの全仕事", "",
     "一流の習慣: 心がけを変えるだけで頭が良くなる28の習慣",
     "プレゼント\nチーズは探すな！",
     "書斎の鍵",
     "成功と失敗の法則",
     "", "", ""],
    ["2025年2月",
     "頭のいい人が話す前に考えていること", "",
     "",
     "あなたの会社が90日で儲かる！",
     "",
     "あなたの人生が変わる奇跡の授業",
     "", "", ""],
    ["2025年3月",
     "このオムライスに、付加価値をつけてください", "",
     "超雑談力 人づきあいがラクになる 誰とでも信頼関係が築ける",
     "考え方",
     "",
     "チーズはどこへ消えた\n頂はどこにある？",
     "", "", ""],
    ["2025年4月",
     "ベンチャーの作法", "",
     "",
     "このオムライスに、付加価値をつけてください",
     "君たちはどう生きるか",
     "入社1年目の教科書",
     "", "", ""],
    ["2025年5月",
     "教える技術",
     "ベンチャーの作法",
     "",
     "ベンチャーの作法",
     "",
     "仕事の成果って報連相で決まるんです",
     "", "", ""],
    ["2025年6月",
     "求人募集をしても応募がない\n採用できない会社に欲しい人材が集まる方法",
     "このオムライスに、付加価値をつけてください",
     "",
     "頭のいい人が話す前に考えていること",
     "",
     "ベンチャーの作法",
     "", "", ""],
    ["2025年7月",
     "採用広報から、スカウト文章、面接術まで 「本当にほしい人材」が集まる中途採用の定石\n日本一学生が集まる中小企業の秘密",
     "齋藤孝が読むカーネギー人を動かす",
     "ベンチャーの作法",
     "7つの習慣 桜木先生バージョン",
     "ベンチャーの作法",
     "考えすぎない人の考え方",
     "入社1年目の教科書",
     "書斎の鍵\n考え方",
     ""],
    ["2025年8月",
     "リーダー1年目のマネジメント大全",
     "7つの習慣 桜木先生バージョン",
     "伝え方が9割",
     "教える技術",
     "賢者の書",
     "嫌われる勇気",
     "書斎の鍵",
     "チーズはどこへ行った\nチーズは探すな\nベンチャーの作法",
     ""],
    ["2025年9月",
     "5つの決定的瞬間",
     "教える技術",
     "人生は「失敗」でできている。7つの習慣",
     "齋藤孝が読むカーネギー人を動かす",
     "7つの習慣基本と活用法が1時間でわかる本",
     "働き方",
     "考え方",
     "入社1年目の教科書\nあなたの人生が変わる奇跡の授業",
     ""],
    ["2025年10月",
     "運命をひらく生き方ノート",
     "夢は9割叶わない。",
     "齋藤孝が読むカーネギー人を動かす",
     "一生使える「仕事の基本」",
     "仕事は楽しいかね？",
     "人生は「失敗」でできている。7つの習慣",
     "ベンチャーの作法",
     "仕事の成果って報連相で決まるんです\n7つの習慣基本と活用法が1時間でわかる本",
     ""],
    ["2025年11月",
     "頑張りすぎる人が会社をダメにする",
     "マネージャーの全仕事",
     "一生使える「仕事の基本」",
     "マネージャーの全仕事",
     "「迷わない心」のつくり方",
     "仕事は楽しいかね？\n明日死ぬかもよ？",
     "あなたの人生が変わる奇跡の授業",
     "星が岡のチンパンジー\n六つの精進",
     "書斎の鍵"],
    ["2025年12月",
     "ひとり広報の教科書",
     "伝え方が9割",
     "考え方",
     "嫌われる勇気",
     "このオムライスに付加価値をつけてください",
     "子どもたちが身を乗り出して聞く道徳の話\n「迷わない心」のつくり方",
     "7つの習慣基本と活用法が1時間でわかる",
     "一生使える「仕事の基本」\nP&G式10の習慣",
     "入社1年目の教科書"],
    ["2026年1月",
     "明日からすぐ役立つ15の言葉",
     "リーダー1年目のマネジメント大全",
     "このオムライスに付加価値をつけてください",
     "5つの決定的瞬間",
     "あなたの会社が90日で儲かる！",
     "道をひらく\n運の良い人は手放すのがうまい",
     "チーズはどこへ行った",
     "伝え方が9割\n「迷わない心」のつくり方",
     "ベンチャーの作法"],
    ["2026年2月",
     "",
     "運命をひらく生き方ノート",
     "あなたの会社が90日で儲かる！",
     "明日からすぐ役立つ15の言葉",
     "本を読む人だけが手にするもの",
     "書斎の鍵\nプレゼント",
     "手紙屋",
     "君が生きる意味（人生を劇的に変えるフランクルの教え）\n伝説の新人",
     "あなたの人生が変わる奇跡の授業"],
    ["2026年3月",
     "",
     "嫌われる勇気",
     "明日からすぐ役立つ15の言葉",
     "リーダー1年目のマネジメント大全",
     "口コミ伝染病",
     "賢者の書\n手紙屋",
     "「迷わない心」のつくり方",
     "道をひらく\n店は客のためにあり　店員とともに栄え　店主とともに滅びる",
     "チーズはどこへ行った"],
    ["2026年4月", "", "", "", "", "", "", "", "", ""],
]

# ── スタイル定義 ──────────────────────────────────────────────
COLOR_HEADER_BG    = "1F3864"  # ネイビー
COLOR_HEADER_FG    = "FFFFFF"
COLOR_MONTH_BG     = "D6E4F7"  # 薄い青
COLOR_ROW_ODD      = "FFFFFF"
COLOR_ROW_EVEN     = "F0F6FF"  # 非常に薄い青
COLOR_BORDER       = "AAAAAA"

def make_fill(hex_color):
    return PatternFill(fill_type="solid", fgColor=hex_color)

def make_border(color=COLOR_BORDER):
    side = Side(style="thin", color=color)
    return Border(left=side, right=side, top=side, bottom=side)

# ── ブック作成 ──────────────────────────────────────────────
wb = openpyxl.Workbook()
ws = wb.active
ws.title = "課題図書記録"

# ── ヘッダー行 ──────────────────────────────────────────────
header_font   = Font(name="Meiryo UI", bold=True, color=COLOR_HEADER_FG, size=11)
header_fill   = make_fill(COLOR_HEADER_BG)
header_align  = Alignment(horizontal="center", vertical="center", wrap_text=True)
header_border = make_border("888888")

for col_idx, header in enumerate(HEADERS, start=1):
    cell = ws.cell(row=1, column=col_idx, value=header)
    cell.font   = header_font
    cell.fill   = header_fill
    cell.alignment = header_align
    cell.border = header_border

# ── データ行 ──────────────────────────────────────────────
month_fill_obj = make_fill(COLOR_MONTH_BG)
month_font     = Font(name="Meiryo UI", bold=True, size=10)
data_font      = Font(name="Meiryo UI", size=10)
multi_font     = Font(name="Meiryo UI", size=10)

for row_idx, row_data in enumerate(DATA, start=2):
    is_even = (row_idx % 2 == 0)
    row_fill = make_fill(COLOR_ROW_EVEN if is_even else COLOR_ROW_ODD)

    for col_idx, value in enumerate(row_data, start=1):
        cell = ws.cell(row=row_idx, column=col_idx, value=value)
        cell.border = make_border()
        cell.alignment = Alignment(
            horizontal="left" if col_idx > 1 else "center",
            vertical="center",
            wrap_text=True
        )
        if col_idx == 1:
            cell.fill = month_fill_obj
            cell.font = month_font
        else:
            cell.fill = row_fill
            cell.font = data_font

# ── 列幅 ──────────────────────────────────────────────
COLUMN_WIDTHS = [14, 28, 24, 28, 26, 24, 28, 22, 30, 24]
for col_idx, width in enumerate(COLUMN_WIDTHS, start=1):
    ws.column_dimensions[get_column_letter(col_idx)].width = width

# ── 行の高さ（内容に応じて調整） ──────────────────────────────────────────────
ws.row_dimensions[1].height = 24
for row_idx, row_data in enumerate(DATA, start=2):
    max_lines = max((v.count("\n") + 1 for v in row_data), default=1)
    ws.row_dimensions[row_idx].height = max(20, max_lines * 18)

# ── ペインの固定（1行目・1列目） ──────────────────────────────────────────────
ws.freeze_panes = "B2"

# ── ファイル保存 ──────────────────────────────────────────────
output_path = "/home/user/kadaitosho/課題図書記録.xlsx"
wb.save(output_path)
print(f"保存完了: {output_path}")
