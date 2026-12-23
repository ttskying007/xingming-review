/**
 * B1969 锁：消息赋·根源批第 1 批——4 判据实装（flat @401191 起段）
 * 语证①：「或若生逢休败之地早岁孤穷…初凶后吉以源浊而流清始吉终凶类根甘而裔苦」
 * 语证②：「观乎萌兆察以其原根在苗先实从花后」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiaoXiGenyuan } from '../../src/engine/bazi/bazi_xiaoxi_genyuan.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1969 消息赋根源批锁', () => {
  it('0.1 语证：根源批引语逐字在语料', () => {
    expect(corpus).toContain('初凶后吉以源浊而流清始吉终凶类根甘而裔苦');
    expect(corpus).toContain('根在苗先实从花后');
  });

  it('0.2 台账 B1969 条目已登记', () => {
    expect(ledger).toContain('B1969（五百二十四');
  });

  it('1.1 源浊流清：年柱庚午无帮+日寅根（庚午 丁卯 甲寅 癸酉）', () => {
    const r = assessXiaoXiGenyuan(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '源浊流清')).toBeDefined();
  });

  it('1.2 根甘裔苦：年柱癸亥双帮+日午时酉无帮（癸亥 丁卯 甲午 辛酉）', () => {
    const r = assessXiaoXiGenyuan(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '午' },
        { gan: '辛', zhi: '酉' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '根甘裔苦')).toBeDefined();
  });

  it('1.3 根在苗先：年支亥藏壬印（同 1.2 柱）', () => {
    const r = assessXiaoXiGenyuan(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '午' },
        { gan: '辛', zhi: '酉' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '根在苗先')).toBeDefined();
  });

  it('1.4 实从花后：时干癸印帮扶（同 1.1 柱）', () => {
    const r = assessXiaoXiGenyuan(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '实从花后')).toBeDefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessXiaoXiGenyuan(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '午' },
        { gan: '辛', zhi: '酉' },
      ],
      '甲', '卯',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessXiaoXiGenyuan');
    expect(reportSrc).toContain('【三命通会·消息赋·');
  });
});
