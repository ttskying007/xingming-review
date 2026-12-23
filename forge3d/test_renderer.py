"""
forge3d 渲染服务单元测试

使用 pytest 运行（forge3d 独立依赖，不影响 vitest 门禁）：
  cd forge3d && pip install -r requirements.txt && python -m pytest test_renderer.py -v
"""

import io
import json
import math
import numpy as np


# ═══════════════════════════════════════════
# 数据模型验证
# ═══════════════════════════════════════════

def test_dem_data_model():
    from main import DEMData
    dem = DEMData(
        width=10, height=10,
        data=[100.0 + i * 5 for i in range(100)],
        bbox=(109.0, 34.0, 109.1, 34.1),
    )
    assert dem.width == 10
    assert dem.height == 10
    assert len(dem.data) == 100
    assert dem.bbox == (109.0, 34.0, 109.1, 34.1)


def test_dem_data_validation():
    from main import DEMData
    from pydantic import ValidationError
    try:
        DEMData(width=1, height=10, data=[0] * 10, bbox=(0, 0, 1, 1))
        assert False, "should fail"
    except ValidationError:
        pass  # width < 2 不合法


def test_render_request_defaults():
    from main import RenderRequest, DEMData
    dem = DEMData(
        width=10, height=10,
        data=[0.0] * 100,
        bbox=(109.0, 34.0, 109.1, 34.1),
    )
    req = RenderRequest(dem=dem)
    assert req.output_size == 2048
    assert req.dpi == 150
    assert req.dragon_veins == []
    assert req.xue_points == []


def test_dragon_vein_model():
    from main import DragonVeinPath
    vein = DragonVeinPath(
        path=[(34.05, 109.05), (34.06, 109.06), (34.07, 109.07)],
        level="main",
        name="主龙脉",
        strength=85.0,
    )
    assert vein.level == "main"
    assert len(vein.path) == 3


def test_xue_point_model():
    from main import XuePointData
    xue = XuePointData(
        coordinates=(34.05, 109.05),
        score=85.5,
        name="最优穴位",
    )
    assert xue.score == 85.5
    assert xue.coordinates == (34.05, 109.05)


def test_four_symbols_model():
    from main import FourSymbolsData
    fs = FourSymbolsData(qinglong=80, baihu=70, zhuque=60, xuanwu=75)
    assert fs.qinglong == 80
    assert fs.baihu == 70


# ═══════════════════════════════════════════
# 渲染管线
# ═══════════════════════════════════════════

def _make_test_request():
    from main import RenderRequest, DEMData, DragonVeinPath, XuePointData, FourSymbolsData, WaterFeatureData
    # 生成测试 DEM（10×10 山丘）
    w, h = 50, 50
    y, x = np.ogrid[0:h, 0:w]
    elev = 100 + 50 * np.exp(-((x - 25)**2 + (y - 25)**2) / 200)
    data = elev.flatten().tolist()

    return RenderRequest(
        dem=DEMData(width=w, height=h, data=data, bbox=(109.0, 34.0, 109.1, 34.1)),
        dragon_veins=[
            DragonVeinPath(
                path=[(34.02, 109.02), (34.04, 109.04), (34.06, 109.06)],
                level="main", name="主龙", strength=90,
            ),
            DragonVeinPath(
                path=[(34.04, 109.04), (34.05, 109.06)],
                level="branch", name="支龙",
            ),
        ],
        xue_points=[
            XuePointData(coordinates=(34.05, 109.05), score=85, name="穴A"),
            XuePointData(coordinates=(34.04, 109.06), score=62, name="穴B"),
        ],
        four_symbols=FourSymbolsData(qinglong=80, baihu=70, zhuque=65, xuanwu=75),
        water_features=[
            WaterFeatureData(
                path=[(34.03, 109.08), (34.04, 109.07), (34.05, 109.06)],
                flow_type="来水",
            ),
        ],
        facing=180,
        output_size=1024,
        dpi=100,
    )


def test_render_produces_png():
    from main import render_terrain_image
    req = _make_test_request()
    png_bytes, info = render_terrain_image(req)
    # PNG 文件头
    assert png_bytes[:4] == b"\x89PNG"
    assert len(png_bytes) > 1000
    assert info.width == 1024
    assert info.render_time_ms > 0


def test_render_layers():
    from main import render_terrain_image
    req = _make_test_request()
    _, info = render_terrain_image(req)
    assert "terrain_elevation" in info.layers_rendered
    assert "dragon_veins" in info.layers_rendered
    assert "xue_points" in info.layers_rendered
    assert "four_symbols" in info.layers_rendered
    assert "water_features" in info.layers_rendered
    assert "facing_arrow" in info.layers_rendered
    assert "scale_bar" in info.layers_rendered
    assert "legend" in info.layers_rendered


def test_render_terrain_only():
    from main import render_terrain_image, RenderRequest, DEMData
    dem = DEMData(
        width=20, height=20,
        data=[100 + i * 2 for i in range(400)],
        bbox=(109.0, 34.0, 109.1, 34.1),
    )
    req = RenderRequest(dem=dem, output_size=512, dpi=72)
    png_bytes, info = render_terrain_image(req)
    assert png_bytes[:4] == b"\x89PNG"
    assert "terrain_elevation" in info.layers_rendered
    # 无龙脉/穴位时这些图层不应存在
    assert "dragon_veins" not in info.layers_rendered
    assert "xue_points" not in info.layers_rendered


def test_render_with_nan_elevation():
    from main import render_terrain_image, RenderRequest, DEMData
    data = [100.0] * 99 + [float("nan")]
    dem = DEMData(width=10, height=10, data=data, bbox=(109.0, 34.0, 109.1, 34.1))
    req = RenderRequest(dem=dem, output_size=512, dpi=72)
    png_bytes, _ = render_terrain_image(req)
    assert png_bytes[:4] == b"\x89PNG"


# ═══════════════════════════════════════════
# API 端点（TestClient）
# ═══════════════════════════════════════════

def test_health_endpoint():
    from fastapi.testclient import TestClient
    from main import app
    client = TestClient(app)
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_info_endpoint():
    from fastapi.testclient import TestClient
    from main import app
    client = TestClient(app)
    resp = client.get("/info")
    assert resp.status_code == 200
    data = resp.json()
    assert "capabilities" in data
    assert len(data["capabilities"]) >= 5


def test_render_endpoint():
    from fastapi.testclient import TestClient
    from main import app
    client = TestClient(app)

    req = _make_test_request()
    resp = client.post("/render", json=req.model_dump())
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "image/png"
    assert resp.content[:4] == b"\x89PNG"
    # 检查自定义头
    assert "x-render-time-ms" in resp.headers


def test_render_terrain_endpoint():
    from fastapi.testclient import TestClient
    from main import app
    client = TestClient(app)

    dem_data = {
        "width": 20, "height": 20,
        "data": [100 + i for i in range(400)],
        "bbox": [109.0, 34.0, 109.1, 34.1],
    }
    resp = client.post("/render/terrain", json=dem_data)
    assert resp.status_code == 200
    assert resp.content[:4] == b"\x89PNG"


if __name__ == "__main__":
    # 快速冒烟测试
    print("Running smoke tests...")
    test_dem_data_model()
    test_render_produces_png()
    test_render_layers()
    print("All smoke tests passed!")
