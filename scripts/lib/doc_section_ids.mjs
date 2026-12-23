/**
 * B4841 —— 文档章节编号（`### NN.x`）的纯判据（无副作用，可被脚本与测试同时 import）
 *
 * 为什么抽到 lib：`audit_doc_section_ids.mjs` 有 `#!/usr/bin/env node` shebang，
 * **vitest/vite 不剥 shebang** ⇒ 直接 import 该脚本会 `SyntaxError: Invalid or unexpected token`
 * （本批实测：单跑 0 test 失败；抽到 lib 后通过）。
 *
 * 惯例同 B4241/B4243：判据抽到 lib，脚本只做 IO/CLI，锁 import lib。
 */

/** 只认 `### NN.x` / `### NN.xa` 形式（`a/b` 后缀视为**不同**编号） */
export const SECTION_PATTERN = /^### (\d+\.\d+[a-z]?)/;

/** 参与普查的文档 */
/**
 * B5077 —— **语料 = 主文件 + 历史归档**。
 *
 * 2026-11-25：`AGENTS.md` 从 9,767 行 / 803KB 缩到 741 行 / 67KB，历史迭代线（225 节）
 * 逐字搬到 `docs/迭代线全史_20261125.md`。**章节号与撞号都不变**（内容一字未改）
 * ⇒ 本工具必须扫两者，否则会报“重复 0”（闸门被拆包静默关掉）。
 */
export const DOC_FILES = ['AGENTS.md', 'docs/迭代线全史_20261125.md'];

/** 棘轮基线：当前 12 个重复（11 × §15.x + 1 × §13.22，历史遗留多套编号并行） */
export const DOC_SECTION_DUP_BASELINE = 12;

/** 纯函数：从若干文档文本里统计重复章节号 */
export function findDuplicateSectionIds(texts) {
  const counts = new Map();
  for (const { file, text } of texts) {
    for (const line of String(text).split(String.fromCharCode(10))) {
      const m = SECTION_PATTERN.exec(line.trim());
      if (!m) continue;
      const key = m[1];
      if (!counts.has(key)) counts.set(key, []);
      counts.get(key).push({ file, title: line.trim().slice(0, 80) });
    }
  }
  const duplicates = [...counts.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([id, list]) => ({ id, occurrences: list.length, sections: list }));
  const totalSections = [...counts.values()].reduce((s, l) => s + l.length, 0);
  return { totalSections, uniqueIds: counts.size, duplicateIdCount: duplicates.length, duplicates };
}
