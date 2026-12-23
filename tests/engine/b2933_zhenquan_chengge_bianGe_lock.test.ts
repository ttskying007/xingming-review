/**
 * B2933 锁：子平真诠·论行运成格变格（二十六章，语证 L203-207）
 *
 * 原文语证（docs/gj/txt/ziping_zhenquan.txt 1-indexed）：
 * - L203 总纲：命之格局成于八字，配运有成格变格之要权，较之喜忌祸福尤重
 * - L204 成格：本命用神成而未全从而就之——丁生辰月透壬官运逢申子会之 / 乙生辰月申子会印局运逢壬癸透之
 * - L205 变格：运逢戌透出辰中伤官 / 运逢戊透出戌中七煞 / 运逢卯未会亥化建禄为伤
 * - L206 逢成格不喜：壬生午月运透己官本命有甲乙
 * - L207 逢变格不忌：丁生辰月透壬官逢戊命有甲 / 壬生亥月透己用官运逢卯未命有庚辛
 *
 * 实装：assessZhenquanChengGeBianGe(pillars, dayunGanZhi)（bazi_zhenquan_jixiong_chunza.ts 尾部）
 *   成格域 C1 会局就之 / C2 透清就之 / C2' 会局透清；变格域 B1 冲动月令 / B2 透出余气（变质关系守卫）/
 *   B3 会局变质（benMingIn===1 引动）；豁免域 E1 成格不喜 / E2 变格不忌。
 * 接线：bazi_comprehensive_report.ts generateDayunPhases 内逐大运注记（成格→highlights / 变格→challenges / 豁免→【真诠豁免】）。
 *
 * 域间守卫（探针 10 例迭代裁决）：
 * - 禄劫格（yongGod=比肩/劫财）不判 C1/C2'（禄劫取运域 B2903/B2916 已承载）
 * - 会成比劫局（局五行=日主五行）不判 B3 变质（建禄化伤义=会出异类局）
 * - B2 变质关系守卫：余气十神须克泄坏用（伤食克官杀/财坏印/枭夺食/比劫分财）才论变
 * - 本命已半会（benMingIn>=2）走 C2' 成格路径，B3 仅 benMingIn===1（运支引入第二字成新局=变质引动）
 * - 三合会局计数一律排除运支自身（运来会非本命已有）
 *
 * 诚实登记：
 * ①「从而就之」强弱量判（会局成局度/透清纯度）defer；
 * ②透干十神与月令藏干十神同组通根（第三路）为近似——真诠取格「本气/透干/会支」三路中会支一路未单列；
 * ③L206/207 原例（壬生午月/丁生辰月/壬生亥月）以干头食伤/印制关系近似承载，原例全盘重演的深度绑定 defer。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanChengGeBianGe } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';

const P = (gan: string, zhi: string) => ({ gan, zhi });
const ROOT = resolve(__dirname, '../..');

describe('B2933 真诠·行运成格变格 L203-207', () => {
  it('1.1 C1 成格·会局就之：丁生辰月透壬官（官透通根辰中癸气）运戊申会申子辰官局（原文例1）', () => {
    const t1 = [P('壬', '子'), P('甲', '辰'), P('丁', '卯'), P('壬', '寅')];
    const r = assessZhenquanChengGeBianGe(t1, '戊申');
    expect(r.map(n => n.verse)).toContain('运逢成格·会局就之');
    const note = r.find(n => n.verse === '运逢成格·会局就之')!;
    expect(note.verdict).toContain('成而未全');
    expect(note.verdict).toContain('会水局');
    expect(note.quote).toContain('何为成格');
  });

  it("1.2 C2' 成格·会局透清：乙生辰月本命申子会印局运壬透之（原文例2）", () => {
    const t2 = [P('壬', '申'), P('甲', '辰'), P('乙', '亥'), P('丙', '子')];
    const r = assessZhenquanChengGeBianGe(t2, '壬寅');
    expect(r.map(n => n.verse)).toContain('运逢成格·会局透清');
    const note = r.find(n => n.verse === '运逢成格·会局透清')!;
    expect(note.verdict).toContain('已会水局');
    expect(note.quote).toContain('本命用神，成而未全');
  });

  it('1.3 C2 成格·透清就之：甲生酉月正官藏辛不透运辛透清（L208-212 支中喜忌逢运透清义）', () => {
    const t3 = [P('甲', '戌'), P('癸', '酉'), P('甲', '子'), P('丙', '寅')];
    const r = assessZhenquanChengGeBianGe(t3, '辛未');
    expect(r.map(n => n.verse)).toContain('运逢成格·透清就之');
    const note = r.find(n => n.verse === '运逢成格·透清就之')!;
    expect(note.quote).toContain('运逢透清');
  });

  it('1.4 B1 变格·冲动月令：丁生辰月透壬官运甲戌冲辰（原文例「运逢戌透出辰中伤官」构型）', () => {
    const t4 = [P('壬', '寅'), P('甲', '辰'), P('丁', '卯'), P('庚', '戌')];
    const r = assessZhenquanChengGeBianGe(t4, '甲戌');
    expect(r.map(n => n.verse)).toContain('运逢变格·冲动月令');
    const note = r.find(n => n.verse === '运逢变格·冲动月令')!;
    expect(note.verdict).toContain('冲动月令');
    expect(note.quote).toContain('透出辰中伤官');
  });

  it('1.5 B3 变格·会局变质：壬生亥月透己官运丁未会亥卯未食伤局化建禄为伤（原文例3）', () => {
    const t5 = [P('己', '未'), P('辛', '亥'), P('壬', '子'), P('庚', '子')];
    const r = assessZhenquanChengGeBianGe(t5, '丁未');
    expect(r.map(n => n.verse)).toContain('运逢变格·会局变质');
    const note = r.find(n => n.verse === '运逢变格·会局变质')!;
    expect(note.quote).toContain('又化建禄为伤');
  });

  it('1.6 E1 成格而不喜：壬生午月有甲食神运透己官被制（原文 L206 例构型）', () => {
    const t6 = [P('甲', '辰'), P('庚', '午'), P('壬', '子'), P('甲', '辰')];
    const r = assessZhenquanChengGeBianGe(t6, '己卯');
    expect(r.map(n => n.verse)).toContain('成格而不喜');
    const note = r.find(n => n.verse === '成格而不喜')!;
    expect(note.verdict).toContain('虽成格而不喜');
    expect(note.quote).toContain('壬生午月，运透己官，而本命有甲乙');
  });

  it('1.7 E2 变格而不忌：丁生辰月命有甲印运透戊伤官被制（原文 L207 例构型）', () => {
    const t7 = [P('甲', '辰'), P('壬', '辰'), P('丁', '卯'), P('戊', '申')];
    const r = assessZhenquanChengGeBianGe(t7, '戊申');
    expect(r.map(n => n.verse)).toContain('变格而不忌');
    const note = r.find(n => n.verse === '变格而不忌')!;
    expect(note.quote).toContain('逢戊而命有甲');
  });

  it('1.8 否定例：禄劫格不判成格会局（T10 壬日亥月建禄运戊申申子辰比劫局）/ 纯生克盘不误报（T9）', () => {
    const t10 = [P('辛', '丑'), P('己', '亥'), P('壬', '子'), P('壬', '寅')];
    expect(assessZhenquanChengGeBianGe(t10, '戊申')).toHaveLength(0);
    const t9 = [P('辛', '卯'), P('庚', '午'), P('甲', '戌'), P('戊', '辰')];
    expect(assessZhenquanChengGeBianGe(t9, '辛亥')).toHaveLength(0);
  });

  it('1.9 会局计数排除运支自身+本命半会走透清路径（T8 甲生寅月寅午会火透丙=成格非变质）', () => {
    const t8 = [P('庚', '子'), P('戊', '寅'), P('甲', '午'), P('辛', '未')];
    const r = assessZhenquanChengGeBianGe(t8, '丙戌');
    expect(r.map(n => n.verse)).toContain('运逢成格·会局透清');
    expect(r.map(n => n.verse)).not.toContain('运逢变格·会局变质');
  });

  it('2.1 接线锁：generateDayunPhases 内 B2933 注记块（成格→highlights/变格→challenges）', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessZhenquanChengGeBianGe');
    expect(src).toContain('真诠成格变格·');
    expect(src).toContain('【真诠豁免】');
  });

  it('2.2 语证锁：语料 L203-207 原文六句在位（防语料漂移）', () => {
    const txt = readFileSync(resolve(ROOT, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8');
    const lines = txt.split('\n');
    expect(lines[202]).toContain('命之格局，成于八字');
    expect(lines[203]).toContain('何为成格');
    expect(lines[204]).toContain('何为变格');
    expect(lines[205]).toContain('逢成格而不喜');
    expect(lines[206]).toContain('逢变格而不忌');
  });
});
