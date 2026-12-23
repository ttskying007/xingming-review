/**
 * B1026 永久测试：阴宅寻龙 3D —— 水文动态流向图层（接线 + 契约锁）
 *
 * 背景（用户指令：动态展示水流向/下雨时的水流向 + 寻龙 3D 精准复刻）：
 * 本批把 B1024/B1025 的 DEM 水文结果接进 3D 引擎，表现为
 * 「半透明流向带 + 沿路径行进的水滴」，水往哪流一目了然。
 *
 * 说明：3D 引擎依赖 WebGL，jsdom 无法构造 ⇒ 本测试沿用仓库既有范式
 * （`terrain_3d_r6.test.ts`）：**源码/接线锁 + 纯函数契约**。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { traceFlowPath, simulateRainfallRunoff } from '../../src/engine/fengshui/yin/hydrology_flow.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

describe('B1026 水文动态流向图层', () => {
  it('引擎：hydrology 图层已注册且两处构建调用到位', () => {
    expect(ENGINE).toContain("| 'hydrology'  // B1026：DEM 水文动态流向");
    expect(ENGINE).toContain("'envFeatures', 'hydrology',");
    // 初始化 + 增量更新两条路径均调用
    // B1132：updateFlowField 情景切换新增一处构建调用（buildAll + updateFlowField = 3）
    // B1515：构造链包 safeBuild 防崩（黑屏修复），调用点不变，匹配不带分号子串
    // B4696：修 B4375 之后重建链（flowTrails/hydrology/depressions）多了一次调用 ⇒ 4；
    // 判据改"≥3 且必须在 updateTerrain 里出现"，不锁死次数（次数会随重建链增长）
    expect(ENGINE.split('this.buildHydrologyFlow()').length - 1).toBeGreaterThanOrEqual(3);
    const ut = ENGINE.slice(ENGINE.indexOf(String.fromCharCode(10) + '  updateTerrain('));
    expect(ut.slice(0, 12000)).toContain('this.buildHydrologyFlow()');
    expect(ENGINE).toContain('hydrologyFlow: config.hydrologyFlow ?? null as any');
    expect(ENGINE).toContain('hydrologyMaxPaths: config.hydrologyMaxPaths ?? 24');
  });

  it('引擎：流向带 + 水滴 + 弧长参数化 + 帧率无关动画', () => {
    expect(ENGINE).toContain('private buildHydrologyFlow(): void');
    expect(ENGINE).toContain("type: 'hydrology_flow_ribbon'");
    expect(ENGINE).toContain("type: 'hydrology_droplet'");
    // 弧长参数化（二分查区间）
    expect(ENGINE).toContain('private applyFlowDropletPositions(): void');
    expect(ENGINE).toContain('const target = d.u * path.total;');
    // 动画按真实时间增量推进（帧率无关）并做 wrap
    expect(ENGINE).toContain('private updateFlowAnimation(nowMs: number): void');
    expect(ENGINE).toContain('d.u += d.speedPerSec * dt * (this.flowSpeedScale || 1) * (this.layerSpeedWater || 1);'); // B1634 同步：B1342 总控 + B1570 水流层倍率
    expect(ENGINE).toContain('if (d.u >= 1) d.u -= Math.floor(d.u);');
  });

  it('引擎：动画已挂入渲染循环，且被「连续出帧」判定纳入', () => {
    expect(ENGINE).toContain('this.updateFlowAnimation(now); // B1026：水文流向动画');
    // B1027 起该判定泛化为 streamFlowing（同时覆盖 hydrology 与 windField 两图层粒子）
    expect(ENGINE).toContain('const streamFlowing = this.flowDroplets.length > 0');
    expect(ENGINE).toContain("(!!this.layers.get('hydrology')?.visible || !!this.layers.get('windField')?.visible)");
    // B1158 起：雨幕纳入连续出帧判定（rainFlowing）；B1199 起：气场箭头场纳入（qiArrowsVisible）
    expect(ENGINE).toContain('return qiVisible || qiFieldVisible || qiArrowsVisible || streamFlowing || rainFlowing;');
    // 隐藏时不做无效计算（B1027 起按各粒子所属图层可见性逐项跳过；无粒子时整体早退）
    expect(ENGINE).toContain('if (this.flowDroplets.length === 0) {');
    expect(ENGINE).toContain('if (!visible[d.layer]) continue;');
  });

  it('场景组件：图层开关 + 广播计算（含大网格守卫）+ 传入引擎', () => {
    expect(SCENE).toContain("hydrology: true, // B1026：DEM 水文动态流向");
    expect(SCENE).toContain("{ id: 'hydrology', label: '水文流向(DEM降雨汇流·动态水滴)'");
    // B1027 起 import 扩为多行（新增 detectDepressions / computeWindExposure）
    expect(SCENE).toContain("from '../../engine/fengshui/yin/hydrology_flow';");
    expect(SCENE).toContain('simulateRainfallRunoff');
    expect(SCENE).toContain('const hydrologyFlow = useMemo(');
    expect(SCENE).toContain('cells > 250000'); // 大网格守卫
    // 构造器传参（而非 updateTerrain 的 Partial）
    const ctor = SCENE.slice(SCENE.indexOf('new YinTerrain3DEngine({'));
    expect(ctor.slice(0, ctor.indexOf('});'))).toContain('hydrologyFlow,');
  });

  it('契约：traceFlowPath 坐标为 [lng, lat]，引擎侧必须交换为 (lat, lng)', () => {
    const dem: DEMGrid = {
      width: 10, height: 10, resolution: 30,
      bbox: [114, 29, 115, 30],
      data: new Float32Array(100).map((_, i) => 1000 - (i % 10) * 5),
    };
    const t = traceFlowPath(dem, [1, 5]);
    expect(t.coords.length).toBeGreaterThan(1);
    const [a, b] = t.coords[0];
    // bbox lng ∈ [114,115]、lat ∈ [29,30] ⇒ 首元素为经度
    expect(a).toBeGreaterThanOrEqual(114);
    expect(a).toBeLessThanOrEqual(115);
    expect(b).toBeGreaterThanOrEqual(29);
    expect(b).toBeLessThanOrEqual(30);
    // 引擎侧据此交换
    /**
     * B4597 按能力迁移：原写法 `trace.coords.map(([lng, lat]) => this.latlngToScene(lat, lng, 2.5))`
     * 被改成逐点循环（要过滤 bbox 外点与异常高差），但**坐标交换的契约不变**：
     * 仍按 `[lng, lat]` 解构，并调用 `latlngToScene(lat, lng, …)`。
     */
    expect(ENGINE).toContain('for (const [lng, lat] of trace.coords');
    expect(ENGINE).toContain('this.latlngToScene(lat, lng, 2.5)');
    expect(ENGINE).toContain('this.latlngToScene(lat, lng, 2.5)');
  });

  it('契约：仅取分级 ≥3 的种子并做邻域去重（避免同河道多路径重叠）', () => {
    expect(ENGINE).toContain('if (flow.flowClass[i] >= 3 && Number.isFinite(flow.peakFlowM3s[i])) candidates.push(i);');
    expect(ENGINE).toContain('candidates.sort((a, b) => flow.peakFlowM3s[b] - flow.peakFlowM3s[a]);');
    expect(ENGINE).toContain('const minSep = Math.max(2, Math.round(Math.min(width, height) / 24));');
    // 数据规模由 maxPaths 限制
    expect(ENGINE).toContain('if (seeds.length >= maxPaths) break;');
  });

  it('集成：真实汇流结果驱动路径选择（坡度地形上分级与流量成序）', () => {
    const dem: DEMGrid = {
      width: 16, height: 16, resolution: 30,
      bbox: [114, 29, 115, 30],
      data: new Float32Array(256),
    };
    for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) dem.data[r * 16 + c] = 1200 - c * 10;
    const flow = simulateRainfallRunoff(dem, { intensityMmPerHour: 40 });
    const seeds = Array.from(flow.flowClass).filter((x) => x >= 3).length;
    expect(seeds, '主河道级格应存在').toBeGreaterThan(0);
    // 取一个高分级种子追踪路径：应向坡下（东）推进
    // 取**内部**高分级格（边界格会立即出流，路径只有 1 点）
    let seedIdx = -1;
    let best = -1;
    for (let i = 0; i < flow.flowClass.length; i++) {
      const c = i % 16;
      const r = Math.floor(i / 16);
      // 排除四周边缘格（边界格立即出流，路径仅 1 点）
      if (c === 0 || c === 15 || r === 0 || r === 15) continue;
      if (c > 12) continue;
      if (flow.flowClass[i] >= 3 && flow.peakFlowM3s[i] > best) { best = flow.peakFlowM3s[i]; seedIdx = i; }
    }
    expect(seedIdx).toBeGreaterThanOrEqual(0);
    const t = traceFlowPath(dem, seedIdx);
    expect(t.coords.length).toBeGreaterThan(2);
    expect(t.coords[t.coords.length - 1][0]).toBeGreaterThan(t.coords[0][0]); // 经度递增（向东）
  });
});
