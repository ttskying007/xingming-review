/** B2974 贵局八格真盘扫描（1920-2020 步长2 × 月1-12 × 日[3,15,27] × 时0-11） */
import { it } from 'vitest';
import { writeFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';
const TARGETS = ['月生沧海', '财印夹禄', '禄马佩印', '贪火相逢', '武曲守垣', '权禄生逢', '羊刃入庙', '文星暗拱'];

// B3372：探针批（重扫描/大网格），默认跳过；PROBE_SCAN=1 手动运行。
const RUN_PROBE = process.env.PROBE_SCAN === '1';
(RUN_PROBE ? it : it.skip)('扫描', () => {
  const res: Record<string, { count: number; samples: string[] }> = {};
  for (const t of TARGETS) res[t] = { count: 0, samples: [] };
  let total = 0;
  for (let y = 1920; y <= 2020; y++) {
    const gan = GANS[(y - 4) % 10];
    for (let m = 1; m <= 12; m++) {
      for (const d of [3, 15, 27]) {
        const ld = solarToLunarAccurate(new Date(y, m - 1, d));
        const yearZhi = ZHIS[(ld.year - 4) % 12];
        for (let h = 0; h < 12; h++) {
          total++;
          const chart = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: h, yearGan: gan, yearZhi, gender: 'male' });
          const names = detectPatterns(chart, 'male').map((p) => p.name);
          for (const t of TARGETS) {
            if (names.includes(t)) {
              res[t].count++;
              const ming = chart.palaces[chart.mingGong];
              if (res[t].samples.length < 3) {
                res[t].samples.push(`y${y}${gan}${yearZhi} d${m}-${d} h${h} ming=${ming.dizhi} main=[${ming.mainStars}] br=${ming.brightness} sihua=[${ming.sihua}]`);
              }
            }
          }
        }
      }
    }
  }
  writeFileSync('docs/evidence/_tmp_b2974_scan.json', JSON.stringify({ total, ...res }, null, 1), 'utf-8');
  console.log('TOTAL', total, Object.entries(res).map(([k, v]) => `${k}=${v.count}`).join(' '));
});
