/**
 * B2041 锁：元理赋批九——5 判据实装（丁酉绝嗣财临煞位/八专同类/官星带刃/财印相资/伤官煞刃印扶）
 * 判据教训：①财临煞位「煞=克日干者」条件链 KE[WU[cg]]===WU[dayGan]（cg 五行克日干五行）——首版误用 KE[WU[dayGan]]（财向）致 r1b 不触发（调试捕获）；②羊刃表只阳干（辛刃 undefined——阴干刃争议按原文语境取阳干刃）；③官星带刃例须无伤官透（甲日丁=伤官会否决，换丙食神通过）；④财印相资例须柱内无冲（辰戌冲/寅申冲否决）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu9 } from '../../src/engine/bazi/bazi_yuanli_fu9.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2041 元理赋批九锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('丁坐酉金丙辛遇之絶嗣财临煞位父死而不归家');
    expect(corpus).toContain('八专干支同类煞运煞年多防');
    expect(corpus).toContain('官星带刃无尅破掌兵刑之大权');
    expect(corpus).toContain('财印相资没刑冲登黄阁三公之贵');
    expect(corpus).toContain('伤官逢煞刃兼将相于明时印绶若相扶登龙门于早歳');
  });
  it('0.2 台账 B2041 条目已登记', () => {
    expect(ledger).toContain('B2041（五百九十六');
  });
  it('1.1 丁酉绝嗣与财临煞位', () => {
    const r1a = assessYuanliFu9(
      [
        { gan: '壬', zhi: '寅' },
        { gan: '庚', zhi: '戌' },
        { gan: '丁', zhi: '酉' },
        { gan: '辛', zhi: '丑' },
      ],
      '丁', '戌',
    );
    expect(r1a.hits.find((h) => h.rank === '丁酉绝嗣')).toBeDefined();
    const r1b = assessYuanliFu9(
      [
        { gan: '甲', zhi: '午' },
        { gan: '丙', zhi: '子' },
        { gan: '庚', zhi: '辰' },
        { gan: '壬', zhi: '申' },
      ],
      '庚', '子',
    );
    expect(r1b.hits.find((h) => h.rank === '财临煞位')).toBeDefined();
  });
  it('1.2 八专同类（甲寅日）', () => {
    const r2 = assessYuanliFu9(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '卯',
    );
    expect(r2.hits.find((h) => h.rank === '八专同类')).toBeDefined();
  });
  it('1.3 官星带刃（正官透+刃支在+无伤官）', () => {
    const r3d = assessYuanliFu9(
      [
        { gan: '辛', zhi: '巳' },
        { gan: '丙', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '巳',
    );
    expect(r3d.hits.find((h) => h.rank === '官星带刃')).toBeDefined();
  });
  it('1.4 财印相资（财印齐透+无冲）', () => {
    const r4 = assessYuanliFu9(
      [
        { gan: '癸', zhi: '巳' },
        { gan: '戊', zhi: '丑' },
        { gan: '甲', zhi: '戌' },
        { gan: '壬', zhi: '酉' },
      ],
      '甲', '巳',
    );
    expect(r4.hits.find((h) => h.rank === '财印相资')).toBeDefined();
  });
  it('1.5 伤官逢煞刃+印绶相扶', () => {
    const r5 = assessYuanliFu9(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '卯',
    );
    expect(r5.hits.find((h) => h.rank === '伤官逢煞刃')).toBeDefined();
    expect(r5.hits.find((h) => h.rank === '印绶相扶')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（元理赋前缀续用）', () => {
    const r = assessYuanliFu9(
      [
        { gan: '壬', zhi: '寅' },
        { gan: '庚', zhi: '戌' },
        { gan: '丁', zhi: '酉' },
        { gan: '辛', zhi: '丑' },
      ],
      '丁', '戌',
    );
    expect(r.summary).toContain('元理赋批九');
    expect(reportSrc).toContain('assessYuanliFu9');
  });
});
