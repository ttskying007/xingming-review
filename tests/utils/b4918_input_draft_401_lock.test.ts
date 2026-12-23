import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4918 —— **`input-draft` 401 完全静默**（台账 L843 的"P3 未修"）
 *
 * 现场（31 天日志）：`input-draft 401 × 75` —— **登录态过期后草稿保存静默失败**。
 * 用户看到的 UI 文案是"换设备自动同步"，实际**每次改动都白存**，且**没有任何提示**
 * （B4076 的"可执行决策"层：用户会照着"换设备能恢复"这个承诺去用）。
 *
 * 本批**不改 UI**（产品决定），只补**可观测**：
 * - `saveInputDraft` 返回 `{ ok, status }`（区分 401 与其它失败）；
 * - 401 时 `reportActivity('calc', { engine:'input-draft', ok:false, status:401 })`
 *   —— `npm run logs:activity` 按 engine 汇总（B4229 的读者，不新增死字段）；
 * - `App.tsx` 401 时留一行 `console.warn`（"重新登录后才会同步"）。
 */

describe('B4918 input-draft 401 可观测', () => {
  it('① 返回值改成 `{ ok, status }`（区分 401 与网络失败 status=0）', () => {
    const s = fs.readFileSync('src/services/input_draft.ts', 'utf8');
    expect(s).toContain('export type SaveDraftResult = { ok: boolean; status: number }');
    expect(s).toMatch(/Promise<SaveDraftResult>/);
    expect(s).toContain('return { ok: res.ok, status: res.status };');
    expect(s).toContain('return { ok: false, status: 0 };');
  });

  it('② 401 时打点（不是所有失败都打，避免噪音）', () => {
    const s = fs.readFileSync('src/services/input_draft.ts', 'utf8');
    expect(s).toMatch(/res\.status === 401/);
    expect(s).toContain("reportActivity('calc', { engine: 'input-draft', ok: false, status: 401 })");
  });

  it('③ 遥测失败不影响主流程（`catch(() => {})`）', () => {
    const s = fs.readFileSync('src/services/input_draft.ts', 'utf8');
    expect(s).toMatch(/\.catch\(\(\) => \{ \/\* 遥测失败不影响主流程 \*\/ \}\)/);
  });

  it('④ `App.tsx` 401 留一行 warn（用户唯一出路是重新登录）', () => {
    const s = fs.readFileSync('src/App.tsx', 'utf8');
    expect(s).toContain('[input-draft] 令牌已过期，草稿未保存（重新登录后才会同步）');
    expect(s).toMatch(/if \(r\.status === 401\) console\.warn/);
  });

  it('⑤ **反证**：失败仍会清空指纹（允许下次重试，不是永久放弃）', () => {
    const s = fs.readFileSync('src/App.tsx', 'utf8');
    const i = s.indexOf("saveInputDraft(draft as any, token).then((r) =>");
    const block = s.slice(i, i + 600);
    expect(block).toContain('lastDraftKeyRef.current = ');
  });
});
