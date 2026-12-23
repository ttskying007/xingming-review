/** B2451 锁：《紫微斗数全书》第610篇 百字千金诀 韵文注记级实装 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessBaiziQianjin } from '../../src/engine/ziwei/ziwei_baizi_qianjin';
import type { ZiweiChart, ZiweiPalace } from '../../src/engine/ziwei/ziwei_engine';
import { SANFANG } from '../../src/engine/ziwei/ziwei_palace_config';

const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
function mk(main: string[], aux: string[] = [], sha: string[] = [], misc: string[] = [], sihua: string[] = [], brightness = '庙', sf: Record<number, string[]> = {}): ZiweiChart {
  return {
    mingGong: 0, shenGong: 0, wuxingJu: 2, nayin: '海中金', mingGanzhi: '甲子',
    palaces: ZHI.map((d, i): ZiweiPalace => ({ index: i, name: '', dizhi: d, mainStars: i === 0 ? main : (sf[i] ?? []), auxStars: i === 0 ? aux : [], shaStars: i === 0 ? sha : [], miscStars: i === 0 ? misc : [], sihua: i === 0 ? sihua : [], brightness })),
    sihua: { lu: '破军', quan: '巨门', ke: '太阴', ji: '贪狼' }, daxian: [], score: 0,
  } as unknown as ZiweiChart;
}

const CORPUS = readFileSync('docs/gj/txt/ziwei_doushu_quanshu.txt', 'utf-8');
const ENGINE = readFileSync('src/engine/ziwei/ziwei_baizi_qianjin.ts', 'utf-8');
const RUNNER = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');

describe('B2451 百字千金诀', () => {
  it('语料引语唯一性（12/12）+ @106820 锚点证据', () => {
    const qs = ['枢库坐命遇吉', '机月同梁福寿', '杀遇终须进退', '武破吉化峥嵘', '贪贞主垣性劣', '昌曲入庙科名', '禄存到处皆灵', '最怕羊火陀铃', '巨化吉宿富贵', '魁钺扶拱发达', '局中最嫌空劫', '千金断诀，莫泄愚人'];
    for (const q of qs) expect(CORPUS.split(q).length - 1).toBe(1);
    expect(CORPUS).toContain('第610篇 百字千金诀');
  });

  it('判定口径 9 夹具（1/2/4/5/6/7+8/9/11 + 空宫负例）', () => {
    expect(assessBaiziQianjin(mk(['紫微'], ['左辅'])).map((n) => n.ordinal)).toEqual([1]);
    expect(assessBaiziQianjin(mk([], [], [], [], [], '庙', { 4: ['天机', '太阴'], 8: ['天同', '天梁'] })).map((n) => n.ordinal)).toEqual([2]);
    expect(assessBaiziQianjin(mk(['七杀'])).map((n) => n.ordinal)).toEqual([4]);
    expect(assessBaiziQianjin(mk(['武曲', '破军'], [], [], [], ['化禄'])).map((n) => n.ordinal)).toEqual([5]);
    expect(assessBaiziQianjin(mk(['贪狼'])).map((n) => n.ordinal)).toEqual([6]);
    expect(assessBaiziQianjin(mk(['文昌'], ['禄存'], ['擎羊'])).map((n) => n.ordinal)).toEqual([7, 8]);
    expect(assessBaiziQianjin(mk(['巨门'], [], [], [], ['化权'])).map((n) => n.ordinal)).toEqual([9]);
    expect(assessBaiziQianjin(mk([], [], [], ['地劫'])).map((n) => n.ordinal)).toEqual([11]);
    expect(assessBaiziQianjin(mk([]))).toEqual([]);
  });

  it('禄存怕煞分支：禄存+羊火陀铃 → 「最怕羊火陀铃」非「禄存到处皆灵」', () => {
    const n = assessBaiziQianjin(mk([], ['禄存'], ['擎羊', '陀罗']));
    expect(n.map((x) => x.ordinal)).toEqual([8]);
    expect(n[0].quote).toBe('最怕羊火陀铃');
  });

  it('runner 接线 + 诚实不装登记（原文自注「作为参考」不评分）', () => {
    expect(RUNNER).toContain("assessBaiziQianjin");
    expect(RUNNER).toContain("ziweiBaiziNotes");
    expect(ENGINE).toContain('作为参考吧');
    expect(ENGINE).toContain('注记级、无评分');
    // SANFANG[0] 三合口径锁定（财帛4/官禄8）
    expect(SANFANG[0]).toEqual([4, 8]);
  });
});
