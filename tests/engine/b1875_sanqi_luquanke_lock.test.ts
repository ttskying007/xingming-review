// B1875 锁：《紫微斗数全书》三奇（禄权科）诸诀细目引擎
// 语料：docs/gj/txt/ziwei_doushu_quanshu.txt 第 256 篇（锚点
// 「科权禄合富贵双全」）——六线：三奇在命/三方、权禄重逢、
// 科命权朝、科权禄夹命、降级线（科名陷/禄主弱）、宫位线
// （权禄守财福/禄在奴仆）。
// 注意：mingGong 索引由排盘决定（1990 庚午例 = 1 丑宫），
// 一律动态取 chart.mingGong，不硬编码宫位。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessSanqiLuquanke } from '../../src/engine/ziwei/ziwei_sanqi_luquanke';
import { getSanFangSiZheng } from '../../src/engine/ziwei/ziwei_palace_config';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

function mkChart(overrides: Partial<ZiweiChart>): ZiweiChart {
  const base = calculateZiweiChart({
    // 干净三方盘（三方四正无六煞，dbg3 扫描）：1984 戊子 12/5 子时 → ming=1
    lunarYear: 1984, lunarMonth: 12, lunarDay: 5, hour: 0,
    yearGan: '戊', yearZhi: '子', gender: 'male',
  } as any);
  return { ...base, ...overrides } as ZiweiChart;
}

/** 1990 庚午盘：命宫三方（酉）带擎羊铃星 → 凶多分支验证盘 */
function mk1990Chart(): ZiweiChart {
  return calculateZiweiChart({
    lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
    yearGan: '庚', yearZhi: '午', gender: 'male',
  } as any) as ZiweiChart;
}

function withSihua(chart: ZiweiChart, palaceIdx: number, sihua: string[]): ZiweiChart {
  const palaces = chart.palaces.map((p, i) => (i === palaceIdx ? { ...p, sihua } : p));
  return { ...chart, palaces } as ZiweiChart;
}

function palaceIdxByName(chart: ZiweiChart, name: string): number {
  return chart.palaces.findIndex((p) => p.name === name);
}

describe('B1875 三奇禄权科诸诀细目', () => {
  it('1.1 三奇在命：命宫三化全→命中（无煞→富贵双全）', () => {
    const chart = mkChart({});
    const c = withSihua(chart, chart.mingGong, ['化禄', '化权', '化科']);
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule === '三奇在命');
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('富贵双全');
  });

  it('1.2 三奇三方：命宫无、三方凑齐→「三方会照」', () => {
    const chart = mkChart({});
    const sf = getSanFangSiZheng(chart.mingGong).filter((i) => i !== chart.mingGong);
    let c = withSihua(chart, sf[0], ['化禄']);
    c = withSihua(c, sf[1], ['化权']);
    c = withSihua(c, sf[2], ['化科']);
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule === '三奇三方');
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('三方会照');
  });

  it('1.3 凶多分支：1990 盘命宫三化全而三方煞≥2→美玉瑕玷', () => {
    const chart = mk1990Chart();
    const c = withSihua(chart, chart.mingGong, ['化禄', '化权', '化科']);
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule === '三奇在命');
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('美玉瑕玷');
  });

  it('2.1 权禄重逢：命宫禄+权→威权压众（无煞盘）', () => {
    const chart = mkChart({});
    const c = withSihua(chart, chart.mingGong, ['化禄', '化权']);
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule === '权禄重逢（命）');
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('威权');
  });

  it('3.1 科命权朝：命宫化科+三方禄→登庸甲第', () => {
    const chart = mkChart({});
    const sf = getSanFangSiZheng(chart.mingGong).filter((i) => i !== chart.mingGong);
    let c = withSihua(chart, chart.mingGong, ['化科']);
    c = withSihua(c, sf[0], ['化禄']);
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule === '科命权朝');
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('登庸甲第');
  });

  it('4.1 科权禄夹命：命宫两邻宫化星≥2→夹贵', () => {
    const chart = mkChart({});
    const prev = (chart.mingGong + 11) % 12;
    const next = (chart.mingGong + 1) % 12;
    let c = withSihua(chart, prev, ['化禄']);
    c = withSihua(c, next, ['化权']);
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule === '科权禄夹命');
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('夹贵');
  });

  it('5.1 降级线：禄主缠于弱地（禄宫陷→命不主财）', () => {
    const chart = mkChart({});
    const tgt = (chart.mingGong + 2) % 12;
    let c = withSihua(chart, tgt, ['化禄']);
    const palaces = c.palaces.map((p, i) => (i === tgt ? { ...p, brightness: '陷' } : p));
    c = { ...c, palaces } as ZiweiChart;
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule === '禄主缠于弱地');
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('命不主财');
  });

  it('6.1 权禄守财帛：禄+权→处世荣华', () => {
    const chart = mkChart({});
    const cai = palaceIdxByName(chart, '财帛');
    const c = withSihua(chart, cai, ['化禄', '化权']);
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule.startsWith('权禄守'));
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('荣华');
  });

  it('6.2 禄在奴仆：交友宫化禄→官贵也奔波', () => {
    const chart = mkChart({});
    const jy = palaceIdxByName(chart, '交友');
    const c = withSihua(chart, jy, ['化禄']);
    const notes = assessSanqiLuquanke(c);
    const r = notes.find((n) => n.rule === '禄在奴仆');
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('奔波');
  });

  it('7.1 语料锚点在场', () => {
    const corpus = readFileSync(join(process.cwd(), 'docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8');
    expect(corpus).toContain('科权禄合富贵双全');
    expect(corpus).toContain('科权禄夹为贵格');
    expect(corpus).toContain('权禄吉星奴仆位');
  });

  it('7.2 基线盘不滥报三奇格线', () => {
    const chart = mkChart({});
    const notes = assessSanqiLuquanke(chart);
    const geji = notes.filter((n) =>
      ['三奇在命', '三奇三方', '权禄重逢（命）', '科权禄夹命', '科命权朝'].includes(n.rule),
    );
    expect(geji.length).toBeLessThanOrEqual(2);
  });
});
