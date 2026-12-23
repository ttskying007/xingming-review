/**
 * B1909 锁：富贵高低五等第（喜忌总论「贵有等降明轻重，富有高低分厚薄」）
 * 语料：sanming_tonghui.txt flat 361733~362250（双句总纲+五条细目+富线五条）
 * 接线：bazi_comprehensive_report.ts huaqiNotes（B1905 禄用互替之后）
 */
import { describe, it, expect } from 'vitest';
import { assessDengDi } from '../../src/engine/bazi/bazi_dengdi_wuji.ts';
import { readFileSync } from 'fs';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1909 富贵高低五等第', () => {
  it('1.1 语料锚点：五条细目文本在库（贵线一/二/三+富线一/三）', () => {
    const s = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    const flat = s.replace(/\s+/g, '');
    expect(flat).toContain('贵有等降明轻重富有高低分厚薄');
    expect(flat).toContain('第一义也');
    expect(flat).toContain('用神至切至清无破无坏');
    expect(flat).toContain('本等财官有用运遇扶持不絶');
    expect(flat).toContain('大富不在财神之轻重');
    expect(flat).toContain('禄马扶身日主受气胞胎');
  });

  it('1.2 贵线第一义：三合成局 → 上等贵格', () => {
    // 申子辰三合水局 + 日主壬
    const r = assessDengDi(
      [
        { gan: '庚', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '辰' },
        { gan: '壬', zhi: '寅' },
      ],
      '壬',
    );
    const d1 = r.hits.find((h) => h.rank === '第一义');
    expect(d1).toBeDefined();
    expect(d1!.track).toBe('贵');
    expect(d1!.verdict).toContain('三合成局');
  });

  it('1.3 贵线第二义：用神正官一位至清无七杀混杂', () => {
    // 甲日主，辛正官一位明透，无庚七杀
    const r = assessDengDi(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
        { gan: '乙', zhi: '亥' },
      ],
      '甲',
    );
    const d2 = r.hits.find((h) => h.rank === '第二义');
    expect(d2).toBeDefined();
    expect(d2!.verdict).toContain('正官');
    expect(d2!.verdict).toContain('无七杀混杂');
  });

  it('1.4 第二义防误报：正官被七杀混杂 → 不判至清', () => {
    // 甲日主，辛官+庚杀同透
    const r = assessDengDi(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲',
    );
    const d2 = r.hits.filter((h) => h.rank === '第二义');
    expect(d2.length).toBe(0);
  });

  it('1.5 贵线第三义：财官同透+日主通根 → 中上', () => {
    // 甲日主：己正财+辛正官，亥卯未通根
    const r = assessDengDi(
      [
        { gan: '己', zhi: '丑' },
        { gan: '辛', zhi: '未' },
        { gan: '甲', zhi: '亥' },
        { gan: '辛', zhi: '卯' },
      ],
      '甲',
    );
    const d3 = r.hits.find((h) => h.rank === '第三义');
    expect(d3).toBeDefined();
    expect(d3!.verdict).toContain('本等财官有用');
  });

  it('1.6 富线一：财星旺+贵气欠清纯（煞混）→ 大富中贵', () => {
    // 甲日主：戊偏财+庚七杀，官不透
    const r = assessDengDi(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '巳' },
      ],
      '甲',
    );
    const f1 = r.hits.find((h) => h.rank === '富一');
    expect(f1).toBeDefined();
    expect(f1!.verdict).toContain('大富');
    expect(f1!.verdict).toContain('欠清纯');
  });

  it('1.7 富线三：禄马扶身+通根仅一处 → 中富', () => {
    // 甲日主禄在寅：时支寅=日禄+通根一处；戊财透
    const r = assessDengDi(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '申' },
        { gan: '戊', zhi: '寅' },
      ],
      '甲',
    );
    const f3 = r.hits.find((h) => h.rank === '富三');
    expect(f3).toBeDefined();
    expect(f3!.verdict).toContain('日禄寅在柱');
    expect(f3!.verdict).toContain('聚象之气不广');
  });

  it('1.8 无命中：闲神散漫无财官贵气 → hits 空', () => {
    // 乙日主，柱无官杀财，且无三合成局（巳酉丑缺一）
    const r = assessDengDi(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '乙', zhi: '巳' },
        { gan: '乙', zhi: '酉' },
        { gan: '丁', zhi: '亥' },
      ],
      '乙',
    );
    // 巳+酉 有丑未则成局——此处无 → 第一义不判；
    // 乙木通根亥卯 → 第三义需财官透——无 → 不判
    expect(r.hits.length).toBe(0);
    expect(r.summary).toBeNull();
  });

  it('1.9 接线：comprehensive_report 引 assessDengDi 并推 huaqiNotes', () => {
    expect(report).toContain("from './bazi_dengdi_wuji.ts'");
    expect(report).toContain('assessDengDi(shidiPillars');
    expect(report).toContain('五等第');
  });

  it('1.10 引擎红线：quote 全部为语料原文短语（非虚构）', () => {
    const r1 = assessDengDi(
      [
        { gan: '庚', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '辰' },
        { gan: '壬', zhi: '寅' },
      ],
      '壬',
    );
    for (const h of r1.hits) {
      expect(h.quote).toBe('贵有等降明轻重，富有高低分厚薄');
    }
  });
});
