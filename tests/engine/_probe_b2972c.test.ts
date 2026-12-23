/** B2972 夹位实现核验：star_flanking 在丁卯盘（马守命巳/武辰/禄午=兄弟+父母两邻宫） */
import { it } from 'vitest';
import { writeFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { checkCondition } from '../../src/engine/ziwei/ziwei_patterns.ts';
import type { ZiweiChart } from '../../src/engine/types.ts';

// B3372：探针批（重扫描/大网格），默认跳过；PROBE_SCAN=1 手动运行。
const RUN_PROBE = process.env.PROBE_SCAN === '1';
(RUN_PROBE ? it : it.skip)('核验', () => {
  const ld = solarToLunarAccurate(new Date(1927, 1, 15));
  const chart: ZiweiChart = calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: 9, yearGan: '丁', yearZhi: '卯', gender: 'male',
  });
  const flank = checkCondition(chart, { type: 'star_flanking', starNames: ['武曲', '禄存'], palaceName: '命宫' });
  const ma = checkCondition(chart, { type: 'star_in_palace', starName: '天马', palaceName: '命宫' });
  writeFileSync('docs/evidence/_tmp_b2972_flank.json', JSON.stringify({ flank, ma }, null, 1), 'utf-8');
  console.log('FLANK', flank, 'MA', ma);
});
