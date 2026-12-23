import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { JANSHEN_GRIDS, assessGanShenBianti, assessNayinYanshen } from '../../src/engine/bazi/bazi_ganshen_bianti';

/**
 * B3270 辨体异文校勘锁
 * 语源对照：装认源=三命通会 @142600-146600（quote 100% 忠实）；平行源=五行精纪（12 处平行异文，登记不装）。
 * 校勘报告：docs/五行精纪辨体异文校勘_B3270.md
 * 用途：固化「quote=通会版本原貌」，防止未来误按精纪本改写 quote 或判据（版本异文两存，不从精纪混源改）。
 */
const P = (gz: string) => ({ gan: gz[0], zhi: gz[1] });
const SRC = readFileSync('src/engine/bazi/bazi_ganshen_bianti.ts', 'utf-8');

describe('B3270 辨体异文校勘锁（通会装认源忠实性）', () => {
  it('1. quote 忠实通会：5 条异文位 verbatim 抽检（通会原文字样，防精纪混源改写）', () => {
    // 通会原文（sanming_tonghui.txt @142600-146600 逐字）；精纪平行本分别作「己亥/甲己/逢火/己酉/合会」——照通会不改
    const tonghuiVerbatim = [
      '六壬巳亥不为官，忽逢水数禄须还', // 精纪作：六壬己亥不为官，勿逢水数
      '如临甲巳最为佳', // 精纪作：如临甲己最为佳（义理甲己正，OCR 照录）
      '金多逢土不为灾', // 精纪作：金多逢火不为灾
      '土人若重嫌巳酉', // 精纪作：土人若重嫌己酉
      '天魁合防功曹盛', // 精纪作：天魁合会功曹盛
    ];
    const quotes = JANSHEN_GRIDS.map((g) => (g as unknown as { quote?: string }).quote ?? '');
    const allQuotes = quotes.join('|') + SRC;
    for (const v of tonghuiVerbatim) expect(allQuotes).toContain(v);
  });

  it('2. 判据自洽回归：壬相呼集福（支见巳/亥+火数多，通会支位义）', () => {
    const hit = assessGanShenBianti([P('丁巳'), P('丙午'), P('壬寅'), P('己亥')], '壬');
    expect(hit?.grid).toBe('相呼集福');
  });

  it('3. 判据自洽回归：滋荫成官（金多+土+木/火+无水，通会双读兼容）', () => {
    const hit = assessNayinYanshen([P('戊寅'), P('丙戌'), P('甲午'), P('乙丑')]);
    expect(hit?.grid).toBe('滋荫成官');
  });

  it('4. 判据自洽回归：基本衰弱（支巳酉重重，通会义；精纪作己酉柱登记不装）', () => {
    const hit = assessNayinYanshen([P('乙酉'), P('辛巳'), P('庚午'), P('癸未')]);
    expect(hit?.grid).toBe('基本衰弱');
  });

  it('5. 甲己合土义理：癸为真火数二判据按干合甲己（dai 表），quote 照录通会甲巳形讹', () => {
    expect(SRC).toContain('甲己真土'); // verdict 义理用甲己（精纪义理正）
    expect(SRC).toContain('如临甲巳最为佳'); // quote 照录通会（OCR 红线）
  });

  it('6. 平行异文登记在案：校勘报告落盘', () => {
    const report = readFileSync('docs/五行精纪辨体异文校勘_B3270.md', 'utf-8');
    expect(report).toContain('quote 忠实度 100%');
    expect(report).toContain('平行异文 12 处');
  });
});
