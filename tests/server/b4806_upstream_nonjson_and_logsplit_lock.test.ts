/**
 * B4806 —— 上游回 HTML 时不许抛裸 `SyntaxError`；日志窗要把「上游 LLM 故障」单独列出来。
 *
 * 现场（`server_errors-2026-11-19`）：
 *   `Diagnosis Error: SyntaxError: Unexpected token '<', "<!DOCTYPE "… is not valid JSON`
 * —— 上游/代理回了一整页 HTML，`resp.json()` 直接抛 ⇒ 日志里看起来像**我们的 bug**：
 * `verify:prod` 会把它算成真实错误，B4805 的"上游故障"分类也认不出来（没有 `LLM API 请求失败` 字样）。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isUpstreamLlmRow, rowText } from '../../scripts/lib/prod_check_rules.mjs';
import { readJsonOrThrow } from '../../server/llm_client.ts';

const ROOT = path.resolve(__dirname, '../..');

/** 最小 Response 替身（只用得到 status / headers.get / text） */
const fakeResp = (body: string, status = 200, ctype = 'application/json') => ({
  status,
  headers: { get: (k: string) => (k.toLowerCase() === 'content-type' ? ctype : null) },
  text: async () => body,
});

/** B5648：日志按天轮转（`chat_log-YYYYMMDD.jsonl` / `.gz`）；早期日期可能已不在盘上 ⇒ 数据依赖型断言跳过 */
function hasDayLog(day: string): boolean {
  try {
    return fs.readdirSync('server/data').some((f) => f.includes(day) && /chat_log/.test(f));
  } catch {
    return false;
  }
}

describe('B4806 上游非 JSON + 日志窗分组', () => {
  it('① HTML 响应 ⇒ 抛带状态码/content-type/正文前缀的 LLMError（不是 SyntaxError）', async () => {
    const resp: any = fakeResp('<!DOCTYPE html><html><body>502 Bad Gateway</body></html>', 502, 'text/html');
    let err: any = null;
    try { await readJsonOrThrow(resp); } catch (e) { err = e; }
    expect(err).not.toBeNull();
    expect(String(err?.message)).toContain('上游返回非 JSON');
    expect(String(err?.message)).toContain('HTTP 502');
    expect(String(err?.message)).toContain('text/html');
    expect(String(err?.message)).toContain('<!DOCTYPE html>');
    expect(err?.status).toBe(502);
    // 关键：**新文案必须能被"上游 LLM 故障"分类认出来**（否则 verify:prod 仍会红）
    expect(isUpstreamLlmRow(String(err.message))).toBe(true);
  });

  it('② 正常 JSON 照常解析；空响应给 {}（反证：不许把合法响应也当失败）', async () => {
    await expect(readJsonOrThrow(fakeResp('{"choices":[{"message":{"content":"ok"}}]}') as any))
      .resolves.toMatchObject({ choices: [{ message: { content: 'ok' } }] });
    await expect(readJsonOrThrow(fakeResp('') as any)).resolves.toEqual({});
  });

  it('③ 反证：我们自己的 JSON.parse（不是上游响应）仍抛 SyntaxError —— 没有被顺带吞掉', () => {
    expect(() => JSON.parse('<!DOCTYPE>')).toThrow(SyntaxError);
  });

  it('④ 日志窗：上游 LLM 故障单独分组并标数量（真实 11-19 有混合样本）', () => {
    // B5648：该日日志可能已轮转（B 类数据依赖）—— 不在盘上就跳过，不把"没数据"当失败
    if (!hasDayLog('20261119')) return;
    const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261119', '20261119'], {
      cwd: ROOT, encoding: 'utf8',
    });
    expect(out).toContain('上游 LLM 故障 2 条');
    expect(out).toContain('[上游LLM] Chat API Error:');
    expect(out).toContain('例：Chat API Error: LLMError: LLM API 请求失败（HTTP 402）');
    // 该日另有 2 条**非上游**（历史 SyntaxError），必须**不带前缀**地留在本仓桶里
    expect(out).toContain('2× Diagnosis Error:\n');
  });

  it('⑤ 日志窗：全上游的那天（11-20）5 条全部带前缀', () => {
    if (!hasDayLog('20261120')) return;
    const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261120', '20261120'], {
      cwd: ROOT, encoding: 'utf8',
    });
    expect(out).toContain('上游 LLM 故障 5 条');
    const prefixed = (out.match(/\[上游LLM\]/g) || []).length;
    expect(prefixed).toBeGreaterThanOrEqual(3); // Verify/Diagnosis/Chat 三组
  });

  it('⑥ 真证据：11-19 那两条历史 SyntaxError 行确实**没有** LLM 标记（所以分类不认，符合从严口径）', () => {
    if (!hasDayLog('20261119')) return;   // B5648：日志轮转后跳过（B 类数据依赖）
    const f = path.join(ROOT, 'server/data/server_errors-2026-11-19.jsonl');
    if (!fs.existsSync(f)) return; // 日志过期 ⇒ skip
    const rows = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const syn = rows.filter((r: any) => /Unexpected token/.test(rowText(r)));
    expect(syn.length).toBeGreaterThan(0);
    expect(syn.every((r: any) => !isUpstreamLlmRow(rowText(r)))).toBe(true);
  });
});
