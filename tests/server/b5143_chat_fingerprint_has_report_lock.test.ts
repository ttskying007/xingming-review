/**
 * B5143 —— **对话上下文指纹漏了「有没有盘」，真实日志里两种对话混成一类**
 *
 * 实测（`server/data/chat_log-*.jsonl`，179 条）：
 * - `contextFingerprint` **只有 2 个取值**（`e4a698afa583d3c6…`×178 / 空×1）；
 * - 这 178 条里 **47 条回复写着"目前没有您的具体命盘数据"**。
 *
 * ⇒ 同一指纹下混着"有盘作答"与"无盘作答"，**事后按指纹无法归因**（我这次只能靠回复文本正则反推）。
 * 根因：原实现只哈希 `birthDate|gender|knownEvents|auditMode`，
 * `analysisResult` 存不存在**没有进哈希**，且两处取值都回退到 `r?.inputData?.birthDateTime`。
 *
 * 处置：
 * 1. 抽到 `server/chat_context_fingerprint.ts`（可单测）；
 * 2. 指纹加判别位 `noReport` / `report:<顶层键数>`；
 * 3. `hasReport` 作为**独立字段**写进 chat_log（统计"无盘作答"比例不必再猜）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildChatContextFingerprint, chatHasReport } from '../../server/chat_context_fingerprint.ts';

const base = { birthInfo: { birthDate: '1990-05-12', gender: 'male' }, knownEvents: [] };
const report = { inputData: { birthDateTime: '1990-05-12T14:30', gender: 'male' }, baziChart: {}, ziweiChart: {} };

describe('B5143 对话上下文指纹必须区分"有没有盘"', () => {
  it('① 同一生辰：带盘 vs 不带盘 ⇒ **指纹必须不同**（本批核心）', () => {
    const withReport = buildChatContextFingerprint({ ...base, analysisResult: report });
    const without = buildChatContextFingerprint({ ...base });
    expect(withReport).toBeTruthy();
    expect(without).toBeTruthy();
    expect(withReport).not.toBe(without);
  });

  it('② 反证·完全相同的输入 ⇒ 指纹相同（不许带随机/时间成分）', () => {
    const a = buildChatContextFingerprint({ ...base, analysisResult: report });
    const b = buildChatContextFingerprint({ ...base, analysisResult: report });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{40}$/);
  });

  it('③ 盘内容变了（顶层键数不同）⇒ 指纹也不同（避免"生辰同就一律同"）', () => {
    const small = buildChatContextFingerprint({ ...base, analysisResult: { a: 1 } });
    const big = buildChatContextFingerprint({ ...base, analysisResult: { a: 1, b: 2, c: 3 } });
    expect(small).not.toBe(big);
  });

  it('④ 反证·审计模式仍区分（老判据没被新判别位挤掉）', () => {
    const g = buildChatContextFingerprint({ ...base, analysisResult: report, auditMode: false });
    const a = buildChatContextFingerprint({ ...base, analysisResult: report, auditMode: true, auditTarget: 'wealth' });
    expect(g).not.toBe(a);
  });

  it('⑤ `chatHasReport`：空对象/undefined/非对象都算"无盘"（不能把 {} 当有盘）', () => {
    expect(chatHasReport(null)).toBe(false);
    expect(chatHasReport({})).toBe(false);
    expect(chatHasReport({ analysisResult: {} })).toBe(false);
    expect(chatHasReport({ analysisResult: undefined })).toBe(false);
    expect(chatHasReport({ analysisResult: { x: 1 } })).toBe(true);
  });

  it('⑥ 接线：server.ts 用模块实现；chat_log 落 `hasReport` 独立字段（五个出口全覆盖）', () => {
    const srv = fs.readFileSync('server.ts', 'utf8');
    expect(srv).toContain("from \"./server/chat_context_fingerprint.ts\"");
    expect(srv).not.toContain('createHash("sha1").update(parts.join("|")).digest("hex")');
    /**
     * **6 个** chat 出口（local + 2 成功 + 2 内层失败 + **1 顶层 catch**）。
     * B5147b：B5143 只改到 5 个 —— 顶层 catch 漏了，真机失败对话的 `hasReport` 因此是 `undefined`
     * （而失败正是最需要归因的一类）。现按**全部 logChat 调用数**对拍，而不是"凑够 5 个"。
     */
    const callSites = (srv.match(/logChat\(\{/g) ?? []).length;
    const withHasReport = (srv.match(/hasReport:\s*chatHasReport\(/g) ?? []).length;
    expect(withHasReport).toBe(callSites);
    const store = fs.readFileSync('server/chat_log_store.ts', 'utf8');
    expect(store).toContain('hasReport?: boolean;');
  });
});
