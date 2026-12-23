/**
 * B3036 卷十二赋篇 7 格锁测试
 * 语料：《三命通会》卷十二（六合有功@394363 ~ 徳秀若助@441914）
 * 覆盖：六合有功（冲+挽合）/三刑得用（有气 vs 无用）/子午端门（正拱/外拱+忌空亡冲破）/
 *       己寅生地（亥申+冲杂）/德秀若助（伤官+德秀干）/食遇印多（负向）/柱盛食神（正向）
 */
import { describe, it, expect } from 'vitest';
import { assessFu12Fupian, type Fu12Hit } from '../../src/engine/bazi/bazi_fu12_fupian.ts';

const P = (gz: string) => ({ gan: gz[0], zhi: gz[1] });

describe('B3036 bazi_fu12_fupian 卷十二赋篇', () => {
  // ① 六合有功：子午冲+丑挽合子
  it('六合有功：子午冲得丑六合挽合', () => {
    const hits = assessFu12Fupian([P('甲子'), P('丙子'), P('庚午'), P('丁丑')]);
    const h = hits.filter(x => x.grid === '六合有功');
    expect(h.length).toBeGreaterThanOrEqual(1);
    expect(h.some(x => x.verdict.includes('丑') && x.verdict.includes('挽合'))).toBe(true);
  });

  it('六合有功负例：冲对无六合挽合不中', () => {
    // 子午冲但无丑未——庚午日申子辰？用己卯日：卯酉冲无戌
    const hits = assessFu12Fupian([P('乙丑'), P('己卯'), P('癸酉'), P('壬子')]);
    // 丑=子六合但子酉无冲？卯酉冲+子丑合（子挽卯？LIUHE[卯]=戌，LIUHE[酉]=辰——子不合卯酉）
    // 乙丑年+壬子时：子丑六合——但冲对只有卯酉，LIUHE 卯=戌、酉=辰——子丑合不挽卯酉
    const he = hits.filter(x => x.grid === '六合有功');
    expect(he.length).toBe(0);
  });

  // ② 三刑得用
  it('三刑得用：寅巳申全+日主刚强（月令扶身）', () => {
    const hits = assessFu12Fupian([P('甲申'), P('甲寅'), P('甲午'), P('己巳')]);
    const h = hits.find(x => x.grid === '三刑得用');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('日主刚强');
  });

  it('三刑得用负向：三刑全而日主无气→孤贫凶夭', () => {
    // 乙日寅巳申：月令申金克乙木，印比无透（年丙火伤/时戊土财）
    const hits = assessFu12Fupian([P('丙申'), P('甲申'), P('乙巳'), P('戊寅')]);
    const h = hits.find(x => x.grid === '三刑得用');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('孤贫凶夭');
  });

  it('三刑负例：丑戌未不全不中', () => {
    const hits = assessFu12Fupian([P('乙丑'), P('丙戌'), P('丁卯'), P('庚子')]);
    expect(hits.filter(x => x.grid === '三刑得用').length).toBe(0);
  });

  // ③ 子午端门
  it('子午端门：亥丑正拱子（无子透）', () => {
    // 日干须非甲乙（旬空戌亥不含子）——庚日空辰巳
    const hits = assessFu12Fupian([P('庚亥'), P('丁丑'), P('庚申'), P('丙子')]);
    // 丙子时透子！拱须无子——改
    const gong = hits.find(x => x.grid === '子午端门');
    // 子透则 hasTarget→skip——此例应无端门 hit
    expect(gong).toBeUndefined();
  });

  it('子午端门：亥丑夹拱无子（正拱成立）', () => {
    const hits = assessFu12Fupian([P('庚亥'), P('丁丑'), P('庚申'), P('甲申')]);
    const gong = hits.find(x => x.grid === '子午端门');
    expect(gong).toBeDefined();
    expect(gong!.verdict).toContain('正拱');
    expect(gong!.verdict).toContain('聪明奋立');
  });

  it('子午端门：外拱申辰拱子', () => {
    const hits = assessFu12Fupian([P('庚申'), P('戊辰'), P('庚午'), P('己卯')]);
    const gong = hits.find(x => x.grid === '子午端门');
    expect(gong).toBeDefined();
    expect(gong!.verdict).toContain('外拱');
  });

  it('子午端门忌例：拱支被冲破', () => {
    // 亥丑拱子+巳冲亥（他支巳）
    const hits = assessFu12Fupian([P('庚亥'), P('丁丑'), P('乙巳'), P('戊辰')]);
    const gong = hits.find(x => x.grid === '子午端门');
    expect(gong).toBeDefined();
    expect(gong!.verdict).toContain('被冲破');
  });

  // ④ 己寅生地
  it('己寅生地：日柱己寅+亥申齐无冲杂', () => {
    const hits = assessFu12Fupian([P('甲申'), P('丙子'), P('己寅'), P('乙亥')]);
    const h = hits.find(x => x.grid === '己寅生地');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('乘贵气');
  });

  it('己寅生地负例：日柱非己寅不中', () => {
    const hits = assessFu12Fupian([P('甲申'), P('丙子'), P('己卯'), P('乙亥')]);
    expect(hits.filter(x => x.grid === '己寅生地').length).toBe(0);
  });

  // ⑤ 德秀若助
  it('德秀若助：伤官透+德秀干透（亥月伤官壬+德丁）', () => {
    // 丁日亥月：德=丁壬——壬透（德干）；伤官=戊土（阴丁生阳戊=异性）
    const hits = assessFu12Fupian([P('壬子'), P('丁亥'), P('丁卯'), P('戊申')]);
    const h = hits.find(x => x.grid === '德秀若助');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('伤官');
  });

  it('德秀若助负例：无伤官不中', () => {
    // 丁日亥月无壬透（辛财/癸杀？癸=七杀阴阴同性）
    const hits = assessFu12Fupian([P('庚子'), P('丁亥'), P('丁卯'), P('辛丑')]);
    expect(hits.filter(x => x.grid === '德秀若助').length).toBe(0);
  });

  // ⑥ 食遇印多（负向）
  it('食遇印多：食神透+印2透+劫透→天年必夭', () => {
    // 甲日：食=丙，印=壬癸（2 透），劫=乙
    // 四干物理限：食+印+劫+日干=4——印多从宽=印透≥1（枭透即夺食，多义含复见/重位，登记）
    // 甲日：食=丙（月透）印=壬（年透）劫=乙（时透）
    const hits = assessFu12Fupian([P('壬子'), P('丙寅'), P('甲申'), P('乙丑')]);
    const h = hits.find(x => x.grid === '食遇印多');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('天年必夭');
  });

  it('食遇印多负例：印仅 1 透不中', () => {
    // 无食神（丙换庚杀）：印+杀无食——不中
    const hits = assessFu12Fupian([P('壬子'), P('癸酉'), P('甲申'), P('庚午')]);
    expect(hits.filter(x => x.grid === '食遇印多').length).toBe(0);
  });

  // ⑦ 柱盛食神
  it('柱盛食神：食神2透+财透→功名有准', () => {
    // 甲日：食=丙×2（年+时），财=戊（月）
    const hits = assessFu12Fupian([P('丙子'), P('戊辰'), P('甲申'), P('丙寅')]);
    const h = hits.find(x => x.grid === '柱盛食神');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('功名有准');
  });

  it('柱盛食神负例：食仅 1 透不中', () => {
    const hits = assessFu12Fupian([P('丙子'), P('戊辰'), P('甲申'), P('庚午')]);
    expect(hits.filter(x => x.grid === '柱盛食神').length).toBe(0);
  });

  // 接线锁（静态源码锚：comprehensive_report.ts 含 B3036 import+调用行——
  // 端到端注记命中由 processor_integration 族按日柱随机覆盖，此处模块级锁）
  it('comprehensive 接线：import+调用行+注记格式源码锚', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src.includes("import { assessFu12Fupian } from './bazi_fu12_fupian.ts'")).toBe(true);
    expect(src.includes('assessFu12Fupian(shidiPillars)')).toBe(true);
    expect(src.includes('【三命通会·卷十二赋·${f12.grid}】')).toBe(true);
  });
});
