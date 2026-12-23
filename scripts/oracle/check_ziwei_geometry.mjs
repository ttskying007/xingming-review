#!/usr/bin/env node
/**
 * B5544 —— 紫微几何恒等式（外部来源：ziwei-doushu patterns-dingfu / hongluan-tianxi，MIT）
 *
 * 不依赖具体期望盘，而是在**批量样例盘**上验证安星恒等式：
 *   ① 天梁恒在天相顺时针下一宫（delta = 1）；
 *   ② 武曲与天相的宫距恒为偶数（武曲不入天相邻宫）；
 *   ③ 红鸾与天喜恒为对宫（delta = 6），且各恰好一颗。
 *
 * 用法：node scripts/oracle/check_ziwei_geometry.mjs [--json] [--gate]
 */

import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checkInvariants, checkStarSystems } from './lib/ziwei_geometry_contract.mjs';   // B5610：紫微/天府两系相对位置

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');

const { tsImport } = await import('tsx/esm/api');
const calUrl = pathToFileURL(path.resolve('src/engine/date_selection_engine.ts')).href;
const { solarToLunar, yearGanZhi } = await tsImport(calUrl, import.meta.url);
const engineUrl = pathToFileURL(path.resolve('src/engine/ziwei/ziwei_engine.ts')).href;
const { calculateZiweiChart } = await tsImport(engineUrl, import.meta.url);
const patternsUrl = pathToFileURL(path.resolve('src/engine/ziwei/ziwei_patterns.ts')).href;
const { detectPatterns } = await tsImport(patternsUrl, import.meta.url);

const CHARTS = [];
for (let y = 1990; y <= 1993; y += 1) {
  for (const m of [1, 4, 7, 10]) {
    for (const d of [5, 20]) {
      for (const h of [0, 6]) {
        try {
          const sl = solarToLunar(new Date(y, m - 1, d));
          const gz = yearGanZhi(sl.year);
          CHARTS.push(calculateZiweiChart({
            lunarYear: sl.year, lunarMonth: sl.month, lunarDay: sl.day,
            hour: h, yearGan: gz[0], yearZhi: gz[1], gender: 'male',
          }));
        } catch { /* 跳过非法日期 */ }
      }
    }
  }
}

const branchOf = (chart, star) => {
  const p = chart.palaces.find((x) => [...x.mainStars, ...x.auxStars, ...x.shaStars, ...x.miscStars].includes(star));
  return p ? p.index : -1;
};

const samples = [];
const starSamples = [];
for (const c of CHARTS) {
  samples.push({
    xiang: branchOf(c, '天相'),
    liang: branchOf(c, '天梁'),
    wu: branchOf(c, '武曲'),
    hong: branchOf(c, '红鸾'),
    tian: branchOf(c, '天喜'),
  });
  /** B5610：紫微系/天府系的相对位置（含跨表的 天府=(4-紫微) 与 七杀=天府+6） */
  starSamples.push({
    ziwei: branchOf(c, '紫微'), tianfu: branchOf(c, '天府'),
    tianji: branchOf(c, '天机'), taiyang: branchOf(c, '太阳'),
    wuqu: branchOf(c, '武曲'), tiantong: branchOf(c, '天同'),
    lianzhen: branchOf(c, '廉贞'), taiyin: branchOf(c, '太阴'),
    tanlang: branchOf(c, '贪狼'), jumen: branchOf(c, '巨门'),
    tianxiang: branchOf(c, '天相'), tianliang: branchOf(c, '天梁'),
    qisha: branchOf(c, '七杀'), pojun: branchOf(c, '破军'),
  });
}
const { liangDeltas, wuDeltas, violations } = checkInvariants(samples);
const starSystem = checkStarSystems(starSamples);
const unreachableHits = [];
const UNREACHABLE = ['财荫夹印', '荫印拱身'];   // 外部：定富局两格安星无解
for (const [i, c] of CHARTS.entries()) {
  for (const pat of detectPatterns(c)) {
    if (UNREACHABLE.includes(pat.name)) unreachableHits.push({ chart: i, name: pat.name });
  }
}

const out = {
  charts: CHARTS.length,
  liangDeltas,
  wuDeltas,
  unreachableHits: unreachableHits.slice(0, 20),
  unreachableCount: unreachableHits.length,
  violations: violations.slice(0, 20),
  violationCount: violations.length,
  starSystemViolations: starSystem.violations.slice(0, 20),
  starSystemViolationCount: starSystem.violations.length,
  note: '外部恒等式：天梁恒在天相下一宫；武曲与天相宫距为偶数；红鸾天喜对宫；'
    + '天府=(4-紫微)、七杀=天府+6、破军=天府+10、廉贞=紫微+4 等紫微/天府两系相对位置（B5610）',
};

if (process.env.ZIWEI_GEOMETRY_EVIDENCE) {
  fs.mkdirSync(path.dirname(process.env.ZIWEI_GEOMETRY_EVIDENCE), { recursive: true });
  fs.writeFileSync(process.env.ZIWEI_GEOMETRY_EVIDENCE, JSON.stringify(out, null, 2));
}

if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`样例盘 ${out.charts}；天梁delta=${out.liangDeltas.join(',')}；武曲delta=${out.wuDeltas.join(',')}`
    + `；基本违例 ${out.violationCount}；两系位置违例 ${out.starSystemViolationCount}；无解格命中 ${out.unreachableCount}`);
  for (const v of out.violations) console.log(`  ✗ ${JSON.stringify(v)}`);
  for (const v of out.starSystemViolations) console.log(`  ✗ 两系 ${JSON.stringify(v)}`);
}
if (GATE && (out.violationCount > 0 || out.starSystemViolationCount > 0 || out.unreachableCount > 0)) process.exit(1);
