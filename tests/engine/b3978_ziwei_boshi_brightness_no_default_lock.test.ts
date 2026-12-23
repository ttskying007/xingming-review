/**
 * B3978 — 紫微：流年博士起宫兜「亥位」、两处亮度分兜 40/50、小限内联倍率兜 0.75
 *
 * ```ts
 * // ziwei_transit.calcLiuNianBoshi
 * const start = BOSHI_START[liunianGan] ?? 11;          // 未知干 ⇒ 亥位（12 博士星整组错位）
 * // ziwei_xiantian_houtian
 * total += BRIGHTNESS_SCORES[brightness] ?? 50;         // 未知亮度 ⇒ 贡献 50 分（比「平」还高）
 * // ziwei_xiaoxian（ziwei_scoring 的**内联副本**）
 * const baseScore = BRIGHTNESS_SCORES[palace.brightness] ?? 40;
 * const multiplier = MULTIPLIER[palace.brightness] ?? 0.75;
 * ```
 * 第三处是 B3971 的同族漏网：`ziwei_scoring` 已修，但小限为“避免循环依赖”留了内联副本 —— 修一处漏一处（B3922/B3923）。
 *
 * 处置：博士起宫缺表 ⇒ 抛错；两处亮度未解析 ⇒ 跳过该星 / 中性 40 + 倍率 1.0 + 登记（`xiaoxianBrightnessSkips`）。
 * 另修 DST 字符串解析：改为提取 `YYYY-MM-DD[ HH:MM[:SS]]` 前缀，支持带时区后缀的 ISO 串（真实调用方在用）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calcLiuNianBoshi } from '../../src/engine/ziwei/ziwei_transit';
import { xiaoxianBrightnessSkips } from '../../src/engine/ziwei/ziwei_xiaoxian';
import { checkDaylightSavingFromString } from '../../src/engine/bazi/bazi_daylight_saving';

const TRANSIT = fs.readFileSync('src/engine/ziwei/ziwei_transit.ts', 'utf8');
const XHT = fs.readFileSync('src/engine/ziwei/ziwei_xiantian_houtian.ts', 'utf8');
const XX = fs.readFileSync('src/engine/ziwei/ziwei_xiaoxian.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3978 紫微博士/亮度兜底 + DST 解析', () => {
  it('锁1：源码不再兜 11 / 50 / 40+0.75', () => {
    expect(code(TRANSIT).includes('BOSHI_START[liunianGan] ?? 11')).toBe(false);
    expect(code(XHT).includes('BRIGHTNESS_SCORES[brightness] ?? 50')).toBe(false);
    const x = code(XX);
    expect(x.includes('BRIGHTNESS_SCORES[palace.brightness] ?? 40')).toBe(false);
    expect(x.includes('MULTIPLIER[palace.brightness] ?? 0.75')).toBe(false);
  });

  it('锁2（行为）：流年干非法 ⇒ 博士十二神显式报错；合法干仍出 12 星', () => {
    expect(() => calcLiuNianBoshi('X', 'male')).toThrow(/流年博士十二神计算失败/);
    const out = calcLiuNianBoshi('甲', 'male');
    expect(Object.keys(out).length).toBe(12);
    for (const v of Object.values(out)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(12);
    }
  });

  it('锁3：小限内联评分与 ziwei_scoring 同口径（未解析 ⇒ 倍率 1.0 + 登记）', () => {
    expect(XX).toContain('xiaoxianBrightnessSkips');
    expect(XX).toContain('brightnessResolved ? MULTIPLIER[palace.brightness] : 1.0');
    // 真盘 12 宫全部解析 ⇒ 登记表应为空（兜底不可达但被度量）
    expect(xiaoxianBrightnessSkips).toEqual([]);
  });

  it('锁4（行为）：DST 解析支持带时区后缀的 ISO 串', () => {
    expect(checkDaylightSavingFromString('1988-06-15T10:00:00+08:00'))
      .toEqual(checkDaylightSavingFromString('1988-06-15 10:00:00'));
    expect(checkDaylightSavingFromString('1988-06-15T02:00:00Z'))
      .toEqual(checkDaylightSavingFromString('1988-06-15 02:00:00'));
    expect(() => checkDaylightSavingFromString('not-a-date')).toThrow(/夏令时检测失败/);
  });
});
