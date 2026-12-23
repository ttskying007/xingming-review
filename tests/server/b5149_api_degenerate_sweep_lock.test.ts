/**
 * B5149 —— **退化输入扫描从"靠运气撞到"变成"可复跑的 60 组合"**
 *
 * 由来（B5147）：本会话第一次真打 `POST /api/chat`，用 `ziweiChart: {}` 就拿到 **500 internal**
 * （`z.palaces[z.mingGong]` ⇒ `undefined[undefined]`）。那说明"空报告能不能把接口打崩"值得**系统扫**。
 *
 * 首扫（2026-11-27）：**60 组合（12 POST 端点 × 4 种退化 body + 8 GET 变体）⇒ 5xx 0**
 * —— 除已修的 `/api/chat` 外接口层是稳的。**别再手工重扫**，要加用例就改 `POST_ENDPOINTS` / `GET_URLS`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { judgeStatus, judgePositive, MIN_KEYS, POSITIVE_BODIES, POST_ENDPOINTS, DEGENERATE_BODIES, GET_URLS } from '../../scripts/audit_api_degenerate_inputs.mjs';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const SRC = fs.readFileSync('scripts/audit_api_degenerate_inputs.mjs', 'utf8');

describe('B5149 退化输入扫描', () => {
  it('① 5xx ⇒ fail；4xx/2xx ⇒ ok；连接异常 ⇒ error（不算本判据失败）', () => {
    expect(judgeStatus(500).verdict).toBe('fail');
    expect(judgeStatus(502).verdict).toBe('fail');
    for (const s of [200, 201, 204, 400, 401, 403, 404, 422, 429]) {
      expect(judgeStatus(s).verdict, `HTTP ${s} 应算"正确处理了"`).toBe('ok');
    }
    expect(judgeStatus(-1).verdict).toBe('error');
  });

  it('② 反证·500 与 400 必须不同档（否则"被打崩"和"正确拒绝"混为一谈）', () => {
    expect(judgeStatus(500).verdict).not.toBe(judgeStatus(400).verdict);
  });

  it('③ B5147 的回归用例在清单里：`/api/chat` × `partial`（ziweiChart 为空对象）', () => {
    expect(POST_ENDPOINTS).toContain('/api/chat');
    expect(Object.keys(DEGENERATE_BODIES)).toContain('partial');
    const partial = DEGENERATE_BODIES.partial as { analysisResult?: { ziweiChart?: unknown } };
    expect(partial.analysisResult?.ziweiChart).toEqual({});
  });

  it('④ 覆盖面下限：≥12 个 POST 端点、≥4 种退化 body、≥8 个 GET 变体（防"越扫越少"）', () => {
    expect(POST_ENDPOINTS.length).toBeGreaterThanOrEqual(12);
    expect(Object.keys(DEGENERATE_BODIES).length).toBeGreaterThanOrEqual(4);
    expect(GET_URLS.length).toBeGreaterThanOrEqual(8);
  });

  it('⑤ 接线 + 自签令牌（不依赖真实账号）；服务整体不可用时 exit 2 而不是判红', () => {
    expect(PKG.scripts['audit:api-degenerate']).toContain('scripts/audit_api_degenerate_inputs.mjs');
    expect(SRC).toContain("grants:");
    expect(SRC).toContain("probe-degenerate-sweep");
    expect(SRC).toContain('errors.length === rows.length');
  });

  /**
   * **B5150** —— 正路（positive path）：扫"**会不会静默返回空**"。
   * 200 但顶层键 < MIN_KEYS 比 5xx 更阴：前端会把它渲染成"暂无数据"，而看着一切正常。
   */
  it('⑦ 正路判据：200 且键数达标 ⇒ ok；200 但空壳 ⇒ fail；5xx ⇒ fail；4xx ⇒ ok', () => {
    expect(judgePositive(200, 40).verdict).toBe('ok');
    expect(judgePositive(200, MIN_KEYS).verdict).toBe('ok');
    expect(judgePositive(200, 0).verdict).toBe('fail');
    expect(judgePositive(200, 0).detail).toContain('静默空壳');
    expect(judgePositive(500, 0).verdict).toBe('fail');
    expect(judgePositive(400, 0).verdict).toBe('ok');
  });

  it('⑧ 反证·"空壳"与"正确拒绝"必须不同档（否则 400 会被当成空壳去修）', () => {
    expect(judgePositive(200, 0).verdict).not.toBe(judgePositive(400, 0).verdict);
  });

  it('⑨ 正路覆盖面：≥6 个体系；且 qimen/fengshui 的"不适用"必须有明确记录(源码注释)', () => {
    expect(Object.keys(POSITIVE_BODIES).length).toBeGreaterThanOrEqual(6);
    expect(SRC).toContain('qimen');
    expect(SRC).toContain('fengshui');
    expect(SRC).toContain('不入本扫的端点');
    // 正路 body 必须带 IANA 时区名（实测 `timeZone: 8` 会被 400 正确拒绝）
    for (const b of Object.values(POSITIVE_BODIES) as Array<{ timeZone?: string }>) {
      expect(b.timeZone).toBe('Asia/Shanghai');
    }
  });
});
