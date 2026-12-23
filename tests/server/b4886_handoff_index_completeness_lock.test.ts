import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { readAgentsCorpus } from '../../scripts/lib/agents_docs.mjs';

/**
 * B4886 —— 交接文档索引**漏了 5 份**（接手者找不到）
 *
 * 盘点：`docs/交接_*.md` **31 份**，而 `AGENTS.md §九` 只索引了 **27 份** ——
 * 漏的是 B3631/B3685/B3960/B4641/B4840 五段（都是"重要但当时没回写索引"）。
 * 断链 0（索引里写的路径都存在）。
 *
 * 判据（双向）：
 * - **完整性**：`docs/交接_*.md` 的**每一份**都必须出现在 `AGENTS.md` 里；
 * - **健康度**：`AGENTS.md` 里出现的 `docs/交接_*.md` 路径**必须真实存在**（`*` 通配除外）。
 */

const MD = 'AGENTS.md';
const DOCS_DIR = 'docs';

function indexRefs(): string[] {
  // B5077：**语料** = AGENTS.md + 历史归档（历史段里的交接文档引用仍是真实引用）
  const md = readAgentsCorpus();
  // 只抓 `docs/交接_xxx.md` 形态，**排除通配 `*`**（`docs/交接_*.md` 是模式说明，不是文件）
  return [...new Set([...md.matchAll(/docs\/交接_[^)`*"'\s]+\.md/g)].map((m) => m[0]))];
}

function actualFiles(): string[] {
  return fs.readdirSync(DOCS_DIR)
    .filter((f) => f.startsWith('交接_') && f.endsWith('.md'))
    .map((f) => path.posix.join('docs', f));
}

describe('B4886 交接文档索引完整性', () => {
  it('① **完整性**：每一份 `docs/交接_*.md` 都在 AGENTS 索引里', () => {
    const refs = new Set(indexRefs());
    const missing = actualFiles().filter((f) => !refs.has(f));
    expect(missing, `未索引的交接文档：${missing.join(', ')}`).toEqual([]);
  });

  it('② **健康度**：索引里的路径都真实存在（无断链）', () => {
    const broken = indexRefs().filter((f) => !fs.existsSync(f));
    expect(broken, `索引指向不存在的文件：${broken.join(', ')}`).toEqual([]);
  });

  it('③ 规模自检：交接文档 ≥30 份（防止"删到只剩几份"也算通过）', () => {
    expect(actualFiles().length).toBeGreaterThanOrEqual(30);
  });

  it('④ **反证**：塞一个不存在的路径 ⇒ ② 必红（不是恒真）', () => {
    const refs = indexRefs();
    const fake = [...refs, 'docs/交接_99999999_NEVER-EXISTS.md'];
    const broken = fake.filter((f) => !fs.existsSync(f));
    expect(broken).toEqual(['docs/交接_99999999_NEVER-EXISTS.md']);
  });

  it('⑤ **反证**：删掉一条真实引用 ⇒ ① 必红（完整性判据有效）', () => {
    const files = actualFiles();
    const fake = new Set(indexRefs());
    fake.delete(files[0]);
    const missing = files.filter((f) => !fake.has(f));
    expect(missing).toContain(files[0]);
  });
});
