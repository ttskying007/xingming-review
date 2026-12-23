import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { readAgentsCorpus } from '../../scripts/lib/agents_docs.mjs';

/**
 * B4963 —— **`AGENTS.md` 里引用的真实文件必须存在**（与 `b4418` 同口径，但覆盖 AGENTS 本身）
 *
 * 现场：`b4418` 只管 `docs/交接_*.md`，而 `AGENTS.md` 引用了 **103 个 `scripts/*.mjs` + 71 个 `docs/*.md`**
 * —— 其中 **4 处不存在**：
 * - `scripts/xxx.mjs` ×3（**占位符**，叙述里提到它，被判成真实路径）；
 * - `docs/铁板神数完整计算方法报告.md`（**真的被删/改名了**）。
 *
 * 处置：
 * 1. 占位符改成 `<脚本>.mjs` / `<占位>`（**不含 `.mjs` 全名**）；
 * 2. 不存在的文档改成真实存在的（`docs/补全-铁板神数事件推演规格.md`）。
 *
 * 本锁把"AGENTS 里的真实路径必须存在"钉住（**排除通配 `*` 与花括号 `{}`**）。
 */

describe('B4963 AGENTS 引用文件存在性', () => {
  const A = 'AGENTS.md';

  it('① `scripts/*.mjs` 引用全部存在', () => {
    const s = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    const refs = [...new Set([...s.matchAll(/scripts\/[A-Za-z0-9_/-]+\.mjs/g)].map((m) => m[0]))];
    expect(refs.length).toBeGreaterThan(80);
    const missing = refs.filter((p) => !fs.existsSync(p));
    expect(missing).toEqual([]);
  });

  it('② `docs/*.md` 引用全部存在（**排除通配** `*` 与 `{a,b}`）', () => {
    const s = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    const refs = [...new Set([...s.matchAll(/docs\/[^\s`)]+\.md/g)].map((m) => m[0]))]
      .filter((p) => !p.includes('*') && !p.includes('{'));
    expect(refs.length).toBeGreaterThan(50);
    const missing = refs.filter((p) => !fs.existsSync(p));
    expect(missing).toEqual([]);
  });

  it('③ **反证**：占位符写法是 `<脚本>` / `<占位>`（不再用 `xxx.mjs`，否则会被当成真实路径）', () => {
    const s = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    expect(s).toContain('`node scripts/<占位>.mjs --json`');
    expect(s).not.toContain('scripts/xxx.mjs');
  });

  it('④ **反证**：删掉的文档在文里被**明确标注已不存在**（不许悄悄改字）', () => {
    const s = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    expect(s).toContain('原写的「铁板神数完整计算方法报告」已不存在');
  });
});
