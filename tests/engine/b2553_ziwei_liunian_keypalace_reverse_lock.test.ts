/**
 * B2553 紫微流年 keyPalaces 宫位偏移方向勘误锁（B347 同款残留修复）
 *
 * 审计发现（2026-10-14）：
 *   ziwei_dayun_enhanced.ts analyzeLiunianKeyPalaces 原 keyPalaceOffsets = [0, 4, 8, 2]
 *   （「命宫=0, 财帛=+4, 官禄=+8, 夫妻=+2」）为顺布反读。十二宫逆布口径（B229 已勘
 *   本命盘、B347 已勘 dayun_report generateThematicReadings，本表系第三处残留）：
 *   - 流年财帛位 = 太极-4（旧 +4 实为官禄位 → 财官互换，同三合角三方评分不变仅宫名互错）
 *   - 流年官禄位 = 太极-8（旧 +8 实为财帛位）
 *   - 流年夫妻位 = 太极-2（旧 +2 实为子女位 → 夫妻评分完全落到另一宫，对象错宫）
 *   流年 overallScore = 0.4命+0.2财+0.2官+0.2夫 加权受直接影响。
 *
 * 修复：keyPalaceOffsets = [0, -4, -8, -2]（mod 12 内做 [0, 8, 4, 10]）。
 *
 * 锁内容器：1984-05-16 午时（hour=6）甲子年甲子月?——用 B609 同款造盘直入参
 * （lunarYear/lunarMonth/lunarDay/hour/yearGan/yearZhi/gender），跳过历算层。
 * 定谳例：1984 甲子男，虚岁 42 = 2025 乙巳，流年命宫=5（巳，太岁法）：
 *   修复前 keyPalaces = 命宫@5、财帛@9、官禄@1、夫妻@7
 *   修复后 keyPalaces = 命宫@5、财帛@1、官禄@9、夫妻@3
 */
import { describe, expect, it } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { generateEnhancedDayunReports } from '../../src/engine/ziwei/ziwei_dayun_enhanced';
import { readFileSync } from 'node:fs';

const chartOf = () =>
  calculateZiweiChart({
    lunarYear: 1984, lunarMonth: 5, lunarDay: 16, hour: 6,
    yearGan: '甲', yearZhi: '子', gender: 'male',
  });

describe('B2553 流年 keyPalaces 逆布勘误锁', () => {
  it('定谳例：1984甲子男虚岁42（2025乙巳）流命=5，财@1/官@9/夫@3（逆布）', () => {
    const chart = chartOf();
    const reports = generateEnhancedDayunReports(chart);
    const hit = reports.flatMap((r) => r.liunianDetails).find((l) => l.age === 42);
    expect(hit).toBeTruthy();
    // 太岁法流年命宫
    expect(hit!.liunianGan).toBe('乙');
    expect(hit!.liunianZhi).toBe('巳');
    expect(hit!.liunianMingGongIdx).toBe(5);
    // 逆布宫位偏移：财帛=5-4=1、官禄=5-8≡9、夫妻=5-2=3
    const kp = hit!.keyPalaces;
    expect(kp.find((k) => k.palaceName === '命宫')?.palaceIdx).toBe(5);
    expect(kp.find((k) => k.palaceName === '财帛')?.palaceIdx).toBe(1);
    expect(kp.find((k) => k.palaceName === '官禄')?.palaceIdx).toBe(9);
    expect(kp.find((k) => k.palaceName === '夫妻')?.palaceIdx).toBe(3);
    // overallScore = round(0.4命+0.2财+0.2官+0.2夫)（加权来源即 keyPalaces.score）
    const m = kp.find((k) => k.palaceName === '命宫')!.score;
    const c = kp.find((k) => k.palaceName === '财帛')!.score;
    const g = kp.find((k) => k.palaceName === '官禄')!.score;
    const f = kp.find((k) => k.palaceName === '夫妻')!.score;
    expect(hit!.score).toBe(Math.round(m * 0.4 + c * 0.2 + g * 0.2 + f * 0.2));
    expect(hit!.level).toBe('中吉'); // score 69
  });

  it('对称对拍：1985乙丑女虚岁41（2025乙巳同流年）逆布宫位一致', () => {
    // 流年命宫只依流年支（太岁法），与命盘无关 → 同为 5(巳)；宫位偏移必同
    const chart = calculateZiweiChart({
      lunarYear: 1985, lunarMonth: 10, lunarDay: 4, hour: 3,
      yearGan: '乙', yearZhi: '丑', gender: 'female',
    });
    const hit = generateEnhancedDayunReports(chart)
      .flatMap((r) => r.liunianDetails)
      .find((l) => l.liunianGan === '乙' && l.liunianZhi === '巳');
    expect(hit).toBeTruthy();
    const kp = hit!.keyPalaces;
    expect(kp.find((k) => k.palaceName === '命宫')?.palaceIdx).toBe(5);
    expect(kp.find((k) => k.palaceName === '财帛')?.palaceIdx).toBe(1);
    expect(kp.find((k) => k.palaceName === '官禄')?.palaceIdx).toBe(9);
    expect(kp.find((k) => k.palaceName === '夫妻')?.palaceIdx).toBe(3);
  });

  it('宫名语义互证：keyPalace 宫名=palaces[流命-k] 逆布重排（B229 同构）', () => {
    // 流年太极 L=5：事项名 k 的宫 = L-k。keyPalaceNames[i] 对应偏移 -4/-8/-2
    // 与 dayun_report generateThematicReadings B347 勘误口径（-2/-4/-8）逐项一致
    const src = readFileSync(
      new URL('../../src/engine/ziwei/ziwei_dayun_enhanced.ts', import.meta.url),
      'utf-8',
    );
    expect(src).toContain('const keyPalaceOffsets = [0, -4, -8, -2]');
    expect(src).not.toContain('[0, 4, 8, 2]');
    // 勘误注释在位（防止后人误回滚）
    expect(src).toContain('B2553 勘误');
    expect(src).toContain('顺布反读');
  });
});
