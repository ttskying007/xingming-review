import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateBazi, get60Ganzhi, findGanzhiIndex } from '../../src/engine/bazi/bazi_engine.ts';
import {
  xiaoyunGanzhiAtAge,
  analyzeXiaoyunParallel,
} from '../../src/engine/bazi/bazi_xiaoyun_parallel.ts';
import { generateAnnualReadings } from '../../src/engine/bazi/bazi_annual_reading.ts';
import { CLASH_MAP } from '../../src/engine/constants.ts';
import { LIU_HE } from '../../src/engine/constants.ts';
import { getElement } from '../../src/engine/bazi/bazi_wuxing_utils.ts';

/**
 * B3279 — 小运与大运并行架构落地锁
 *
 * 语证锚（《三命通会》卷二·论小运，docs/gj/txt/sanming_tonghui.txt L357-358）：
 *   「夫大运司十年之休咎，小运掌一岁之灾祥，是小运者补大运之不足而立名也。」
 *   「大运虽吉，其小运不通，未可便言吉利；如大运虽凶，其小运却吉，未可便作凶推。」
 *   「醉醒子以为男女小运皆由时生而行之，逆顺亦以年定……一位一年，周而复始……
 *    童限未交大运专用此法。行死绝煞旺之宫，必有危难。」
 * 语证锚（烛神经段 L349）：小运与太岁到生旺禄马贵人一切吉神→其年却有小庆；
 *   大运行迍蹇凶祸之地+太岁刑冲+小运不和冲击死绝→方主发祸；大运吉乡遇小运刑害→细累浮灾。
 * 诚实化：纯注记不改评分（B2626/B2655 政策）。
 */

const LNG = 116.4;
const LAT = 39.9;
const TZ = 'Asia/Shanghai';

function buildChart() {
  return calculateBazi('1990-06-15 12:00:00', LNG, LAT, TZ, '男', false);
}

describe('B3279 小运与大运并行', () => {
  it('锁0：小运位次——时柱起、顺逆按命盘 luckDirection、一位一年', () => {
    const chart = buildChart();
    const hourIdx = findGanzhiIndex(chart.hour.ganzhi);
    for (const age of [1, 5, 17, 40, 73]) {
      const shift = chart.luckDirection === '顺' ? age : -age;
      expect(xiaoyunGanzhiAtAge(chart, age)).toBe(get60Ganzhi((hourIdx + shift + 600) % 60));
    }
    // 1 岁恒为时柱次一位（顺）/上一位（逆）——「堕地即行乙丑」语义
    const first = xiaoyunGanzhiAtAge(chart, 1);
    const expected = get60Ganzhi((hourIdx + (chart.luckDirection === '顺' ? 1 : -1) + 600) % 60);
    expect(first).toBe(expected);
  });

  it('锁1：三种注记场景在命盘中均可达（全龄×60甲子扫描存在性）', () => {
    const chart = buildChart();
    let xiaoQing = 0, fuZai = 0, siJue = 0;
    for (let age = 1; age <= 120; age++) {
      for (let i = 0; i < 60; i++) {
        const tags = analyzeXiaoyunParallel(chart, age, '甲子', get60Ganzhi(i));
        for (const t of tags) {
          if (t.text.includes('生旺和合')) xiaoQing++;
          if (t.text.includes('浮灾')) fuZai++;
          if (t.text.includes('死绝之宫')) siJue++;
        }
      }
    }
    expect(xiaoQing).toBeGreaterThan(0);
    expect(fuZai).toBeGreaterThan(0);
    expect(siJue).toBeGreaterThan(0);
  });

  it('锁2：小运×太岁生旺和合→小庆句（干相生或比和+支六合或同支）', () => {
    const chart = buildChart();
    let found = false;
    for (let age = 1; age <= 120 && !found; age++) {
      const xy = xiaoyunGanzhiAtAge(chart, age);
      const xyEl = getElement(xy[0]);
      for (let i = 0; i < 60 && !found; i++) {
        const ln = get60Ganzhi(i);
        const lnEl = getElement(ln[0]);
        const ganOk = xyEl === lnEl ||
          // 相生（任一方向）：用元素对判
          [['木', '火'], ['火', '土'], ['土', '金'], ['金', '水'], ['水', '木']]
            .some(([a, b]) => (a === xyEl && b === lnEl) || (a === lnEl && b === xyEl));
        const zhiOk = xy[1] === ln[1] || LIU_HE[xy[1]] === ln[1];
        if (!ganOk || !zhiOk) continue;
        const tags = analyzeXiaoyunParallel(chart, age, '甲子', ln);
        const hit = tags.find((t) => t.text.includes('生旺和合'));
        if (hit) {
          found = true;
          expect(hit.text).toContain('小庆');
          expect(hit.text).toContain('烛神经段'); // 语证锚
          expect(hit.text).toContain('太嵗'); // 语料异体字 verbatim
          expect(hit.text).not.toContain('寿');
          expect(hit.text).not.toContain('夭');
        } else {
          // 若正例口径未命中（干相克优先分支），跳过继续扫描，不误判
          break;
        }
      }
    }
    expect(found).toBe(true);
  });

  it('锁3：小运×太岁干克+支冲→浮灾；大运亦逢冲且小运临死绝→发祸句', () => {
    const chart = buildChart();
    let fuZai = 0, faHuo = 0;
    for (let age = 1; age <= 120; age++) {
      const xy = xiaoyunGanzhiAtAge(chart, age);
      for (let i = 0; i < 60; i++) {
        const ln = get60Ganzhi(i);
        if (CLASH_MAP[xy[1]] !== ln[1]) continue;
        const xyEl = getElement(xy[0]);
        const lnEl = getElement(ln[0]);
        if (!(overcomesEl(xyEl, lnEl) || overcomesEl(lnEl, xyEl))) continue;
        // 大运取与太岁同支（保证 dayunBad=true，若小运临死绝则升级发祸）
        const dy = dyWithZhi(ln[1]);
        const tags = analyzeXiaoyunParallel(chart, age, dy, ln);
        for (const t of tags) {
          if (t.text.includes('发祸')) faHuo++;
          else if (t.text.includes('浮灾')) fuZai++;
          expect(t.text).not.toContain('寿');
          expect(t.text).not.toContain('夭');
        }
      }
    }
    expect(fuZai).toBeGreaterThan(0);
    expect(faHuo).toBeGreaterThan(0);
  });

  it('锁4：接线——generateAnnualReadings 逐年挂 xiaoyunTags 且 reading 含【小运并行】', () => {
    const chart = buildChart();
    const segs = generateAnnualReadings(chart);
    const all = segs.flatMap((s) => s.annualReadings);
    expect(all.length).toBeGreaterThan(0);
    for (const ar of all) {
      expect(Array.isArray(ar.xiaoyunTags)).toBe(true);
      if (ar.xiaoyunTags!.length > 0) {
        expect(ar.reading).toContain('【小运并行】');
      }
    }
    // 至少若干年命中（120 年大样本下限）
    expect(all.filter((a) => a.xiaoyunTags!.length > 0).length).toBeGreaterThan(10);
  });

  it('锁5：源码锚——语证逐字+诚实登记注释+纯注记不改评分', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_xiaoyun_parallel.ts'), 'utf-8');
    expect(src).toContain('夫大运司十年之休咎小运掌一嵗之灾祥');
    expect(src).toContain('童限未交大运专用此法。行死絶煞旺之宫，必有危难');
    expect(src).toContain('若小运与太嵗到生旺禄马贵人');
    expect(src).toContain('纯注记不改评分');
    expect(src).toContain('吉会/凶会'); // 未装登记
    // 不触碰评分：模块无 Score 写回
    expect(src).not.toContain('score +=');
    expect(src).not.toContain('score -=');
  });

  it('锁6：语料锚——L357-358/L349 原文在位', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
    expect(corpus).toContain('夫大运司十年之休咎小运掌一嵗之灾祥');
    expect(corpus).toContain('行死絶煞旺之宫必有危难');
    expect(corpus).toContain('若小运与太嵗到生旺禄马贵人一切吉神其年却有小庆');
  });
});

// 辅助：五行相克判定（与引擎 overcomes 同式，避免探针自写歧义）
function overcomesEl(a: string, b: string): boolean {
  const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  return KE[a] === b;
}

// 辅助：构造与指定支同支的合法大运干支（阳支配阳干）
function dyWithZhi(zhi: string): string {
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const GAN = '甲乙丙丁戊己庚辛壬癸';
  const zi = ZHI.indexOf(zhi);
  for (let g = 0; g < 10; g++) {
    if (g % 2 === zi % 2) return GAN[g] + zhi;
  }
  return '甲子';
}
