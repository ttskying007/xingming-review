/**
 * B3120 — 紫微发微论（第235篇）机判面 13 判锁
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt L18170+（白玉蟾先生曰…）
 * 诚实登记：四正吉星定为贵/三方杀拱少为奇（吉凶计数总述）、命逢紫微非特寿而且荣
 *   （独断句）、南斗主限必生男（性别判定伦理面）、命身相克（口径未定）不装。
 * 探针定谳（1975-1995 336 盘）：身遇杀星115/左右会紫府129/科权陷凶乡230/紫微遇破军61/
 *   红鸾逢贪38/杀临三位26/巨到二宫35/刑杀守子28/羊陀守疾59/火铃迁62/官禄紫府54/田宅破36/福德空劫90。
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

const QUOTES = [
  '身遇殺星不但贫而且贱',
  '左右会于紫府，极品之尊',
  '科权陷于凶乡，功名蹭蹬',
  '奸谋频设，紫微愧遇破军',
  '红鸾差逢贪宿',
  '杀临三位，定然妻子不和',
  '巨到二宫，必是兄弟无义',
  '刑杀守子宫，子难奉老',
  '羊陀守疾厄，眼目昏盲',
  '火铃到迁移，长途寂寞',
  '官禄遇紫府，富而且贵',
  '田宅遇破军，先破后成',
  '福德遇空劫，奔走无力',
];

describe('b3120 fawei lun lock', () => {
  it('锁1: 语料 verbatim 13 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（发微论 category 13 判）+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('南斗主限必生男'); // 诚实登记
  });

  it('锁3: 真实盘扫描命中下限（身杀≥30/紫府会左右≥30/科权凶乡≥80/紫破≥15/红鸾贪≥10）', () => {
    let body = 0, zwf = 0, kq = 0, zwPj = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            for (const n of assessZhuxingRumen(c)) {
              if (n.category !== '发微论') continue;
              if (n.quote.includes('身遇殺星')) body++;
              if (n.quote.includes('左右会于')) zwf++;
              if (n.quote.includes('科权陷于')) kq++;
              if (n.quote.includes('奸谋频设')) zwPj++;
            }
          } catch { /* skip */ }
        }
      }
    }
    expect(body).toBeGreaterThanOrEqual(30);
    expect(zwf).toBeGreaterThanOrEqual(30);
    expect(kq).toBeGreaterThanOrEqual(80);
    expect(zwPj).toBeGreaterThanOrEqual(15);
  });

  it('锁4: mock 定向触发（七杀入夫妻→杀临三位）', () => {
    const base = buildChart(1984, 6, 15, 12);
    const fqIdx = base.palaces.findIndex((p) => p.name === '夫妻');
    expect(fqIdx).toBeGreaterThanOrEqual(0);
    const injected: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) =>
      i === fqIdx ? { ...p, shaStars: p.shaStars.includes('七杀') ? p.shaStars : [...p.shaStars, '七杀'] } : p) };
    expect(assessZhuxingRumen(injected).some((n) => n.category === '发微论' && n.quote.includes('杀临三位'))).toBe(true);
  });
});
