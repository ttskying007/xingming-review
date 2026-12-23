/**
 * B3113 — 紫微卷二诸星入门断后段缺口实装锁
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt（诸星入门断 L15994-17000 段内）
 * 模块：src/engine/ziwei/ziwei_zhuxing_rumen.ts（assessZhuxingRumen 9 判）
 * 接线：ziwei_runner.ts 3.2d ziweiZhuxingRumenNotes
 * 诚实登记：⑫天竺生涯（借宫口径两说不装）⑬七杀临身命加恶杀（B2999 已装）
 * 探针定谳：1975-1995 采样 70 盘命中（皇殿朝班/蟾宫折桂/沿途乞食/终身鼠窃/沉困尪赢均真盘触发）；
 * 众水朝东/金舆捧栉/玉袖天香/枷扭难逃为罕见组合，mock 盘逐条触发验证分支。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { assessZhuxingRumen } from '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

const U = join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt');

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'male'): ZiweiChart {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: ZHI[ld.year % 12], gender,
  });
}

describe('b3113 zhuxing rumen lock', () => {
  it('锁1: 语料 verbatim 9 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of [
      '文耗居寅卯，谓之众水朝东',
      '帝坐金车，则曰金舆捧栉',
      '福安文曜，谓之玉袖天香',
      '太阳会文昌于官禄，皇殿朝班，富贵全美',
      '太阴会文曲于妻宫，蟾宫折桂，文章令盛',
      '耗居禄位，沿途乞食',
      '贪会旺宫，终身鼠窃',
      '忌暗同居身命疾厄，沉困尪赢',
      '刑杀同廉贞于官禄，枷扭难逃',
    ]) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚+诚实登记（⑫天竺生涯/⑬七杀临身命不装）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    expect(src).toContain('assessZhuxingRumen');
    expect(src).toContain('诚实登记另评不装'); // ⑫
    expect(src).toContain('B2999 寿夭诗已装'); // ⑬
    const runner = readFileSync(join(__dirname, '../../src/engine/runners/ziwei_runner.ts'), 'utf-8');
    expect(runner).toContain('ziweiZhuxingRumenNotes = assessZhuxingRumen(ziweiChart)');
  });

  it('锁3: 真实盘扫描（1975-1995 采样）命中≥60（下限口径）', () => {
    let hits = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            if (assessZhuxingRumen(c).length > 0) hits++;
          } catch { /* 跳过非法盘 */ }
        }
      }
    }
    expect(hits).toBeGreaterThanOrEqual(60);
  });

  it('锁4: mock 盘逐条触发罕见分支（众水朝东/金舆捧栉/玉袖天香/枷扭难逃）', () => {
    const base = buildChart(1980, 6, 15, 12);

    // 众水朝东：命宫（寅）破军+文昌
    const zhongshui = base.palaces.findIndex((p) => p.dizhi === '寅');
    const c1: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) => i === zhongshui ? { ...p, mainStars: ['破军'], auxStars: ['文昌'], brightness: '陷' } : p) };
    expect(assessZhuxingRumen(c1).some((n) => n.quote.includes('众水朝东'))).toBe(true);

    // 金舆捧栉：紫微宫 miscStars 三台+八座
    const zw = base.palaces.findIndex((p) => p.mainStars.includes('紫微'));
    if (zw >= 0) {
      const c2: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) => i === zw ? { ...p, miscStars: [...p.miscStars, '三台', '八座'] } : p) };
      expect(assessZhuxingRumen(c2).some((n) => n.quote.includes('金舆捧栉'))).toBe(true);
    }

    // 玉袖天香：福德宫昌曲同守
    const fd = base.palaces.findIndex((p) => p.name === '福德');
    const c3: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) => i === fd ? { ...p, auxStars: ['文昌', '文曲'] } : p) };
    expect(assessZhuxingRumen(c3).some((n) => n.quote.includes('玉袖天香'))).toBe(true);

    // 枷扭难逃：官禄宫七杀+廉贞+擎羊
    const gl = base.palaces.findIndex((p) => p.name === '官禄');
    const c4: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) => i === gl ? { ...p, mainStars: ['廉贞', '七杀'], shaStars: ['擎羊'], brightness: '平' } : p) };
    expect(assessZhuxingRumen(c4).some((n) => n.quote.includes('枷扭难逃'))).toBe(true);

    // 负例：干净盘不误触（原盘摘除显性触发星后无枷扭/众水）
    const clean: ZiweiChart = { ...base, palaces: base.palaces.map((p) => ({ ...p, shaStars: p.shaStars.filter((s) => s !== '擎羊') })) };
    for (const n of assessZhuxingRumen(clean)) {
      expect(n.quote.includes('枷扭难逃'), n.quote).toBe(false);
    }
  });
});
