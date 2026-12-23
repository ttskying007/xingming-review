/**
 * 缺角缺卦检测引擎测试（missing_corner.ts）
 * 用例：标准矩形（无缺角）/ L 形（单角缺）/ 严重缺角 / 凸出 / 空户型回退 / 朝向旋转方位标注。
 */
import { describe, it, expect } from 'vitest';
import { detectMissingCorners, MISSING_THRESHOLD, SEVERE_THRESHOLD, PROTRUDE_THRESHOLD, GUA_FAMILY } from '../../src/engine/fengshui/yang/missing_corner';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

function makePlan(rooms: Array<{ x: number; y: number; width: number; height: number }>, orientation = 0): FloorPlan {
  return {
    id: 'test_plan',
    name: '测试户型',
    rooms: rooms.map((r, i) => ({ id: `room_${i}`, name: `房间${i}`, type: 'living' as const, ...r })),
    doors: [],
    dimensions: {
      width: Math.max(...rooms.map(r => r.x + r.width)),
      height: Math.max(...rooms.map(r => r.y + r.height)),
    },
    orientation,
  };
}

describe('detectMissingCorners', () => {
  it('标准矩形户型：八宫齐整，无缺角无凸出', () => {
    const plan = makePlan([{ x: 0, y: 0, width: 900, height: 900 }]);
    const report = detectMissingCorners(plan);
    expect(report.missingGua).toHaveLength(0);
    expect(report.protrudingGua).toHaveLength(0);
    // 8 宫 + 中宫 = 9 项
    expect(report.palaces).toHaveLength(9);
    for (const p of report.palaces) {
      if (p.status !== 'center') expect(p.coverage).toBeCloseTo(1, 5);
    }
    expect(report.summary).toContain('齐整');
  });

  it('L 形户型（右上大缺口）：艮/震缺角，覆盖侧宫齐整', () => {
    // 左臂全高 + 右下臂 → 右上区域（艮/震）缺
    const lPlan = makePlan([
      { x: 0, y: 0, width: 450, height: 900 },     // 左半竖臂（西侧全高）
      { x: 450, y: 495, width: 450, height: 405 }, // 右下横臂（东南半）
    ]);
    const report = detectMissingCorners(lPlan);
    expect(report.missingGua.length).toBeGreaterThan(0);
    // 右上角宫（orientation=0 → 艮）完全无覆盖 → 严重缺
    const gen = report.palaces.find(p => p.gua === '艮');
    expect(gen!.coverage).toBeLessThan(SEVERE_THRESHOLD);
    expect(gen!.status).toBe('severe_missing');
    // 震（正东）被右臂部分覆盖（约 1/3）→ 也缺
    const zhen = report.palaces.find(p => p.gua === '震');
    expect(zhen!.coverage).toBeLessThan(MISSING_THRESHOLD);
    // 完整覆盖侧（乾/兑/坤/巽）不缺
    for (const gua of ['乾', '兑', '坤', '巽']) {
      const p = report.palaces.find(x => x.gua === gua);
      expect(p!.coverage).toBeGreaterThan(MISSING_THRESHOLD);
    }
  });

  it('严重缺角：多处宫位实占 < 35% 判 severe', () => {
    const plan = makePlan([
      { x: 0, y: 0, width: 450, height: 900 },
      { x: 450, y: 700, width: 450, height: 200 },
    ]);
    const report = detectMissingCorners(plan);
    expect(report.missingGua.length).toBeGreaterThanOrEqual(3);
    expect(report.missingGua.some(m => m.severity === 'severe')).toBe(true);
    expect(report.summary).toContain('缺角');
  });

  it('十字形户型：主体收缩后东西臂判凸出、四角宫严重缺', () => {
    const plan = makePlan([
      { x: 0, y: 300, width: 450, height: 300 },   // 西臂
      { x: 450, y: 0, width: 450, height: 900 },   // 中柱全高
      { x: 900, y: 300, width: 450, height: 300 }, // 东臂
    ]);
    const report = detectMissingCorners(plan);
    const center = report.palaces[4];
    expect(center.status).toBe('center');
    // 兑/震（西/东臂）主体矩形外 → 凸出
    for (const gua of ['兑', '震']) {
      const p = report.palaces.find(x => x.gua === gua);
      expect(p!.status).toBe('protruding');
    }
    // 坎/离（上下）在主体矩形内且被中柱全高覆盖 → 齐整
    for (const gua of ['坎', '离']) {
      const p = report.palaces.find(x => x.gua === gua);
      expect(p!.coverage).toBeCloseTo(1, 5);
    }
    // 四角宫（乾/艮/坤/巽）无覆盖 → 严重缺
    for (const gua of ['乾', '艮', '坤', '巽']) {
      const p = report.palaces.find(x => x.gua === gua);
      expect(p!.status).toBe('severe_missing');
    }
  });

  it('矩形主体 + 单侧外凸小间：主体八宫齐整且凸出宫被识别', () => {
    const plan = makePlan([
      { x: 0, y: 0, width: 900, height: 900 },
      { x: 900, y: 300, width: 300, height: 300 }, // 东侧外凸
    ]);
    const report = detectMissingCorners(plan);
    expect(report.missingGua).toHaveLength(0);
    const zhen = report.palaces.find(p => p.gua === '震');
    expect(zhen!.status).toBe('protruding');
    expect(zhen!.coverage).toBeGreaterThanOrEqual(0.25);
  });

  it('空户型：优雅回退不抛错', () => {
    const plan = makePlan([]);
    const report = detectMissingCorners(plan);
    expect(report.palaces).toHaveLength(0);
    expect(report.summary).toContain('无房间数据');
  });

  it('朝向旋转：orientation=180 时宫位方位名对调（北↔南）', () => {
    const plan = makePlan([{ x: 0, y: 0, width: 900, height: 900 }], 180);
    const report = detectMissingCorners(plan);
    // 坎宫基准方位北(0°)，旋转 180° → 南
    const kan = report.palaces.find(p => p.gua === '坎');
    expect(kan!.direction).toBe('南');
    const li = report.palaces.find(p => p.gua === '离');
    expect(li!.direction).toBe('北');
  });

  it('家人类象映射完备（后天八卦八宫）', () => {
    for (const gua of ['乾', '坤', '震', '巽', '坎', '离', '艮', '兑']) {
      expect(GUA_FAMILY[gua]).toBeTruthy();
    }
    expect(GUA_FAMILY['乾']).toContain('父');
    expect(GUA_FAMILY['坤']).toContain('母');
  });

  it('缺角建议含诚实化标注（传统通则非古籍条文）', () => {
    const plan = makePlan([{ x: 0, y: 600, width: 450, height: 300 }]);
    const report = detectMissingCorners(plan);
    expect(report.sourceVerification).toBe('inferred');
    for (const rec of report.recommendations) {
      expect(rec).toContain('传统形法通则');
    }
  });
});
