/**
 * B3717 锁：**500 的响应体不许回显异常原文**（信息泄露 + 对用户无用）
 *
 * 由来：今晚扫描时用户能拿到的 500 文案是
 *   `{"error":"风水分析失败: Cannot read properties of undefined (reading 'schools')"}`
 *   `{"error":"DEM 数据获取失败: ENOENT: no such file or directory, open 'D:\…'"}` ← 路径泄露
 * 异常原文可能带本地路径/依赖版本/内部结构；对用户也毫无可操作性。
 * 处置：统一 `internalError()` → `{ error:"<标签>失败：服务暂时异常（已记录）", kind:"internal", retryable:true, traceId }`，
 * 完整异常只进服务端日志（同一 traceId）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { internalError, newTraceId } from '../../server/api_error.ts';

const serverSrc = () => fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');

function fakeRes() {
  const captured: { status?: number; body?: unknown } = {};
  const res = {
    status(code: number) { captured.status = code; return res; },
    json(body: unknown) { captured.body = body; return res; },
  };
  return { res: res as never, captured };
}

describe('B3717 500 响应脱敏', () => {
  it('锁1：响应体**不含异常原文**，带 kind/retryable/traceId', () => {
    const { res, captured } = fakeRes();
    internalError(res, '阴宅分析', new Error("ENOENT: no such file or directory, open 'D:\\secret\\x.tif'"));
    expect(captured.status).toBe(500);
    const body = captured.body as { error: string; kind: string; retryable: boolean; traceId: string };
    expect(body.error).toBe('阴宅分析失败：服务暂时异常（已记录）');
    expect(body.error).not.toContain('ENOENT');
    expect(body.error).not.toContain('D:');
    expect(body.kind).toBe('internal');
    expect(body.retryable).toBe(true);
    expect(body.traceId).toMatch(/^E[0-9a-z]+$/);
  });

  it('锁2：traceId 每次不同（能对上日志）', () => {
    const ids = new Set(Array.from({ length: 20 }, () => newTraceId(1792927530577)));
    expect(ids.size).toBe(20);
  });

  it('锁3：**21 个 500 出口全部改走 internalError**（旧写法清零）', () => {
    const s = serverSrc();
    expect(s).not.toMatch(/status\(500\)\.json\(\{ error: .*message/);
    const hits = s.match(/internalError\(res, /g) ?? [];
    expect(hits.length).toBe(21);
  });

  it('锁3b：**路由层也不许回显异常原文**（admin 收款码 / license 条文分片已迁移）', () => {
    for (const f of ['admin.ts', 'license.ts', 'case_library.ts', 'customer_profile.ts', 'roundtable.ts']) {
      const src = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', f), 'utf8');
      expect(src, `${f} 仍把 err.message 回给客户端`).not.toMatch(/status\(500\)\.json\(\{ error: .*message/);
    }
    const admin = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'admin.ts'), 'utf8');
    expect(admin).toContain("internalError(res, '保存收款码图片', err)");
    const license = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'license.ts'), 'utf8');
    expect(license).toContain("internalError(res, '条文分片加载', err)");
  });

  it('锁4：4xx 仍然具体（用户能改的必须说清楚）', () => {
    const s = serverSrc();
    expect(s).toContain('缺少参数 input（风水分析入参对象）');
    // 出生时间/坐向的具体文案在各自的校验模块里（路由只回它们的票据）
    const birth = fs.readFileSync(path.join(process.cwd(), 'server', 'birth_input_validation.ts'), 'utf8');
    const yang = fs.readFileSync(path.join(process.cwd(), 'server', 'fengshui_input_validation.ts'), 'utf8');
    expect(birth).toContain('出生时间不合法');
    expect(yang).toContain('阳宅坐向不合法');
  });
});
