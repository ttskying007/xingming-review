import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { analyzeYongShen } from '../../src/engine/bazi/bazi_yongshen.ts';
import { analyzeJihuiXionghui } from '../../src/engine/bazi/bazi_xiaoyun_parallel.ts';
import { generateAnnualReadings } from '../../src/engine/bazi/bazi_annual_reading.ts';

/**
 * B3303 — 吉会/凶会装机锁（《三命通会》「吉会凶会」段，L1911）
 *
 * 语证锚（docs/gj/txt/sanming_tonghui.txt L1911，语料 OCR「吉防防防/防神」按形近辨读）：
 *   「窃详吉会凶会：如命喜财官印食禄马贵人，値大小运、歳君俱合会，决主大发富贵，谓之吉会；
 *    如命忌七煞、伤官、羊刃、亡劫，而大小运、流年俱合会，决主大发凶祸，谓之凶会。
 *    非专指三合会起一物言也。」
 *
 * 口径（本批简化实装，见台账六九七条）：大运/小运/流年三支各出一支构成完整三合局或三会局；
 * 局气五行属命喜（正/辅用神）→吉会，属忌神→凶会。纯注记不改评分。
 */

const LNG = 116.4;
const LAT = 39.9;
const TZ = 'Asia/Shanghai';

/** 1975 例（大运乙酉、流年 1985 己丑、小运癸巳 → 巳酉丑金局，金为用神） */
function buildChart() {
  return calculateBazi('1975-11-02 05:30:00', LNG, LAT, TZ, '男', false);
}

describe('B3303 吉会/凶会', () => {
  it('锁1：源码锚——语证逐字/三合会口径/未装登记/纯注记不改评分', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_xiaoyun_parallel.ts'), 'utf-8');
    expect(src).toContain('如命喜财官印食禄马贵人，値大小运、歳君俱合会');
    expect(src).toContain('如命忌七煞、');
    expect(src).toContain('非专指三合会起一物言也');
    expect(src).toContain('谓之吉会');
    expect(src).toContain('谓之凶会');
    // 诚实登记：六合/五合等其余「合会」形态未装
    expect(src).toContain('六合/五合等「非专指三合」的其余形态登记未装');
    expect(src).toContain('纯注记');
    expect(src).not.toContain('score +=');
    expect(src).not.toContain('score -=');
  });

  it('锁2：语料锚——原文三句在位（含 OCR 异体「防」）', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
    expect(corpus).toContain('窃详吉防防如命喜财官印食禄马贵人');
    expect(corpus).toContain('谓之吉会');
    expect(corpus).toContain('非专指三合会起一物言也');
  });

  it('锁3：三合局成局且局气为命喜 → 吉会（申子辰水局）', () => {
    const chart = buildChart();
    const hits = analyzeJihuiXionghui(chart, '甲申', '丙子', '戊辰', { xi: ['水'], ji: [] });
    expect(hits).toHaveLength(1);
    expect(hits[0].kind).toBe('吉会');
    expect(hits[0].ju).toBe('申子辰水局');
    expect(hits[0].element).toBe('水');
    expect(hits[0].text).toContain('大小运岁君俱合会');
    expect(hits[0].text).toContain('谓之吉会');
  });

  it('锁4：三会局成局且局气为命忌 → 凶会（寅卯辰木会）', () => {
    const chart = buildChart();
    const hits = analyzeJihuiXionghui(chart, '甲寅', '乙卯', '丙辰', { xi: ['水'], ji: ['木'] });
    expect(hits).toHaveLength(1);
    expect(hits[0].kind).toBe('凶会');
    expect(hits[0].ju).toBe('寅卯辰东方木会');
    expect(hits[0].text).toContain('谓之凶会');
  });

  it('锁5：不成局/不属喜忌/无大运/无喜忌 → 一律不注（不臆断）', () => {
    const chart = buildChart();
    // 局气金，但喜忌皆不含金
    expect(analyzeJihuiXionghui(chart, '乙酉', '己丑', '乙巳', { xi: ['水'], ji: ['火'] })).toHaveLength(0);
    // 仅两支（缺辰）不成局
    expect(analyzeJihuiXionghui(chart, '甲申', '丙子', '甲申', { xi: ['水'], ji: [] })).toHaveLength(0);
    // 三支互异但不成任何三合/三会
    expect(analyzeJihuiXionghui(chart, '甲子', '乙丑', '丙寅', { xi: ['水'], ji: ['木'] })).toHaveLength(0);
    // 起运前无大运 → 不判（原文限定「大小运、歳君俱合会」）
    expect(analyzeJihuiXionghui(chart, null, '丙子', '戊辰', { xi: ['水'], ji: [] })).toHaveLength(0);
    // 命喜命忌缺省/为空 → 不判
    expect(analyzeJihuiXionghui(chart, '甲申', '丙子', '戊辰', null)).toHaveLength(0);
    expect(analyzeJihuiXionghui(chart, '甲申', '丙子', '戊辰', { xi: [], ji: [] })).toHaveLength(0);
  });

  it('锁6：接线——年批挂 xiaoyunTags 且 reading 含【小运并行】；命喜取自用神', () => {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const ys = analyzeYongShen(chart, scoring);
    const xiSet = new Set([ys.primaryYongShen, ys.secondaryYongShen].filter(Boolean));

    const segs = generateAnnualReadings(chart, scoring);
    const all = segs.flatMap((s) => s.annualReadings);
    const hits = all.filter((a) => (a.xiaoyunTags || []).some((t) => t.includes('谓之吉会') || t.includes('谓之凶会')));
    expect(hits.length).toBeGreaterThan(0);
    // 「大发富贵/凶祸」不得年年滥报（标定：1975 例 80 年 7 次吉会）
    expect(hits.length).toBeLessThanOrEqual(12);

    for (const ar of hits) {
      expect(ar.reading).toContain('【小运并行】');
      for (const t of ar.xiaoyunTags || []) {
        if (!t.includes('谓之吉会') && !t.includes('谓之凶会')) continue;
        const m = t.match(/局气(\S+?)为命(喜|忌)/);
        expect(m).toBeTruthy();
        const [, element, kind] = m!;
        if (kind === '喜') expect(xiSet.has(element!)).toBe(true);
        else expect(element).toBe(ys.jiShen);
      }
    }
  });

  it('锁7：防滥报——无 scoring 时不判吉会/凶会（不用通用「财官印食」名单）', () => {
    const chart = buildChart();
    const all = generateAnnualReadings(chart).flatMap((s) => s.annualReadings);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((a) => !(a.xiaoyunTags || []).some((t) => t.includes('谓之吉会') || t.includes('谓之凶会')))).toBe(true);
  });
});
