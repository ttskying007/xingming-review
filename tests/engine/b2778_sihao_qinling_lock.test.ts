import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';

/**
 * B2778 — 流年四耗侵凌锁（台账 六百三十九）
 * 语证锚（《张果星宗·通元赋》郑希诚注）：
 *   L1036「福禄相随」段：「若值四耗侵凌，八座空陷，必主破祖亡家，没齿贫穷……
 *   四耗者大小、天地、四耗守于田财二宫，又官福身命等星并皆空陷，必主破祖、亡家、
 *   伤财、劫盗、奔忙、劳碌」；
 *   L1039「德星崇勋」段：「小耗大耗值天地，耗忌守田财。此论诸杀总格。
 *   大小天地四耗，若临二四之宫，难免伤财之祸」。
 * 取法：大耗=驾前第 7 支（岁破大耗同宫，B93 同源）、小耗=驾前第 6 支（死符小耗同宫）、
 *   天耗/地耗=getZhangguoYueshen 月建六神（B451 同源）；四耗支落流年盘田宅/财帛宫
 *   ≥1 耗→单耗「耗临田财」注；≥2 耗→「四耗侵凌」；≥2 耗+命/身宫支空亡→
 *   「八座空陷」破祖亡家加强句（isKongwangLimit 八字旬空同源）。
 * 黄金锚（探针实测）：1986-02-08 10:00 盘（田未财酉命戌）→ 2024 甲辰年
 *   小耗（辰年+5=酉? 大耗辰+6=亥；实测 detail=小耗、地耗守田未财酉）+八座空陷；
 *   1990-07-14 盘 → 2026 丙午年大耗临田财（单耗）。
 */

describe('B2778 流年四耗侵凌', () => {
  const chartA = generateAstroChart('1986-02-08 10:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
  const chartB = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：单耗注——1990 盘 2026 大耗临田财（语证原文锚）', () => {
    const r = analyzeQizhengLiunianYear(chartB, 2026)!;
    expect(r.sihaoQinling).toBeTruthy();
    expect(r.sihaoQinling!.ge).toContain('大耗临田财');
    expect(r.sihaoQinling!.detail).toContain('守田宅/财帛宫');
    expect(r.sihaoQinling!.note).toContain('耗忌守田财');
    expect(r.sihaoQinling!.note).toContain('难免伤财之祸');
  });

  it('锁2：双耗+八座空陷加强句——1986 盘 2024（探针实测锚）', () => {
    const r = analyzeQizhengLiunianYear(chartA, 2024)!;
    expect(r.sihaoQinling).toBeTruthy();
    expect(r.sihaoQinling!.ge).toContain('四耗侵凌');
    expect(r.sihaoQinling!.ge).toContain('八座空陷');
    expect(r.sihaoQinling!.detail).toContain('落空亡——八座空陷');
    expect(r.sihaoQinling!.note).toContain('必主破祖亡家');
    expect(r.sihaoQinling!.note).toContain('L1036');
  });

  it('锁3：门控——单耗年不套四耗侵凌/八座空陷 ge（1986 盘 2025 地耗单耗年）', () => {
    const r = analyzeQizhengLiunianYear(chartA, 2025)!;
    expect(r.sihaoQinling).toBeTruthy();
    expect(r.sihaoQinling!.ge).toEqual(['地耗临田财']); // 单耗：仅「耗临田财」型
    expect(r.sihaoQinling!.ge).not.toContain('四耗侵凌');
    expect(r.sihaoQinling!.ge).not.toContain('八座空陷');
    expect(r.sihaoQinling!.note).toContain('耗忌守田财');
  });

  it('锁4：耗星取位口径——大耗=太岁+6/小耗=太岁+5（B93 驾前表同源）', () => {
    // 2024 甲辰：大耗=戌+? 辰+6=戌、小耗=辰+5=酉。1986 盘财帛=酉 → 小耗落财✓（detail 锚）
    const r = analyzeQizhengLiunianYear(chartA, 2024)!;
    expect(r.sihaoQinling!.detail).toContain('小耗');
    expect(r.sihaoQinling!.detail).toContain('田未财酉');
  });

  it('锁5：return 透出+类型字段+语证源锚', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf-8');
    expect(src).toContain('B2778 四耗侵凌注记');
    expect(src).toContain('sihaoQinling,'); // return 透出
    const r = analyzeQizhengLiunianYear(chartB, 2026)!;
    expect(r).toHaveProperty('sihaoQinling');
  });
});
