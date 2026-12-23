/**
 * B4279 —— 历史保存的两处真实缺陷
 *
 * ① **存的是上一条命书**：`handleGenerate` 在 `await analyzeTechnicalTrendStream(...)` 之后写
 *    `analysis: analysis` —— `analysis` 是**闭包快照**（setState 异步）⇒ 这条历史存旧文本/空串。
 *    修法：用 stream 的返回值 `const finalAnalysis = await …`。
 * ② **localStorage 超限会被报成"推演失败"**：落盘与推演在同一条 try 里，`QuotaExceededError` 会让
 *    catch 设 ERROR —— 命书明明已经生成好。修法：落盘独立 try/catch，超限先按体积裁剪重试，仍失败只告警。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { capHistory, estimateHistoryBytes } from '../../批命/utils/history_store.ts';

const APP = fs.readFileSync('批命/App.tsx', 'utf8');

describe('B4279 历史落盘', () => {
  it('① 体积估算：字符串按 2 字节/字符（够用的量级判断）', () => {
    expect(estimateHistoryBytes([])).toBe(4); // "[]" 两字符 × 2 字节
    expect(estimateHistoryBytes([{ a: 'abcd' }])).toBe(JSON.stringify([{ a: 'abcd' }]).length * 2);
  });

  it('② 未超预算时原样返回（不丢数据）', () => {
    const rows = [{ timestamp: 1, t: 'x' }, { timestamp: 2, t: 'y' }];
    const r = capHistory(rows, 1_000_000);
    expect(r.records).toBe(rows);
    expect(r.dropped).toBe(0);
  });

  it('③ 超预算时保留**最新**的若干条（输入按新→旧），并报告丢弃数', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ timestamp: 10 - i, payload: 'x'.repeat(1000) }));
    const r = capHistory(rows, 6000);
    expect(r.dropped).toBeGreaterThan(0);
    expect(r.records[0].timestamp).toBe(10);            // 最新那条必须在
    expect(r.records.length).toBeLessThan(rows.length);
    expect(r.bytes).toBeLessThanOrEqual(6000);
  });

  it('④ 极端：单条就超预算时仍保留它（至少能存一条，不返回空）', () => {
    const rows = [{ timestamp: 1, payload: 'x'.repeat(5000) }];
    const r = capHistory(rows, 100);
    expect(r.records).toHaveLength(1);
    expect(r.dropped).toBe(0);
  });

  it('⑤ App 已修：历史写入用 stream 返回值，而不是闭包里的 analysis', () => {
    expect(APP).toContain('const finalAnalysis = await analyzeTechnicalTrendStream(');
    expect(APP).toContain('analysis: finalAnalysis,');
    expect(APP).not.toMatch(/analysis:\s*analysis\s*,/);
  });

  it('⑥ App 已修：落盘独立 try/catch + 超限裁剪重试 + 不再影响状态', () => {
    expect(APP).toContain('const capped = capHistory(updatedHistory);');
    expect(APP).toContain("console.warn('[history] 存储超限，已裁剪历史'");
    expect(APP).toContain("console.warn('[history] 保存失败（空间不足），本次未入档'");
    // 落盘段内不得出现 setStatus(AnalysisStatus.ERROR)
    const seg = APP.slice(APP.indexOf('try {\n        localStorage.setItem(STORAGE_KEYS.HISTORY'), APP.indexOf('} catch (err: any)'));
    expect(seg.length).toBeGreaterThan(0);
    expect(seg).not.toContain('setStatus(AnalysisStatus.ERROR)');
  });
});
