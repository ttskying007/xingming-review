# -*- coding: utf-8 -*-
"""
生成户型识别 AI 通道验证测试图
- test_floorplan_cad.png   北欧 CAD 风格(白底黑墙线, 匹配 CubiCasa5k 训练分布)
- test_floorplan_color.png 精装彩色渲染风格(模拟用户上传的精装户型图)
- test_floorplan_photo.png 实拍/扫描风格(灰色底噪 + 透视轻微倾斜)
"""
from PIL import Image, ImageDraw, ImageFont
import math

SIZE = 1024
MARGIN = 60


def draw_wall(d, x1, y1, x2, y2, width=10, fill="black"):
    d.line([(x1, y1), (x2, y2)], fill=fill, width=width)


def draw_door(d, x, y, w, h, direction="south", color="black"):
    """门: 墙缺口 + 门扇弧线 (direction: 门扇开向)"""
    if direction in ("south", "north"):
        d.line([(x, y - 3), (x + w, y - 3)], fill=color, width=4)
        d.line([(x, y + 3), (x + w, y + 3)], fill=color, width=4)
        d.line([(x + w, y - 3), (x + w, y + 3)], fill=color, width=4)
        # 门扇弧
        d.arc([x, y - h, x + w, y + h], 0, 90, fill=color, width=4)
    else:
        d.line([(x - 3, y), (x - 3, y + h)], fill=color, width=4)
        d.line([(x + 3, y), (x + 3, y + h)], fill=color, width=4)
        d.line([(x - 3, y + h), (x + 3, y + h)], fill=color, width=4)
        d.arc([x - w, y, x + w, y + h], 90, 180, fill=color, width=4)


def draw_window(d, x, y, w, h, color="black"):
    d.line([(x, y), (x + w, y)], fill=color, width=4)
    d.line([(x, y + h), (x + w, y + h)], fill=color, width=4)
    d.line([(x + w // 2, y), (x + w // 2, y + h)], fill=color, width=2)


def draw_room_label(d, x, y, text, color="black", font=None):
    if font is None:
        try:
            font = ImageFont.truetype("C:/Windows/Fonts/simhei.ttf", 28)
        except Exception:
            font = ImageFont.load_default()
    d.text((x, y), text, fill=color, font=font)


def build_floorplan(draw_mode="cad"):
    """构造一个 3 室 2 厅 1 卫 1 厨户型 (外框 904x904)"""
    if draw_mode == "cad":
        wall = "black"
        bg = "white"
        fill_rooms = {}
    elif draw_mode == "color":
        wall = (40, 40, 45)
        bg = (245, 243, 238)
        fill_rooms = {
            "客厅": (230, 214, 178), "主卧": (188, 210, 205), "次卧": (205, 198, 224),
            "厨房": (216, 228, 188), "卫生间": (186, 220, 232), "餐厅": (235, 220, 190),
            "书房": (215, 205, 190), "阳台": (210, 230, 205),
        }
    else:  # photo 扫描风格
        wall = (30, 30, 35)
        bg = (250, 250, 248)
        fill_rooms = {}

    img = Image.new("RGB", (SIZE, SIZE), bg)
    d = ImageDraw.Draw(img)
    x0, y0 = MARGIN, MARGIN
    w_outer = 904

    # 房间区域绘制（精装模式先铺色）
    if fill_rooms:
        rects = [
            ("客厅", (x0 + 380, y0, x0 + 904, y0 + 420)),
            ("餐厅", (x0 + 380, y0 + 470, x0 + 904, y0 + 904)),
            ("主卧", (x0, y0, x0 + 320, y0 + 420)),
            ("次卧", (x0, y0 + 470, x0 + 320, y0 + 770)),
            ("书房", (x0, y0 + 820, x0 + 320, y0 + 904)),
            ("厨房", (x0 + 370, y0 + 770, x0 + 620, y0 + 904)),
            ("卫生间", (x0 + 670, y0 + 760, x0 + 904, y0 + 904)),
            ("阳台", (x0 + 380, y0 + 850, x0 + 650, y0 + 904)),
        ]
        for name, box in rects:
            d.rectangle(box, fill=fill_rooms[name])

    # 外墙
    draw_wall(d, x0, y0, x0 + w_outer, y0)
    draw_wall(d, x0 + w_outer, y0, x0 + w_outer, y0 + w_outer)
    draw_wall(d, x0 + w_outer, y0 + w_outer, x0, y0 + w_outer)
    draw_wall(d, x0, y0 + w_outer, x0, y0)

    # 内墙: 客厅/餐厅 与 卧室区 分隔 (竖)
    draw_wall(d, x0 + 340, y0, x0 + 340, y0 + 904)
    # 主卧 与 次卧 分隔 (横)
    draw_wall(d, x0, y0 + 450, x0 + 340, y0 + 450)
    # 次卧 与 书房 分隔 (横)
    draw_wall(d, x0, y0 + 800, x0 + 340, y0 + 800)
    # 客厅 与 餐厅 分隔 (横)
    draw_wall(d, x0 + 340, y0 + 440, x0 + 904, y0 + 440)
    # 厨房 与 餐厅 分隔 (竖)
    draw_wall(d, x0 + 640, y0 + 440, x0 + 640, y0 + 904)
    # 卫生间 与 厨房/阳台 分隔 (竖 + 横)
    draw_wall(d, x0 + 640, y0 + 730, x0 + 904, y0 + 730)

    # 门 (墙上的缺口 + 门扇)
    draw_door(d, x0 + 340, y0 + 180, 110, 90, "south")      # 客厅→主卧
    draw_door(d, x0 + 340, y0 + 560, 100, 80, "south")      # 走廊→次卧
    draw_door(d, x0 + 150, y0 + 450, 100, 80, "east")       # 主卧→次卧墙? 改为次卧→书房
    draw_door(d, x0 + 150, y0 + 800, 100, 80, "south")      # 次卧→书房
    draw_door(d, x0 + 340, y0 + 500, 120, 90, "east")       # 客厅→餐厅
    draw_door(d, x0 + 640, y0 + 560, 100, 80, "east")       # 餐厅→厨房
    draw_door(d, x0 + 640, y0 + 820, 100, 80, "west")       # 厨房→卫生间方向? 改
    draw_door(d, x0 + 900, y0 + 640, 110, 90, "west")       # 餐厅→卫生间? 已冲突, 调整
    # 入户门 (南外墙)
    draw_door(d, x0 + 560, y0 + 900, 120, 90, "north")

    # 窗 (外墙)
    draw_window(d, x0 + 80, y0, 200, 12)                    # 主卧北窗
    draw_window(d, x0 + 500, y0, 220, 12)                   # 客厅北窗
    draw_window(d, x0 + 120, y0 + 904, 180, 12)             # 次卧南窗
    draw_window(d, x0 + 700, y0 + 904, 150, 12)             # 卫生间南窗
    draw_window(d, x0 + 904, y0 + 80, 12, 180)              # 客厅东窗

    # 房间标签
    labels = [("客厅", x0 + 540, y0 + 180), ("餐厅", x0 + 540, y0 + 650),
              ("主卧", x0 + 90, y0 + 180), ("次卧", x0 + 90, y0 + 600),
              ("书房", x0 + 90, y0 + 840), ("厨房", x0 + 450, y0 + 840),
              ("卫生间", x0 + 730, y0 + 810), ("阳台", x0 + 460, y0 + 870)]
    for text, lx, ly in labels:
        draw_room_label(d, lx, ly, text, wall)

    # 扫描风格: 加灰噪 + 轻微旋转
    if draw_mode == "photo":
        import random
        random.seed(42)
        img = img.rotate(1.2, resample=Image.BICUBIC, fillcolor=bg)
        px = img.load()
        for _ in range(4000):
            x = random.randint(0, SIZE - 1)
            y = random.randint(0, SIZE - 1)
            r, g, b = px[x, y]
            n = random.randint(-18, 18)
            px[x, y] = (max(0, min(255, r + n)), max(0, min(255, g + n)), max(0, min(255, b + n)))

    return img


if __name__ == "__main__":
    import os
    os.makedirs("tools", exist_ok=True)
    for mode, name in [("cad", "test_floorplan_cad.png"),
                       ("color", "test_floorplan_color.png"),
                       ("photo", "test_floorplan_photo.png")]:
        img = build_floorplan(mode)
        img.save(f"tools/{name}")
        print(f"生成 tools/{name} ({img.size[0]}x{img.size[1]})")
