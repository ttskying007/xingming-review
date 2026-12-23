/**
 * B4403 —— `/api/analyze/cross-validation` 什么都收：`report:'x'` 也返回"验证结果"
 *
 * 实测（基线 200/25ms）：
 * ```
 * 200 report:'x' ｜ 200 report:[1,2] ｜ 200 birthData:'x' ｜ 200 knownEvents:'x' ｜ 200 knownEvents:[{year:'abc'}]
 * ```
 * 都返回"5 个体系都不可用"的验证结果 —— 比 500 更危险：**它给的是结论**。
 *
 * 判据：纯函数逐条 + 接线 + 扫描器覆盖 + **反证**（真实形状的 report 不许被拦）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { validateCrossValidationInput, REPORT_ENGINE_KEYS } from '../../server/report_input_validation.ts';

describe('B4403 交叉验证入参', () => {
  it('① report 必须是含体系结果的对象', () => {
    expect(validateCrossValidationInput({})).toContain('Missing report');
    expect(validateCrossValidationInput({ report: 'x' })).toContain('必须是对象');
    expect(validateCrossValidationInput({ report: [1, 2] })).toContain('必须是对象');
    expect(validateCrossValidationInput({ report: {} })).toContain('没有任何体系结果');
    expect(validateCrossValidationInput({ report: { baziChart: {} } })).toContain('没有任何体系结果');  // 不是校验器读的键
  });

  it('② birthData / knownEvents 形态', () => {
    const base = { report: { baziScoring: {} } };
    expect(validateCrossValidationInput({ ...base, birthData: 'x' })).toContain('birthData 必须是对象');
    expect(validateCrossValidationInput({ ...base, birthData: [1] })).toContain('birthData 必须是对象');
    expect(validateCrossValidationInput({ ...base, knownEvents: 'x' })).toContain('knownEvents 必须是数组');
    expect(validateCrossValidationInput({ ...base, knownEvents: [{ year: 'abc' }] })).toContain('knownEvents[0].year');
  });

  it('③ 反证：真实形状的 report 不许被拦（8 个体系键任一即可）', () => {
    for (const k of REPORT_ENGINE_KEYS) {
      expect(validateCrossValidationInput({ report: { [k]: { any: 1 } } })).toBeNull();
    }
    expect(validateCrossValidationInput({ report: { baziScoring: {}, ziweiChart: {} }, knownEvents: [{ year: 2020 }] })).toBeNull();
  });

  it('④ 接线：400 带上 kind/missingFields（旧契约）', () => {
    const src = fs.readFileSync('server.ts', 'utf8');
    expect(src).toContain('validateCrossValidationInput(req.body)');
    expect(src).toContain("missingFields: ['report']");
  });

  it('⑤ 变异扫描覆盖该链', () => {
    const sweep = fs.readFileSync('scripts/probe_b4397_endpoint_mutation_sweep.mjs', 'utf8');
    expect(sweep).toContain("path: '/api/analyze/cross-validation',");
    expect(sweep).toContain("name: 'report 字符串（原 200）'");
  });
  it('⑥ B4403b：半截体系不许打垮整条验证（逐体系降级并**登记**）', async () => {
    const { runVerification } = await import('../../src/engine/ai_verification/verification_engine.ts');
    // 形状合法但内容半截：以前会让整个请求 500（traceId E4pw03）
    const r = runVerification({ localResults: { baziScoring: { ok: 1 } } as never, birthData: {} as never, knownEvents: [] });
    expect(r).toBeTruthy();
    const issues: string[] = (r as any).issues ?? (r as any).allIssues ?? [];
    const flat = JSON.stringify(r);
    // 要么标记"数据结构不完整"，要么标记"数据缺失" —— 但**必须**看得出来该体系没被验
    expect(/不完整|缺失/.test(flat)).toBe(true);
    expect(flat).toContain('八字');
  });
});
