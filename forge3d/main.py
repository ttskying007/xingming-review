"""
forge3d 离线高清渲染服务 — FastAPI 主入口

API 端点：
  POST /render        — 完整地形渲染（DEM + 分析结果 → PNG）
  POST /render/terrain — 仅地形渲染（DEM → PNG）
  GET  /health        — 健康检查
  GET  /info          — 服务信息

渲染管线：
  1. DEM 高程 → numpy 2D array
  2. 等高线 + 高程着色（matplotlib contourf）
  3. 龙脉路径叠加（LineCollection）
  4. 穴位标记（scatter + annotate）
  5. 四象方位扇面（wedge patches）
  6. 水系路径（LineCollection 蓝色）
  7. 罗盘 24 山（极坐标子图）
  8. 图例 + 比例尺
  9. → PNG bytes (io.BytesIO)
"""

import io
import math
import time
from typing import Optional

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

app = FastAPI(
    title="forge3d 离线高清渲染服务",
    version="1.0.0",
    description="阴宅/阳宅风水 3D 地形离线渲染（DEM + 分析结果 → 高清 PNG）",
)


# ═══════════════════════════════════════
# 数据模型
# ═══════════════════════════════════════

class DEMData(BaseModel):
    """DEM 高程网格"""
    width: int = Field(..., ge=2, le=2000)
    height: int = Field(..., ge=2, le=2000)
    data: list[float] = Field(..., description="行主序高程值（米）")
    bbox: tuple[float, float, float, float] = Field(
        ..., description="[minLng, minLat, maxLng, maxLat]"
    )


class DragonVeinPath(BaseModel):
    """龙脉路径"""
    path: list[tuple[float, float]] = Field(..., description="[[lat, lng], ...]")
    level: str = Field("branch", description="main / branch / sand")
    name: Optional[str] = None
    strength: Optional[float] = None


class XuePointData(BaseModel):
    """穴位数据"""
    coordinates: tuple[float, float] = Field(..., description="[lat, lng]")
    score: float = Field(0, ge=0, le=100)
    name: Optional[str] = None


class FourSymbolsData(BaseModel):
    """四象评分"""
    qinglong: Optional[float] = None
    baihu: Optional[float] = None
    zhuque: Optional[float] = None
    xuanwu: Optional[float] = None


class WaterFeatureData(BaseModel):
    """水系路径"""
    path: list[tuple[float, float]] = Field(..., description="[[lat, lng], ...]")
    direction: Optional[str] = None
    flow_type: Optional[str] = None


class RenderRequest(BaseModel):
    """渲染请求"""
    dem: DEMData
    dragon_veins: list[DragonVeinPath] = Field(default_factory=list)
    xue_points: list[XuePointData] = Field(default_factory=list)
    four_symbols: Optional[FourSymbolsData] = None
    water_features: list[WaterFeatureData] = Field(default_factory=list)
    facing: Optional[float] = None
    output_size: int = Field(2048, ge=512, le=8192, description="输出图片边长（像素）")
    dpi: int = Field(150, ge=72, le=600)


class RenderInfo(BaseModel):
    """渲染结果信息"""
    width: int
    height: int
    layers_rendered: list[str]
    render_time_ms: float


# ═══════════════════════════════════════
# 渲染引擎
# ═══════════════════════════════════════

def render_terrain_image(req: RenderRequest) -> tuple[bytes, RenderInfo]:
    """核心渲染函数：DEM + 分析结果 → PNG bytes"""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import matplotlib.patches as mpatches
    from matplotlib.collections import LineCollection

    t0 = time.time()
    layers_rendered = []

    size_px = req.output_size
    dpi = req.dpi
    fig_size = size_px / dpi

    # ── 创建图形 ──
    fig, ax = plt.subplots(1, 1, figsize=(fig_size, fig_size), dpi=dpi)
    fig.patch.set_facecolor("#0a1628")
    ax.set_facecolor("#0f1f35")

    # ── DEM 高程网格 ──
    dem = req.dem
    elev = np.array(dem.data, dtype=np.float32).reshape(dem.height, dem.width)
    min_lng, min_lat, max_lng, max_lat = dem.bbox

    # 高程着色
    valid_mask = np.isfinite(elev)
    if valid_mask.any():
        vmin = np.nanmin(elev[valid_mask])
        vmax = np.nanmax(elev[valid_mask])
    else:
        vmin, vmax = 0, 100

    # 自定义 colormap：低→绿，中→棕，高→白
    from matplotlib.colors import LinearSegmentedColormap
    terrain_colors = [
        (0.18, 0.31, 0.09),  # 深绿（低地）
        (0.29, 0.49, 0.19),  # 绿
        (0.55, 0.45, 0.33),  # 棕
        (0.98, 0.94, 0.90),  # 近白（高地）
        (1.00, 1.00, 1.00),  # 白（山顶）
    ]
    cmap = LinearSegmentedColormap.from_list("terrain", terrain_colors, N=256)

    # extent: [left, right, bottom, top] in data coords (lng/lat)
    extent = [min_lng, max_lng, min_lat, max_lat]
    im = ax.imshow(
        elev, origin="lower", extent=extent,
        cmap=cmap, vmin=vmin, vmax=vmax,
        aspect="auto", interpolation="bilinear",
    )
    layers_rendered.append("terrain_elevation")

    # 等高线
    try:
        lng_grid = np.linspace(min_lng, max_lng, dem.width)
        lat_grid = np.linspace(min_lat, max_lat, dem.height)
        lng_mesh, lat_mesh = np.meshgrid(lng_grid, lat_grid)
        n_contours = min(30, max(5, int((vmax - vmin) / 10)))
        cs = ax.contour(
            lng_mesh, lat_mesh, elev,
            levels=n_contours,
            colors=["#ffffff40"],
            linewidths=0.5,
        )
        layers_rendered.append("contour_lines")
    except Exception:
        pass  # 等高线失败不阻塞

    # ── 龙脉路径 ──
    vein_colors = {"main": "#ef4444", "branch": "#f59e0b", "sand": "#94a3b8"}
    vein_widths = {"main": 3.0, "branch": 1.8, "sand": 0.8}

    for vein in req.dragon_veins:
        if not vein.path or len(vein.path) < 2:
            continue
        lats = [p[0] for p in vein.path]
        lngs = [p[1] for p in vein.path]
        color = vein_colors.get(vein.level, "#94a3b8")
        width = vein_widths.get(vein.level, 1.0)
        ax.plot(lngs, lats, color=color, linewidth=width, alpha=0.8, zorder=5)
    if req.dragon_veins:
        layers_rendered.append("dragon_veins")

    # ── 穴位标记 ──
    for i, xue in enumerate(req.xue_points):
        lat, lng = xue.coordinates
        score = xue.score
        color = "#22c55e" if score >= 80 else "#eab308" if score >= 60 else "#f97316" if score >= 40 else "#ef4444"
        marker_size = 120 if i == 0 else 60
        ax.scatter(
            [lng], [lat], c=color, s=marker_size,
            edgecolors="white", linewidths=1.5,
            zorder=10, marker="o",
        )
        label = xue.name or f"穴#{i+1}"
        ax.annotate(
            f"{label} {score:.0f}分",
            xy=(lng, lat), xytext=(8, 8),
            textcoords="offset points",
            fontsize=7, color="white",
            bbox=dict(boxstyle="round,pad=0.2", facecolor="#0a1628", edgecolor=color, alpha=0.8),
            zorder=11,
        )
    if req.xue_points:
        layers_rendered.append("xue_points")

    # ── 四象方位扇面 ──
    if req.four_symbols and req.xue_points:
        center_lat = req.xue_points[0].coordinates[0]
        center_lng = req.xue_points[0].coordinates[1]
        facing_rad = math.radians(req.facing or 180)
        d_lng = max_lng - min_lng
        d_lat = max_lat - min_lat
        radius = min(d_lng, d_lat) * 0.3

        symbols = [
            ("朱雀", req.four_symbols.zhuque, "#ef4444", 0),
            ("玄武", req.four_symbols.xuanwu, "#1e293b", math.pi),
            ("青龙", req.four_symbols.qinglong, "#22c55e", -math.pi / 2),
            ("白虎", req.four_symbols.baihu, "#e2e8f0", math.pi / 2),
        ]

        for name, score, color, offset in symbols:
            if score is None:
                continue
            angle = facing_rad + offset
            # 扇面角度范围 90°
            theta1 = math.degrees(angle - math.pi / 4)
            theta2 = math.degrees(angle + math.pi / 4)
            wedge = mpatches.Wedge(
                (center_lng, center_lat), radius,
                theta1, theta2,
                facecolor=color, alpha=0.12,
                edgecolor=color, linewidth=0.5,
                zorder=4,
            )
            ax.add_patch(wedge)
            # 标签
            label_r = radius * 0.7
            lx = center_lng + label_r * math.sin(angle)
            ly = center_lat + label_r * math.cos(angle)
            ax.annotate(
                f"{name} {score:.0f}",
                xy=(lx, ly), fontsize=6, color=color,
                ha="center", va="center", zorder=6,
            )
        layers_rendered.append("four_symbols")

    # ── 水系路径 ──
    for wf in req.water_features:
        if not wf.path or len(wf.path) < 2:
            continue
        lats = [p[0] for p in wf.path]
        lngs = [p[1] for p in wf.path]
        is_incoming = wf.flow_type == "来水"
        color = "#22d3ee" if is_incoming else "#3b82f6"
        ax.plot(lngs, lats, color=color, linewidth=2.0, alpha=0.7, zorder=6)
    if req.water_features:
        layers_rendered.append("water_features")

    # ── 朝向箭头 ──
    if req.facing is not None and req.xue_points:
        center_lat = req.xue_points[0].coordinates[0]
        center_lng = req.xue_points[0].coordinates[1]
        facing_rad = math.radians(req.facing)
        arrow_len = min(d_lng, d_lat) * 0.15
        dx = arrow_len * math.sin(facing_rad)
        dy = arrow_len * math.cos(facing_rad)
        ax.annotate(
            "", xy=(center_lng + dx, center_lat + dy),
            xytext=(center_lng, center_lat),
            arrowprops=dict(arrowstyle="->", color="#ef4444", lw=2),
            zorder=8,
        )
        ax.annotate(
            f"朝 {req.facing:.0f}°",
            xy=(center_lng + dx * 1.2, center_lat + dy * 1.2),
            fontsize=7, color="#ef4444", ha="center", zorder=9,
        )
        layers_rendered.append("facing_arrow")

    # ── 比例尺 ──
    cos_lat = math.cos(math.radians((min_lat + max_lat) / 2))
    m_per_deg_lng = 111320 * cos_lat
    scale_km = 1
    scale_deg = scale_km * 1000 / m_per_deg_lng
    bar_x = min_lng + (max_lng - min_lng) * 0.05
    bar_y = min_lat + (max_lat - min_lat) * 0.05
    ax.plot([bar_x, bar_x + scale_deg], [bar_y, bar_y], color="white", linewidth=2, zorder=15)
    ax.annotate(f"{scale_km} km", xy=(bar_x + scale_deg / 2, bar_y),
                xytext=(0, -10), textcoords="offset points",
                fontsize=6, color="white", ha="center", zorder=15)
    layers_rendered.append("scale_bar")

    # ── 图例 ──
    legend_items = [
        mpatches.Patch(color="#ef4444", label="主龙"),
        mpatches.Patch(color="#f59e0b", label="支龙"),
        mpatches.Patch(color="#94a3b8", label="砂脉"),
        mpatches.Patch(color="#3b82f6", label="水系"),
    ]
    ax.legend(
        handles=legend_items, loc="upper right",
        fontsize=6, framealpha=0.7,
        facecolor="#0a1628", edgecolor="#334155",
        labelcolor="white",
    )
    layers_rendered.append("legend")

    # ── 标题 ──
    ax.set_title(
        "阴宅风水 · 寻龙点穴 3D 地形图",
        fontsize=10, color="white", pad=10,
        fontfamily="sans-serif",
    )

    # 关闭坐标轴刻度（美观）
    ax.set_xticks([])
    ax.set_yticks([])

    # ── 输出 PNG ──
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=dpi, bbox_inches="tight",
                facecolor=fig.get_facecolor(), edgecolor="none")
    plt.close(fig)
    buf.seek(0)
    png_bytes = buf.getvalue()

    elapsed_ms = (time.time() - t0) * 1000
    info = RenderInfo(
        width=size_px,
        height=size_px,
        layers_rendered=layers_rendered,
        render_time_ms=round(elapsed_ms, 1),
    )

    return png_bytes, info


# ═══════════════════════════════════════
# API 端点
# ═══════════════════════════════════════

@app.get("/health")
async def health():
    return {"status": "ok", "service": "forge3d"}


@app.get("/info")
async def info():
    return {
        "name": "forge3d 离线高清渲染服务",
        "version": "1.0.0",
        "capabilities": [
            "terrain_elevation",
            "contour_lines",
            "dragon_veins",
            "xue_points",
            "four_symbols",
            "water_features",
            "facing_arrow",
            "scale_bar",
            "legend",
        ],
    }


@app.post("/render", response_class=Response)
async def render(req: RenderRequest):
    """完整地形渲染：DEM + 全部分析结果 → 高清 PNG"""
    try:
        png_bytes, info = render_terrain_image(req)
        return Response(
            content=png_bytes,
            media_type="image/png",
            headers={
                "X-Render-Info": info.model_dump_json(),
                "X-Render-Layers": ",".join(info.layers_rendered),
                "X-Render-Time-Ms": str(info.render_time_ms),
            },
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"渲染失败: {str(e)}")


@app.post("/render/terrain", response_class=Response)
async def render_terrain(dem: DEMData):
    """仅地形渲染：DEM → 高清 PNG（无分析叠加）"""
    req = RenderRequest(dem=dem)
    try:
        png_bytes, info = render_terrain_image(req)
        return Response(
            content=png_bytes,
            media_type="image/png",
            headers={
                "X-Render-Info": info.model_dump_json(),
                "X-Render-Time-Ms": str(info.render_time_ms),
            },
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"地形渲染失败: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8300, log_level="info")
