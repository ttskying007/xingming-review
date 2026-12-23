/**
 * B3971 — 紫微：五行局兜 2（整盘根骨）+ 宫位亮度兜 40 / 倍率兜 0.75 / 夹照兜 40
 *
 * ```ts
 * // ziwei_engine 步骤3
 * const nayin = NAYIN_MAP[mingGanzhi] || "海中金";        // 命宫纳音查不到 ⇒ 海中金
 * const wuxingJu = WUXING_JU_TABLE[nayin] || 2;            // 水二局 ⇒ 紫微星位/长生起点/起运岁数全错
 * // ziwei_scoring
 * const baseScore = BRIGHTNESS_SCORES[palace.brightness] ?? 40;      // 当「平」
 * const multiplier = BRIGHTNESS_MULTIPLIER[palace.brightness] ?? 0.75; // 静默打折
 * // ziwei_jiazhao
 * const bScore = BRIGHTNESS_SCORES_7[brightness] ?? 40;    // 40 ⇒ 夹照贡献 0（“平”）
 * ```
 * 五行局是"根骨"（B3919 同族）：错一档 ⇒ 紫微落宫、长生起点、大限起运岁数全偏。
 * 亮度三处是"死兜底"（实测 12 宫全已解析），但一旦安星漏填（`brightness: ""` 初始值）就会静默按「平」给分。
 *
 * 处置：五行局缺表 ⇒ 抛错；亮度未解析 ⇒ 基础分仍取中性 40 但**记入 detail + `brightnessResolved:false`**、
 * 倍率取 1.0（不打折）、夹照层跳过该星。并补「纳音→五行局」全表覆盖自证。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calculatePalaceScoreBreakdown } from '../../src/engine/ziwei/ziwei_scoring';
import { WUXING_JU_TABLE } from '../../src/engine/ziwei/ziwei_palace_config';
import { NAYIN_MAP } from '../../src/engine/bazi/ganzhi';

const ENG = fs.readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');
const SCORE = fs.readFileSync('src/engine/ziwei/ziwei_scoring.ts', 'utf8');
const JZ = fs.readFileSync('src/engine/ziwei/ziwei_jiazhao.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

const chart = () => calculateZiweiChart({
  lunarYear: 1990, lunarMonth: 6, lunarDay: 20, hour: 10,
  yearGan: '庚', yearZhi: '午', gender: 'male',
} as never);

describe('B3971 紫微五行局/亮度兜底', () => {
  it('锁1：源码不再有五行局/亮度兜底值', () => {
    const e = code(ENG);
    expect(e.includes('WUXING_JU_TABLE[nayin] || 2')).toBe(false);
    expect(e.includes('NAYIN_MAP[mingGanzhi] || "海中金"')).toBe(false);
    const s = code(SCORE);
    expect(s.includes('BRIGHTNESS_SCORES[palace.brightness] ?? 40')).toBe(false);
    expect(s.includes('BRIGHTNESS_MULTIPLIER[palace.brightness] ?? 0.75')).toBe(false);
    expect(code(JZ).includes('BRIGHTNESS_SCORES_7[brightness] ?? 40')).toBe(false);
  });

  it('锁2（表完整性自证）：六十甲子纳音 → 五行局 全部可查，局数在 2-6', () => {
    const gans = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const zhis = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    let checked = 0;
    for (const g of gans) {
      for (const z of zhis) {
        // 只检查真实存在的六十甲子（干支同阴阳）
        if (gans.indexOf(g) % 2 !== zhis.indexOf(z) % 2) continue;
        const nayin = NAYIN_MAP[g + z];
        expect(nayin, `${g}${z} 缺纳音`).toBeTruthy();
        const ju = WUXING_JU_TABLE[nayin!];
        expect(ju, `纳音「${nayin}」缺五行局`).toBeGreaterThanOrEqual(2);
        expect(ju).toBeLessThanOrEqual(6);
        checked++;
      }
    }
    expect(checked).toBe(60);
  });

  it('锁3（行为）：正常盘 12 宫亮度全部可解析（兜底不可达，且被度量）', () => {
    const c = chart();
    const unresolved = c.palaces.filter((p) => calculatePalaceScoreBreakdown(p).brightnessResolved === false);
    expect(unresolved.map((p) => p.name)).toEqual([]);
  });

  it('锁4（行为）：亮度未解析 ⇒ 倍率 1.0 + detail 明示（不再静默当「平 · 0.75」）', () => {
    const c = chart();
    const p = { ...c.palaces[0], brightness: '' };
    const b = calculatePalaceScoreBreakdown(p);
    expect(b.brightnessResolved).toBe(false);
    expect(b.multiplier).toBe(1.0);
    expect(b.detail.join(' ')).toContain('未解析');
    // 反证：合法亮度仍按原表
    const ok = calculatePalaceScoreBreakdown(c.palaces[0]);
    expect(ok.brightnessResolved).toBe(true);
    expect(ok.multiplier).toBeLessThanOrEqual(1.0);
  });
});
