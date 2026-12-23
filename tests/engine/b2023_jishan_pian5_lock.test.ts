/**
 * B2023 锁：继善篇批五——5 判据实装（水火交争/木漂/金埋/五行中和/煞刃单显双显）
 * 判据教训：①水火交争=水日火透或火日水透+子午/巳亥冲对；②木漂/金埋=日干五行对应行支干合计≥3；③五行中和=四柱五行齐备（allWu.size≥5）；④煞刃三态=煞透无刃（不威）/刃现无煞（不显）/双显（威镇乾坤）；⑤**本轮修复：hasSha 曾误用五行 dw 比较天干字面量永假——必须用 dayGan**。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJishanPian5 } from '../../src/engine/bazi/bazi_jishan_pian5.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const engineSrc = readFileSync('src/engine/bazi/bazi_jishan_pian5.ts', 'utf-8');

describe('B2023 继善篇批五锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('水火递互相伤是非日有');
    expect(corpus).toContain('木从水养水盛而木则漂流');
    expect(corpus).toContain('金頼土生土厚而金遭埋没');
    expect(corpus).toContain('是以五行不可偏枯务禀中和之气');
    expect(corpus).toContain('煞无刃不威刃无煞不显');
  });
  it('0.2 台账 B2023 条目已登记', () => {
    expect(ledger).toContain('B2023（五百七十八');
  });
  it('1.1 水火交争：壬日丙透+子午冲→触发', () => {
    const r1 = assessJishanPian5(
      [
        { gan: '丙', zhi: '午' },
        { gan: '甲', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '庚', zhi: '亥' },
      ],
      '壬', '午',
    );
    expect(r1.hits.find((h) => h.rank === '水火交争')).toBeDefined();
  });
  it('1.2 木漂：甲日水≥3→触发', () => {
    const r2 = assessJishanPian5(
      [
        { gan: '壬', zhi: '子' },
        { gan: '癸', zhi: '亥' },
        { gan: '甲', zhi: '子' },
        { gan: '壬', zhi: '申' },
      ],
      '甲', '子',
    );
    expect(r2.hits.find((h) => h.rank === '木漂')).toBeDefined();
  });
  it('1.3 金埋：庚日土≥3→触发', () => {
    const r3 = assessJishanPian5(
      [
        { gan: '戊', zhi: '戌' },
        { gan: '己', zhi: '未' },
        { gan: '庚', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
      ],
      '庚', '戌',
    );
    expect(r3.hits.find((h) => h.rank === '金埋')).toBeDefined();
  });
  it('1.4 五行中和：四柱五行齐备→触发', () => {
    const r4 = assessJishanPian5(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '辰' },
      ],
      '庚', '子',
    );
    expect(r4.hits.find((h) => h.rank === '五行中和')).toBeDefined();
  });
  it('1.5 煞刃三态：双显/煞无刃/刃无煞 各层触发', () => {
    const r5 = assessJishanPian5(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '午',
    );
    expect(r5.hits.find((h) => h.rank === '煞刃双显')).toBeDefined();
    const r5b = assessJishanPian5(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '午',
    );
    expect(r5b.hits.find((h) => h.rank === '煞无刃不威')).toBeDefined();
    const r5c = assessJishanPian5(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '卯',
    );
    expect(r5c.hits.find((h) => h.rank === '刃无煞不显')).toBeDefined();
  });
  it('1.6 hasSha 用 dayGan 判定（本轮 bug 修复回归锁）', () => {
    expect(engineSrc).toContain("dayGan === '甲' && (ganSet.has('庚'))");
    expect(engineSrc).not.toContain("dw === '甲' && (ganSet.has('庚'))");
  });
  it('1.7 summary 措辞+接线', () => {
    const r = assessJishanPian5(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '辰' },
      ],
      '庚', '子',
    );
    expect(r.summary).toContain('继善篇批五');
    expect(reportSrc).toContain('assessJishanPian5');
    expect(reportSrc).toContain('【三命通会·继善篇·');
  });
});
