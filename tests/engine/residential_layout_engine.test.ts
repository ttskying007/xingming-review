import { describe, it, expect } from 'vitest';
import { designResidentialLayout, type ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { calculateAuspiciousPositions } from '../../src/engine/fengshui/yang/auspicious_positions';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

// ═══════════════════════════════════════
// 住宅布局引擎 + 吉凶位计算（B2.1 缺口补齐冒烟：发布核心路径）
// ═══════════════════════════════════════

function makePlan(): FloorPlan {
  return {
    id: 'smoke-plan',
    name: '冒烟户型',
    rooms: [{ id: 'r1', name: '客厅', type: 'living', x: 0, y: 0, width: 400, height: 300 }],
    doors: [{ x: 0, y: 150, width: 20, height: 10, direction: 'west', isMain: true }],
    windows: [{ id: 'w1', x: 380, y: 140, width: 10, height: 20 }],
    dimensions: { width: 400, height: 300 },
    orientation: 0,
  };
}

describe('住宅布局引擎冒烟', () => {
  it('designResidentialLayout 核心输入→非空设计（房间/家具/评分/建议）', () => {
    const input: ResidentialLayoutInput = {
      floorPlan: makePlan(),
      sitting: '子',
      facing: '午',
      moveInYear: 2025,
      ownerBirthYear: 1985,
      ownerGender: 'male',
      floor: 3,
      favorableElements: ['木'],
    };
    // 与面板调用一致：传最小 report（引擎仅提取宫位/八宅星，空 report 走默认分支）
    const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;
    const design = designResidentialLayout(input, mockReport);

    expect(design).toBeDefined();
    expect(Object.keys(design.rooms).length).toBeGreaterThan(0);
    expect(Array.isArray(design.furnitureList)).toBe(true);
    expect(design.energyDistribution.wind).toBeDefined();
    expect(design.energyDistribution.qi).toBeDefined();
    expect(typeof design.overallScore).toBe('number');
    expect(Array.isArray(design.recommendations)).toBe(true);
  });

  it('calculateAuspiciousPositions 输出八宅/紫白/标记/评分', () => {
    const result = calculateAuspiciousPositions(makePlan(), {
      sitting: '子',
      facing: '午',
      birthYear: 1985,
      gender: 'male',
      currentYear: 2025,
    });

    expect(result.bazhai).toBeDefined();
    expect(result.zibai).toBeDefined();
    expect(Array.isArray(result.markers)).toBe(true);
    expect(typeof result.overallScore).toBe('number');
    expect(result.summary.length).toBeGreaterThan(0);
    // 财位/健康位为八方向之一
    expect(['东', '南', '西', '北', '东南', '西南', '东北', '西北']).toContain(result.wealthPosition);
    expect(['东', '南', '西', '北', '东南', '西南', '东北', '西北']).toContain(result.healthPosition);
  });
});
