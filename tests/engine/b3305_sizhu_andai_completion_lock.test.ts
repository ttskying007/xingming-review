import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessXiaoGeWei } from '../../src/engine/bazi/bazi_xiaoge_wei.ts';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { generateComprehensiveReport } from '../../src/engine/bazi/bazi_comprehensive_report.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

/**
 * B3305 — 卷六末小格「四柱暗带」补全锁（B3035 遗留缺陷修复）
 *
 * 语证（docs/gj/txt/sanming_tonghui.txt 卷六）：
 *   「四柱之中逄暗带有荣有辱：如甲子年丙寅月暗带乙丑，为正印、为贵人、为引进神、
 *    为偏禄元，是以有荣；若甲子年壬戌月暗带癸亥，为亡神、为正空，是以有辱。
 *    日时同防（断），四柱暗带切于正带，即凭暗带以言贵贱吉防（凶）；若夹煞持墓决主防死（凶死）。」
 *
 * 旧实现三缺陷（本批实机探针实证）：
 *  ① 只判顺向 diff===2 → 语料辱例（甲子0→壬戌58 逆序夹癸亥59）恒不可达，
 *     B3035 因此把「辱」分支误登记为死代码；
 *  ② 旬空按「年干」查表（甲→戌亥）——旬空实由**日柱所在旬**决定（甲子日空戌亥、
 *     甲戌日空申酉），同干不同日柱会误判；
 *  ③ 荣面仅「印/官五行 + 甲戊庚丑」粗判，未用十神/神煞；辱面缺夹煞/持墓。
 */

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

function andaiHits(ps: PillarLite[]) {
  return assessXiaoGeWei(ps).filter((h) => h.grid === '四柱暗带');
}

describe('B3305 四柱暗带补全', () => {
  it('锁1：语料锚（含 OCR 异体「防」原样）', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
    expect(corpus).toContain('四柱之中逄暗带有荣有辱');
    expect(corpus).toContain('暗带乙丑为正印为贵人为引进神为偏禄元是以有荣');
    expect(corpus).toContain('暗带癸亥为亡神为正空是以有辱');
    expect(corpus).toContain('若夹煞持墓决主防死');
  });

  it('锁2：顺向夹位（甲子0→丙寅2 夹乙丑）——乙对丙日为正印+丑天乙贵人 → 有荣', () => {
    const hits = andaiHits([P('甲', '子'), P('丙', '寅'), P('丙', '午'), P('戊', '子')]);
    const rong = hits.find((h) => h.verdict.includes('有荣'));
    expect(rong).toBeDefined();
    expect(rong!.verdict).toContain('乙丑');
    expect(rong!.verdict).toContain('正印');
    expect(rong!.verdict).toContain('天乙贵人');
  });

  it('锁3：逆向夹位（甲子0→壬戌58 夹癸亥）——旧实现漏判，本轮有辱（日柱甲子空戌亥）', () => {
    const hits = andaiHits([P('甲', '子'), P('壬', '戌'), P('甲', '子'), P('丙', '寅')]);
    const ru = hits.find((h) => h.verdict.includes('癸亥') && h.verdict.includes('有辱'));
    expect(ru).toBeDefined();
    expect(ru!.verdict).toContain('正空');
  });

  it('锁4：旬空按日柱旬而非年干——同盘 甲子日=荣 / 甲戌日=辱（夹辛酉）', () => {
    // 庚申(56)→壬戌(58) 夹辛酉(57)；辛对甲日为正官
    const base = [P('庚', '申'), P('壬', '戌')];
    const ziDay = andaiHits([...base, P('甲', '子'), P('丙', '寅')]);
    const xuDay = andaiHits([...base, P('甲', '戌'), P('丙', '寅')]);
    const ziYearMonth = ziDay.find((h) => h.verdict.startsWith('庚申与壬戌'));
    const xuYearMonth = xuDay.find((h) => h.verdict.startsWith('庚申与壬戌'));
    expect(ziYearMonth!.verdict).toContain('有荣'); // 甲子日空戌亥 → 酉不空
    expect(ziYearMonth!.verdict).toContain('正官');
    expect(xuYearMonth!.verdict).toContain('有辱'); // 甲戌日空申酉 → 酉为正空
    expect(xuYearMonth!.verdict).toContain('正空');
  });

  it('锁5：夹煞持墓——癸酉(9)→乙亥(11) 夹甲戌，戊日=七杀+墓位', () => {
    const hits = andaiHits([P('癸', '酉'), P('乙', '亥'), P('戊', '子'), P('丙', '辰')]);
    const ru = hits.find((h) => h.verdict.includes('甲戌'));
    expect(ru).toBeDefined();
    expect(ru!.verdict).toContain('七杀');
    expect(ru!.verdict).toContain('持墓');
    expect(ru!.verdict).toContain('夹煞持墓');
    expect(ru!.verdict).toContain('凶死');
  });

  it('锁6：中性夹位不注（日干甲、夹甲戌=比肩且非日柱甲戌旬空/非墓）+ 非夹位不注', () => {
    expect(andaiHits([P('癸', '酉'), P('乙', '亥'), P('甲', '戌'), P('丙', '寅')])).toHaveLength(0);
    // 相邻差 1/3 非暗带
    expect(andaiHits([P('甲', '子'), P('乙', '丑'), P('丙', '寅'), P('丁', '卯')])).toHaveLength(0);
  });

  it('锁7：柱位标注正确（年月/月日/日时）且纯注记不改评分', () => {
    const hits = andaiHits([P('甲', '子'), P('壬', '戌'), P('甲', '子'), P('丙', '寅')]);
    expect(hits.some((h) => h.verdict.includes('（年月）'))).toBe(true);
    expect(hits.some((h) => h.verdict.includes('（月日）'))).toBe(true);
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_xiaoge_wei.ts'), 'utf-8');
    expect(src).toContain('kongwangOfIdx60');
    expect(src).not.toContain('score +=');
    expect(src).not.toContain('score -=');
  });

  it('锁8：接线——综合报告 dayMaster.huaqiNotes 输出四柱暗带注记（1984-02-20 甲子年丙寅月）', () => {
    const chart = calculateBazi('1984-02-20 10:00:00', 116.4, 39.9, 'Asia/Shanghai', '男', false);
    expect(chart.year.ganzhi).toBe('甲子');
    expect(chart.month.ganzhi).toBe('丙寅');
    const report = generateComprehensiveReport(chart, calculateBaziScoring(chart));
    const notes = report.dayMaster.huaqiNotes ?? [];
    const line = notes.find((n) => n.includes('四柱暗带'));
    expect(line).toBeDefined();
    expect(line).toContain('乙丑');
    expect(line).toContain('有荣');
  });
});
