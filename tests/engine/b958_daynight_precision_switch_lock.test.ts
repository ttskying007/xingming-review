/**
 * B958 永久测试：昼夜判据接入 `dayNightPrecision` 配置开关（消除「写而不读」开关）
 *
 * 审计（B949–B957「配置门控一致性」续查：`dayNightPrecision` / `limitMode` / `sourceEdition`）：
 *   - `SystemVersionConfig.dayNightPrecision`（界面「晨昏及微光精密判定」）此前**写而不读** ✗——
 *     UI 可切换、进缓存键、进默认配置，但引擎恒走天文判据（B594 已实现太阳高度角主源
 *     `sunAlt > -0.833`），关闭开关无任何变化（诚实化缺陷：开关承诺未兑现）。
 *   - 实测两口径确有实质分歧：**奥斯陆夏至 20:00 UTC**（lat 60）太阳高度 **3.01°** →
 *     天文判据=**昼**，传统钟点（真太阳时 20.7 时）=**夜**。
 *   - `limitMode`（东维度/东维宫）与 `sourceEdition`（`SourceEditionVal` 目前仅一个取值）经核
 *     **正常/无缺陷**：前者由 `processor.ts:297` 传入 `calculateSimulatedTimeline` ✓；后者仅作
 *     版本标注，且类型仅 `"XMSY_V1_GUJI"` 单值，`meta.sourceEditionText` 固定文案与之一致 ✓。
 *
 * 修复（B958）：把开关接上，两路径均以**真太阳时**为基准——
 *   · `true`（默认，保持现状行为）：天文地平主源（太阳高度 > −0.833°）；
 *   · `false`：传统钟点判据（6–18 时 + 晨昏微光带），与古籍「日出卯、日入酉」同源、可复现。
 *   即：默认行为不变（无回归风险），关闭开关即真正切换到传统口径。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { determineDayNight } from '../../src/engine/processor_natal.ts';
import { calculateSolarAltitude, getJulianDayFromUtc } from '../../src/engine/astro_ephemeris.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 真太阳时近似钟面（仅用于传统钟点判据复算，与引擎内 trueSolarClockDecimal 同量级） */
const clockHourOf = (iso: string, lon: number) =>
  (Number(iso.slice(11, 13)) + Number(iso.slice(14, 16)) / 60 + lon / 15) % 24;

describe('B958 昼夜判据接入配置开关', () => {
  it('调用点确实按 activeConfig.dayNightPrecision 分支（源码锁）', () => {
    const s = read('src/engine/processor_natal.ts');
    expect(s).toContain('if (activeConfig.dayNightPrecision)');
    expect(s).toContain('calculateSolarAltitude(jd, longitude, latitude)');
    expect(s).toContain('determineDayNight(trueSolarClockDecimal, longitude, latitude)');
    // 真/假两分支齐备
    expect((s.match(/determineDayNight\(trueSolarClockDecimal, longitude, latitude\)/g) ?? []).length)
      .toBeGreaterThanOrEqual(2);
  });

  it('两口径存在实质分歧（奥斯陆夏至 20:00 UTC：天文=昼 / 钟点=夜）', () => {
    const iso = '2025-06-21T20:00:00Z';
    const jd = getJulianDayFromUtc(new Date(iso));
    const alt = calculateSolarAltitude(jd, 10.0, 60.0);
    expect(alt, '太阳高度应仍高于天文日出界').toBeGreaterThan(-0.833);
    const legacy = determineDayNight(clockHourOf(iso, 10.0), 10.0, 60.0);
    expect(legacy.isDaytime, '传统钟点口径应为夜').toBe(false);
  });

  it('传统钟点判据不随纬度变化（其语义即「钟面 6–18 时」，经纬为兼容形参）', () => {
    for (const lat of [0, 30, 60, 66]) {
      expect(determineDayNight(20, 10, lat).isDaytime, `lat=${lat} 20 时应为夜`).toBe(false);
      expect(determineDayNight(12, 10, lat).isDaytime, `lat=${lat} 12 时应为昼`).toBe(true);
    }
  });

  it('晨昏微光带（5–6 时 / 18–19 时 / 19–19.5 时）在传统口径中保留', () => {
    expect(determineDayNight(5.5, 0, 40).isDaytime).toBe(true);
    expect(determineDayNight(18.5, 0, 40).isDaytime).toBe(false);
    expect(determineDayNight(19.2, 0, 40).isDaytime).toBe(false);
    expect(determineDayNight(5.5, 0, 40).twilightStatus).toContain('微光');
  });

  it('limitMode 与 sourceEdition 经核无缺陷（登记断言，防重复审计）', () => {
    // limitMode：由 processor 传入 calculateSimulatedTimeline 并分派 东维宫/东维度
    const proc = read('src/engine/processor.ts');
    expect(proc).toContain('calculateSimulatedTimeline(chart, config.limitMode)');
    const limit = read('src/engine/processor_limit.ts');
    expect(limit).toContain("if (limitMode === \"DONGWEI_PALACE\")");
    // sourceEdition：类型单值，meta 文案与之一致
    const types = read('src/engine/types.ts');
    expect(types).toContain('export type SourceEditionVal = "XMSY_V1_GUJI";');
  });
});
