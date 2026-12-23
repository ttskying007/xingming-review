/**
 * B3043 巫咸撮要第二切片锁（L369425-369515 细法段：官煞同来/偏正相防/暗中藏煞/
 * 空中祸害/羊刃防合/劫财贫窘——同 assessWuXianCuoyao 追加 4 判）
 * ① 逐判触发：扶官扶煞（官煞干同见）/合正合偏（日干五合财+正偏财并见）/
 *    空中祸害（旬空藏煞+明处无财→全句 vs 有财→藏煞见财半句）/羊刃防合（刃支六合）+
 *    劫财贫窘（劫财×财星并见）；
 * ② verbatim 语证锚对原文（官煞同来要知扶官扶煞/偏正相防须知合正合偏/暗中藏煞须明月下
 *    用神见处无财必受空中祸害/羊刃更兼防合千里徒流/用财若遇劫夺一生贫窘）；
 * ③ 「防」=「刑」形讹考证注记（羊刃更兼防合——六合引动刃）；
 * ④ 诚实登记面：C 段用神败衰句群 L369515-369610 语证（另批）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessWuXianCuoyao } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';

const ROOT = resolve(__dirname, '../..');
const TONGHUI = readFileSync(resolve(ROOT, 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
const MODULE = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_wuxian_cuoyao.ts'), 'utf-8');

const P = (gan: string, zhi: string) => ({ gan, zhi });

describe('b3043 巫咸撮要第二切片', () => {
  it('①扶官扶煞：庚日官=火（丁异性？丁为阴=煞——须官煞同性异干并见）', () => {
    // 庚日：克我=火。丙=阳火=煞（同性）、丁=阴火=官（异性）。柱内丙丁并见→官煞同来
    const r = assessWuXianCuoyao([P('丙', '子'), P('丁', '丑'), P('庚', '申'), P('壬', '午')], '庚');
    const hit = r.find((h) => h.grid === '扶官扶煞');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('扶官扶煞');
    expect(hit!.quote).toBe('官煞同来要知扶官扶煞');
  });

  it('②合正合偏：甲日合己（财），柱内己（正财）+戊（偏财）并见且日干邻合', () => {
    // 甲日五合=己（我克土之阴干=正财）。月干己（合）、年干戊（偏财）→正偏并见
    const r = assessWuXianCuoyao([P('戊', '辰'), P('己', '巳'), P('甲', '戌'), P('庚', '午')], '甲');
    const hit = r.find((h) => h.grid === '合正合偏');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('偏正相防');
    // 日干不合财的正偏并见不触发
    const no = assessWuXianCuoyao([P('戊', '辰'), P('丙', '巳'), P('甲', '戌'), P('庚', '午')], '甲');
    expect(no.find((h) => h.grid === '合正合偏')).toBeUndefined();
  });

  it('③空中祸害：日柱甲戌旬空申酉，年支申藏庚=煞且四柱干无财（甲财=土：戊己不透）→全句', () => {
    const r = assessWuXianCuoyao([P('壬', '申'), P('乙', '亥'), P('甲', '戌'), P('丙', '子')], '甲');
    const hit = r.find((h) => h.grid === '空中祸害');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('见处无财必受空中祸害');
    expect(hit!.quote).toContain('暗中藏煞须明月下用神');
    // 半句：旬空藏煞但有财透（己=正财透年干）
    const half = assessWuXianCuoyao([P('己', '丑'), P('乙', '亥'), P('甲', '戌'), P('壬', '申')], '甲');
    const halfHit = half.find((h) => h.grid === '藏煞见财');
    expect(halfHit).toBeTruthy();
    expect(halfHit!.verdict).toContain('见处有财引化');
  });

  it('④羊刃防合：甲日刃=卯，卯戌六合——月支戌合刃支卯', () => {
    // 甲日羊刃=卯（禄前）；月支戌与卯六合→羊刃防合（六合引动刃煞）
    const r = assessWuXianCuoyao([P('庚', '戌'), P('丙', '戌'), P('甲', '申'), P('丁', '卯')], '甲');
    const ren = r.find((h) => h.grid === '羊刃防合');
    expect(ren).toBeTruthy();
    expect(ren!.verdict).toContain('羊刃更兼防合');
    expect(ren!.verdict).toContain('「防」=「刑」形讹');
  });

  it('⑤劫财贫窘：劫财透年干+财星并见（甲财=土，戊透时干）', () => {
    const r = assessWuXianCuoyao([P('乙', '丑'), P('丁', '卯'), P('甲', '申'), P('戊', '辰')], '甲');
    const hit = r.find((h) => h.grid === '劫财贫窘');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('一生贫窘');
  });

  it('⑥verbatim 语证锚+「防」形讹注记+C 段诚实登记', () => {
    expect(TONGHUI.includes('官煞同来要知扶官扶煞偏正相防须知合正合偏')).toBe(true);
    expect(TONGHUI.includes('暗中藏煞须明月下用神见处无财必受空中祸害')).toBe(true);
    expect(TONGHUI.includes('羊刃更兼防合千里徒流用财若遇刼夺一生贫窘')).toBe(true);
    // 模块注记
    expect(MODULE).toContain('「防」=「刑」形讹');
    expect(MODULE).toContain('用神败衰×禄马权重组');
    expect(MODULE).toContain('B3044');
  });
});
