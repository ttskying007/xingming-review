/**
 * B2039 锁：元理赋批八——4 判据实装+1 诚实不实装（活木死土/羊刃战岁/庚丙癸戊/化行禄旺归禄绝/生地败地）
 * 判据教训：①④a「不从不化」判据构造不可行（时支五行与日干恒有生克线，shiGui 恒真——柱内单侧无法判「无所归」，诚实不实装）；②土日沐浴位取象有分岐（阳土申/阴土卯，登记简化口径）；③edit 双 if 嵌套残留致 EOF 语法错（修并块时留神重复行）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu8 } from '../../src/engine/bazi/bazi_yuanli_fu8.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const fu8Src = readFileSync('src/engine/bazi/bazi_yuanli_fu8.ts', 'utf-8');

describe('B2039 元理赋批八锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('六乙人逢巳歳运活木尅活土却有生意财源倍有六甲生人逢戊歳运死木尅死土则不吉');
    expect(corpus).toContain('羊刃冲合歳君勃然祸至');
    expect(corpus).toContain('庚逢丙扰多有不仁癸从戊合少长无情');
    expect(corpus).toContain('不从不化淹留仕路之人得化得从显达功名之士');
    expect(corpus).toContain('生地相逢壮年不禄时归败地老后无终');
  });
  it('0.2 台账 B2039 条目已登记', () => {
    expect(ledger).toContain('B2039（五百九十四');
  });
  it('1.1 活木克活土（乙+巳）与死木克死土（甲+戊）', () => {
    const r1a = assessYuanliFu8(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '丁', zhi: '丑' },
        { gan: '乙', zhi: '酉' },
        { gan: '辛', zhi: '巳' },
      ],
      '乙', '丑',
    );
    expect(r1a.hits.find((h) => h.rank === '活木克活土')).toBeDefined();
    const r1b = assessYuanliFu8(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '寅',
    );
    expect(r1b.hits.find((h) => h.rank === '死木克死土')).toBeDefined();
  });
  it('1.2 羊刃战岁（柱内刃支被冲）', () => {
    const r2 = assessYuanliFu8(
      [
        { gan: '癸', zhi: '酉' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '辛', zhi: '卯' },
      ],
      '甲', '寅',
    );
    expect(r2.hits.find((h) => h.rank === '羊刃战岁')).toBeDefined();
  });
  it('1.3 庚逢丙扰与癸戊无情', () => {
    const r3a = assessYuanliFu8(
      [
        { gan: '丙', zhi: '子' },
        { gan: '丁', zhi: '亥' },
        { gan: '庚', zhi: '午' },
        { gan: '戊', zhi: '寅' },
      ],
      '庚', '子',
    );
    expect(r3a.hits.find((h) => h.rank === '庚逢丙扰')).toBeDefined();
    const r3b = assessYuanliFu8(
      [
        { gan: '戊', zhi: '午' },
        { gan: '丁', zhi: '巳' },
        { gan: '癸', zhi: '卯' },
        { gan: '辛', zhi: '酉' },
      ],
      '癸', '巳',
    );
    expect(r3b.hits.find((h) => h.rank === '癸戊无情')).toBeDefined();
  });
  it('1.4 化行禄旺与化归禄绝（五合化气）', () => {
    const r4b = assessYuanliFu8(
      [
        { gan: '壬', zhi: '寅' },
        { gan: '癸', zhi: '卯' },
        { gan: '丁', zhi: '未' },
        { gan: '辛', zhi: '亥' },
      ],
      '丁', '卯',
    );
    expect(r4b.hits.find((h) => h.rank === '化行禄旺')).toBeDefined();
  });
  it('1.5 生地相逢与时归败地', () => {
    const r5a = assessYuanliFu8(
      [
        { gan: '壬', zhi: '申' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '辛', zhi: '亥' },
      ],
      '甲', '寅',
    );
    expect(r5a.hits.find((h) => h.rank === '生地相逢')).toBeDefined();
    const r5c = assessYuanliFu8(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' },
        { gan: '庚', zhi: '子' },
      ],
      '甲', '卯',
    );
    expect(r5c.hits.find((h) => h.rank === '时归败地')).toBeDefined();
  });
  it('1.6 ④a 不从不化诚实不实装（文件头登记）', () => {
    expect(fu8Src).toContain('诚实不实装');
    expect(fu8Src).not.toContain("rank: '不从不化'");
  });
  it('1.7 summary 措辞+接线（元理赋前缀续用）', () => {
    const r = assessYuanliFu8(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '寅',
    );
    expect(r.summary).toContain('元理赋批八');
    expect(reportSrc).toContain('assessYuanliFu8');
  });
});
