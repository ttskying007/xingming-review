/**
 * B965 永久测试：宿度口径**跨消费点端到端对拍**（B953/B954 归一化收口验证）
 *
 * 背景：宿度查表在引擎中有多个独立消费点——`processor_natal.locatePalaceAndMansion`
 *（宫舍/宿度定位主入口）、`qizheng_miao_table.getMansionNameAt`（庙度/怒宿判定）、
 * `monthly_trigger_engine`（流月太阴宿）、`checkStarState`（殿宿明暗）。
 * B950–B954 期间陆续修复：配置门控硬编码、非 360 总跨归一、赤经框架分支统一。
 * 本测试对**两个对外暴露宿名的消费点**做全体系逐点对拍，确保口径不再分叉：
 *   `getMansionNameAt(lon, school, jd)` ≡ `locatePalaceAndMansion(lon, MANSION_CONFIG[school], jd).mansionName`
 * 覆盖 5 套体系（含总跨 ≠360 的 SHOUSHI/GUOLAO_SONG 与需黄→赤变换的 CHINESE_EQUATORIAL）。
 */
import { describe, it, expect } from 'vitest';
import { MANSION_CONFIG } from '../../src/engine/mansion_config.ts';
import { locatePalaceAndMansion } from '../../src/engine/processor_natal.ts';
import { getMansionNameAt } from '../../src/engine/qizheng/qizheng_miao_table.ts';

const SCHOOLS = [
  'CLASSICAL_LIMIT', 'MODERN_ECLIPTIC', 'CHINESE_EQUATORIAL', 'GUOLAO_SONG', 'SHOUSHI',
] as const;

const JDS = [2451545.0, 2460000.5, 2469807.5]; // J2000 / 2023 / 2050 附近
const LONS = Array.from({ length: 72 }, (_, i) => i * 5); // 0°,5°,…,355°

describe('B965 宿度口径跨消费点端到端对拍', () => {
  it('5 体系 × 3 历元 × 72 经度：两消费点宿名全等', () => {
    let checked = 0;
    const mismatches: string[] = [];
    for (const school of SCHOOLS) {
      const list = MANSION_CONFIG[school];
      for (const jd of JDS) {
        for (const lon of LONS) {
          const a = getMansionNameAt(lon, school, jd);
          const b = locatePalaceAndMansion(lon, list as never, jd).mansionName;
          if (a !== b) mismatches.push(`${school}@jd=${jd},lon=${lon}: ${a} ≠ ${b}`);
          checked++;
        }
      }
    }
    expect(checked).toBe(SCHOOLS.length * JDS.length * LONS.length);
    expect(mismatches.slice(0, 8)).toEqual([]);
  });

  it('非 360 总跨体系归一后仍全周可命中（SHOUSHI/GUOLAO_SONG 无空洞）', () => {
    for (const school of ['SHOUSHI', 'GUOLAO_SONG'] as const) {
      for (let lon = 0; lon < 360; lon += 1) {
        const name = getMansionNameAt(lon, school, 2460000.5);
        expect(name, `${school} lon=${lon} 未命中宿`).toBeTruthy();
      }
    }
  });

  it('CHINESE_EQUATORIAL 与古典体系确给出不同宿位（赤经分支真实生效）', () => {
    let diff = 0;
    for (const lon of LONS) {
      const eq = getMansionNameAt(lon, 'CHINESE_EQUATORIAL', 2460000.5);
      const cl = getMansionNameAt(lon, 'CLASSICAL_LIMIT', 2460000.5);
      if (eq !== cl) diff++;
    }
    expect(diff, '赤经框架应与黄道框架有实质差异').toBeGreaterThan(5);
  });
});
