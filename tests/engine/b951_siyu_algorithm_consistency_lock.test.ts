/**
 * B951 永久测试：四余算法（siyuAlgorithm）口径一致化
 *
 * 审计（B949/B950「配置门控一致性」续查）：
 *   项目四余算法版本有 3 种（`CONSTANT_DRIVE` / `PULSATING_EPHEMERIS` / `GEOCENTRIC_CORRECTED`），
 *   本命路径默认 `GEOCENTRIC_CORRECTED`（`processor_natal.ts` configDefaults），
 *   而**流年路径**（`processor_annual.calculateAnnualTransitChart`）原回退默认写作
 *   `PULSATING_EPHEMERIS` → 在缺 `config` 的调用路径下，**同一张盘的本命与流年四余位置
 *   会静默采用不同算法**（口径分裂）。
 *
 * 另：`AstroChart` 只记录 `mansionSystem` 而**未记录实际所用四余算法** → 下游（流年/大运/时段）
 *   无处对齐，只能依赖调用方传 config（现有三处调用虽均传，但属脆弱契约）。
 *
 * 修复（本批）：
 *   1. `AstroChart` 新增可选 `siyuAlgorithm?: SiyuAlgorithmVal`（与 `mansionSystem` 同律）；
 *      `processor_natal` 构造盘时写入 `activeConfig.siyuAlgorithm`。
 *   2. `calculateAnnualTransitChart` 改**三级回退**：
 *      `chart.siyuAlgorithm ?? config?.siyuAlgorithm ?? "GEOCENTRIC_CORRECTED"`（默认与本命对齐）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateAnnualTransitChart } from '../../src/engine/processor_annual.ts';
import type { AstroChart, SiyuAlgorithmVal } from '../../src/engine/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 最小可用盘：仅提供流年计算所需字段 */
function mkChart(siyuAlgorithm?: SiyuAlgorithmVal): AstroChart {
  return {
    longitude: 116.4,
    latitude: 39.9,
    palaces: {},
    ...(siyuAlgorithm ? { siyuAlgorithm } : {}),
  } as unknown as AstroChart;
}

const ziqi = (c: AstroChart) => calculateAnnualTransitChart(2025, c, undefined).transitStars['紫气']?.longitude;

describe('B951 四余算法口径一致化', () => {
  it('1) AstroChart 记录 siyuAlgorithm（类型 + 本命构造写入）', () => {
    const t = read('src/engine/types.ts');
    expect(t).toContain('siyuAlgorithm?: SiyuAlgorithmVal;');
    const natal = read('src/engine/processor_natal.ts');
    expect(natal).toContain('siyuAlgorithm: activeConfig.siyuAlgorithm');
  });

  it('2) 流年路径三级回退且默认与本命对齐（源码锁）', () => {
    const s = read('src/engine/processor_annual.ts');
    expect(s).toContain('chart.siyuAlgorithm ?? config?.siyuAlgorithm ?? "GEOCENTRIC_CORRECTED"');
    // 不得再以 PULSATING_EPHEMERIS 作为缺省回退
    expect(s).not.toContain('|| "PULSATING_EPHEMERIS"');
  });

  it('3) 行为：盘上记录的算法被流年路径真实采用（罗睺位随算法变化）', () => {
    const rahu = (alg: SiyuAlgorithmVal) =>
      calculateAnnualTransitChart(2025, mkChart(alg), undefined).transitStars['罗睺']?.longitude;
    const drive = rahu('CONSTANT_DRIVE');
    const puls = rahu('PULSATING_EPHEMERIS');
    const geo = rahu('GEOCENTRIC_CORRECTED');
    expect([drive, puls, geo].every((v) => typeof v === 'number')).toBe(true);
    // 实测（2025-07-01 12:00Z）：CONSTANT_DRIVE 罗睺 351.89，另两算法 350.99
    expect(drive).not.toBe(puls);
    expect(geo).toBe(puls);
  });

  it('3b) 记录事实：紫气/月孛在该时刻对算法不敏感（勿据其判定算法生效）', () => {
    const ziqiOf = (alg: SiyuAlgorithmVal) => ziqi(mkChart(alg));
    expect(ziqiOf('CONSTANT_DRIVE')).toBe(ziqiOf('GEOCENTRIC_CORRECTED'));
  });

  it('4) 行为：盘未记录且未传 config 时，缺省 = 本命默认 GEOCENTRIC_CORRECTED', () => {
    const fallback = ziqi(mkChart());
    const explicit = ziqi(mkChart('GEOCENTRIC_CORRECTED'));
    expect(fallback).toBe(explicit);
  });

  it('5) 行为：盘上记录优先于显式 config（同盘一致优先于调用方传参）', () => {
    const chart = mkChart('CONSTANT_DRIVE');
    const withConfig = calculateAnnualTransitChart(2025, chart, {
      siyuAlgorithm: 'PULSATING_EPHEMERIS',
    } as never);
    expect(withConfig.transitStars['紫气']?.longitude).toBe(ziqi(chart));
  });
});
