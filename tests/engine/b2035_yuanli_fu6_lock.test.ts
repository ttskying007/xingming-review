/**
 * B2035 锁：元理赋批六——5 判据实装（因财致祸/因食生疾/日时卯酉戌亥/阴克阴阳克阳/得局归垣/枭神营运）
 * 判据教训：①shiShen 缺 SHENG 分支（丙对甲落 else 偏印——食神全丢，调试捕获）；②得局失垣须 matched.wu!==dayWu（身局不触发失垣）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu6 } from '../../src/engine/bazi/bazi_yuanli_fu6.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2035 元理赋批六锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('因财致祸贪食种疾');
    expect(corpus).toContain('日时相冲卯酉始生必主迁移造化因逢戌亥平生敬信神祗');
    expect(corpus).toContain('隂尅阴阳尅阳财神有用官无官鬼无鬼太旺倾危');
    expect(corpus).toContain('得局失垣平生不遂归垣得局早歳轩昻');
    expect(corpus).toContain('命遇枭神而与富家营运');
  });
  it('0.2 台账 B2035 条目已登记', () => {
    expect(ledger).toContain('B2035（五百九十');
  });
  it('1.1 因财致祸（财透+劫财）与因食生疾（食+枭）', () => {
    const r1a = assessYuanliFu6(
      [
        { gan: '乙', zhi: '丑' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '丑',
    );
    expect(r1a.hits.find((h) => h.rank === '因财致祸')).toBeDefined();
    const r1b = assessYuanliFu6(
      [
        { gan: '丙', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '寅' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '子',
    );
    expect(r1b.hits.find((h) => h.rank === '因食生疾')).toBeDefined();
  });
  it('1.2 日时卯酉与戌亥', () => {
    const r2 = assessYuanliFu6(
      [
        { gan: '辛', zhi: '未' },
        { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '戌' },
        { gan: '乙', zhi: '亥' },
      ],
      '甲', '丑',
    );
    expect(r2.hits.find((h) => h.rank === '日时戌亥')).toBeDefined();
  });
  it('1.3 阴克阴阳克阳与官多无官', () => {
    const r3a = assessYuanliFu6(
      [
        { gan: '己', zhi: '丑' },
        { gan: '丁', zhi: '卯' },
        { gan: '乙', zhi: '未' },
        { gan: '辛', zhi: '巳' },
      ],
      '乙', '卯',
    );
    expect(r3a.hits.find((h) => h.rank === '阴克阴阳克阳')).toBeDefined();
    const r3b = assessYuanliFu6(
      [
        { gan: '辛', zhi: '未' },
        { gan: '辛', zhi: '巳' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '巳',
    );
    expect(r3b.hits.find((h) => h.rank === '官多无官')).toBeDefined();
  });
  it('1.4 得局失垣与归垣得局', () => {
    const r4a = assessYuanliFu6(
      [
        { gan: '乙', zhi: '亥' },
        { gan: '癸', zhi: '卯' },
        { gan: '丙', zhi: '午' },
        { gan: '己', zhi: '未' },
      ],
      '丙', '卯',
    );
    expect(r4a.hits.find((h) => h.rank === '得局失垣')).toBeDefined();
    const r4b = assessYuanliFu6(
      [
        { gan: '乙', zhi: '亥' },
        { gan: '癸', zhi: '卯' },
        { gan: '丙', zhi: '巳' },
        { gan: '己', zhi: '未' },
      ],
      '丙', '卯',
    );
    expect(r4b.hits.find((h) => h.rank === '归垣得局')).toBeDefined();
  });
  it('1.5 枭神营运（枭+财透非凶定性）', () => {
    const r5 = assessYuanliFu6(
      [
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '申',
    );
    expect(r5.hits.find((h) => h.rank === '枭神营运')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（元理赋前缀续用）', () => {
    const r = assessYuanliFu6(
      [
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '申',
    );
    expect(r.summary).toContain('元理赋批六');
    expect(reportSrc).toContain('assessYuanliFu6');
  });
});
