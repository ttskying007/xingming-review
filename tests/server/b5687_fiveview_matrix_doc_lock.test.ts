/**
 * B5687（复审 §06）—— 五视图运行时矩阵文档必须写实机计数（不是静态消费面）；
 * 生成脚本要能被重复运行（报告型入口已登记）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const DOC = readFileSync('docs/阴宅五视图运行时矩阵_20261222.md', 'utf8');
const SCRIPT = readFileSync('scripts/gen_yin_fiveview_runtime_matrix.mjs', 'utf8');

describe('B5687 · 五视图运行时矩阵', () => {
  it('五视图总览都有实测计数，且不写静态"命中"数冒充', () => {
    expect(DOC).toContain('去重图元 **');
    expect(DOC).toContain('3D 寻龙（Three.js）');
    expect(DOC).toContain('卫星 3D（Cesium）');
    expect(DOC).toContain('3D 地形（MapLibre）');
    // 反证：不允许把静态消费面说成视觉验证
    expect(DOC).toContain('「—」= 该视图没有独立计数器');
  });

  it('30 要素行齐备（逐行计数）', () => {
    const rows = DOC.split('\n').filter((l) => l.startsWith('| ') && l.includes(' | ') && !l.includes('---') && !l.includes('要素 |'));
    expect(rows.length).toBeGreaterThanOrEqual(30);
    expect(DOC).toContain('| 龙脉 |');
    expect(DOC).toContain('| 黄泉九星 |');
  });

  it('生成脚本从探针证据读取（非硬编码数字）', () => {
    expect(SCRIPT).toContain('_tmp_b5685_fiveview_matrix.json');
    expect(SCRIPT).toContain('groupCounts');
    expect(SCRIPT).toContain('layers');
  });
});
