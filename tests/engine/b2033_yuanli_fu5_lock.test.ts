/**
 * B2033 锁：元理赋批五——5 判据实装（伤官反见夫/枭神丧子/煞显无制/财伏暗生/三戌冲辰/干合支刑/四败局）
 * 判据教训：①const败 中文标识符在 tsx 运行时 ReferenceError（改 baiZhis）；②caiWu=KE[WU[dayGan]] 而非 KE[dayGan]（r3b2 调试捕获）；③从煞口径=日支藏干无比无印（申藏庚壬戊无木→从煞不触发）；④财伏例须无煞透（庚庚辛壬+丑未支例 r3b2）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu5 } from '../../src/engine/bazi/bazi_yuanli_fu5.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2033 元理赋批五锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('逢伤官反见夫财命有气遇枭神而丧子福气无依');
    expect(corpus).toContain('天干煞显无制者贱地支财伏暗生者竒');
    expect(corpus).toContain('三戌冲辰祸不浅');
    expect(corpus).toContain('丙子辛卯相刑荒淫滚浪');
    expect(corpus).toContain('子午卯酉全备酒色昏迷');
  });
  it('0.2 台账 B2033 条目已登记', () => {
    expect(ledger).toContain('B2033（五百八十八');
  });
  it('1.1 伤官反见夫（伤生财+财生官）与枭神丧子（枭夺食）', () => {
    const r1a = assessYuanliFu5(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r1a.hits.find((h) => h.rank === '伤官反见夫')).toBeDefined();
    const r2 = assessYuanliFu5(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '卯',
    );
    expect(r2.hits.find((h) => h.rank === '枭神丧子')).toBeDefined();
  });
  it('1.2 天干煞显无制（无刃合/食制/不从煞）', () => {
    const r3a = assessYuanliFu5(
      [
        { gan: '庚', zhi: '午' },
        { gan: '庚', zhi: '辰' },
        { gan: '甲', zhi: '申' },
        { gan: '辛', zhi: '巳' },
      ],
      '甲', '辰',
    );
    expect(r3a.hits.find((h) => h.rank === '天干煞显无制')).toBeDefined();
  });
  it('1.3 地支财伏暗生（干无财+财藏支）', () => {
    const r3b = assessYuanliFu5(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '辛', zhi: '未' },
        { gan: '甲', zhi: '申' },
        { gan: '壬', zhi: '酉' },
      ],
      '甲', '丑',
    );
    expect(r3b.hits.find((h) => h.rank === '地支财伏暗生')).toBeDefined();
  });
  it('1.4 三戌冲辰（地网冲天罗；辰戌各恰一不触发）', () => {
    const r4 = assessYuanliFu5(
      [
        { gan: '戊', zhi: '戌' },
        { gan: '壬', zhi: '戌' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '戌' },
      ],
      '甲', '戌',
    );
    expect(r4.hits.find((h) => h.rank === '三戌冲辰')).toBeDefined();
  });
  it('1.5 丙子辛卯相刑与子午卯酉全备', () => {
    const r5a = assessYuanliFu5(
      [
        { gan: '丙', zhi: '子' },
        { gan: '辛', zhi: '卯' },
        { gan: '甲', zhi: '申' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '子',
    );
    expect(r5a.hits.find((h) => h.rank === '丙子辛卯相刑')).toBeDefined();
    const r5b = assessYuanliFu5(
      [
        { gan: '庚', zhi: '午' },
        { gan: '辛', zhi: '卯' },
        { gan: '丙', zhi: '子' },
        { gan: '癸', zhi: '酉' },
      ],
      '丙', '卯',
    );
    expect(r5b.hits.find((h) => h.rank === '子午卯酉全备')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（元理赋前缀续用）', () => {
    const r = assessYuanliFu5(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '辛', zhi: '未' },
        { gan: '甲', zhi: '申' },
        { gan: '壬', zhi: '酉' },
      ],
      '甲', '丑',
    );
    expect(r.summary).toContain('元理赋批五');
    expect(reportSrc).toContain('assessYuanliFu5');
  });
});
