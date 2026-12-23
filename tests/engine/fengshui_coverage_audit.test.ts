/**
 * 风水古籍条文覆盖度审计测试（B 线）
 *
 * 真实运行 runCoverageAudit 并输出完整报告，
 * 同时对条文库健康度做基线断言。
 */
import { describe, it, expect } from 'vitest';
import { runCoverageAudit, formatCoverageReport, WIRING_REGISTRY } from '../../src/engine/fengshui/passages/coverage_audit';
import {
  buildSourceLedger, listReplenishPriorities,
  CORE_CLASSIC_TARGETS, ZERO_RULE_SOURCE_BASELINE,
} from '../../src/engine/fengshui/passages/source_registry';
import { executePassageRules, calculateYangAdjustment } from '../../src/engine/fengshui/passage_rule_engine';

describe('风水条文覆盖度审计', () => {
  const report = runCoverageAudit();

  it('输出完整审计报告', () => {
    // 打印到测试输出，供人工核对缺口
    // eslint-disable-next-line no-console
    console.log('\n' + formatCoverageReport(report) + '\n');
    expect(report.total).toBeGreaterThan(0);
  });

  it('条文总量达到规模基线（≥5000条）', () => {
    expect(report.total).toBeGreaterThanOrEqual(5000);
  });

  it('无重复条文ID', () => {
    expect(report.issues.duplicateIds).toEqual([]);
  });

  it('无空文本条文', () => {
    expect(report.issues.emptyText).toBe(0);
  });

  it('所有条文均有 source 与验证标注', () => {
    expect(report.issues.missingSource).toBe(0);
    expect(report.issues.missingVerification).toBe(0);
  });

  it('可执行规则覆盖率 ≥ 50%', () => {
    expect(report.ruleCoverage.ratio).toBeGreaterThanOrEqual(0.5);
  });

  it('验证状态取值合法', () => {
    const legal = new Set(['verified_original', 'paraphrased', 'inferred', 'modern_composition']);
    for (const key of Object.keys(report.byVerification)) {
      expect(legal.has(key), `非法验证状态: ${key}`).toBe(true);
    }
  });
});

describe('接线追溯矩阵（书籍→规则→接线点）', () => {
  const report = runCoverageAudit();

  it('矩阵含 yin/yang/shop/residential 四模块，且各有接线点', () => {
    const modules = ['yin', 'yang', 'shop', 'residential'] as const;
    for (const m of modules) {
      expect(report.wiring.byModule[m], `缺模块 ${m}`).toBeDefined();
      expect(report.wiring.byModule[m].points, `模块 ${m} 无接线点`).toBeGreaterThanOrEqual(1);
      expect(report.wiring.byModule[m].applicableRules, `模块 ${m} 无适用规则`).toBeGreaterThan(0);
    }
    // 四模块均至少有一个「参与计算」接线点
    for (const m of modules) {
      const hasCompute = WIRING_REGISTRY.some(wp => wp.module === m && wp.status === '参与计算');
      expect(hasCompute, `模块 ${m} 无参与计算接线点`).toBe(true);
    }
  });

  it('规则消费统计自洽：已消费 + 未消费 = 带规则总数', () => {
    expect(report.wiring.rulesConsumed + report.wiring.rulesUnconsumed).toBe(report.ruleCoverage.withRule);
    expect(report.wiring.rulesConsumed).toBeGreaterThan(0);
  });

  it('门店语境条文调整量在限幅内（单条 ±10 / 总量 ±20）', () => {
    const evidences = executePassageRules({
      type: 'yang', sitting: '子', facing: '午',
      yangFeatures: ['shop', 'storefront', '餐饮'],
    });
    for (const ev of evidences) {
      expect(Math.abs(ev.scoreDelta), `条文 ${ev.passageId} 单条超限`).toBeLessThanOrEqual(10);
    }
    expect(Math.abs(calculateYangAdjustment(evidences))).toBeLessThanOrEqual(20);
  });

  it('住宅语境条文调整量在限幅内（单条 ±10 / 总量 ±20）', () => {
    const evidences = executePassageRules({
      type: 'yang', sitting: '子', facing: '午',
      yangFeatures: ['residential', 'master_bedroom_东', 'kitchen_南'],
    });
    for (const ev of evidences) {
      expect(Math.abs(ev.scoreDelta), `条文 ${ev.passageId} 单条超限`).toBeLessThanOrEqual(10);
    }
    expect(Math.abs(calculateYangAdjustment(evidences))).toBeLessThanOrEqual(20);
  });
});

describe('条文来源台账（source_registry）', () => {
  const ledger = buildSourceLedger();
  const report = runCoverageAudit();

  it('零规则 source 数量不回升（基线上限断言）', () => {
    // 基线：太极图说/催官篇续/雪心赋补遗 共 3 个；新入库书必须至少带 1 条规则
    expect(
      ledger.zeroRuleSources.length,
      `零规则 source 回升: ${ledger.zeroRuleSources.join('、')}`,
    ).toBeLessThanOrEqual(ZERO_RULE_SOURCE_BASELINE);
  });

  it('台账与审计报告口径自洽（source 数/条文总量一致）', () => {
    expect(ledger.totalSources).toBe(report.bySources.length);
    expect(ledger.totalPassages).toBe(report.total);
  });

  it('六大经典目标数已迁入台账且审计消费一致', () => {
    expect(Object.keys(CORE_CLASSIC_TARGETS)).toHaveLength(6);
    expect(report.coreClassicsSummary.totalTargets).toBe(Object.keys(CORE_CLASSIC_TARGETS).length);
    for (const [name, target] of Object.entries(CORE_CLASSIC_TARGETS)) {
      const entry = ledger.entries.find(e => e.source === name);
      expect(entry, `台账缺六大经典: ${name}`).toBeDefined();
      expect(entry!.target).toBe(target);
    }
  });

  it('逐本完整度评分在 [0,100] 且与审计报告一致', () => {
    for (const e of ledger.entries) {
      expect(e.completeness).toBeGreaterThanOrEqual(0);
      expect(e.completeness).toBeLessThanOrEqual(100);
      const audited = report.bySources.find(s => s.source === e.source);
      expect(audited?.completeness, `审计报告缺 ${e.source} 评分`).toBe(e.completeness);
    }
  });

  it('补录优先级清单非空且含三级排序', () => {
    const priorities = listReplenishPriorities(ledger);
    expect(priorities.length).toBeGreaterThan(0);
    // 零规则书存在时 P1 必须排在 P2/P3 前
    const firstP2 = priorities.findIndex(l => l.startsWith('P2'));
    const lastP1 = priorities.map((l, i) => (l.startsWith('P1') ? i : -1)).filter(i => i >= 0).pop() ?? -1;
    if (firstP2 >= 0 && lastP1 >= 0) expect(lastP1).toBeLessThan(firstP2);
  });
});
