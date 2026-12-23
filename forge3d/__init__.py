"""
forge3d — 阴宅/阳宅离线高清渲染服务

基于 Python + FastAPI + matplotlib 实现服务端 3D 地形渲染：
- 输入：DEM 高程数据 + 寻龙点穴分析结果
- 输出：高分辨率 PNG 图片（2048×2048 或更高）

渲染图层：
1. 地形等高线 + 高程渐变填充
2. 龙脉路径叠加（主/支/砂三级）
3. 穴位标记 + 评分
4. 四象方位扇面
5. 水系路径
6. 罗盘 24 山
7. 比例尺 + 图例

启动：python main.py
API：POST /render → PNG image
"""

from main import app

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8300, log_level="info")
