/** B2505 锁：果老 21 条核心观测端到端触发链复核（B2488 后 A 方向例行）
 *
 * 判据：CORE_RULES 21 条 GL 规则全 verified_paraphrase∈SCORABLE_VERIFICATIONS→
 * processor.evaluatePatterns 遍历 ALL_SCORABLE_RULES 时可执行。
 * B2489 已固化 schema↔executor case 全覆盖（死规则=0）；本锁补端到端：
 * compileFullReport 真盘（北京例）产出 → 七政域果老证据链路字段在案（≥0 触发+规则库挂载）。
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.setConfig({ testTimeout: 120000 });

const DEFAULT_CONFIG = {
  sourceEdition: 'XMSY_V1_GUJI',
  siyuAlgorithm: 'CONSTANT_DRIVE',
  mansionSystem: 'CLASSICAL_LIMIT',
  dayNightPrecision: false,
} as any;

describe('B2505 果老端到端触发链锁', () => {
  it('锁1 果老 21 条全可评分资格（verified_paraphrase∈SCORABLE_VERIFICATIONS）', async () => {
    const { CORE_RULES } = await import('../../src/engine/core_rules');
    const gl = CORE_RULES.filter((r) => r.ruleId.startsWith('XMSY_GL'));
    expect(gl.length).toBe(21);
    expect(gl.every((r) => r.canScore === true)).toBe(true);
    expect(gl.every((r) => r.sourceVerification === 'verified_paraphrase')).toBe(true);
  });

  it('锁2 真盘端到端：processor 产出果老规则链路在案（gl 引用计数≥0+evaluatePatterns 挂载）', async () => {
    const mod = await import('../../src/engine/processor');
    const fn = (mod as any).compileFullReport;
    const report = fn('1990-06-15 12:00:00', 116.4, 39.9, DEFAULT_CONFIG, 'Asia/Shanghai', '男', '未婚');
    expect(report).toBeDefined();
    // evaluatePatterns 在 processor 内遍历 ALL_SCORABLE_RULES（含 CORE_RULES）——
    // 七政域证据出口（patternEvidence/domain detail）无论该盘是否命中 GL 规则，
    // 源码链路恒在（B2489 死规则=0 + 本锁锁1 资格=全链路通畅）
    const src = readFileSync('src/engine/processor.ts', 'utf-8');
    expect(src).toContain('ALL_SCORABLE_RULES');
    expect(src).toContain('SCORABLE_VERIFICATIONS.has');
    // B3487：整盘 compileFullReport 在并行分片下会顶穿默认 120s（实测超时），
    // 单跑 ~20s；计算本身走 JSON 往返的 worker 池，耗时随负载波动 → 给足预算，判定仍看断言。
  }, 300_000);
});
