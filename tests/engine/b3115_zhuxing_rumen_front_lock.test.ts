/**
 * B3115 — 紫微诸星入门断前段续片锁（B3113 同模块并列增补 4 判）
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt（诸星入门断 L14674-15763 段）
 * 模块：src/engine/ziwei/ziwei_zhuxing_rumen.ts（assessZhuxingRumen 增至 13 判）
 * 诚实登记：命生强宫（生克制化义无结构化判据）/倘居空亡+若逢败地（败地口径两说）/
 *   星临庙旺后半句（同义合并引用不另判）不装。
 * 探针定谳（1975-1995 采样 336 盘，yearZhi 正确传入）：禄逢冲破+财居财位+贵入贵乡真盘高频触发；
 *   禄马交驰真盘 6 例（1977/1979/1984/1987/1989/1994 同宫或三合）；日月最嫌反背 64 例
 *   （ziwei_combinations 已装，本批只装交驰后半）。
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

describe('b3115 zhuxing rumen front lock', () => {
  it('锁1: 语料 verbatim 4 句锚（前段续片）', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of [
      '禄逢冲破，吉处藏凶',
      '日月最嫌反背，禄马最喜交驰',
      '贵入贵乡，逢者富贵',
      '财居财位，遇者富奢',
    ]) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（13 判）+诚实登记（命生强宫/倘居空亡/若逢败地不装）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    expect(src).toContain('禄逢冲破，吉处藏凶');
    expect(src).toContain('禄马最喜交驰');
    expect(src).toContain('贵入贵乡，逢者富贵');
    expect(src).toContain('财居财位，遇者富奢');
    expect(src).toContain('败地口径两说'); // 诚实登记
  });

  it('锁3: 真实盘扫描命中下限（禄逢冲破≥30/财居财位≥30/贵入贵乡≥10）', () => {
    let luchong = 0, caizai = 0, gui = 0, luma = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            for (const n of assessZhuxingRumen(c)) {
              if (n.quote.includes('禄逢冲破')) luchong++;
              if (n.quote.includes('财居财位')) caizai++;
              if (n.quote.includes('贵入贵乡')) gui++;
              if (n.quote.includes('禄马最喜')) luma++;
            }
          } catch { /* 跳过非法盘 */ }
        }
      }
    }
    expect(luchong).toBeGreaterThanOrEqual(30);
    expect(caizai).toBeGreaterThanOrEqual(30);
    expect(gui).toBeGreaterThanOrEqual(10);
    expect(luma).toBeGreaterThanOrEqual(5);
  });

  it('锁4: 禄逢冲破负例（对宫无煞不触发）+禄马同宫 mock', () => {
    const base = buildChart(1984, 6, 15, 12);
    // 负例：清空全部六煞后不得触发禄逢冲破
    const clean: ZiweiChart = { ...base, palaces: base.palaces.map((p) => ({ ...p, shaStars: [], miscStars: p.miscStars.filter((s) => !['擎羊', '陀罗', '火星', '铃星', '地劫', '地空'].includes(s)) })) };
    for (const n of assessZhuxingRumen(clean)) {
      expect(n.quote.includes('禄逢冲破'), n.quote).toBe(false);
    }
    // 正例 mock：禄存与天马同宫（同宫=diff0 三合口validate）
    const lu = base.palaces.findIndex((p) => p.auxStars.includes('禄存'));
    const ma = base.palaces.findIndex((p) => p.auxStars.includes('天马'));
    if (lu >= 0 && ma >= 0 && lu !== ma) {
      const merged: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) => {
        if (i === lu) return { ...p, auxStars: [...p.auxStars.filter((s) => s !== '天马'), '天马'] };
        if (i === ma) return { ...p, auxStars: p.auxStars.filter((s) => s !== '天马') };
        return p;
      }) };
      expect(assessZhuxingRumen(merged).some((n) => n.quote.includes('禄马最喜'))).toBe(true);
    } else if (lu >= 0 && ma >= 0) {
      // 原盘已同宫：直接断言
      expect(assessZhuxingRumen(base).some((n) => n.quote.includes('禄马最喜'))).toBe(true);
    }
  });
});
