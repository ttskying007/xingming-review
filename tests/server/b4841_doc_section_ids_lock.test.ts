import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { findDuplicateSectionIds } from '../../scripts/lib/doc_section_ids.mjs';
import { readAgentsCorpus } from '../../scripts/lib/agents_docs.mjs';

/**
 * B4841 —— AGENTS.md 的章节编号不许继续撞号
 *
 * 现场（B4840）：我给 AGENTS.md 新增 `### 15.71`，写完才发现**历史里已有 `### 15.71`（B4471）**
 * ⇒ 同一份文档里两节同号，读者看到「§15.71」不知道指哪个。
 *
 * 普查：`### NN.x` 共 **471 节 / 459 个唯一编号 ⇒ 12 个编号重复 2 次**
 * （历史遗留：多套编号并行；11 个是 §15.x + 1 个 §13.22）。
 *
 * 处置：**不改历史编号**（重编会打断所有「§15.x」引用 —— 文档也是被锁引用的"代码面"，B3937 同族），
 * 改为**棘轮**：重复数只许降；新增章节前跑 `npm run audit:doc-section-ids`。
 */

const NL = String.fromCharCode(10);

describe('B4841 文档章节编号唯一性（棘轮）', () => {
  it('① 纯函数：能识别重复（同一号出现两次即计入）', () => {
    const r = findDuplicateSectionIds([
      { file: 'a.md', text: ['### 15.1 foo', '### 15.2 bar', '### 15.1 baz', ''].join(NL) },
    ]);
    expect(r.totalSections).toBe(3);
    expect(r.uniqueIds).toBe(2);
    expect(r.duplicateIdCount).toBe(1);
    expect(r.duplicates[0].id).toBe('15.1');
    expect(r.duplicates[0].occurrences).toBe(2);
  });

  it('② 反证：不重复时必须是 0（判据不是恒真）', () => {
    const r = findDuplicateSectionIds([
      { file: 'a.md', text: ['### 15.1 a', '### 15.2 b', '### 15.3 c', ''].join(NL) },
    ]);
    expect(r.duplicateIdCount).toBe(0);
  });

  it('③ 反证：带后缀的 `15.71a` 与 `15.71` 是**不同**编号（不误报）', () => {
    const r = findDuplicateSectionIds([{ file: 'a.md', text: ['### 15.71 a', '### 15.71a b', ''].join(NL) }]);
    expect(r.duplicateIdCount).toBe(0);
  });

  it('④ 真仓库：重复编号数 ≤ 12（棘轮，只许降）', () => {
    const text = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    const r = findDuplicateSectionIds([{ file: 'AGENTS.md', text }]);
    expect(r.duplicateIdCount).toBeLessThanOrEqual(12);
  });

  it('⑤ 反证（闸门会红）：把基线压到 0 ⇒ exit 1', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/audit_doc_section_ids.mjs', '--gate'], {
        // durable-by-design：把基线**压低**去验证「超基线必红」，与“依赖基线非零”正好相反
        encoding: 'utf8', env: { ...process.env, DOC_SECTION_DUP_BASELINE: '0' },
      });
    } catch (e: any) { code = e.status ?? 1; }
    expect(code).toBe(1);
  });

  it('⑥ 本次新增章节用的是 15.71a（不与历史 15.71 撞号）', () => {
    const text = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    expect(text).toContain('### 15.71a 2026-11-22 B4816–B4839');
    // 历史那节仍在（没被改名打断引用）
    expect(text).toContain('### 15.71 2026-11-16 B4471');
  });
});
