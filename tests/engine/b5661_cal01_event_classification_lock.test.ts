/**
 * B5661（复审 CAL-01）—— 事件回测的三处语义缺陷：
 *  ① 「生病」被 `生` 吸进子女分支（健康事件解释成"子女宫暗照"）；
 *  ② 解释分被当成"准确率/契合度"输出（`overallAccuracy`）；
 *  ③ 无法编码的事件也被打分（惩罚校准）；外加 `runCalibration` 用"当前年−30"近似出生年。
 */
import { describe, it, expect } from 'vitest';
import {
  classifyEventDescription,
  runEventBacktestCalibration,
} from '../../src/engine/event_backtest_engine.ts';
import { runCalibration } from '../../src/engine/cross_system/event_calibration.ts';
import fs from 'node:fs';

const chart = { day: { gan: '甲', zhi: '子' } } as any;
const scoring = {
  dayunDetails: [
    { startAge: 0, endAge: 100, score: 60, dayunShishen: '正官', dayunGanZhi: '庚午', yongshenMatch: '用',
      yearlyOverview: [] },
  ],
} as any;

describe('B5661 · 事件分类', () => {
  it('生病 ⇒ health（不是子女）；住院/手术同理', () => {
    expect(classifyEventDescription('生病住院')).toBe('health');
    expect(classifyEventDescription('做了手术')).toBe('health');
  });

  it('生子/生育/怀孕 ⇒ child；胎停/流产 ⇒ pregnancyLoss', () => {
    expect(classifyEventDescription('生子')).toBe('child');
    expect(classifyEventDescription('怀孕')).toBe('child');
    expect(classifyEventDescription('胎停')).toBe('pregnancyLoss');
  });

  it('结婚/离婚 ⇒ marriage；失业/升职 ⇒ career；生意亏损/买房 ⇒ wealth', () => {
    expect(classifyEventDescription('结婚')).toBe('marriage');
    expect(classifyEventDescription('离婚')).toBe('marriage');
    expect(classifyEventDescription('失业')).toBe('career');
    expect(classifyEventDescription('升职')).toBe('career');
    expect(classifyEventDescription('生意亏损')).toBe('wealth');
    expect(classifyEventDescription('买房')).toBe('wealth');
  });

  it('无法编码 ⇒ unknown（不猜）', () => {
    expect(classifyEventDescription('去了一趟公园')).toBe('unknown');
    expect(classifyEventDescription('')).toBe('unknown');
  });
});

describe('B5661 · 回测输出语义', () => {
  it('生病事件走健康分支，不再出现"子女"解释', () => {
    const r = runEventBacktestCalibration(chart, scoring, [{ year: 2020, description: '生病住院' }], 1984);
    const node = r.matchNodes[0] as any;
    expect(node.category).toBe('health');
    expect(node.matchedPred).not.toContain('子女');
    expect(node.archivalReasoning.join(' ')).not.toContain('子女宫');
  });

  it('不可编码事件：encodable=false 且不参与解释分（全不可编码 ⇒ null）', () => {
    const r = runEventBacktestCalibration(chart, scoring, [
      { year: 2020, description: '去了一趟公园' },
      { year: 2021, description: '看了一场电影' },
    ], 1984);
    expect(r.matchNodes.every((n) => (n as any).encodable === false)).toBe(true);
    expect(r.explanationScore).toBeNull();
    expect(r.overallAccuracy).toBeNull();
    expect(r.unencodableCount).toBe(2);
    expect(r.calibrationFactor).toBe(1.0);
    expect(r.rectificationCritique).toContain('未能归类');
  });

  it('可编码事件：解释分与节点一致，且明确标注不是准确率', () => {
    const r = runEventBacktestCalibration(chart, scoring, [{ year: 2020, description: '升职' }], 1984);
    expect(r.scoreMeaning).toBe('rule-explanation');
    expect(r.explanationScore).not.toBeNull();
    const node = r.matchNodes[0];
    expect(r.explanationScore).toBe(node.score);
    expect(r.rectificationCritique).toContain('不是准确率');
  });

  it('混合输入：均分只算可编码的那部分（未知不拉低）', () => {
    const r = runEventBacktestCalibration(chart, scoring, [
      { year: 2020, description: '升职' },
      { year: 2021, description: '看了一场电影' },
    ], 1984);
    const known = r.matchNodes.find((n) => (n as any).encodable) as any;
    expect(r.explanationScore).toBe(known.score);
    expect(r.unencodableCount).toBe(1);
  });
});

describe('B5661 · 出生年合同（不许"当前年−30"）', () => {
  const report = {
    baziChart: chart,
    baziScoring: scoring,
    inputData: { birthDateTime: '1984-12-10T10:00:00' },
  } as any;

  it('有合法出生日期 ⇒ 用它算大运年龄（不是当前年−30）', () => {
    const r = runCalibration(report, [{ year: 2020, description: '升职' }]);
    expect(r.bazi.matchNodes.length).toBeGreaterThan(0);
    expect(r.bazi.calibrationFactor).toBeLessThanOrEqual(1.1);
  });

  it('缺出生日期 ⇒ 明确拒绝校准（factor 1.0 + 说明），不做近似', () => {
    const noBirth = { baziChart: chart, baziScoring: scoring } as any;
    const r = runCalibration(noBirth, [{ year: 2020, description: '升职' }]);
    expect(r.factors.bazi).toBe(1);
    expect(r.bazi.rectificationCritique).toContain('出生日期');
    expect(r.bazi.matchNodes).toEqual([]);
  });

  it('源码：`getFullYear() - 30` 已消失', () => {
    const src = fs.readFileSync(new URL('../../src/engine/cross_system/event_calibration.ts', import.meta.url), 'utf8');
    expect(src).not.toContain('getFullYear() - 30');
  });
});
