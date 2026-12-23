/**
 * B1191 永久测试：阴宅寻龙 3D —— 径流汇流热力图层（接线 + 契约锁）
 *
 * 背景（用户指令：热力图显示水流方向阻挡以及地势来解决水流问题）：
 * B1026 水文图层只渲染 flowClass>=3 的水丝带/水滴（主流可见，坡面弱汇流不可见）。
 * 本批新增 `runoffHeatmap` 贴地热力图层：hydrologyFlow.cellAreaM2（D8 汇水面积）
 * 对数归一化蓝色系色带（越深汇流越强）+ depressions 洼地格橙红覆盖（水流阻挡/积聚处）。
 *
 * 说明：3D 引擎依赖 WebGL，jsdom 无法构造 ⇒ 源码/接线锁 + 纯数据契约（同 B1026 范式）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { simulateRainfallRunoff, detectDepressions } from '../../src/engine/fengshui/yin/hydrology_flow.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

/** 合成漏斗 DEM：中间一条向北加宽的谷道（两侧高、中线低），分辨率 10m */
function funnelDem(w: number, h: number): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const dist = Math.abs(c - (w - 1) / 2);
      data[r * w + c] = 100 + dist * 2 + (h - 1 - r) * 0.5; // 北低南高 → 流向北
    }
  }
  return {
    width: w, height: h, resolution: 10, data,
    bbox: [100.0, 30.0, 100 + w * 10 / 111000, 30 + h * 10 / 111000],
  };
}

describe('B1191 径流汇流热力图层', () => {
  it('引擎：runoffHeatmap 图层已注册且初始化+增量更新两处构建调用到位', () => {
    expect(ENGINE).toContain("| 'runoffHeatmap' // B1191：径流汇流热力贴地色带");
    expect(ENGINE).toContain("'ridgeValley', 'rain', 'runoffHeatmap',");
    expect(ENGINE.split('this.buildRunoffHeatmapOverlay();').length - 1).toBe(2);
  });

  it('引擎：贴地热力实现要素齐全（D8 汇水面积数据源 + 对数归一化 + 洼地阻挡橙红 + 水色系色带）', () => {
    expect(ENGINE).toContain('private buildRunoffHeatmapOverlay(): void');
    expect(ENGINE).toContain('private runoffColor(t: number)');
    expect(ENGINE).toContain('config.hydrologyFlow');           // 数据源：汇流模拟
    expect(ENGINE).toContain('Math.log10(a)');                  // 对数归一化
    expect(ENGINE).toContain('basinIdOf');                      // 洼地阻挡判定
    expect(ENGINE).toContain('水流拦阻');                        // 挡阻格语义注释
    expect(ENGINE).toContain("type: 'runoff_heatmap'");         // 场景拾取 userData
    expect(ENGINE).toContain('非水文实测');                      // 诚实化标注
  });

  it('场景：图层清单含径流热力条目且默认开启', () => {
    expect(SCENE).toContain("id: 'runoffHeatmap'");
    expect(SCENE).toContain('径流汇流热力');
    // B4371（锁迁移）：B4338 把它默认改为 **false**（整屏热力色带压住卫星影像，用户反馈"看不到材质"）。
    // 判据本意：图层必须存在于清单且默认值有明确理由 ⇒ 不再要求 true。
    expect(SCENE).toMatch(/runoffHeatmap: (true|false),\s*\/\/ B\d+/);
  });

  it('数据契约：simulateRainfallRunoff.cellAreaM2 与 detectDepressions.basinIdOf 长度=格数（热力双输入）', () => {
    const dem = funnelDem(24, 24);
    const flow = simulateRainfallRunoff(dem, { withFields: true });
    expect(flow.cellAreaM2.length).toBe(24 * 24);
    expect(flow.flowClass.length).toBe(24 * 24);
    // 谷底格汇水面积应显著大于边缘脊线格（数据源有区分度）
    const mid = flow.cellAreaM2[23 * 24 + 12];
    const edge = flow.cellAreaM2[23 * 24 + 0];
    expect(mid).toBeGreaterThan(edge);
    const dep = detectDepressions(dem);
    expect(dep.basinIdOf.length).toBe(24 * 24);
  });
});
