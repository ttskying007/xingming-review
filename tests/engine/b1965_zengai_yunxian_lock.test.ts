/**
 * B1965 锁：憎爱赋·运限篇第 5 批——4 判据实装（flat @400918 段）
 * 语证：「少贵老贱初屯后亨葢由大运之衰旺…格局纯而反杂惆怅残春运行老而得时优游晚景…
 * 茂盛之标虽经霜而不败时日更亏年月定无下稍生时旺气朝元必有晚福」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZengAiYunxian } from '../../src/engine/bazi/bazi_zengai_yunxian.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1965 憎爱赋运限篇锁', () => {
  it('0.1 语证：运限篇引语逐字在语料', () => {
    expect(corpus).toContain('格局纯而反杂惆怅残春运行老而得时优游晚景');
    expect(corpus).toContain('时日更亏年月定无下稍生时旺气朝元必有晚福');
  });

  it('0.2 台账 B1965 条目已登记', () => {
    expect(ledger).toContain('B1965（五百二十');
  });

  it('1.1 格局纯而反杂：甲日官透+伤透（辛卯 丁卯 甲戌 丁卯）', () => {
    const r = assessZengAiYunxian(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '格局纯而反杂')).toBeDefined();
  });

  it('1.2 经霜不败：甲日亥月身旺+官微（癸丑 乙亥 甲寅 辛未）', () => {
    const r = assessZengAiYunxian(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '乙', zhi: '亥' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '亥',
    );
    expect(r.hits.find((h) => h.rank === '经霜不败')).toBeDefined();
  });

  it('1.3 时日更亏：日午时酉皆不帮（庚午 壬申 甲午 癸酉）', () => {
    const r = assessZengAiYunxian(
      [
        { gan: '庚', zhi: '午' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '午' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '申',
    );
    expect(r.hits.find((h) => h.rank === '时日更亏')).toBeDefined();
  });

  it('1.4 生时旺气：时支寅帮+时干癸印（己巳 庚午 甲子 癸寅）', () => {
    const r = assessZengAiYunxian(
      [
        { gan: '己', zhi: '巳' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '子' },
        { gan: '癸', zhi: '寅' },
      ],
      '甲', '午',
    );
    expect(r.hits.find((h) => h.rank === '生时旺气')).toBeDefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessZengAiYunxian(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '乙', zhi: '亥' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '亥',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessZengAiYunxian');
    expect(reportSrc).toContain('【三命通会·憎爱赋·运限篇·');
  });
});
