/** B2975 判义修复后五格真盘扫描（步长1 全干） */
import { it } from 'vitest';
import { writeFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';
const TARGETS = ['日照雷门', '极向离明', '月朗天门', '石中隐玉', '雄宿朝元', '马头带剑'];

// B3372：探针批（重扫描/大网格），默认跳过；PROBE_SCAN=1 手动运行。
const RUN_PROBE = process.env.PROBE_SCAN === '1';
(RUN_PROBE ? it : it.skip)('扫描', () => {
  const res: Record<string, { count: number; samples: string[] }> = {};
  for (const t of TARGETS) res[t] = { count: 0, samples: [] };
  let total = 0;
  for (let y = 1920; y <= 2020; y++) {
    const gan = GANS[(y - 4) % 10];
    for (let m = 2; m <= 12; m++) {
      for (const d of [5, 15, 25]) {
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
              if (res[t].samples.length < 2) res[t].samples.push(`y${y}${gan} m${m}d${d} h${h} ming=${ming.dizhi} main=[${ming.mainStars}]`);
            }
          }
        }
      }
    }
  }
  writeFileSync('docs/evidence/_tmp_b2975_scan.json', JSON.stringify({ total, ...res }, null, 1), 'utf-8');
  console.log('TOTAL', total, Object.entries(res).map(([k, v]) => `${k}=${v.count}`).join(' '));
});
