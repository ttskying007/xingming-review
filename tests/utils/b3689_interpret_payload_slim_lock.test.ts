/**
 * B3689 锁：AI 解读请求体瘦身（26MB → 413 的真实事故）
 *
 * 真实证据（10-23 用户日志，B3688 改口径后可核）：
 *   `[body] 413 entity too large | POST /api/interpret content-length=26081716`
 * 前端把**整份 report** 回传，而 `baziChart.ancientReadings` 一份就 10.5MB（B3484 实测）。
 * 服务端 prompt 只读 domainReports/evidenceChain/stability/astrometricData 等，
 * **从不读** baziChart / periodReading / passages / lifecycleReport。
 */
import { describe, it, expect } from 'vitest';
import {
  buildInterpretPayload, projectInterpretReport, capStrings,
  INTERPRET_BUDGET_BYTES, INTERPRET_DROP_KEYS, INTERPRET_MAX_STRING,
} from '../../src/utils/interpret_payload';

/** 造一份"真实形状"的重报告：10.5MB 断语 + 8.8MB 期段读数 + 正常字段 */
function heavyReport() {
  const bigReadings = Array.from({ length: 4000 }, (_, i) => ({ id: `R${i}`, text: '《三命通会》断语'.repeat(150) }));
  const periodReading = Array.from({ length: 2500 }, (_, i) => ({ year: 1980 + i, text: '流年批语'.repeat(150) }));
  return {
    meta: { securityDisclaimer: '仅供学术研究' },
    stability: { stabilityScore: 82, instabilityFactors: ['时辰边界'] },
    sensitivity: { boundaryAnalysis: '临界' },
    astrometricData: {
      mingDuRuler: '日', shenDuRuler: '月', gender: '男', solarTime: '1990-01-01 12:00',
      bazi: { ancientReadings: bigReadings, pillars: ['庚午', '戊子', '甲子', '庚午'] },
    },
    domainReports: {
      wealth: { evidenceChain: [{ ruleId: 'XMSY_A1', message: '财星有气' }] },
      career: { evidenceChain: [{ ruleId: 'XMSY_B2', message: '官星得地' }] },
    },
    baziChart: { ancientReadings: bigReadings },
    periodReading,
    lifecycleReport: { text: '长文'.repeat(5000) },
    passages: ['条文'.repeat(1000)],
  };
}

describe('B3689 AI 解读请求体瘦身', () => {
  it('锁1：重报告（含 10.5MB 断语 + 8.8MB 期段）→ 载荷 **< 3MB**', () => {
    const report = heavyReport();
    const before = JSON.stringify(report).length;
    const r = buildInterpretPayload(report);
    expect(before).toBeGreaterThan(10 * 1024 * 1024);          // 反证：入参确实很大
    expect(r.bytes).toBeLessThan(INTERPRET_BUDGET_BYTES);
    expect(r.bytes).toBeLessThan(500 * 1024);                  // 投影后其实很小
  });

  it('锁2：服务端 prompt 要用的字段一个不少（stability/domainReports/evidenceChain/astrometricData 关键项）', () => {
    const r = buildInterpretPayload(heavyReport()).report as any;
    expect(r.stability.stabilityScore).toBe(82);
    expect(r.sensitivity.boundaryAnalysis).toBe('临界');
    expect(r.domainReports.wealth.evidenceChain[0].ruleId).toBe('XMSY_A1');
    expect(r.domainReports.career.evidenceChain[0].message).toBe('官星得地');
    expect(r.astrometricData.mingDuRuler).toBe('日');
    expect(r.astrometricData.gender).toBe('男');
    expect(r.astrometricData.bazi.pillars).toEqual(['庚午', '戊子', '甲子', '庚午']);  // 非断语字段保留
    expect(r.meta.securityDisclaimer).toBe('仅供学术研究');
  });

  it('锁3：被去掉的正是那几个"服务端从不读"的大字段', () => {
    const r = buildInterpretPayload(heavyReport());
    const sent = r.report as any;
    for (const k of INTERPRET_DROP_KEYS) expect(sent[k]).toBeUndefined();
    expect(sent.astrometricData.bazi.ancientReadings).toBeUndefined();
    expect(r.dropped).toEqual([...INTERPRET_DROP_KEYS]);
  });

  it('锁4：**不修改入参**（界面仍要读全量报告）', () => {
    const report = heavyReport();
    const jsonBefore = JSON.stringify(report);
    projectInterpretReport(report);
    buildInterpretPayload(report);
    expect(JSON.stringify(report)).toBe(jsonBefore);
  });

  it('锁4b：**真实报告量级（投影 ≈3.2MB）不触发截断**（B3693 标定：首版预算 3MB 会削每份报告）', () => {
    // 造一份"投影后 ≈3.2MB"的报告：证据链是服务端要用的字段，必须原样发出
    const chain = Array.from({ length: 15000 }, (_, i) => ({ ruleId: `XMSY_C${i}`, message: '证据文本'.repeat(60) }));
    const report = { domainReports: { career: { evidenceChain: chain } }, stability: { stabilityScore: 88 } };
    const projected = JSON.stringify({ report: { domainReports: { career: { evidenceChain: chain } }, stability: { stabilityScore: 88 } } }).length;
    expect(projected).toBeGreaterThan(2.5 * 1024 * 1024);          // 反证：确实是真实量级
    const r = buildInterpretPayload(report);
    expect(r.truncated).toBe(false);                               // 默认预算下不该截断
    expect(r.bytes).toBeLessThan(INTERPRET_BUDGET_BYTES);
    expect(r.report).toEqual(report);                              // 内容一字未改
  });

  it('锁5：极端情况（domainReports 证据链巨多）→ 走截断兜底，仍进预算', () => {
    const report = {
      domainReports: {
        huge: { evidenceChain: Array.from({ length: 4000 }, (_, i) => ({ ruleId: `R${i}`, message: '证据'.repeat(300) })) },
      },
    };
    const r = buildInterpretPayload(report, 512 * 1024);
    expect(r.truncated).toBe(true);
    expect(r.bytes).toBeLessThanOrEqual(512 * 1024);
    const kept = (r.report as any).domainReports.huge.evidenceChain;
    expect(kept.length).toBeGreaterThan(0);          // 保留堆首（不整段清空）
    expect(kept[0].ruleId).toBe('R0');
  });

  it('锁6：capStrings 只压文本、不动数值/结构', () => {
    const out = capStrings({ n: 42, s: 'x'.repeat(INTERPRET_MAX_STRING + 10), arr: ['y'.repeat(INTERPRET_MAX_STRING + 5)] }) as any;
    expect(out.n).toBe(42);
    expect(out.s.length).toBeLessThan(INTERPRET_MAX_STRING + 40);
    expect(out.s).toContain('已截断');
    expect(out.arr[0]).toContain('已截断');
  });

  it('锁7：hook 真的用了它（能力锁：不许再直接 JSON.stringify({ report })）', () => {
    const src = require('node:fs').readFileSync('src/hooks/useAiInterpretation.ts', 'utf8') as string;
    expect(src).toContain('buildInterpretPayload');
    expect(src).not.toContain('body: JSON.stringify({ report })');
  });
});
