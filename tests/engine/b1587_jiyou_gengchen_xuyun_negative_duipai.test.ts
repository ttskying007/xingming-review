/**
 * B1587 永久锁：滴天髓「己酉/丁卯/庚辰/甲申」造 考证+戌运负向对拍（方向 A）
 *
 * 典据（ditiansui_chanwei.html L82-83）：此造以丁火官星为用，卯木财星载支——
 *   「只为卯酉逢冲，克败丁火之根…故身出旧家，诗书不继，破耗刑伤；
 *    一交戌运，支类西方，贫乏不堪」。
 * 考证：己酉年卯月丁卯（五虎遁 ✓）；庚辰日申月？不——甲申时（庚日申时=甲申 ✓）。
 *   己酉年卯月庚辰日命中 1849-04-04 / 1909-03-21 两案（主锚 1849）；阴年男逆排
 *   丙寅@1859/乙丑/甲子/癸亥/壬戌/辛酉 与原书大运列逐字一致 ✓。
 * 更正（B1583 摘要疑误）：此前候选池记「庚辰造（L2416）甲申年不可能癸亥月」
 *   五虎遁矛盾——复核 L82 本造己酉年无矛盾；L273 癸酉年、L406 甲申年亦均无矛盾。
 *   「矛盾」记忆无对应原文，登记澄清。
 * 对拍（负向 FP 登记，b1410/b1411 同型口径，analyzeBaziMonthlyEvents）
 *   ——先验假设「戌运段应无正事件召回」被证伪：壬戌运 1899-1908 实测
 *   EXAM 年=6、CAREER_RISE≥1/年、WEALTH_GAIN 在场（1899 M1 即有
 *   EXAM_CERTIFICATION）→ 与原文「诗书不继/贫乏不堪」构成**负向 FP 画像**：
 *   引擎在衰败定性运段召回正向事件。处置：按 b1411 FP 基线口径登记，
 *   不实装新抑制判据（presence-only 通道弱信号不构成科甲断言，不消灭）。
 *   诊断登记：yearlyWindows 事件类型字段实测为 `eventType`（`type` 为空），
 *   与 b1575 摘要配方「取 w.type」不符，本锁以 `type ?? eventType` 双读兼容。
 * 格局域分歧诚实登记：引擎识别官印相生格/正财格（表面正格）vs 原文
 *   「卯酉冲提纲克败丁火之根」定性败格——b492 破格判据不覆盖冲提纲场景，
 *   无 n≥2 语证链不实装新判据（红线 4），分歧登记不改判。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const DIAN = readFileSync(resolve(__dirname, '../../docs/gj/ditiansui_chanwei.html'), 'utf-8');
const gz = (p: { ganzhi?: string }) => p?.ganzhi ?? '';

const c = calculateBazi('1849-04-04 16:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as unknown as {
  year: { ganzhi?: string }; month: { ganzhi?: string }; day: { ganzhi?: string }; hour: { ganzhi?: string };
  luckDirection?: string; majorLucks?: Array<{ ganzhi?: string; startYear?: number }>;
};

function yearEventStats(startYear: number, dayun: string) {
  let examYears = 0, careerRise = 0, wealth = 0;
  for (let y = startYear; y < startYear + 10; y++) {
    const rep = analyzeBaziMonthlyEvents({ chart: c, birthYear: 1849, year: y, dayunGanZhi: dayun, sex: '男' } as never) as {
      yearlyWindows?: Array<Record<string, unknown>>;
    };
    const types = (rep?.yearlyWindows ?? []).map((w) => String(w.type ?? w.eventType ?? ''));
    if (types.some((t) => t.includes('EXAM'))) examYears++;
    careerRise += types.filter((t) => t === 'CAREER_RISE').length;
    wealth += types.filter((t) => t.includes('WEALTH')).length;
  }
  return { examYears, careerRise, wealth };
}

describe('B1587 己酉丁卯庚辰甲申造 考证+戌运负向对拍', () => {
  it('锁1 考证：1849-04-04 申时四柱成立 + 逆排大运链与原书逐字一致', () => {
    expect([gz(c.year), gz(c.month), gz(c.day), gz(c.hour)]).toEqual(['己酉', '丁卯', '庚辰', '甲申']);
    expect(c.luckDirection).toBe('逆');
    expect((c.majorLucks ?? []).map((l) => `${gz(l)}@${l.startYear}`).slice(0, 6).join(' '))
      .toBe('丙寅@1859 乙丑@1869 甲子@1879 癸亥@1889 壬戌@1899 辛酉@1909');
  });

  it('锁2 典据锚：卯酉冲败官根/诗书不继/戌运贫乏 原文在场', () => {
    expect(DIAN).toContain('只为卯酉逢冲，克败丁火之根');
    expect(DIAN).toContain('诗书不继');
    expect(DIAN).toContain('贫乏不堪');
  });

  it('锁3 负向 FP 登记：壬戌运 1899-1908 实测存在正向召回（与「贫乏不堪」矛盾，b1411 口径不改判）', () => {
    // 诊断：事件类型字段实测 eventType（type 为空），双读兼容
    const s = yearEventStats(1899, '壬戌');
    expect(s.examYears).toBeGreaterThanOrEqual(1); // FP 画像复现：不应有科甲召回的运段
    expect(s.careerRise).toBeGreaterThanOrEqual(1);
    // 1899 M1 即有 EXAM_CERTIFICATION（抽检锚）
    const rep = analyzeBaziMonthlyEvents({ chart: c, birthYear: 1849, year: 1899, dayunGanZhi: '壬戌', sex: '男' } as never) as {
      yearlyWindows?: Array<Record<string, unknown>>;
    };
    const types = (rep?.yearlyWindows ?? []).map((w) => String(w.eventType ?? w.type ?? ''));
    expect(types).toContain('EXAM_CERTIFICATION');
  });

  it('锁4 格局分歧登记：官印相生格在场（引擎正格识别 vs 原文冲提败格，不改判）', () => {
    const chart = c as never;
    const pats = (detectBaziPatterns(chart, calculateBaziScoring(chart) as never) as Array<{ patternName?: string }>)
      .map((p) => p.patternName ?? '');
    expect(pats).toContain('官印相生格');
  });
});
