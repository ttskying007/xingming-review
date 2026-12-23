/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微流月事件引擎 + 事件规则表测试（P0.4）
 *
 * 覆盖：
 *   - 规则表完整性（31 条，六域全覆盖；B368 增补羊陀迭并、B1167 增补流羊陀坐父母宫、B1218 增补单忌轻档 zw-wealth-005）
 *   - 流月盘宫位推导（流月命宫 → 事项宫顺布）
 *   - 单触发谓词（palaceStar / palaceZihua / palaceSha / brightness / flowSihuaInto）
 *   - buildZiweiMonthlyEvents 主流程（12 月、全年汇总、概率范围）
 *   - ziweiReportToEventWindows 桥接（EventWindow 契约）
 */

import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import {
  ZIWEI_EVENT_RULES,
  evaluateRule,
  evaluateTrigger,
  getFlowPalaceIndex,
  getFlowMonthMingGong,
  rulesByDomain,
  getZiweiEventRule,
  type ZiweiEventTriggerContext,
} from '../../src/engine/ziwei/ziwei_event_rules.ts';
import {
  buildZiweiMonthlyEvents,
  ziweiReportToEventWindows,
} from '../../src/engine/ziwei/ziwei_monthly_event.ts';

/** 构造一个固定紫微盘（甲子年、农历3月15、午时、男） */
function buildChart(): ZiweiChart {
  return calculateZiweiChart({
    lunarYear: 1984,
    lunarMonth: 3,
    lunarDay: 15,
    hour: 5, // 午时
    yearGan: '甲',
    yearZhi: '子',
    gender: 'male',
    ziweiMode: 'sanhe',
  });
}

/** 构造触发上下文（某年某流月） */
function mkCtx(chart: ZiweiChart, year: number, lunarMonth: number): ZiweiEventTriggerContext {
  const yearGanIdx = ((year - 4) % 10 + 10) % 10;
  const yearZhiIdx = ((year - 4) % 12 + 12) % 12;
  const yearGan = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'][yearGanIdx];
  const yearZhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][yearZhiIdx];
  return { chart, liunianGan: yearGan, liunianZhi: yearZhi, lunarMonth, age: 40 };
}

describe('ziwei_event_rules 规则表', () => {
  it('规则表完整：32 条且六域全覆盖（B368 增补 diebing、B1167 增补 parent-003、B1218 增补 wealth-005、B1242 增补 birth-003）', () => {
    expect(ZIWEI_EVENT_RULES.length).toBe(35); // B1167 zw-parent-003；B1218 zw-wealth-005；B1242 zw-birth-003；B1415 zw-study-003；B1419 zw-study-004
    const domains = new Set(ZIWEI_EVENT_RULES.map(r => r.domain));
    for (const d of ['marriage', 'wealth', 'career', 'health', 'migration', 'legal', 'study']) {
      expect(domains.has(d as never), `缺少领域 ${d}`).toBe(true);
    }
  });

  it('规则 ID 唯一且符合命名规范', () => {
    const ids = ZIWEI_EVENT_RULES.map(r => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^zw-[a-z]+-\d{3}$/);
    }
  });

  it('每条规则含条件说明与理论依据（真实规则红线）', () => {
    for (const rule of ZIWEI_EVENT_RULES) {
      expect(rule.conditionText.length).toBeGreaterThan(10);
      expect(rule.basis.length).toBeGreaterThan(5);
      expect(rule.baseProb).toBeGreaterThan(0);
      expect(rule.baseProb).toBeLessThanOrEqual(0.7);
    }
  });

  it('rulesByDomain / getZiweiEventRule 查询', () => {
    expect(rulesByDomain('marriage').length).toBeGreaterThanOrEqual(5);
    expect(rulesByDomain('wealth').length).toBeGreaterThanOrEqual(4);
    const r = getZiweiEventRule('zw-marriage-001');
    expect(r?.name).toContain('婚恋缔结');
    expect(getZiweiEventRule('zw-nonexistent')).toBeUndefined();
  });
});

describe('ziwei_event_rules 触发评估', () => {
  it('流月盘事项宫索引：夫妻宫 = 流月命宫 - 2（逆转布，B229 勘误：旧断言顺布与《全书》第二十一相反）', () => {
    const chart = buildChart();
    const ctx = mkCtx(chart, 2026, 3);
    const mingGong = getFlowMonthMingGong(ctx);
    const fuqi = getFlowPalaceIndex(ctx, '夫妻');
    expect(fuqi).toBe((mingGong - 2 + 12) % 12);
    const cainao = getFlowPalaceIndex(ctx, '财帛');
    expect(cainao).toBe((mingGong - 4 + 12) % 12);
  });

  it('palaceStar：命中与未命中', () => {
    const chart = buildChart();
    const ctx = mkCtx(chart, 2026, 3);
    // 探测夫妻宫实际星曜，构造必然命中的触发
    const fuqiIdx = getFlowPalaceIndex(ctx, '夫妻');
    const fuqiPalace = chart.palaces[fuqiIdx];
    const present = [...fuqiPalace.mainStars, ...fuqiPalace.auxStars, ...fuqiPalace.shaStars, ...fuqiPalace.miscStars];
    if (present.length > 0) {
      const hit = evaluateTrigger({ type: 'palaceStar', palace: '夫妻', stars: [present[0]] }, ctx);
      expect(hit.hit).toBe(true);
    }
    const miss = evaluateTrigger({ type: 'palaceStar', palace: '夫妻', stars: ['不存在的星曜'] }, ctx);
    expect(miss.hit).toBe(false);
  });

  it('palaceZihua：四化命中与未命中', () => {
    const chart = buildChart();
    const ctx = mkCtx(chart, 2026, 3);
    // 探测各宫四化，验证评估器
    let sawHit = false;
    let sawMiss = false;
    for (const palaceName of ['夫妻', '财帛', '官禄', '疾厄', '迁移', '命宫']) {
      const idx = getFlowPalaceIndex(ctx, palaceName);
      const palace = chart.palaces[idx];
      if (palace.sihua.length > 0) {
        sawHit = true;
        const hit = evaluateTrigger({ type: 'palaceZihua', palace: palaceName, zihua: palace.sihua }, ctx);
        expect(hit.hit).toBe(true);
        expect(hit.evidence.length).toBeGreaterThan(0);
      } else {
        sawMiss = true;
        const miss = evaluateTrigger({ type: 'palaceZihua', palace: palaceName, zihua: ['化忌'] }, ctx);
        expect(miss.hit).toBe(false);
      }
    }
    expect(sawHit).toBe(true); // 甲年四化必有
  });

  it('palaceSha / brightness / flowSihuaInto 评估器可运行', () => {
    const chart = buildChart();
    const ctx = mkCtx(chart, 2026, 3);

    const sha = evaluateTrigger({ type: 'palaceSha', palace: '疾厄', sha: ['擎羊', '陀罗'] }, ctx);
    expect(typeof sha.hit).toBe('boolean');

    const bri = evaluateTrigger({ type: 'brightness', palace: '官禄', levels: ['庙', '旺'] }, ctx);
    expect(typeof bri.hit).toBe('boolean');

    const flow = evaluateTrigger({ type: 'flowSihuaInto', palace: '夫妻', hua: ['lu'] }, ctx);
    expect(typeof flow.hit).toBe('boolean');
    if (flow.hit) {
      expect(flow.evidence.length).toBeGreaterThan(0);
    }
  });

  it('evaluateRule：triggers 全部命中才触发', () => {
    const chart = buildChart();
    const ctx = mkCtx(chart, 2026, 3);
    // 一个不可能命中的规则（含不存在的星曜）
    const rule = {
      id: 'zw-test-001',
      eventType: 'CAREER_RISE',
      domain: 'career',
      name: '测试规则',
      baseProb: 0.5,
      triggers: [
        { type: 'palaceStar', palace: '官禄', stars: ['不存在的星曜'] },
        { type: 'brightness', palace: '官禄', levels: ['庙'] },
      ],
      conditionText: '测试条件说明，长度满足要求。',
      basis: '《测试经典》',
      auspicious: true,
    };
    const res = evaluateRule(rule, ctx);
    expect(res.hit).toBe(false);
    expect(res.evidence).toEqual([]);
  });
});

describe('buildZiweiMonthlyEvents 主流程', () => {
  it('12 个月全部产出，含流月干支与命宫', () => {
    const chart = buildChart();
    const report = buildZiweiMonthlyEvents(chart, 2026, { age: 40 });
    expect(report.months).toHaveLength(12);
    expect(report.yearGanZhi).toMatch(/^[\u4e00-\u9fff]{2}$/);
    for (const m of report.months) {
      expect(m.month).toBeGreaterThanOrEqual(1);
      expect(m.month).toBeLessThanOrEqual(12);
      expect(m.ganZhi).toMatch(/^[\u4e00-\u9fff]{2}$/);
      expect(m.mingGongPalace.length).toBeGreaterThan(0);
      expect(m.compositeScore).toBeGreaterThanOrEqual(0);
      expect(m.compositeScore).toBeLessThanOrEqual(1);
    }
  });

  it('全年至少命中一条事件（甲年四化+常见星曜组合）', () => {
    const chart = buildChart();
    const report = buildZiweiMonthlyEvents(chart, 2026, { age: 40 });
    const totalEvents = report.months.reduce((s, m) => s + m.events.length, 0);
    expect(totalEvents).toBeGreaterThan(0);
    expect(report.yearlySummary.length).toBeGreaterThan(0);
  });

  it('确定性：同输入两次产出一致（全字段）', () => {
    const chart = buildChart();
    const first = buildZiweiMonthlyEvents(chart, 2026, { age: 40 });
    const again = buildZiweiMonthlyEvents(chart, 2026, { age: 40 });
    expect(first).toEqual(again);
  });

  it('事件概率在 [0.05, 0.95] 且含证据链', () => {
    const chart = buildChart();
    const report = buildZiweiMonthlyEvents(chart, 2026, { age: 40 });
    for (const m of report.months) {
      for (const ev of m.events) {
        expect(ev.probability).toBeGreaterThanOrEqual(0.05);
        expect(ev.probability).toBeLessThanOrEqual(0.95);
        expect(ev.confidence).toBeGreaterThanOrEqual(0.5);
        expect(ev.evidence.length).toBeGreaterThan(0);
        expect(ev.palace.endsWith('宫')).toBe(true);
      }
    }
  });

  it('minProbability 过滤生效', () => {
    const chart = buildChart();
    const all = buildZiweiMonthlyEvents(chart, 2026, { age: 40, minProbability: 0 });
    const filtered = buildZiweiMonthlyEvents(chart, 2026, { age: 40, minProbability: 0.5 });
    const allCount = all.months.reduce((s, m) => s + m.events.length, 0);
    const filteredCount = filtered.months.reduce((s, m) => s + m.events.length, 0);
    expect(filteredCount).toBeLessThanOrEqual(allCount);
  });

  it('monthFilter 仅返回指定月份', () => {
    const chart = buildChart();
    const report = buildZiweiMonthlyEvents(chart, 2026, { age: 40, monthFilter: [3, 7] });
    expect(report.months.map(m => m.month).sort()).toEqual([3, 7]);
  });

  it('yearlySummary 按概率降序', () => {
    const chart = buildChart();
    const report = buildZiweiMonthlyEvents(chart, 2026, { age: 40 });
    for (let i = 1; i < report.yearlySummary.length; i++) {
      expect(report.yearlySummary[i - 1].maxProbability)
        .toBeGreaterThanOrEqual(report.yearlySummary[i].maxProbability);
    }
    expect(report.yearlySummary.length).toBeGreaterThan(0);
  });
});

describe('ziweiReportToEventWindows 桥接', () => {
  it('转换为 EventWindow 契约（含系统标注 ziwei）', () => {
    const chart = buildChart();
    const report = buildZiweiMonthlyEvents(chart, 2026, { age: 40 });
    const windows = ziweiReportToEventWindows(report, 1984);
    expect(windows.length).toBe(report.yearlySummary.length);
    for (const w of windows) {
      expect(w.sourceSystems).toEqual(['ziwei']);
      expect(w.systemDetails.length).toBe(1);
      expect(w.systemDetails[0].system).toBe('ziwei');
      expect(w.probability).toBeGreaterThan(0);
      expect(w.probability).toBeLessThanOrEqual(1);
      // 流月不独立判事件（用户拍板）：主轴年窗不落 month，应期在 detail 叙述
      expect(w.month).toBeUndefined();
      expect(w.systemDetails[0].detail).toContain('应期');
      expect(w.age).toBe(42); // 2026 - 1984
    }
  });
});
