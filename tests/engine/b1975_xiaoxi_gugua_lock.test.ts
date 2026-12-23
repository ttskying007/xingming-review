/**
 * B1975 锁：消息赋·孤寡批第 4 批——4 判据实装（通昙子撰集珞琭子赋注收尾段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiaoXiGugua } from '../../src/engine/bazi/bazi_xiaoxi_gugua.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1975 消息赋孤寡批锁', () => {
  it('0.1 语证：孤寡批引语逐字在语料', () => {
    expect(corpus).toContain('临官逢处人钦敬天马财库为贵命');
    expect(corpus).toContain('八孤五墓为僧道破祖飘蓬孤独人');
    expect(corpus).toContain('辰戌丑未四位为孤寡五墓多为破祖孤独飘蓬之人');
  });

  it('0.2 台账 B1975 条目已登记', () => {
    expect(ledger).toContain('B1975（五百三十');
  });

  it('1.1 临官人钦敬：甲日年支寅（戊寅 丙寅 甲申 乙丑）', () => {
    const r = assessXiaoXiGugua(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '申' },
        { gan: '乙', zhi: '丑' },
      ],
      '甲', '寅',
    );
    expect(r.hits.find((h) => h.rank === '临官人钦敬')).toBeDefined();
  });

  it('1.2 天马财库：甲日日支辰（庚午 丁卯 甲辰 辛未）', () => {
    const r = assessXiaoXiGugua(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '天马财库')).toBeDefined();
  });

  it('1.3 孤寡五墓：壬日四土3位（壬辰 壬戌 壬丑 壬子）', () => {
    const r = assessXiaoXiGugua(
      [
        { gan: '壬', zhi: '辰' },
        { gan: '壬', zhi: '戌' },
        { gan: '壬', zhi: '丑' },
        { gan: '壬', zhi: '子' },
      ],
      '壬', '戌',
    );
    expect(r.hits.find((h) => h.rank === '孤寡五墓')).toBeDefined();
  });

  it('1.4 孤寡坐空亡：甲子旬戌亥空+柱见戌+四土3位（甲子 辛未 壬戌 庚戌）', () => {
    const r = assessXiaoXiGugua(
      [
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
        { gan: '壬', zhi: '戌' },
        { gan: '庚', zhi: '戌' },
      ],
      '壬', '未',
    );
    expect(r.hits.find((h) => h.rank === '孤寡坐空亡')).toBeDefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessXiaoXiGugua(
      [
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
        { gan: '壬', zhi: '戌' },
        { gan: '庚', zhi: '戌' },
      ],
      '壬', '未',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessXiaoXiGugua');
    expect(reportSrc).toContain('【三命通会·消息赋·孤寡篇·');
  });
});
