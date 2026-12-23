/**
 * B5584 —— **诊断码在两张映射里都对不上权威 union**（屏幕上会出现英文码）
 *
 * 两套码，此前都被"运行时回退"兜着：
 * - 整盘诊断 `DiagnosticStatus` **11** 个成员，`DIAGNOSIS_STATUS_LABEL` 只有 6 个（还多一个不在 union 的 `MISMATCH`）；
 *   引擎真实会产出的 `EVIDENCE_ACTIVATION_LOW`（`diagnosis_engine.ts` 证据激活不足）与
 *   `EVENT_MAPPING_WEAK`（`event_inference_engine.ts` 未支持事件类型）会直出英文。
 * - 回测节点 `BacktestMatchNode.diagnosis` 是裸 `string`（9 种码），`CaseComparisonTool` 直接
 *   `` `回测: ${bt.diagnosis}` `` ⇒ `回测: DIRECTION_MISMATCH`。
 *
 * 修法：union 收紧（`EventDiagnosisCode`）+ 映射 `satisfies Record<Union,string>` + 出口统一走格式化函数。
 * 本锁钉：
 *  ① 11 个 `DiagnosticStatus` / 4 个闸门专有码 / 9 个事件诊断码都翻成中文，未知码不猜（「未登记诊断」）；
 *  ② 源码里三张映射都写了 `satisfies Record<Union, string>`（少键 ⇒ tsc 红，而不是运行时回退）；
 *  ③ **引擎真的会产出的码**（从源码抽 `diagnosis = "…"` 与 `makeDiagnosis("…")`）必须全部在映射里；
 *  ④ `CaseComparisonTool` 不再直出 `bt.diagnosis`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  formatDiagnosisStatus,
  formatGateReason,
  formatMismatchDiagnosis,
} from '../../src/utils/display_labels.ts';

const STATUSES = [
  'NOT_EVALUABLE', 'BIRTH_TIME_UNCERTAIN', 'CHART_ALGORITHM_WEAK', 'RULE_COVERAGE_LOW',
  'RULE_CATALOG_LOW', 'EVIDENCE_ACTIVATION_LOW', 'EVENT_MAPPING_WEAK', 'TIMING_ENGINE_WEAK',
  'PARTIAL_MATCH', 'HIGH_MATCH', 'LIKELY_WRONG_BIRTH_TIME',
] as const;

const GATE_EXTRAS = ['NO_BACKTEST', 'NO_VERIFIED_RULES', 'SIMULATED_TIMELINE', 'EPHEMERIS_WEAK'] as const;

const EVENT_CODES = [
  'PERFECT', 'DOMAIN_ONLY', 'TIMING_ONLY', 'DIRECTION_MISMATCH', 'MISMATCH',
  'EVENT_MAPPING_WEAK', 'RULE_MISSING', 'TIMING_ENGINE_WEAK', 'UNEXPLAINED_NEEDS_RECTIFICATION',
] as const;

const hasCjk = (s: string) => /[\u4e00-\u9fff]/.test(s);

describe('B5584 诊断码标签穷尽性', () => {
  it('① 11 个 DiagnosticStatus 全中文（含引擎真会产出的两个）', () => {
    for (const st of STATUSES) {
      const label = formatDiagnosisStatus(st);
      expect(label, `${st} 未翻译`).not.toBe(st);
      expect(hasCjk(label), `${st} 标签不含中文：${label}`).toBe(true);
    }
    // 这两个是"引擎真会产出、旧映射缺失"的（不是理论枚举）
    expect(formatDiagnosisStatus('EVIDENCE_ACTIVATION_LOW')).toBe('证据激活不足');
    expect(formatDiagnosisStatus('EVENT_MAPPING_WEAK')).toBe('事件映射较弱');
    // 幽灵码：不在 union 里，已从映射删除 ⇒ 走原样回退
    expect(formatDiagnosisStatus('MISMATCH')).toBe('MISMATCH');
    expect(formatDiagnosisStatus(undefined)).toBe('—');
  });

  it('② 闸门原因码 = 11 状态 ∪ 4 专有码，全中文；幽灵 RULE_MISMATCH 已删', () => {
    for (const code of [...STATUSES, ...GATE_EXTRAS]) {
      const label = formatGateReason(code);
      expect(label, `${code} 未翻译`).not.toBe(code);
      expect(hasCjk(label)).toBe(true);
    }
    expect(formatGateReason('RULE_MISMATCH')).toBe('RULE_MISMATCH'); // 已删除（从未被产出）
    expect(formatGateReason('')).toBe('');
  });

  it('③ 9 个事件回测诊断码全中文；未知码不猜（未登记诊断）', () => {
    for (const code of EVENT_CODES) {
      const label = formatMismatchDiagnosis(code);
      expect(label, `${code} 未翻译`).not.toBe(code);
      expect(hasCjk(label)).toBe(true);
    }
    expect(formatMismatchDiagnosis('SOMETHING_NEW')).toBe('未登记诊断');
    expect(formatMismatchDiagnosis('')).toBe('—');
  });

  it('④ 穷尽性判据写在源码里（三张映射都 satisfies；CaseComparisonTool 不再直出码）', () => {
    const src = fs.readFileSync('src/utils/display_labels.ts', 'utf8');
    expect(src).toContain('satisfies Record<DiagnosticStatus, string>');
    expect(src).toContain('satisfies Record<EventDiagnosisCode, string>');
    expect(src).toContain('satisfies Record<GateReasonCode, string>');
    const tool = fs.readFileSync('src/components/tools/CaseComparisonTool.tsx', 'utf8');
    expect(tool).not.toContain('${bt.diagnosis}');
    expect(tool).toContain('formatMismatchDiagnosis(bt.diagnosis)');
  });

  it('⑤ 引擎真产出的码都在映射里（从源码抽取，防"新加一个码没人翻"）', () => {
    const inf = fs.readFileSync('src/engine/event_inference_engine.ts', 'utf8');
    const emitted = new Set<string>();
    for (const m of inf.matchAll(/diagnosis\s*=\s*"([A-Z_]+)"/g)) emitted.add(m[1]);
    expect(emitted.size).toBeGreaterThanOrEqual(8);
    for (const code of emitted) {
      const label = formatMismatchDiagnosis(code);
      expect(label, `引擎产出 ${code} 但没有中文映射`).not.toBe('未登记诊断');
    }
    const diag = fs.readFileSync('src/engine/diagnosis_engine.ts', 'utf8');
    const statuses = new Set<string>();
    for (const m of diag.matchAll(/makeDiagnosis\(\s*"([A-Z_]+)"/g)) statuses.add(m[1]);
    expect(statuses.size).toBeGreaterThanOrEqual(3);
    for (const st of statuses) {
      const label = formatDiagnosisStatus(st);
      expect(label, `makeDiagnosis 产出 ${st} 但没有中文映射`).not.toBe(st);
    }
  });
});
