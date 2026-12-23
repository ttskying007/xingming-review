/** B2972 锚例核验：1927-2-15 h9 财禄夹马——天马宫位直查 */
import { it } from 'vitest';
import { writeFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

// B3372：探针批（重扫描/大网格），默认跳过；PROBE_SCAN=1 手动运行。
const RUN_PROBE = process.env.PROBE_SCAN === '1';
(RUN_PROBE ? it : it.skip)('核验', () => {
  const ld = solarToLunarAccurate(new Date(1927, 1, 15));
  const gan = '甲乙丙丁戊己庚辛壬癸'[(1927 - 4) % 10];
  const zhi = '子丑寅卯辰巳午未申酉戌亥'[(ld.year - 4) % 12];
  const chart = calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: 9, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
  const out: Record<string, unknown> = {
    lunar: `${ld.year}-${ld.month}-${ld.day}`, ganzhi: `${gan}${zhi}`,
    mingGong: chart.palaces[chart.mingGong].dizhi,
    shenGong: chart.palaces[chart.shenGong].dizhi,
  };
  for (const p of chart.palaces) {
    if (p.mainStars.includes('天马') || p.auxStars.includes('天马') || p.shaStars.includes('天马') || p.miscStars.includes('天马')) {
      out.tianma = `${p.dizhi}(${p.name})`;
    }
    if ([...p.auxStars].includes('禄存')) out.lucun = `${p.dizhi}(${p.name})`;
    if (p.mainStars.includes('武曲')) out.wuqu = `${p.dizhi}(${p.name})`;
  }
  out.palaceBrief = chart.palaces.map((p) => `${p.dizhi}${p.name}:[${p.mainStars.join(',')}]`).join(' | ');
  writeFileSync('docs/evidence/_tmp_b2972_anchor.json', JSON.stringify(out, null, 1), 'utf-8');
  console.log(JSON.stringify(out));
});
