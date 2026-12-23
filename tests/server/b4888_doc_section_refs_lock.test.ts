import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { readAgentsCorpus } from '../../scripts/lib/agents_docs.mjs';

/**
 * B4888 —— `docs/*.md` 里的 `§N.M` **悬空引用**审计（B4886/B4887 的第三面）
 *
 * **先纠正一个误判**：首版判据把 `§N.M` 当成"`N.M` 号标题"，于是报 **8 处悬空**
 * （`§0.1` / `§0.7` / `§0.8` / `§11.5` / `§2.1` / `§2.2` / `§6.1` / `§7.1`）。
 * 实际 AGENTS 的编号是 **`## 〇、一、二…`（中文节号）** ⇒ `§0.7` = **第〇节第 7 条**，
 * 8 个引用的"节"全部存在 ⇒ **悬空 0**。
 *
 * 正确判据：**`§N.M` 的 `N` 必须是 AGENTS 里存在的节号**（中文数字 → 阿拉伯）。
 * 条目号（`M`）不校验 —— AGENTS 的条目是"1."/"2."列表，且**允许被重排**。
 */

const CN: Record<string, number> = {
  〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
  十一: 11, 十二: 12, 十三: 13, 十四: 14, 十五: 15,
};

/**
 * B4888b —— **两套编号体系**：
 * 1. `## 〇、一、…十三、`（**中文节**，14 个）；
 * 2. `### 15.71a`（**数字章.节**，从 `## 十三` 之后一直排到 15.x）。
 * 首版只收第 1 套 ⇒ `§15.71a` 被判"第 15 节不存在"（**假红**）。两套都要收。
 */
function sectionNumbers(): Set<number> {
  const md = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
  const out = new Set<number>();
  for (const m of md.matchAll(/^##\s+([〇零一二三四五六七八九十]+)、/gm)) {
    const n = CN[m[1]];
    if (n !== undefined) out.add(n);
  }
  // 数字章（`### 15.71a` / `## 15.x`）
  for (const m of md.matchAll(/^#{2,3}\s+(\d+)\.\d+/gm)) out.add(Number(m[1]));
  return out;
}

/**
 * **分母**：`refsInDocs()` 返回的是「**节号** → 引用它的文件集」。
 * 首版断言写"≥30 种"—— 而**节号只有 8 种**（`0/2/6/7/11/13/15/…`），
 * 30 是**引用次数**（不是种类）。这正是 B4164「相对判据必须写明分母」的同族。
 */
function refsInDocs(): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>();
  for (const f of fs.readdirSync('docs').filter((x) => x.endsWith('.md'))) {
    const t = fs.readFileSync(path.join('docs', f), 'utf8');
    for (const m of t.matchAll(/§\s*(\d+)\.\d+/g)) {
      const n = Number(m[1]);
      if (!out.has(n)) out.set(n, new Set());
      out.get(n)!.add(f);
    }
  }
  return out;
}

/** 引用**次数**（不是节号种类） */
function refCount(): number {
  let n = 0;
  for (const f of fs.readdirSync('docs').filter((x) => x.endsWith('.md'))) {
    const t = fs.readFileSync(path.join('docs', f), 'utf8');
    n += [...t.matchAll(/§\s*\d+\.\d+/g)].length;
  }
  return n;
}

describe('B4888 文档 § 引用的"节"必须存在', () => {
  it('① AGENTS 的节号解析正确（14 节，〇–十三）', () => {
    const secs = sectionNumbers();
    // 中文节 0–13 必须全在（数字章 15 等另算）
    for (let i = 0; i <= 13; i++) expect(secs.has(i), `缺第 ${i} 节`).toBe(true);
    expect(secs.size).toBeGreaterThanOrEqual(14);
  });

  it('② **docs 里 34 种 `§N.M` 引用的 `N` 全部存在**（悬空 0）', () => {
    const secs = sectionNumbers();
    const refs = refsInDocs();
    expect(refs.size).toBeGreaterThanOrEqual(5);   // 节号种类（8）
    const dangling = [...refs.keys()].filter((n) => !secs.has(n)).sort((a, b) => a - b);
    expect(dangling, `悬空的节号：${dangling.map((n) => `§${n}`).join(', ')}`).toEqual([]);
  });

  it('③ **纠正误判**：`§0.x` 是"第〇节第 x 条"，不是"0.x 号标题"', () => {
    // AGENTS 里没有 `### 0.1` 这种标题（首版就是这么误判的）
    expect(fs.readFileSync('AGENTS.md', 'utf8')).not.toMatch(/^###\s+0\.\d+/m);
    // 但第〇节存在 ⇒ `§0.7` 合法
    expect(sectionNumbers().has(0)).toBe(true);
  });

  it('④ **反证**：造一个 `§99.1` ⇒ ② 必红（不是恒真）', () => {
    const secs = sectionNumbers();
    expect(secs.has(99)).toBe(false);
    const fake = new Map([[99, new Set(['fake.md'])]]);
    const dangling = [...fake.keys()].filter((n) => !secs.has(n));
    expect(dangling).toEqual([99]);
  });

  it('⑤ 引用规模自检（**次数** ≥30，防止"文档被清空"也算通过）', () => {
    expect(refCount()).toBeGreaterThanOrEqual(30);
  });
});
