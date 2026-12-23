/**
 * B5177 —— **非 `request` 行没有 `ua`：1,821 条 `calc` 信标事后无法归因**
 *
 * 现场：`user_activity` 的 `request` 行有 `ua`（活动日志中间件写的），而 `calc`/`stay`/`geo` 等
 * 由 `/api/telemetry` 写的行**一个 `ua` 都没有** ⇒ 事后无法区分"真浏览器"与"Playwright 探针/脚本"。
 * `probe` 字段虽然已由 `isProbeRequest()` 当场判定（B4957），但**它依赖判定逻辑当天做对**；
 * 一旦判漏（B5168 就是这样丢了 6 条），残留数据就永远说不清是谁发的。
 *
 * 处置：`/api/telemetry` 写行时补 `ua: summarizeUa(req.headers['user-agent'])`（已脱敏摘要），成本可忽略。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TEL = fs.readFileSync('server/routes/telemetry.ts', 'utf8');
const LOG = fs.readFileSync('server/middleware/activityLog.ts', 'utf8');

describe('B5177 telemetry 行记 ua', () => {
  it('① 写行时有 ua（且用的是同一个脱敏函数，不另造一套）', () => {
    expect(TEL).toContain("ua: summarizeUa(req.headers['user-agent'])");
    expect(TEL).toContain('summarizeUa');
    expect(LOG).toContain('export function summarizeUa');
  });

  it('② 反证·`probe` 判定仍在（不许用 ua 取代它）', () => {
    expect(TEL).toContain('isProbeRequest() ? { probe: true } : {}');
  });

  it('③ 反证·脱敏：不许把原始 UA 原样落盘（≥ 40 字符的原始串特征）', () => {
    expect(TEL).not.toContain("ua: req.headers['user-agent']");
    // summarizeUa 的语义：截断/归类，返回短串
    const fn = /export function summarizeUa\([\s\S]{0,700}?\n\}/.exec(LOG);
    expect(fn, 'summarizeUa 实现找不到').toBeTruthy();
    expect(fn![0]).toMatch(/slice\(0,\s*\d+/);
  });
});
