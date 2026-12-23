import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import {
  analyzeLiunianDetails,
  detectLiunianSuiqianTrigger,
} from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { generateZiweiDayunReports } from '../../src/engine/ziwei/ziwei_dayun_report.ts';
import { SUIQIAN_STARS } from '../../src/engine/ziwei/ziwei_misc_stars.ts';
import { DIZHI_INDEX } from '../../src/engine/ziwei/ziwei_stars.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2655 — 紫微流年岁前凶曜引动注记锁（B2591 差距「紫微侧限运注记」首片）
 *
 * 语证锚（《紫微斗数全书》凶曜赋文段，docs/gj/txt/ziwei_doushu_quanshu.txt L1012-1016）：
 *   「铃星，擎羊在命宫遇到白虎流年，容易有刑灾」；
 *   「擎羊与铃星，遇流年太岁引动不吉，病符和官符都是祸星」。
 * 安位：流年支本位起岁建顺行（SUIQIAN_STARS，同 ziwei_engine 本命盘岁前公式但基点改流年支）。
 * 命中义：流年凶曜（白虎/病符/官符/大耗）入**本命命宫**时引动——流年命宫恒在流年支本宫，
 *   与岁前星固定偏移 +4~+11 结构性永不重合（不可能分支不注记）；白虎加验命宫煞星→刑灾级。
 * 诚实化：纯注记不改评分（B2626 政策——赋文段无评分权重依据）。
 */

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

function buildChart(hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(1990, 6, 14));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: '庚', yearZhi: '午', gender: 'female',
  });
}

describe('B2655 流年岁前凶曜引动注记', () => {
  it('锁0：SUIQIAN_STARS 序列位（官符4/大耗6/白虎8/病符11）——安位基准自锁', () => {
    expect(SUIQIAN_STARS.indexOf('官符')).toBe(4);
    expect(SUIQIAN_STARS.indexOf('大耗')).toBe(6);
    expect(SUIQIAN_STARS.indexOf('白虎')).toBe(8);
    expect(SUIQIAN_STARS.indexOf('病符')).toBe(11);
    expect(SUIQIAN_STARS[0]).toBe('岁建');
    expect(SUIQIAN_STARS.length).toBe(12);
  });

  it('锁1：1990-07-14 亥时盘（命宫@亥 武曲破军无煞）四星各一逢且白虎走血光分支', () => {
    const c = buildChart(7); // 探针实测：命宫@亥 武曲破军 aux=文曲 无煞
    expect(c.palaces[c.mingGong].dizhi).toBe('亥');
    const shaInMing = [...c.palaces[c.mingGong].mainStars, ...c.palaces[c.mingGong].shaStars]
      .some(s => ['擎羊', '陀罗', '火星', '铃星', '地空', '地劫'].includes(s));
    expect(shaInMing).toBe(false);
    // 命宫亥(idx11)：白虎=流年支+8→卯(idx3)；病符=+11→子(0)；官符=+4→未(7)；大耗=+6→巳(5)
    // B3278 演进：冲合照面族新增——卯年另含丧门冲照注记（b3278 锁2），白虎入命族不变
    const tBaihu = detectLiunianSuiqianTrigger('卯', c);
    expect(tBaihu.filter(t => t.includes('白虎入本命命宫')).length).toBe(1);
    expect(tBaihu.filter(t => t.includes('白虎入本命命宫'))[0]).toContain('血光损伤'); // 无煞分支
    expect(detectLiunianSuiqianTrigger('子', c)[0]).toContain('病符');
    expect(detectLiunianSuiqianTrigger('未', c)[0]).toContain('官符');
    expect(detectLiunianSuiqianTrigger('巳', c)[0]).toContain('大耗');
    // 无关支：寅不命中。丑在 B3278 后含丧门三合照（命宫亥 rel=8），不归零——由 b3278 锁1 族管
    expect(detectLiunianSuiqianTrigger('寅', c).length).toBe(0);
  });

  it('锁2：命宫带煞星盘（午时盘命宫@酉 擎羊）白虎年→刑灾级注记', () => {
    const chart = buildChart(9); // 探针实测：命宫@酉 sha=擎羊
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('酉');
    expect(ming.shaStars).toContain('擎羊');
    // 白虎=流年支+8=酉(idx9) → 流年支 idx1=丑；B3278 后同支另含丧门冲照（命宫酉 rel=6）
    const tags = detectLiunianSuiqianTrigger('丑', chart);
    expect(tags.filter(t => t.includes('白虎入本命命宫')).length).toBe(1);
    expect(tags.filter(t => t.includes('白虎入本命命宫'))[0]).toContain('刑灾');
    expect(tags.filter(t => t.includes('白虎入本命命宫'))[0]).toContain('擎羊'); // 语证句引用
    expect(tags.filter(t => t.includes('丧门') && t.includes('冲照')).length).toBe(1);
  });

  it('锁3：analyzeLiunianDetails 接线——1990 亥时盘全大限流年扫 40 命中年且注记入 keyYearTags/analysis', () => {
    const chart = buildChart(7);
    const reports = generateZiweiDayunReports(chart);
    let hits = 0;
    let inAnalysis = 0;
    for (let ri = 0; ri < reports.length; ri++) {
      const details = analyzeLiunianDetails(chart, reports[ri], ri, reports);
      for (const d of details) {
        // B2758：includes→startsWith 前缀锚——B2748 生克流年「流年地劫守限」注记文本
        //   引用「大耗」字样，includes 会把异源注记误捕进四星计数（40→50）；前缀锚只
        //   认四星入本命命宫本体注记（语义与 B2655 安位判定一致）。
        const trig = d.keyYearTags.filter(t => (t.startsWith('流年白虎') || t.startsWith('流年病符') || t.startsWith('流年官符') || t.startsWith('流年大耗')) && t.includes('入本命命宫'));
        if (trig.length) {
          hits++;
          if (d.analysis.includes(trig[0].slice(0, 12))) inAnalysis++;
        }
      }
    }
    // 120 年 × 4 星 / 12 年循环 = 40 命中年。
    // B2890 演进：B2866 博士歌曰批补「流年X坐命宫」族（同四星、命宫口径）——总数 40+20=52。
    // 本锁只认 B2655 「入本命命宫」族 40（语义锚=本命命宫）；坐命族由 b2866 锁自管。
    expect(hits).toBe(40);
    expect(inAnalysis).toBe(hits);
  });

  it('锁4：源码锚——SUIQIAN_STARS 导入+B2655 注记+接线点+纯注记不改评分', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('import { SUIQIAN_STARS } from "./ziwei_misc_stars.ts"; // B2655');
    expect(src).toContain('B2655：流年岁前凶曜引动注记');
    expect(src).toContain('铃星，擎羊在命宫遇到白虎流年，容易有刑灾'); // 语证锚逐字
    expect(src).toContain('keyYearTags.push(...detectLiunianSuiqianTrigger(zhi, chart));'); // 接线
    // 纯注记：不触碰 overallScore 计算（引动函数不返回分数）
    const fnBody = src.slice(src.indexOf('export function detectLiunianSuiqianTrigger'), src.indexOf('function calcLiunianShensha'));
    expect(fnBody).not.toContain('score');
    // 流年命宫结构性不可能分支已移除（以本命命宫为引动宫）
    expect(fnBody).toContain('chart.mingGong');
  });
});
