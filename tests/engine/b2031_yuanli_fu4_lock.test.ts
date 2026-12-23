/**
 * B2031 锁：元理赋批四——5 判据实装（食神制煞逢枭/阳刃重婚伤官再嫁/背禄逐马/官煞去留/正官七煞对举）
 * 判据教训：①庚日七煞=丙火非戊（戊=偏印/枭！调试捕获换丙寅）；②去煞留官须刃支真在四柱（辛未/庚午/甲申/癸酉无卯不触发，换癸卯）；③伤官无财已由 shangguan_lun L7 实装不重复；④官煞混杂已由 mingtong_xiongsha ④分层实装，本批为去留方向细法。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu4 } from '../../src/engine/bazi/bazi_yuanli_fu4.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2031 元理赋批四锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('伤官无财可倚虽巧必贫食神制煞逢枭不贫则夭');
    expect(corpus).toContain('男多阳刃必重婚女犯伤官须再嫁');
    expect(corpus).toContain('贫贱者皆因官处遭伤孤寡者只为财神被刼');
    expect(corpus).toContain('去煞留官方论福去官留煞不为卑');
    expect(corpus).toContain('岂知遇正官却终俸禄逢七煞乃有声名');
  });
  it('0.2 台账 B2031 条目已登记', () => {
    expect(ledger).toContain('B2031（五百八十六');
  });
  it('1.1 食神制煞逢枭：食煞枭齐透→警示；食煞透无枭→制煞成格', () => {
    const r1a = assessYuanliFu4(
      [
        { gan: '壬', zhi: '子' },
        { gan: '戊', zhi: '寅' },
        { gan: '庚', zhi: '申' },
        { gan: '丙', zhi: '戌' },
      ],
      '庚', '寅',
    );
    expect(r1a.hits.find((h) => h.rank === '食神制煞逢枭')).toBeDefined();
    const r1c = assessYuanliFu4(
      [
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '寅' },
        { gan: '庚', zhi: '申' },
        { gan: '辛', zhi: '丑' },
      ],
      '庚', '寅',
    );
    expect(r1c.hits.find((h) => h.rank === '食神制煞')).toBeDefined();
  });
  it('1.2 阳刃重婚与伤官再嫁（多则尅制细法）', () => {
    const r2a = assessYuanliFu4(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '癸', zhi: '子' },
        { gan: '甲', zhi: '寅' },
        { gan: '乙', zhi: '卯' },
      ],
      '甲', '子',
    );
    expect(r2a.hits.find((h) => h.rank === '阳刃重婚')).toBeDefined();
    const r2b = assessYuanliFu4(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '辛', zhi: '未' },
        { gan: '甲', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '寅',
    );
    expect(r2b.hits.find((h) => h.rank === '伤官再嫁')).toBeDefined();
  });
  it('1.3 背禄与逐马', () => {
    const r3a = assessYuanliFu4(
      [
        { gan: '辛', zhi: '未' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '卯',
    );
    expect(r3a.hits.find((h) => h.rank === '背禄')).toBeDefined();
    const r3b = assessYuanliFu4(
      [
        { gan: '戊', zhi: '戌' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '乙', zhi: '亥' },
      ],
      '甲', '酉',
    );
    expect(r3b.hits.find((h) => h.rank === '逐马')).toBeDefined();
  });
  it('1.4 官煞去留：伤官去官留煞；刃合去煞留官', () => {
    const r4a = assessYuanliFu4(
      [
        { gan: '辛', zhi: '未' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '申' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '午',
    );
    expect(r4a.hits.find((h) => h.rank === '去官留煞')).toBeDefined();
    const r4c = assessYuanliFu4(
      [
        { gan: '辛', zhi: '未' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '申' },
        { gan: '癸', zhi: '卯' },
      ],
      '甲', '午',
    );
    expect(r4c.hits.find((h) => h.rank === '去煞留官')).toBeDefined();
  });
  it('1.5 正官俸禄与七煞声名对举', () => {
    const r5a = assessYuanliFu4(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '酉',
    );
    expect(r5a.hits.find((h) => h.rank === '正官俸禄')).toBeDefined();
    const r5b = assessYuanliFu4(
      [
        { gan: '庚', zhi: '午' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '寅' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '午',
    );
    expect(r5b.hits.find((h) => h.rank === '七煞声名')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（元理赋前缀续用）', () => {
    const r = assessYuanliFu4(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '酉',
    );
    expect(r.summary).toContain('元理赋批四');
    expect(reportSrc).toContain('assessYuanliFu4');
  });
});
