/**
 * 流年神煞星曜3D标注测试
 *
 * 命理表核验依据（先核对标准表再写断言）：
 * - 太岁=年支本山，岁破=太岁对冲
 * - 三煞：巳酉丑年煞在东（寅卯辰），寅午戌年煞在北（亥子丑）
 * - 文昌年干表口诀：甲乙巳午报君知，丙戊申宫丁己鸡，庚猪辛鼠壬逢虎，癸人见卯入云梯
 * - 红鸾年支表（卯上起子逆行）：巳→戌、午→酉
 * - 天喜=红鸾对冲：巳→辰、午→卯
 * - 五黄飞宫（B560 正锚，年紫白逐年逆行）：2025乙巳二黑入中五黄到艮（东北）、二黑在中；2026丙午一白入中五黄到离（南）、二黑到乾（西北）
 */
import { describe, it, expect } from 'vitest';
import { generateLiunianStarMarkers } from '../../src/engine/fengshui/yang/sha_markers_3d';
import type { ShaMarker3D } from '../../src/engine/fengshui/yang/sha_markers_3d';

const PLAN_DIMS = { width: 400, height: 300 };

function find(markers: ShaMarker3D[], label: string): ShaMarker3D | undefined {
  return markers.find(m => m.label === label);
}

describe('generateLiunianStarMarkers — 2025乙巳年', () => {
  const markers = generateLiunianStarMarkers('子', '午', 2025, PLAN_DIMS);

  it('太岁在巳、岁破在亥', () => {
    expect(find(markers, '太岁')?.direction).toBe('巳');
    expect(find(markers, '岁破')?.direction).toBe('亥');
  });

  it('三煞在东方三山（寅卯辰），劫煞/灾煞/岁煞分标', () => {
    expect(find(markers, '劫煞')?.direction).toBe('寅');
    expect(find(markers, '灾煞')?.direction).toBe('卯');
    expect(find(markers, '岁煞')?.direction).toBe('辰');
    // 中间灾煞为正煞，两侧为夹煞
    expect(find(markers, '灾煞')?.sublabel).toContain('正煞');
    expect(find(markers, '劫煞')?.sublabel).toContain('夹煞');
  });

  it('五黄到东北、二黑入中不落图（B560 正锚：罗盘无中央位，入中星不生成方向标记）', () => {
    expect(['东北', '艮']).toContain(find(markers, '五黄廉贞')?.direction);
    expect(find(markers, '二黑病符')).toBeUndefined();
  });

  it('吉星：文昌（乙年→午）、红鸾（巳年→戌）、天喜（巳年→辰）', () => {
    expect(find(markers, '文昌')?.direction).toBe('午');
    expect(find(markers, '红鸾')?.direction).toBe('戌');
    expect(find(markers, '天喜')?.direction).toBe('辰');
  });

  it('吉星 category=liunian_ji 且非警告，凶煞 category=liunian_sha', () => {
    for (const label of ['太阳', '文昌', '天喜', '红鸾']) {
      const m = find(markers, label);
      expect(m, label).toBeDefined();
      expect(m!.category).toBe('liunian_ji');
      expect(m!.isWarning).toBe(false);
    }
    for (const label of ['太岁', '岁破', '灾煞', '五黄廉贞', '力士']) {
      expect(find(markers, label)?.category).toBe('liunian_sha');
    }
  });
});

describe('generateLiunianStarMarkers — 2026丙午年', () => {
  const markers = generateLiunianStarMarkers('子', '午', 2026, PLAN_DIMS);

  it('太岁在午、岁破在子', () => {
    expect(find(markers, '太岁')?.direction).toBe('午');
    expect(find(markers, '岁破')?.direction).toBe('子');
  });

  it('三煞在北方三山（亥子丑）', () => {
    expect(find(markers, '劫煞')?.direction).toBe('亥');
    expect(find(markers, '灾煞')?.direction).toBe('子');
    expect(find(markers, '岁煞')?.direction).toBe('丑');
  });

  it('五黄到南、二黑到西北（一白入中，B560 正锚）', () => {
    expect(['南', '离']).toContain(find(markers, '五黄廉贞')?.direction);
    expect(['西北', '乾']).toContain(find(markers, '二黑病符')?.direction);
  });

  it('吉星：文昌（丙年→申）、红鸾（午年→酉）、天喜（午年→卯）', () => {
    expect(find(markers, '文昌')?.direction).toBe('申');
    expect(find(markers, '红鸾')?.direction).toBe('酉');
    expect(find(markers, '天喜')?.direction).toBe('卯');
  });
});

describe('generateLiunianStarMarkers — 位置布点', () => {
  const markers = generateLiunianStarMarkers('子', '午', 2025, PLAN_DIMS);
  const cx = PLAN_DIMS.width / 2;
  const cz = PLAN_DIMS.height / 2;

  it('所有标注环绕户型外圈（距中心 > 长边半径）且高度为正', () => {
    expect(markers.length).toBeGreaterThanOrEqual(9);
    const minRing = Math.max(PLAN_DIMS.width, PLAN_DIMS.height) / 2;
    for (const m of markers) {
      const dist = Math.hypot(m.position.x - cx, m.position.z - cz);
      expect(dist, `${m.label} 应在外圈`).toBeGreaterThan(minRing);
      expect(m.position.y).toBeGreaterThan(0);
    }
  });

  it('太岁（巳=东南偏南）落在中心右下象限', () => {
    const taisui = find(markers, '太岁')!;
    // 巳山 142.5°：sin>0（东偏）、cos<0（南偏），像素系 z 向下增大
    expect(taisui.position.x).toBeGreaterThan(cx);
    expect(taisui.position.z).toBeGreaterThan(cz);
  });
});
