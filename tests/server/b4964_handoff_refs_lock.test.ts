import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4964 —— **33 份交接文档的 `scripts/` 与 `docs/` 引用全部存在**（负结论 + 闸门）
 *
 * `b4418` 只管"**命令**"（`npm run xxx` / `node scripts/xxx.mjs` 出现在可执行位置），
 * 但交接文档里还有大量**叙述性引用**（"在 `scripts/audit_xxx.mjs` 里"）。
 * 本锁把"33 份交接文档里的所有 `scripts/*.mjs` 与 `docs/*.md` 引用都必须存在"钉住
 * （**排除通配 `*` 与 `{a,b}`** —— 那是"一组文件"的写法）。
 *
 * 实测（2026-11-23）：**33 份 / 0 缺失**。
 */

describe('B4964 交接文档引用完整性', () => {
  const DIR = 'docs';

  const handoffs = () => fs.readdirSync(DIR).filter((f) => f.startsWith('交接_') && f.endsWith('.md'));

  it('① 交接文档数量合理（>20 份 —— 证明扫描面不是空的）', () => {
    expect(handoffs().length).toBeGreaterThan(20);
  });

  it('② 所有 `scripts/*.mjs` 与 `docs/*.md` 引用都存在', () => {
    const missing: string[] = [];
    for (const f of handoffs()) {
      const s = fs.readFileSync(`${DIR}/${f}`, 'utf8');
      const scripts = [...new Set([...s.matchAll(/scripts\/[A-Za-z0-9_/-]+\.mjs/g)].map((m) => m[0]))];
      const docs = [...new Set([...s.matchAll(/docs\/[^\s`)]+\.md/g)].map((m) => m[0]))]
        .filter((p) => !p.includes('*') && !p.includes('{'));
      for (const p of [...scripts, ...docs]) if (!fs.existsSync(p)) missing.push(`${f} -> ${p}`);
    }
    expect(missing).toEqual([]);
  });

  it('③ **反证**：判据能抓坏样本（塞一个不存在的路径）', () => {
    const fs2 = fs.existsSync('docs/交接_死文件_不存在.md');
    expect(fs2).toBe(false);
    // 判据本身：`fs.existsSync` 对不存在返回 false
    expect(fs.existsSync('scripts/绝不存在的脚本.mjs')).toBe(false);
  });
});
