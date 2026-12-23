/**
 * B5077 —— **`AGENTS.md` 的"语料"= 主文件 + 历史归档**
 *
 * 背景：`AGENTS.md` 原有 **9,767 行 / 803KB**，其中 **9,267 行 / 762KB（95%）** 是历史迭代线（225 节）。
 * 项目守则 §〇 要求"每轮做上下文自检、压缩优先"，而把 803KB 历史当项目说明注入每个会话，
 * 就是最大的上下文炸弹（2026-09-02 曾因此报废一个 165MB 会话）。
 *
 * 处置：历史段**逐字搬到** `docs/迭代线全史_20261125.md`，`AGENTS.md` 只留 **225 行索引表**（803KB → 67KB）。
 *
 * **但"文档的引用/章节"没有变**：那些段里的 `docs/交接_*.md`、`scripts/*.mjs`、`### 15.71` 仍然存在，
 * 只是换了个文件。⇒ 所有"扫 AGENTS 找引用/找章节"的判据都应读**语料**，而不是只读主文件 ——
 * 否则一拆分就会把 21 份交接文档、整节 §15 判成"消失"（本轮实测：`b4886` 报 21 未索引、`b4888` 报悬空）。
 *
 * 用法：
 *   import { AGENTS_FILE, AGENTS_ARCHIVE, agentsCorpusFiles, readAgentsCorpus } from '../../scripts/lib/agents_docs.mjs';
 *   const s = readAgentsCorpus();          // 主文件 + 归档（归档不存在时自动跳过）
 */
import fs from 'node:fs';

export const AGENTS_FILE = 'AGENTS.md';
export const AGENTS_ARCHIVE = 'docs/迭代线全史_20261125.md';

/** 语料文件清单（存在才返回），供需要"逐文件"的判据用 */
export function agentsCorpusFiles() {
  return [AGENTS_FILE, AGENTS_ARCHIVE].filter((f) => {
    try {
      return fs.statSync(f).isFile();
    } catch {
      return false;
    }
  });
}

/** 语料正文（主文件在前、归档在后；归档缺失时退化为只有主文件 —— 不因"没归档"而红） */
export function readAgentsCorpus() {
  return agentsCorpusFiles()
    .map((f) => {
      try {
        return fs.readFileSync(f, 'utf8');
      } catch {
        return '';
      }
    })
    .join('\n');
}
