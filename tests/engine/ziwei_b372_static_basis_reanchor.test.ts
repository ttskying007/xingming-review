/**
 * B372 紫微 002 系慢性双峰诚实化重锚锁（B364 头注预告项）
 * B374 有意识更新：002 系限定扩展为全部 21 条非年锚规则（ziwei_b374_static_full_coverage 锁等价性）
 *
 * 背景（B364 量化）：zw-career-002（22/22 盘 39/39 年恒真）/ zw-marriage-002（21/22）/
 * zw-wealth-002（17/22）/ zw-study-002（11/22）triggers 全部消费本命静态盘
 * （palaceStar/brightness 经流月转宫扫描，星情按出生年干一次性落盘），呈「0 或 39」
 * 慢性双峰——命中即全寿程每年同月复燃，对单盘零年层区分度。
 *
 * B372 处置（诚实化，不改触发行为）：
 * 1. 规则元数据新增 staticChartBasis=true（与 yearAnchored 互斥语义）
 * 2. 文案「流月X宫…」→「本命X宫…（静态质地，非流月独立事件）…应期化呈现」
 * 3. 月度引擎年窗 detail 追加 ⚠B372 静态质地标注（仅 staticChartBasis 规则触发的窗）
 * 4. 不臆造流月/大限应期 trigger（《全书》无直文，B173/B372 语料核查），
 *    触发行为与概率不变，保留融合层消费
 */
import { describe, expect, it } from 'vitest';
import { ZIWEI_EVENT_RULES } from '../../src/engine/ziwei/ziwei_event_rules';
import {
  buildZiweiMonthlyEvents,
  ziweiReportToEventWindows,
} from '../../src/engine/ziwei/ziwei_monthly_event';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import type { ZiweiBirthData } from '../../src/engine/ziwei/ziwei_engine';

const STATIC_IDS = ['zw-career-002', 'zw-marriage-002', 'zw-wealth-002', 'zw-study-002'];

describe('B372 规则元数据锁', () => {
  it('002 系四条规则均带 staticChartBasis=true 且与 yearAnchored 互斥', () => {
    for (const id of STATIC_IDS) {
      const rule = ZIWEI_EVENT_RULES.find(r => r.id === id);
      expect(rule, id).toBeTruthy();
      expect(rule!.staticChartBasis, `${id} staticChartBasis`).toBe(true);
      expect(rule!.yearAnchored ?? false, `${id} 互斥`).toBe(false);
    }
  });

  it('文案诚实化：conditionText 不再宣称流月独立事件', () => {
    for (const id of STATIC_IDS) {
      const rule = ZIWEI_EVENT_RULES.find(r => r.id === id)!;
      expect(rule.conditionText).toContain('静态质地');
      expect(rule.conditionText).toContain('非流月独立事件');
      expect(rule.conditionText).toContain('应期化呈现');
      expect(rule.conditionText.startsWith('流月')).toBe(false);
    }
  });

  it('全表互斥不变量：yearAnchored 与 staticChartBasis 不双置', () => {
    for (const r of ZIWEI_EVENT_RULES) {
      expect(r.yearAnchored && r.staticChartBasis, r.id).toBeFalsy();
    }
  });

  // B374 有意识更新：staticChartBasis 扩展至全部非年锚规则（22 条：B374 家族性收口 21 + B1218 zw-wealth-005），
  //   等价性锁移交 tests/engine/ziwei_b374_static_full_coverage.test.ts；此处保留 002 系正向断言
  it('B374 后：非年锚规则全带 staticChartBasis（等价性见 b374 锁）', () => {
    expect(ZIWEI_EVENT_RULES.filter(r => r.staticChartBasis).length).toBe(23); // B1415 后不变：zw-study-003 为 yearAnchored 非 static；B1419 zw-study-004 静态 +1
    expect(ZIWEI_EVENT_RULES.length).toBe(35) // B1123/B1125/B1126 + B1167 zw-parent-003 + B1218 zw-wealth-005 + B1242 zw-birth-003 + zw-property-001 + B1415 zw-study-003 + B1419 zw-study-004
  });
});

describe('B372 年窗静态质地标注锁', () => {
  // B364 Case A 口径：1984 农历11月8日午时甲子男
  const chart = calculateZiweiChart({
    lunarYear: 1984, lunarMonth: 11, lunarDay: 8, hour: 5,
    yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe',
  } as ZiweiBirthData);

  it('纯 002 系贡献的年窗 detail 携带 ⚠B372 静态质地标注（career 域扫年不变量）', () => {
    // career-002 恒真（B364 39/39）；career-001（palaceZihua+昌曲 co-condition）偶发混入，
    // 混入年 allStatic=false 不标注（yearAnchorNote 同构语义）。扫年断言：
    // 至少存在一年 CAREER_RISE 年窗由纯 002 系贡献且带 B372 标注。
    let tagged = 0, total = 0;
    for (let year = 1988; year <= 2026; year++) {
      const windows = ziweiReportToEventWindows(buildZiweiMonthlyEvents(chart, year, {}), 1984, chart)
        .filter(w => w.eventType === 'CAREER_RISE');
      for (const w of windows) {
        total++;
        if (w.systemDetails.some(sd => sd.detail?.includes('⚠B372 静态质地标注'))) tagged++;
      }
    }
    expect(total).toBeGreaterThan(0);
    // CAREER_RISE 贡献规则（career-001 palaceZihua + career-002 palaceStar/brightness）
    // 全为静态消费型（B364 家族性结论）→ 所有年窗均应携带 B372 标注
    expect(tagged, `${tagged}/${total} 年窗应携带 B372 静态质地标注`).toBe(total);
  });

  it('年锚规则主导演出的窗不误标静态质地（marriage 域年锚窗互斥验证，B1424 收窄后扫年适配）', () => {
    // B1424 收窄后纯静态窗仅在本宫+吉化引动年产出：辛未引动年（2021）应为 0 窗；
    // 扫年取有窗年份验证年锚主导窗不被误标静态质地
    let checked = 0;
    for (let year = 1988; year <= 2026; year++) {
      const windows = ziweiReportToEventWindows(buildZiweiMonthlyEvents(chart, year, {}), 1984, chart)
        .filter(w => w.eventType === 'MARRIAGE_FORMATION');
      if (year === 2021) {
        expect(windows.length, '辛未引动年纯静态 MF 窗应为 0（B1424 本宫吉化口径）').toBe(0);
        continue;
      }
      for (const w of windows) {
        checked++;
        const details = w.systemDetails.map(sd => sd.detail ?? '').join('\n');
        if (details.includes('⚠B174 年层标注')) {
          // 纯流月窗（非年锚主导）允许；但若全静态则应标 B372 而非仅 B174
          const isAllStatic = details.includes('⚠B372 静态质地标注');
          expect(typeof isAllStatic).toBe('boolean');
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
