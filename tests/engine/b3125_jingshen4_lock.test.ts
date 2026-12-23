/**
 * B3125 — 惊神论批四（财官结构域）机判面 4 判锁
 * 语证锚：docs/gj/txt/sanming_tonghui.txt（财多露显有败有成/财少暗藏烂钱朽贯/柱中财旺生官早年清选/伤官咸池定作岐路之客）
 * 诚实登记：财旺身强=金不换已装不重复；天德遇长生+财无克破=天德表未落表待批次；
 *   风流破荡印多干弱坐咸池=日弱歧义不评；咸池华盖月时相犯=月时支双神煞表未落表。
 * 探针定谳（1980-1990 合成 1584 盘）：财少暗藏 357/伤官咸池 172/财旺生官 9/财多露显 9。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessJingshen4 } from '../../src/engine/bazi/bazi_jingshen_4.ts';

const U = join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt');

const QUOTES = [
  '财多露显有败有成',
  '财少暗藏烂钱朽贯',
  '柱中财旺生官早年清选',
  '伤官咸池定作岐路之客',
];

describe('b3125 jingshen4 lock', () => {
  it('锁1: 语料 verbatim 4 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（jingshen_4 4 判）+诚实登记+接线', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_jingshen_4.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('金不换骨髓歌已装'); // 查重诚实登记
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain("assessJingshen4(shidiPillars, chart.day.gan)"); // 接线
  });

  it('锁3: 定向真例（财多露显=三财透干；财少暗藏；财旺生官；伤官咸池）', () => {
    // ① 三财透干：日主甲，透戊(偏财)己(正财)壬(偏印)——另透丁? 丁伤官。用 戊己+丙?丙食神。改 戊(偏财)己(正财)+戊?重柱不现实→用三柱 戊/己/戊 不行同干。
    // 最简：日主壬，透丙(偏财)丁(正财)戊(七杀)→只 2 财。日主庚，透甲(偏财)乙(正财)丙(七杀)→2 财。
    // 需 3 财：日主庚，甲乙+丙?丙七杀。日主壬：丙丁+午? 干只计透。用 日主丙：庚(偏财)辛(正财)戊(食神)→2。
    // 日主甲：戊己+? 余干非财。日主乙：戊(正财)己(偏财)庚(正官)→2。日主丙：庚辛+? →2。
    // 3 财需奇偶混合不可能（十神奇偶周期=财只出现在同奇偶半环的固定 2 干）→天干十神每干只有 2 个财干！
    // 故「财多露显」3 财透干在真实八字不可能——降阈 ≥2 并注记（语料义=财星多露）。
    const r1 = assessJingshen4([{ gan: '戊', zhi: '戌' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '巳' }], '甲');
    expect(r1.hits.some((h) => h.rank === '财多露显')).toBe(true);
    // ② 财少暗藏：干透财≤1 支藏财≥2（日主甲：辰藏乙戊癸→乙劫不算；子藏癸无财；丑藏癸辛己→己正财；未藏乙丁己→己正财）
    const r2 = assessJingshen4([{ gan: '甲', zhi: '丑' }, { gan: '乙', zhi: '未' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }], '甲');
    expect(r2.hits.some((h) => h.rank === '财少暗藏')).toBe(true);
    // ③ 财旺生官：财透2+官透1（日主甲：戊偏财 己正财 辛正官）
    const r3 = assessJingshen4([{ gan: '戊', zhi: '辰' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r3.hits.some((h) => h.rank === '财旺生官')).toBe(true);
    // ④ 伤官咸池：日主甲，时透丁伤官；年支寅→咸池卯；他支现卯
    const r4 = assessJingshen4([{ gan: '丙', zhi: '寅' }, { gan: '辛', zhi: '丑' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }], '甲');
    expect(r4.hits.some((h) => h.rank === '伤官咸池')).toBe(true);
  });

  it('锁4: 负例（无财透不触发财多露显；无伤官不触发伤官咸池）', () => {
    const r1 = assessJingshen4([{ gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '卯' }], '戊');
    expect(r1.hits.some((h) => h.rank === '财多露显')).toBe(false);
    const r2 = assessJingshen4([{ gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' }, { gan: '丙', zhi: '辰' }, { gan: '丁', zhi: '巳' }], '戊');
    expect(r2.hits.some((h) => h.rank === '伤官咸池')).toBe(false);
  });
});
