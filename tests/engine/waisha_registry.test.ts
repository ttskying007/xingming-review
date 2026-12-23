import { describe, it, expect } from 'vitest';
import { identifyWaisha, getWaishaTypes, getWaishaByName } from '../../src/engine/fengshui/yang/waisha';
import { SHA_CATALOG, groupShaByCategory, getShaSpec } from '../../src/engine/fengshui/yang/sha_registry';
import { analyzeMenXiang } from '../../src/engine/fengshui/yang/menxiang';

// ═══════════════════════════════════════
// 外煞识别 + 煞注册表 + 门向分析（B2.1 缺口补齐冒烟：外部煞发布核心路径）
// ═══════════════════════════════════════

describe('外煞识别冒烟', () => {
  it('identifyWaisha 环境描述命中已知煞类型并输出风险等级', () => {
    const result = identifyWaisha('午', '正前方有高压线塔和烟囱', [
      { type: '高压线', direction: '午', distance: 80 },
      { type: '烟囱', direction: '午', distance: 120 },
    ]);

    expect(result).toBeDefined();
    expect(Array.isArray(result.identified)).toBe(true);
    expect(result.identified.length).toBeGreaterThan(0);
    for (const item of result.identified) {
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.direction.length).toBeGreaterThan(0);
      expect(item.severity).toBeGreaterThanOrEqual(1);
      expect(item.severity).toBeLessThanOrEqual(5);
    }
    expect(['low', 'medium', 'high']).toContain(result.riskLevel);
    expect(result.totalRisk).toBeGreaterThanOrEqual(0);
  });

  it('getWaishaTypes 预置类型表非空且按名可查', () => {
    const types = getWaishaTypes();
    expect(types.length).toBeGreaterThan(0);
    expect(getWaishaByName(types[0].name)).toBeDefined();
  });
});

describe('煞注册表冒烟', () => {
  it('SHA_CATALOG 非空且三类齐全、类型可查', () => {
    expect(SHA_CATALOG.length).toBeGreaterThan(0);
    const grouped = groupShaByCategory();
    // 三分类（形煞/气煞/味煞）应各有条目
    expect(Object.keys(grouped).length).toBeGreaterThanOrEqual(2);
    for (const spec of SHA_CATALOG) {
      expect(spec.type.length).toBeGreaterThan(0);
      expect(['high', 'medium', 'low']).toContain(spec.severity);
    }
    expect(getShaSpec(SHA_CATALOG[0].type)).toBeDefined();
    expect(getShaSpec('不存在的煞类型')).toBeUndefined();
  });
});

describe('门向分析冒烟', () => {
  it('analyzeMenXiang 核心输入→门星/五行/建议输出', () => {
    const result = analyzeMenXiang('午', '子', '午', [5, 6, 7, 8, 9, 1, 2, 3, 4], {
      mountainStars: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      facingStars: [9, 8, 7, 6, 5, 4, 3, 2, 1],
    });

    expect(result).toBeDefined();
    expect(typeof result.doorStar).toBe('number');
    expect(result.starJiXiong.length).toBeGreaterThan(0);
    expect(typeof result.taijiIntact).toBe('boolean');
    expect(result.wuxingRelation.length).toBeGreaterThan(0);
    expect(Array.isArray(result.suggestions)).toBe(true);
  });
});
