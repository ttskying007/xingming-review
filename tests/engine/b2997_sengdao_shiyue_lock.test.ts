import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { assessCareerOracle } from '../../src/engine/ziwei/ziwei_career_oracle.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2997 — 僧道诗曰三首 + 术艺闲宫贪狼诗实装（卷三定命章诗面缺口补录）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L5619-5625）：
 *   僧道诗①「极居卯酉遇劫空，十人之命九为僧。道释岩泉皆有分，清闲幽静度平生」
 *   僧道诗②「命坐空乡定出家，文星相会实堪夸。若还文曲临身命，受荫清闲福可嘉」
 *   僧道诗③「天机七杀破梁同，羽客僧流命所逢。更若太阳兼帝座，伶仃孤克命方终」
 *   术艺诗①「闲宫贪狼何生业，不是屠人须打铁。诸般巧艺更能精，性好游牧并捕猎」
 * B1877 散文线（紫微卯酉劫空严判/武曲化忌加殺）已实装判定行，诗面为宽松归纳级：
 *   - 诗①比散文线宽松（不要求命无主星/羊火化忌/三宫有殺）；
 *   - 诗②空乡=命宫无主星+三方四正见昌曲（文星相会）；
 *   - 诗③严口径：天机/七杀/破军/天梁 ≥2 会身命三方+太阳或紫微（帝座）同会；
 *   - 术艺诗①闲宫（寅申巳亥/辰戌丑未）贪狼坐命+见殺；陷/不亮度→凶面措辞。
 * 纯注记级输出（career/verdict/quote），与 ziwei_patterns 格级不重复、无评分。
 */

function buildChart(y: number, m: number, d: number, hourIdx: number): ZiweiChart {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: ZHI[ld.year % 12], gender: 'male',
  });
}

describe('B2997 僧道诗曰三首+术艺闲宫贪狼诗', () => {
  it('锁1：僧道诗① 极居卯酉遇劫空——真锚 1944-8-10 h=10 紫贪@酉命+地劫同宫命中', () => {
    const chart = buildChart(1944, 8, 10, 10);
    const ming = chart.palaces[chart.mingGong];
    expect(['卯', '酉']).toContain(ming.dizhi);
    expect(ming.mainStars).toContain('紫微');
    expect([...ming.shaStars, ...ming.miscStars].some((s) => ['地劫', '地空'].includes(s))).toBe(true);
    const hits = assessCareerOracle(chart).filter((n) => n.quote.includes('极居卯酉遇劫空'));
    expect(hits.length).toBe(1);
    expect(hits[0].career).toBe('僧道');
    expect(hits[0].quote).toContain('十人之命九为僧');
    expect(hits[0].quote).toContain('清闲幽静度平生');
    expect(hits[0].verdict).toContain('诗面归纳');
  });

  it('锁2：僧道诗② 命坐空乡+文星相会——真锚 1981-2-8 h=4 命宫无主星见昌曲', () => {
    const chart = buildChart(1981, 2, 8, 4);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.mainStars.length).toBe(0); // 空乡
    const hits = assessCareerOracle(chart).filter((n) => n.quote.includes('命坐空乡定出家'));
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0].quote).toContain('受荫清闲福可嘉');
  });

  it('锁3：僧道诗③ 羽客僧流——真锚 1981-2-8 h=1 七杀破军会身命+帝座', () => {
    const chart = buildChart(1981, 2, 8, 1);
    const hits = assessCareerOracle(chart).filter((n) => n.quote.includes('羽客僧流'));
    expect(hits.length).toBe(1);
    expect(hits[0].quote).toContain('伶仃孤克命方终');
    expect(hits[0].verdict).toContain('帝座'); // 见紫微（帝座）分支措辞
  });

  it('锁4：术艺诗① 闲宫贪狼——真锚 1985-2-8 h=11 闲宫贪狼坐命见殺', () => {
    const chart = buildChart(1985, 2, 8, 11);
    const ming = chart.palaces[chart.mingGong];
    expect(['寅', '申', '巳', '亥', '辰', '戌', '丑', '未']).toContain(ming.dizhi);
    expect([...ming.mainStars, ...ming.auxStars]).toContain('贪狼');
    const hits = assessCareerOracle(chart).filter((n) => n.quote.includes('闲宫贪狼'));
    expect(hits.length).toBe(1);
    expect(hits[0].career).toBe('术艺');
    expect(hits[0].quote).toContain('不是屠人须打铁');
    expect(hits[0].quote).toContain('性好游牧并捕猎');
  });

  it('锁5：判义守门——非卯酉紫微不出诗①；命宫有主星不出诗②；无殺闲宫贪狼不出术艺诗', () => {
    // 1986-2-8 h=5 午宫紫微（非卯酉）→无诗①
    const c1 = assessCareerOracle(buildChart(1986, 2, 8, 5));
    expect(c1.some((n) => n.quote.includes('极居卯酉遇劫空'))).toBe(false);
    // 1981-2-8 h=1 子宫地劫有主星（天机？）→诗②不要求主星，但空乡条件=mainStars 空——验证非空乡不出
    const c2 = buildChart(1981, 2, 8, 1);
    if (c2.palaces[c2.mingGong].mainStars.length > 0) {
      expect(assessCareerOracle(c2).some((n) => n.quote.includes('命坐空乡定出家'))).toBe(false);
    }
    // 1990-2-8 h=3 申宫破军（非闲宫贪狼）→无术艺诗①
    expect(assessCareerOracle(buildChart(1990, 2, 8, 3)).some((n) => n.quote.includes('闲宫贪狼'))).toBe(false);
  });

  it('锁6：源码锚——四诗句逐字+散文线互补声明+亮度凶面+B2996 天空同位参考', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_career_oracle.ts'), 'utf-8');
    expect(src).toContain('极居卯酉遇劫空，十人之命九为僧。道释岩泉皆有分，清闲幽静度平生');
    expect(src).toContain('命坐空乡定出家，文星相会实堪夸。若还文曲临身命，受荫清闲福可嘉');
    expect(src).toContain('天机七杀破梁同，羽客僧流命所逢。更若太阳兼帝座，伶仃孤克命方终');
    expect(src).toContain('闲宫贪狼何生业，不是屠人须打铁。诸般巧艺更能精，性好游牧并捕猎');
    expect(src).toContain('B2997 僧道诗曰三首'); // 头注释锚
    expect(src).toContain('诗面为宽松星象归纳'); // 互补声明
    expect(src).toContain('凶面尤甚'); // 亮度凶面措辞分支
    expect(src).toContain("getBrightness('贪狼', ming)"); // 亮度接入
  });
});
