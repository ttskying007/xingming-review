/**
 * B2025 锁：元理赋批一——5 判据实装（煞刃两停/煞重身柔/身旺煞轻/财煞印权/食先煞后）
 * 判据教训：①煞刃两停=B2023 双显细分+身强（得令或印比≥2）；②煞重身柔=煞≥2+失令无印比（从煞忌身旺运）；③身旺煞轻=煞恰 1+身强+无刃（僧道之首/清奇）；④财煞印权=财≥2+官透 或 煞印齐透无财坏印；⑤食先煞后=食透年月+煞透日时（序位在前<在后），反例煞前食后不触发。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu1 } from '../../src/engine/bazi/bazi_yuanli_fu1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2025 元理赋批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('权刃双显均停位至王侯');
    expect(corpus).toContain('生平富而且贵煞重身柔');
    expect(corpus).toContain('处身僧道之首用煞反轻');
    expect(corpus).toContain('当权者用煞而不用印印赖煞生官因财旺');
    expect(corpus).toContain('食居先煞居后功名两全');
  });
  it('0.2 台账 B2025 条目已登记', () => {
    expect(ledger).toContain('B2025（五百八十');
  });
  it('1.1 煞刃两停：甲日庚透+卯刃+卯月旺令→触发', () => {
    const r1 = assessYuanliFu1(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r1.hits.find((h) => h.rank === '煞刃两停')).toBeDefined();
  });
  it('1.2 煞重身柔：甲日双庚+戌月失令无印比→触发', () => {
    const r2 = assessYuanliFu1(
      [
        { gan: '庚', zhi: '午' },
        { gan: '庚', zhi: '戌' },
        { gan: '甲', zhi: '申' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '戌',
    );
    expect(r2.hits.find((h) => h.rank === '煞重身柔')).toBeDefined();
  });
  it('1.3 身旺煞轻：甲日庚单透+甲比+壬印（身强）无刃→触发', () => {
    const r3 = assessYuanliFu1(
      [
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '丑' },
        { gan: '甲', zhi: '子' },
        { gan: '壬', zhi: '申' },
      ],
      '甲', '丑',
    );
    expect(r3.hits.find((h) => h.rank === '身旺煞轻')).toBeDefined();
  });
  it('1.4 财煞印权：财≥2+官透 与 煞印齐透 两路各触发', () => {
    const r4a = assessYuanliFu1(
      [
        { gan: '戊', zhi: '戌' },
        { gan: '己', zhi: '未' },
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '子',
    );
    expect(r4a.hits.find((h) => h.rank === '财煞印权')).toBeDefined();
    const r4b = assessYuanliFu1(
      [
        { gan: '庚', zhi: '午' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '子',
    );
    expect(r4b.hits.find((h) => h.rank === '财煞印权')).toBeDefined();
  });
  it('1.5 食先煞后：丙食年柱+庚煞时柱→触发；反例煞前食后→不触发', () => {
    const r5 = assessYuanliFu1(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '寅',
    );
    expect(r5.hits.find((h) => h.rank === '食先煞后')).toBeDefined();
    const r5b = assessYuanliFu1(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '午',
    );
    expect(r5b.hits.find((h) => h.rank === '食先煞后')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（元理赋前缀）', () => {
    const r = assessYuanliFu1(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.summary).toContain('元理赋批一');
    expect(reportSrc).toContain('assessYuanliFu1');
    expect(reportSrc).toContain('【三命通会·元理赋·');
  });
});
