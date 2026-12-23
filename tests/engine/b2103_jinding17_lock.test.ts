/**
 * B2103 锁：金鼎神秘赋批十七（先贫后富段 4 判据：日时生旺聚福/月令储财/先富后贫/日时空破财官）
 * 教训：①shiShen 阴阳 parity 须用 GAN_SEQ 序数（charCodeAt 码点 parity 会把癸判成异性）；②丁卯∈甲子旬（空戌亥）——时支亥落空合法共振；③庚酉非法组合（干支 parity 恒同）dayXun fallback 甲子为安全默认。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding17 } from '../../src/engine/bazi/bazi_jinding_17.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2103 金鼎神秘赋批十七锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('先贫后富先富后贫');
    expect(corpus).toContain('生旺聚福兮晚景荣华');
    expect(corpus).toContain('月令有气储财兮早年富贵');
    expect(corpus).toContain('若月吉而引用多轻先富后贫');
    expect(corpus).toContain('日强而夲根不利先贫后富');
    expect(corpus).toContain('年月在财官之乡');
    expect(corpus).toContain('日时犯空破之地');
  });
  it('0.2 台账 B2103 条目已登记', () => {
    expect(ledger).toContain('B2103（六百五十八');
  });
  it('1.1 日时生旺聚福（正例+时干非四吉反例）', () => {
    const r1 = assessJinding17([{ gan: '丙', zhi: '卯' }, { gan: '丙', zhi: '卯' }, { gan: '庚', zhi: '申' }, { gan: '丁', zhi: '巳' }], '庚');
    expect(r1.hits.find((h) => h.rank === '日时生旺')).toBeDefined();
    const r1b = assessJinding17([{ gan: '丙', zhi: '卯' }, { gan: '丙', zhi: '卯' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '巳' }], '庚');
    expect(r1b.hits).toHaveLength(0);
  });
  it('1.2 月令储财（正例+无财透反例）', () => {
    const r2 = assessJinding17([{ gan: '庚', zhi: '申' }, { gan: '辛', zhi: '丑' }, { gan: '丁', zhi: '酉' }, { gan: '癸', zhi: '卯' }], '丁');
    expect(r2.hits.find((h) => h.rank === '月令储财')).toBeDefined();
    const r2b = assessJinding17([{ gan: '甲', zhi: '寅' }, { gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '酉' }, { gan: '癸', zhi: '卯' }], '丁');
    expect(r2b.hits).toHaveLength(0);
  });
  it('1.3 先富后贫（官透+月令死绝正例+去官透反例）', () => {
    const r3 = assessJinding17([{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '丁', zhi: '卯' }, { gan: '辛', zhi: '丑' }], '丁');
    expect(r3.hits.find((h) => h.rank === '先富后贫')).toBeDefined();
    const r3b = assessJinding17([{ gan: '戊', zhi: '子' }, { gan: '戊', zhi: '子' }, { gan: '丁', zhi: '卯' }, { gan: '辛', zhi: '丑' }], '丁');
    expect(r3b.hits).toHaveLength(0);
  });
  it('1.4 日时空破（时支冲月支正例+全空反例）', () => {
    const r4 = assessJinding17([{ gan: '戊', zhi: '寅' }, { gan: '丙', zhi: '午' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '子' }], '庚');
    expect(r4.hits.find((h) => h.rank === '日时空破')).toBeDefined();
    const r4b = assessJinding17([{ gan: '戊', zhi: '寅' }, { gan: '丙', zhi: '午' }, { gan: '丁', zhi: '酉' }, { gan: '戊', zhi: '戌' }], '丁');
    expect(r4b.hits).toHaveLength(0);
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding17([{ gan: '丙', zhi: '卯' }, { gan: '丙', zhi: '卯' }, { gan: '庚', zhi: '申' }, { gan: '丁', zhi: '巳' }], '庚');
    expect(r.summary).toContain('金鼎神秘赋批十七');
    expect(reportSrc).toContain('assessJinding17');
    expect(reportSrc).toContain('B2103 金鼎神秘赋批十七');
  });
});
