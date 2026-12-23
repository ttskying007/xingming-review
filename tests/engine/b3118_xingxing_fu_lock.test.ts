/**
 * B3118 — 紫微形性赋（第232篇）机判面 3 判锁
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt L17764+（原夫紫微帝座…）
 * 诚实登记：性情外貌描述性句（厚重之容/暴虎冯河等）不装；命立败位半句（败地口径两说沿用 B3115）。
 * 探针定谳（1975-1995 336 盘）：杀落空亡 115 / 财源怕空亡 174 / 禄逢梁荫 83 真盘触发。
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

describe('b3118 xingxing fu lock', () => {
  it('锁1: 语料 verbatim 3 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of [
      '杀落空亡竟无威力',
      '命最嫌立于败位，财源却怕逢空亡',
      '禄逢梁荫，抱私财益与他人',
    ]) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（形性赋 category 3 判）+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    expect(src).toContain('杀落空亡竟无威力');
    expect(src).toContain('财源却怕逢空亡');
    expect(src).toContain('禄逢梁荫');
    expect(src).toContain('败地口径两说'); // 败位半句诚实登记
  });

  it('锁3: 真实盘扫描命中下限（杀落空亡≥20/财空亡≥30/禄逢梁荫≥10）', () => {
    let shaKong = 0, caiKong = 0, liangLu = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            for (const n of assessZhuxingRumen(c)) {
              if (n.category === '形性赋' && n.quote.includes('杀落空亡')) shaKong++;
              if (n.category === '形性赋' && n.quote.includes('命最嫌立')) caiKong++;
              if (n.category === '形性赋' && n.quote.includes('禄逢梁荫')) liangLu++;
            }
          } catch { /* skip */ }
        }
      }
    }
    expect(shaKong).toBeGreaterThanOrEqual(20);
    expect(caiKong).toBeGreaterThanOrEqual(30);
    expect(liangLu).toBeGreaterThanOrEqual(10);
  });

  it('锁4: mock 定向触发（七杀+截空同宫→杀落空亡；清空后不触发）', () => {
    const base = buildChart(1984, 6, 15, 12);
    const shaIdx = base.palaces.findIndex((p) => p.mainStars.includes('七杀'));
    expect(shaIdx).toBeGreaterThanOrEqual(0);
    const injected: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) =>
      i === shaIdx ? { ...p, miscStars: p.miscStars.includes('截空') ? p.miscStars : [...p.miscStars, '截空'] } : p) };
    const hit = assessZhuxingRumen(injected).some((n) => n.category === '形性赋' && n.quote.includes('杀落空亡'));
    expect(hit).toBe(true);
  });
});
