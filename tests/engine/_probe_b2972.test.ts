/**
 * B2972 探针：定富局五格真盘锚例扫描（vitest 探针+writeFileSync，B2968 教训5）
 * 扫描生日网格 → detectPatterns → 记录 5 格命中（财荫夹印/日月夹财/财禄夹马/荫印拱身/金灿光辉）+日月照璧
 */
import { describe, it } from 'vitest';
import { writeFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';
import type { ZiweiChart } from '../../src/engine/types.ts';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const TARGETS = ['财荫夹印', '日月夹财', '财禄夹马', '荫印拱身', '金灿光辉', '日月照璧'];

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  const yearZhi = '子丑寅卯辰巳午未申酉戌亥'[(ld.year - 4) % 12]; // B2972 修正：真实年支（原 B2968 简化写死子致干支偶奇错配如乙子）
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi, gender: 'male' as const,
  });
}

// B3372：探针批（扫描 3 万+ 盘，30s+ 且并发下易超时）——默认跳过，需 PROBE_SCAN=1 手动运行。
const RUN_PROBE = process.env.PROBE_SCAN === '1';
(RUN_PROBE ? describe : describe.skip)('B2972 富局五格锚例扫描', () => {
  it('扫描', () => {
    const hits: Record<string, Array<{ ymd: string; h: number; info: string }>> = {};
    for (const t of TARGETS) hits[t] = [];
    let total = 0;
    for (let y = 1920; y <= 2020; y++) {
      for (let m = 1; m <= 12; m++) {
        for (const d of [3, 15, 27]) {
          for (let h = 0; h < 12; h++) {
            total++;
            let chart: ZiweiChart;
            try { chart = buildChart(y, m, d, h); } catch { continue; }
            const names = detectPatterns(chart, 'male').map((p) => p.name);
            for (const t of TARGETS) {
              if (!names.includes(t)) continue;
              let info = '';
              if (t === '财禄夹马') {
                const mp = chart.palaces[chart.mingGong];
                const bro = chart.palaces[(chart.mingGong + 11) % 12];
                const par = chart.palaces[(chart.mingGong + 1) % 12];
                info = `ming=${mp.dizhi} main=[${mp.mainStars}] bro=[${[...bro.mainStars, ...bro.auxStars]}] par=[${[...par.mainStars, ...par.auxStars]}]`;
              } else if (t === '金灿光辉') {
                const mp = chart.palaces[chart.mingGong];
                info = `ming=${mp.dizhi} main=[${mp.mainStars}]`;
              } else if (t === '财荫夹印' || t === '日月夹财' || t === '财禄夹马') {
                const mp = chart.palaces[chart.mingGong];
                const bro = chart.palaces[(chart.mingGong + 11) % 12];
                const par = chart.palaces[(chart.mingGong + 1) % 12];
                info = `ming=${mp.dizhi} main=[${mp.mainStars}] bro=[${[...bro.mainStars, ...bro.auxStars]}] par=[${[...par.mainStars, ...par.auxStars]}]`;
              } else if (t === '日月照璧') {
                const tt = chart.palaces.find((p) => p.name === '田宅');
                info = `tianzai=${tt?.dizhi} main=[${tt?.mainStars}]`;
              } else if (t === '荫印拱身') {
                const sp = chart.palaces[chart.shenGong];
                info = `shen=${sp.dizhi} main=[${sp.mainStars}] misc=[${sp.miscStars.filter((s) => ['天空', '截空', '旬空', '截路'].includes(s))}]`;
              }
              hits[t].push({ ymd: `${y}-${m}-${d}`, h, info });
            }
          }
        }
      }
    }
    const out: Record<string, unknown> = { total };
    for (const t of TARGETS) out[t] = { count: hits[t].length, samples: hits[t].slice(0, 4) };
    writeFileSync('docs/evidence/_tmp_b2972_scan.json', JSON.stringify(out, null, 1), 'utf-8');
    console.log('SCAN_DONE total=' + total);
    for (const t of TARGETS) console.log(t, hits[t].length);
  });
});
