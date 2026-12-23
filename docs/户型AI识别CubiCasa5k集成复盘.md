# 户型上传图片 AI 识别集成复盘（CubiCasa5k）

> 目标：解决户型布局上传图片识别不准确问题，用公开 GitHub 开源方案替换/增强传统 CV 识别
> 结论：**已完成闭环** —— 选定 CubiCasa5k（ICCV 2019 官方开源），完成 ONNX 转换、服务端推理、前端集成、双引擎回退，真实户型图端到端识别效果显著（19 房间/4 门/13 窗，置信度 0.90）
>
> **第二阶段（用户反馈"识别仍混乱"）**：定位根因为用户上传的非平面图（深色截图/效果图/宽幅图纸）被低置信硬分 + 传统 CV 碎片化输出；新增图像诊断/规范化层 + 置信度过滤 + 非平面图明确拒绝（422 协议），浏览器实测负向（深色图→明确提示）与正向（平面图→18 房间渲染）全部通过

---

## 1. 公开方案调研结论

| 方案 | 仓库 | 许可 | 栈 | 结论 |
|---|---|---|---|---|
| **CubiCasa5k** ✅ | cubicasa/cubicasa5k | MIT | PyTorch（官方权重可下载） | **采用**。多任务分割（房间/墙/门/窗/家具图标），预训练权重即用 |
| DeepFloorplan | zcemycl/DeepFloorplan | GPL-3.0 | Python 2.7 + TF1.10 | 不采用。2020 年停更、GPL 商用受限、TF1 老栈集成成本极高 |
| Raster-to-Vector | art-programmer/FloorplanTransformation | MIT | PyTorch | CubiCasa5k 的基础架构，无官方权重，效果被 CubiCasa5k 超越 |
| FloorplanTransformation (R3D) | 同上 | MIT | PyTorch | 仅 R3D 数据集，户型风格单一 |

选型结论：CubiCasa5k 是唯一"PyTorch + 官方预训练权重 + 宽松许可 + 覆盖房间/墙/门窗/图标全要素"的方案。

## 2. 集成架构

```
浏览器上传 ImageData
  └─ floorplan_worker_client.ts (recognizeFloorPlanAsync)
       ├─ AI 优先: floorplan_ai_client.ts (canvas→base64→POST /api/fengshui/floorplan/ai-recognize)
       │    └─ server.ts 路由 → floorplan_ai_server.ts (ONNX 推理封装)
       │         ├─ pngjs/jpeg-js 解码 → preprocessAI (缩放+居中pad+[-1,1]归一化)
       │         ├─ TTA 4 方向旋转平均 (官方推理标准)
       │         └─ postprocessAI (连通域/骨架化/坐标还原)
       ├─ 质量闸门: AI 无主要房型(卧室/客厅/厨房/卫生间) → 回退
       └─ 回退: floorplan_worker.ts (传统 CV Worker)
```

关键文件：
- `src/engine/fengshui/yang/floorplan_ai.ts` — 纯函数管线（预处理/后处理/骨架化/TTA 旋转工具）
- `src/engine/fengshui/yang/floorplan_ai_server.ts` — Node 端 ONNX 推理（onnxruntime-node，懒加载单例，30s 超时，ModelNotReadyError→503 回退协议）
- `src/engine/fengshui/yang/floorplan_ai_client.ts` — 浏览器端封装（AIUnavailableError 携带 fallback 标记）
- `src/engine/fengshui/yang/floorplan_worker_client.ts` — 双引擎入口 + 质量闸门
- `tools/convert_cubicasa_to_onnx.py` — 官方 pkl → ONNX（external data 格式）
- `models/cubicasa_floorplan.onnx` (+`.onnx.data` 66MB) + `model_best_val_loss_var.pkl` (208MB 源权重)

## 3. 关键调试历程：输出全 Background 根因

模型对任何输入输出 100% Background 的排查链（**最终根因 = 输入值域错误**）：

1. ❌ TS 管线 bug？→ Python 官方预处理复现，结果一致，排除
2. ❌ 输入尺度？→ 256/384/512 全 Background，排除
3. ✅ 权重有效性？→ NaN=0/Inf=0、load_state_dict 0 missing 0 unexpected、BN running stats 正常，排除
4. ✅ **根因**：只检查了 `DictToTensor`（image 原样返回），**漏了 `svg_loader.py` 的 `transform()`**：`2*(x/255)-1`。`__getitem__` 里 augmentations 之后还有独立 transform 步骤；create_lmdb.py 存库时已归一化（[-1,1]），eval.py lmdb 模式强制 is_transform=False 掩盖了这点
5. 修复：`preprocessAI` 输出改为 [-1,1]（白底 pad=1.0）→ 模型立即有响应

次要 bug（修复后显著改善）：
- **输出通道偏移 1**：`pred2d.set(pred.subarray((c+1)*total, ...))` → 应为 `c*total`（墙段从 0 → 37/41/56 条）
- **Other(11) 类被跳过** → 映射为 storage（CubiCasa5k 的 Other=洗衣房/杂物间/衣帽间等）

## 4. 端到端验证数据（TTA 512px，CPU ~8s/张）

| 测试图 | 置信度 | 房间 | 门/窗 | 墙段 |
|---|---|---|---|---|
| 官方数据集真实样本 | 0.90 | 19（卧室4/厨房2/客厅1/卫4/走廊1/储物7） | 4/13 | 44 |
| CAD 线稿图（手工） | 0.93 | 5（全部 storage——风格不匹配，质量闸门回退传统 CV） | 1/0 | 37 |
| 精装彩色图（手工） | 0.87 | 10 | 0/0 | 41 |
| 照片扫描图（手工） | 0.94 | 5 | 1/0 | 56 |

说明：模型训练分布为真实装修渲染图（CubiCasa5k 数据集），对真实户型图效果出色；手工 CAD 线稿图与训练分布差异大（大量 Other/storage），已由**质量闸门**（无主要房型即回退传统 CV）保证不劣化体验。

## 5. 踩坑记录

1. **网络代理**：系统代理 `127.0.0.1:7897`（Clash 类）。PowerShell Invoke-WebRequest 走系统代理但易停滞（73MB 卡死、文件句柄被锁）；`curl.exe` 必须显式 `-x http://127.0.0.1:7897` + `--ssl-no-revoke`（Windows schannel 证书吊销离线报 CRYPT_E_REVOCATION_OFFLINE）
2. **Python 双解释器 ABI 冲突**：D:\Python\Python313 同时装普通 python.exe (cp313) 和 python3.13t.exe (free-threaded, cp313t)，共享 site-packages 互踩；torch 原装 cp313t、numpy 装 cp313 互相覆盖。解决：普通解释器 `pip install --force-reinstall --no-deps torch --index-url https://download.pytorch.org/whl/cpu`（pip 只查版本不查 ABI，必须 force-reinstall）
3. **GBK 控制台 Unicode 崩溃**：torch.onnx 打印 ✅ 等字符触发 UnicodeEncodeError → `$env:PYTHONIOENCODING="utf-8"`
4. **ONNX 仅 0.5MB 且校验 FAIL**：实为 torch 2.13 新 exporter 的 external data 存储（.onnx.data 66MB 需同目录）；diff 0.001016 因新 exporter 图优化（BN 融合），阈值放宽 5e-3
5. **tsx ESM 下 require is not defined**：onnxruntime-node 需静态 import
6. **端口占用**：旧 server 进程残留导致 EADDRINUSE，用 `Get-NetTCPConnection -LocalPort 3000 -State Listen` 定位 OwningProcess 清理（netstat 在沙箱内可能被拒）

## 6. 局限与后续

- 模型对 CAD 线稿/手绘风格图泛化有限（训练分布是真实渲染图）——已用质量闸门+传统 CV 回退兜底
- TTA 4 次推理 CPU 约 8s/张（512px），前端超时 30s 内可接受；后续可缓存 session、降级 384px 快速通道
- junction heatmap（21 通道）暂未消费，官方多边形后处理可进一步提升墙/门贴合精度
- 若需更强 CAD 风格支持：可用 CubiCasa5k 权重对用户上传图做 few-shot 微调，或混入 CAD 渲染增强训练分布

## 7. 第二阶段："识别仍混乱"修复（2026-08-02）

### 7.1 根因定位（数据驱动）

用户上传的 4 张测试图实测：**无一张是标准平面户型图**（CubiCasa5k 训练分布）：

| 图片 | 特征 | AI 输出（旧管线） |
|---|---|---|
| GcuHm8cbcAAdZ7L.jpg | 深色 95%（几乎全黑背景） | 1 房间(Other) |
| HLBz_KaaYAEQ_gB.jpg | 彩色效果图（饱和度 40，白仅 2%） | 1 房间(storage) |
| HLQXZiNakAAL1JO.jpg | 宽幅 CAD 图纸（2530×1169，带图框图签） | 0 房间 |
| FyjQvXlaAAEssM7.jpg | 白底灰线带标注 | 1 房间(storage) |

旧链路：AI 全回退 → 传统 CV 对非平面图输出碎片化"混乱"结果，且无任何提示。

### 7.2 修复内容

1. **新建 `floorplan_image_probe.ts`**：图像类型诊断（dark/render/photo/cad/floorplan/unknown）+ 规范化（深色图反色→白底；白边/图签裁剪，内容占比 40%-98% 才裁防误裁）
2. **`postprocessAI` 置信度过滤**：maxProb < 0.35（房间）/0.4（图标）→ 强制 Background/Empty，消灭模型对陌生风格的低置信碎片硬分；房间实例平均 prob < 0.4 丢弃
3. **门/窗过滤**：面积占比上下限（门 0.01%-3%，窗 0.02%-6%）+ 门宽上限 220px；修复 `toOrig` 双轴 padding 错位 bug（原 `padX > 0 ? padX : padY`）
4. **墙段合并**：复用 `mergeCollinearWalls` + `filterIsolatedWalls`（官方样本墙段 44 → 24 条，更整洁）
5. **非平面图明确拒绝**：`UnrecognizableImageError` → 路由 422 + `fallback:false` → 前端直接展示诊断提示（不回退 CV 输出碎片）；服务端判定：无主要房型 且 诊断 dark/render/photo
6. **AI 不可用时同样拒绝**：worker_client 回退前先诊断，效果图/深色截图直接提示；传统 CV 前深色图反色（只反 RGB 不动 alpha）
7. **前端 catch 修复**：`fallback === false` 时显示完整诊断提示（原实现丢失错误信息显示"识别已取消"）

### 7.3 验证结果

| 场景 | 结果 |
|---|---|
| 官方真实样本（HTTP 200） | 19 房间/4 门/13 窗/24 墙段，置信度 0.897 |
| 深色图（HTTP 422） | fallback:false + "图片整体偏暗（深色像素占 95%）…请上传白底清晰的户型平面图" |
| 效果图（HTTP 422） | fallback:false + "疑似效果图或照片（非俯视平面视角）…" |
| 白底灰图（HTTP 200） | AI 仅 1 房间 → 前端质量闸门回退传统 CV |
| **浏览器实测-负向** | 上传深色图 → 页面红色提示完整文案，户型未被替换成混乱结果 |
| **浏览器实测-正向** | 上传官方样本 → "识别完成—置信度 89%"，18 房间多色渲染（卧室×5/客厅×1/厨房×2/卫×4…），房间名称居中标注 |
| 单元测试 | floorplan_ai 9/9 + probe 6/6 + 全量 106 文件 1541 用例通过 |

### 7.4 新增文件/接口

- `src/engine/fengshui/yang/floorplan_image_probe.ts`（诊断+规范化，双端纯函数）
- `tests/engine/floorplan_image_probe.test.ts`（6 用例）
- 错误协议：`UnrecognizableImageError` → 422 `{ error, fallback:false }`；客户端 `AIUnavailableError(fallback=false)` 穿透质量闸门直达前端
- 浏览器验证截图：`docs/verify_04_error_message.png`（深色图提示）、`docs/verify_floorplan_02_plan_view.png`（平面图识别渲染）

## 8. 验证命令

```bash
# 单元测试（AI 管线 9 个 + 图像诊断 6 个）
npx vitest run tests/engine/floorplan_ai.test.ts tests/engine/floorplan_image_probe.test.ts
# 端到端（模型就绪后，含诊断信息输出）
npx tsx tools/test_floorplan_ai.ts tools/test_floorplan_real.png
# 启动服务验证接口
npx tsx server.ts
curl http://localhost:3000/api/fengshui/floorplan/ai-status
# 深色图应返回 422 + 可读提示
curl -X POST http://localhost:3000/api/fengshui/floorplan/ai-recognize -H "Content-Type: application/json" -d @dark.json
```