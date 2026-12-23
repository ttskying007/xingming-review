/**
 * B939 永久测试：阴宅水形检测依据明细显示（用户指令③·阴宅优先）
 *
 * 审计：阴宅 8 个 details 负载文件中，唯一零消费键集为 water_method.ts 的
 * WaterShapeResult.details（startDist/midDist/endDist/avgDist/isConvexToXue）——
 * YinResultsPanel「🌊 水形检测结果」原仅渲染 shape/curvature/scoreAdjustment/
 * description，检测依据（几何距离与凸向判定）算了不显示。
 *
 * 修复：水形卡片补「检测依据」行（起点/中段/终点/均距 + 凸向穴位）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { detectWaterShape } from '../../src/engine/fengshui/yin/water_method.ts';

function read(p: string): string {
  return readFileSync(resolve(import.meta.dirname, '../../', p), 'utf-8');
}

describe('B939 阴宅水形检测依据显示', () => {
  it('YinResultsPanel 渲染 ws.details（检测依据）', () => {
    const s = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(s).toContain('ws.details');
    expect(s).toContain('检测依据');
    for (const k of ['startDist', 'midDist', 'endDist', 'avgDist', 'isConvexToXue']) {
      expect(s, `${k} 未渲染`).toContain(`ws.details.${k}`);
    }
  });

  it('引擎侧 detectWaterShape 确产出 details（真实数据形状）', () => {
    // 环抱型：水路中段明显近穴，两端远
    const path: [number, number][] = [
      [0, 0], [100, 300], [500, 500], [900, 300], [1000, 0],
    ];
    const xue: [number, number] = [500, 450];
    const r = detectWaterShape(path, xue);
    expect(r.details).toBeDefined();
    for (const k of ['startDist', 'midDist', 'endDist', 'avgDist', 'isConvexToXue']) {
      expect(r.details, `${k} 缺失`).toHaveProperty(k);
    }
    expect(typeof r.details.startDist).toBe('number');
    expect(typeof r.details.isConvexToXue).toBe('boolean');
    // 过短路径走默认结果（同样含完整 details，显示层不会读到 undefined）
    const short = detectWaterShape([[0, 0], [1, 1]], [0, 0]);
    expect(short.details.startDist).toBe(0);
    expect(short.details.isConvexToXue).toBe(false);
  });
});
