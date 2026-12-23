/**
 * B1029 永久测试：水/路**走向**几何标注 + 水系**数据来源**诚实标注
 *
 * 背景（用户指令「精确到山路、水等」+ 诚实化原则）：
 *   ① 形法判读需要「走向」（如「东北—西南走向」）——新增纯几何模块
 *      `geo_bearing_label.ts`（轴向 = 按段长加权的主导方向，折叠到半圆）；
 *   ② 水系存在**两种可信度不同**的来源：OSM **实测**水体 vs DEM **地形推算**水系
 *      （谷线≠必然有水）⇒ 结果面板须并列统计并在地形推算独有时给出**实地核验**提示。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  bearingToCompass8, polylineBearingDeg, polylineAxisDeg,
  axisLabelFromDeg, polylineBearingLabel, directedLabel, COMPASS_8,
} from '../../src/engine/fengshui/geo_bearing_label.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1029 走向标注 + 水系来源标注', () => {
  it('8 方位词：角度 → 方位（含边界四向）', () => {
    expect(COMPASS_8).toHaveLength(8);
    expect(bearingToCompass8(0)).toBe('正北');
    expect(bearingToCompass8(90)).toBe('正东');
    expect(bearingToCompass8(180)).toBe('正南');
    expect(bearingToCompass8(270)).toBe('正西');
    expect(bearingToCompass8(45)).toBe('东北');
    expect(bearingToCompass8(135)).toBe('东南');
    expect(bearingToCompass8(225)).toBe('西南');
    expect(bearingToCompass8(315)).toBe('西北');
    // 归一化：负角与超 360
    expect(bearingToCompass8(-90)).toBe('正西');
    expect(bearingToCompass8(450)).toBe('正东');
  });

  it('有向方位：南北向折线 → 正北（自南向北），东西向 → 正东', () => {
    // 由南向北（纬度递增）
    expect(polylineBearingDeg([[29.0, 114.0], [30.0, 114.0]])).toBeCloseTo(0, 3);
    // 由西向东（经度递增）
    expect(polylineBearingDeg([[29.5, 114.0], [29.5, 115.0]])).toBeCloseTo(90, 3);
    // 由北向南
    expect(polylineBearingDeg([[30.0, 114.0], [29.0, 114.0]])).toBeCloseTo(180, 3);
    // 退化：单点/重合
    expect(polylineBearingDeg([])).toBe(0);
    expect(polylineBearingDeg([[29, 114]])).toBe(0);
    expect(polylineBearingDeg([[29, 114], [29, 114]])).toBe(0);
  });

  it('轴向：按段长加权取主导方向，并折叠到半圆', () => {
    // 南北为主（长段），东西为短尾巴 ⇒ 主轴应为「正北—正南」
    const path: Array<[number, number]> = [
      [29.0, 114.0], [30.0, 114.0], [30.0, 114.05],
    ];
    const axis = polylineAxisDeg(path);
    expect(axisLabelFromDeg(axis)).toBe('正北—正南');

    // 东北—西南走向（45°/225° 轴）
    const ne: Array<[number, number]> = [[29.0, 114.0], [30.0, 115.0]];
    expect(polylineBearingLabel(ne)).toBe('东北—西南走向');
    // 135° 轴（西北—东南同一条线的两个方向）：标注按**轴角升序**统一为「东南—西北」
    //（与 45° 轴统一表达为「东北—西南」同一规则；轴向标注不含正反语义）
    const nw: Array<[number, number]> = [[29.0, 115.0], [30.0, 114.0]];
    expect(polylineBearingLabel(nw)).toBe('东南—西北走向');
    // 反向折线的轴向标注相同
    expect(polylineBearingLabel([[30.0, 114.0], [29.0, 115.0]])).toBe('东南—西北走向');
    // 东西向
    expect(polylineBearingLabel([[29.5, 114.0], [29.5, 115.0]])).toBe('正东—正西走向');
  });

  it('轴向标称区间合法且与有向标注一致（同一折线两种口径）', () => {
    const path: Array<[number, number]> = [[29.0, 114.0], [30.0, 115.0]];
    const axis = polylineAxisDeg(path);
    expect(axis).toBeGreaterThanOrEqual(0);
    expect(axis).toBeLessThan(180);
    expect(polylineBearingLabel(path)).toContain('走向');
    // 有向标注（来水→去水）：东北→西南
    expect(directedLabel(path)).toBe('东北→西南');
    // 反向折线的有向标注相反，但**轴向标注相同**
    const rev: Array<[number, number]> = [[30.0, 115.0], [29.0, 114.0]];
    expect(directedLabel(rev)).toBe('西南→东北');
    expect(polylineBearingLabel(rev)).toBe(polylineBearingLabel(path));
  });

  it('面板接线：并列 OSM 实测 / 地形推算 计数，且地形推算独有时提示实地核验', () => {
    const panel = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(panel).toContain('B1029：水系**数据来源**统计');
    expect(panel).toContain('const osmN = ((mainResult?.details as any)?.waterBodies ?? []).length;');
    expect(panel).toContain('const demN = ((mainResult?.details as any)?.waterFeaturesList ?? []).length;');
    expect(panel).toContain('OSM 实测 {osmN} · 地形推算 {demN}');
    expect(panel).toContain('无实测水系，仅地形推测，宜实地核验');
    // 两者皆无时不渲染（避免噪声）
    expect(panel).toContain('if (osmN === 0 && demN === 0) return null;');
  });

  it('来源字段来源链存在（details 同时提供 OSM 水体与地形推算水系）', () => {
    const idx = read('src/engine/fengshui/yin/index.ts');
    expect(idx).toContain('waterBodies: osmWaterBodies,');
    expect(idx).toContain('waterFeaturesList: waterFeatures.map');
    // 地形推算水系在命名上已诚实标注「推测」
    const derived = read('src/engine/fengshui/dem_derived_features.ts');
    expect(derived).toContain('DEM派生水系（');
    expect(derived).toContain('推测');
  });
});
