/**
 * B3709 锁：**参数缺失回 400，不是 500**（`/api/analyze/fengshui`）
 *
 * 由来（今晚 20 个端点扫一遍）：只有它把"客户端少传参数"报成"服务端故障"：
 * ```
 * POST /api/analyze/fengshui {}  →  500 {"error":"风水分析失败: Cannot read properties of undefined (reading 'schools')"}
 * ```
 * 其余 19 个（analyze/ziwei/bazi/calculate/rectify-time/couple-analysis/interpret/verify/diagnose/
 * roundtable/fengshui yin&yang…）都是 400。同一个"少传参数"在 20 个端点里 19 个 400、1 个 500，
 * 用户看到的就是"平台坏了"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { analyzeYangHouse } from '../../src/engine/fengshui/yang/index.ts';

const src = () => fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');

function handlerBlock(): string {
  const s = src();
  const i = s.indexOf('app.post("/api/analyze/fengshui"');
  const j = s.indexOf('// POST /api/analyze/qimen', i);
  return s.slice(i, j);
}

describe('B3709 /api/analyze/fengshui 入参校验', () => {
  it('锁1：缺 input / input 非对象 → 400 + bad_request', () => {
    const h = handlerBlock();
    expect(h).toContain('缺少参数 input');
    expect(h).toContain('kind: "bad_request"');
    expect(h).toContain('Array.isArray(input)');
  });

  it('锁2：阳宅缺坐山/朝向 → 400（与 /api/fengshui/yang 同口径）', () => {
    // B3712 起"缺坐向"由共享校验器统一负责（含方位有效性、度数范围、坐≠向），
    // 这里锁**能力**而不是旧的文案：handler 必须调用校验器并回它的 400 票据。
    const h = handlerBlock();
    expect(h).toContain('validateYangOrientation(yang).ok');
    expect(h).toContain('yangOrientationProblem(yang)');
  });

  it('锁3：真正的内部异常仍是 500，并且**留日志**（B3717 起统一走 internalError：日志带 traceId，响应不带原文）', () => {
    const h = handlerBlock();
    expect(h).toContain('internalError(res, "风水分析", err)');
    const apiErr = fs.readFileSync(path.join(process.cwd(), 'server', 'api_error.ts'), 'utf8');
    expect(apiErr).toContain('console.error(`[${traceId}]');
    expect(apiErr).toContain("kind: 'internal'");
  });

  it('锁4：反证——引擎本身确实没有兜 undefined（所以守卫必须在路由层做）', () => {
    expect(() => analyzeYangHouse(undefined as never)).toThrow();
  });

  it('锁5：合法入参仍正常出报告（守卫没有把正常路径拦掉）', () => {
    const report = analyzeYangHouse({ sitting: 180, facing: 0 } as never);
    expect(report).toBeTruthy();
    expect(typeof report).toBe('object');
  });
});

/**
 * 附：同一批扫出来的第二个（`/api/analyze/qimen`）—— 见探针
 * `scripts/probe_b3709_post_endpoints_sweep.mjs`（缺参 5xx 一律 exit 1）。
 */
describe('B3709b /api/analyze/qimen 入参校验', () => {
  const qimen = () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    const i = s.indexOf('app.post("/api/analyze/qimen"');
    return s.slice(i, s.indexOf('// POST /api/analyze —', i));
  };

  it('锁6：缺 year/month/day/hour → 400 + missingFields', () => {
    const h = qimen();
    expect(h).toContain('missingFields');
    expect(h).toContain('kind: "bad_request"');
    for (const k of ['year', 'month', 'day', 'hour']) expect(h).toContain(`"${k}"`);
  });

  it('锁7：引擎确实没有兜 undefined（反证守卫必须在路由层）', async () => {
    const { generateQimenChart } = await import('../../src/engine/qimen/index.ts');
    expect(() => generateQimenChart({} as never)).toThrow();
    const ok = generateQimenChart({ year: 2024, month: 6, day: 15, hour: 10 } as never);
    expect(ok).toBeTruthy();
  });
});
