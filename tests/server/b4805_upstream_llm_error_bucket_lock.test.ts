/**
 * B4805 —— **上游 LLM 故障（额度/鉴权/限流/上游 5xx）不是本仓代码缺陷**，不许把发布门禁打红。
 *
 * 现场（2026-11-20 `server_errors`）：5 条全是
 * `Verification Error: LLMError: LLM API 请求失败（HTTP 402）：Make a single top-up …`
 * —— 免费模型额度用尽（运维签到），而 `verify:prod` 第⑥条只排除"畸形路径 400"与探针归因 ⇒
 * 真实用户在用 AI 阐释/核验时撞上额度耗尽，发布门禁就会红（B3764 的同一类误报）。
 *
 * 判据必须**同时**出现"LLM 报错标记"与"HTTP 状态"，裸 `402` 一律不放行（从严）。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { isUpstreamLlmRow, rowText, splitRecentErrors, splitRecentErrorsByProcess } from '../../scripts/lib/prod_check_rules.mjs';

const ROOT = path.resolve(__dirname, '../..');

describe('B4805 上游 LLM 故障单独成桶', () => {
  it('① 402/429/5xx 且带 LLM 标记 ⇒ upstream；真实错误不受影响', () => {
    expect(isUpstreamLlmRow('Verification Error: LLMError: LLM API 请求失败（HTTP 402）：Make a single top-up of $5')).toBe(true);
    expect(isUpstreamLlmRow('Chat API Error: LLMError: LLM API 请求失败（HTTP 429）：rate limited')).toBe(true);
    expect(isUpstreamLlmRow('LLMError: LLM API 请求失败（HTTP 503）：upstream unavailable')).toBe(true);

    const rows = [
      { ts: 1, text: 'LLMError: LLM API 请求失败（HTTP 402）：top up' },
      { ts: 1, text: 'Chat API Error: TypeError: x is not a function' },
      { ts: 1, text: '[uri] 400 malformed path' },
    ];
    const r = splitRecentErrors(rows, 0);
    expect(r.upstream).toHaveLength(1);
    expect(r.real.map((x: any) => x.text)).toEqual(['Chat API Error: TypeError: x is not a function']);
    expect(r.benign).toBe(1);
  });

  it('② 反证：裸 `402` / 无 HTTP 状态的 LLM 报错 / 我们的 TypeError ⇒ **仍算真实错误**', () => {
    expect(isUpstreamLlmRow('business log 402 but not llm')).toBe(false);
    expect(isUpstreamLlmRow('LLMError: 内部解析失败')).toBe(false);
    expect(isUpstreamLlmRow('Chat API Error: TypeError: boom')).toBe(false);
    const r = splitRecentErrors([{ ts: 1, text: 'business log 402 but not llm' }], 0);
    expect(r.real).toHaveLength(1);
    expect(r.upstream).toHaveLength(0);
  });

  it('③ 探针归因优先：探针触发的上游故障不进任何"真实/上游"桶', () => {
    const rows = [
      { ts: 1, pid: 7, text: 'LLMError: LLM API 请求失败（HTTP 402）：top up', req: { probe: true } },
      { ts: 1, pid: 7, text: 'LLMError: LLM API 请求失败（HTTP 402）：top up' },
    ];
    const r = splitRecentErrorsByProcess(rows, 0, 7);
    expect(r.upstream).toHaveLength(1); // 只有非探针那条
    expect(r.current).toHaveLength(0);  // 真实错误 0
    expect(r.benign).toBe(1);           // 探针那条归 benign
  });

  it('④ 接线：verify_prod 用返回的 upstream 桶计数并打印（不是自己再筛一遍 recent）', () => {
    const s = fs.readFileSync(path.join(ROOT, 'scripts/verify_prod.mjs'), 'utf8');
    expect(s).toContain('upstream: upstreamRows');
    expect(s).toContain('const upstreamCount = (upstreamRows ?? []).length;');
    expect(s).toContain('上游 LLM 故障');
    // 反证：不许从 recent 里再筛（recent 已经把 upstream 排除了 ⇒ 恒 0 的死代码）
    expect(s).not.toContain('recent.filter((r) => isUpstreamLlmRow');
  });

  it('⑤ 真证据：拿 2026-11-20 的真实 server_errors 复算 —— 5 条 402 全是探针，真实错误 0', () => {
    const f = path.join(ROOT, 'server/data/server_errors-2026-11-20.jsonl');
    if (!fs.existsSync(f)) return; // 日志过期 ⇒ skip
    const rows = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const r = splitRecentErrorsByProcess(rows, 0, Number(rows[0]?.pid));
    expect(r.current).toHaveLength(0);
    // 全部 402 行都能被识别为上游故障（探针归因后进 benign）
    // **必须用 rowText**：这些行的上游信息在 `extra` 里（只读 text 时一条都认不出来，B4805b）
    const all402 = rows.filter((x: any) => /HTTP 402/.test(rowText(x)));
    expect(all402.length).toBeGreaterThan(0);
    expect(all402.every((x: any) => isUpstreamLlmRow(rowText(x)))).toBe(true);
    // 反证：只看 text 时认不出来（这正是 B4805b 修的那个坑）
    expect(rows.every((x: any) => !isUpstreamLlmRow(String(x.text)))).toBe(true);
  });
});
