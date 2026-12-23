/**
 * B4404 —— 空报告在 `/api/verify` 与 `/api/diagnose` 上**也能拿到"结论"**
 *
 * 实测（`report:'x'` / `[1,2]` / `{}`）：
 * ```
 * 200  /api/verify    {verification:{overallConfidence:0, systemScores:{八字:0,…}}}   耗时 23.5s（真去问了 AI）
 * 200  /api/diagnose  {diagnosis:[{step:1, …, result:'pass', …}]}                     耗时 20.3s
 * ```
 * `diagnose` 最危险：**空报告 → result 全 'pass'**，用户会以为"系统检查过、没问题"。
 *
 * 判据：纯函数 + 接线（两条路由都在 `runVerification`/`runDiagnosis` **之前**）+ 扫描器覆盖 + 反证（真 report 放行）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { validateReportBody } from '../../server/report_input_validation.ts';

describe('B4404 verify/diagnose 报告体校验', () => {
  it('① 非对象/空体系都拒，且文案指名缺什么', () => {
    expect(validateReportBody({})).toBe('Missing report payload');
    expect(validateReportBody({ report: 'x' })).toContain('必须是对象');
    expect(validateReportBody({ report: [1, 2] })).toContain('必须是对象');
    expect(validateReportBody({ report: {} })).toContain('没有任何体系结果');
  });

  it('② 反证：带任一体系键的真 report 不许被拦', () => {
    expect(validateReportBody({ report: { baziScoring: {} } })).toBeNull();
    expect(validateReportBody({ report: { huangjiResult: { a: 1 } } })).toBeNull();
  });

  it('③ 接线：两条路由都在跑引擎/AI 之前校验', () => {
    const src = fs.readFileSync('server.ts', 'utf8');
    for (const [route, engineCall] of [['/api/verify', 'runVerification('], ['/api/diagnose', 'runDiagnosis(']] as const) {
      const i = src.indexOf(`app.post("${route}"`);
      expect(i).toBeGreaterThan(0);
      const seg = src.slice(i, i + 2000);
      const j = seg.indexOf('validateReportBody(req.body)');
      const k = seg.indexOf(engineCall);
      expect(j).toBeGreaterThan(0);
      expect(k).toBeGreaterThan(j);
    }
  });

  it('④ 变异扫描覆盖两条链（含"原 200"标注）', () => {
    const sweep = fs.readFileSync('scripts/probe_b4397_endpoint_mutation_sweep.mjs', 'utf8');
    expect(sweep).toContain("path: '/api/verify',");
    expect(sweep).toContain("path: '/api/diagnose',");
    expect(sweep).toContain('result 全 pass');
  });
});
