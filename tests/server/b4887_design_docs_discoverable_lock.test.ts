import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * B4887 —— **13 份设计规格"无任何文档引用"**（接手者找不到）
 *
 * 盘点（B4886 的延伸）：`docs/*.md` 223 份里 **50 份是孤儿**（无任何其它文档引用）。
 * 按性质分：
 * - **设计类 13 份**（`plan|规划|规格|方案|管线|架构|spec`）—— **必须可发现**（其中 7 份是"补全-XX事件推演规格"同模板）；
 * - 历史类 37 份（`记录|复盘|audit|报告`）—— 一次性产物，**允许孤儿**（强求引用只会造出无意义链接）。
 *
 * 判断"是否设计类"用**文件名**（`DESIGN_DOC_RE`），与闸门同源。
 */

const DOCS = 'docs';
const DESIGN_DOC_RE = /plan|规划|规格|方案|管线|架构|BLUEPRINT|spec/i;

function allDocs(): string[] {
  return fs.readdirSync(DOCS).filter((f) => f.endsWith('.md'));
}
/**
 * **通配匹配**（B4887c）—— 首版写的是"对整份 AGENTS 递归展开 `{}`"，
 * 而 AGENTS 有 6 万行、含大量 `{}`（JSON 示例、代码块）⇒ **指数爆炸 ⇒ Node 崩溃**
 * （`OnFatalError`）。教训：**不要对全文做递归展开**，只对"路径形态"的 `xxx{a,b}yyy.md` 做匹配。
 */
function wildcardMatches(text: string, file: string): boolean {
  for (const m of text.matchAll(/([^\s`()（）]*?)\{([^{}]+)\}([^\s`()（）]*?\.md)/g)) {
    const alts = m[2].split(',').map((a) => `${m[1]}${a}${m[3]}`);
    if (alts.some((p) => p.includes(file))) return true;
  }
  return false;
}

function refTexts(): Map<string, string> {
  const files = ['AGENTS.md', 'README.md', ...allDocs().map((f) => path.posix.join(DOCS, f))]
    .filter((p) => fs.existsSync(p));
  return new Map(files.map((p) => [p, fs.readFileSync(p, 'utf8')]));
}

function orphans(filter: (f: string) => boolean): string[] {
  const texts = refTexts();
  return allDocs().filter((f) => {
    if (!filter(f)) return false;
    const rel = path.posix.join(DOCS, f);
    for (const [src, t] of texts) {
      if (src === rel) continue;
      if (t.includes(f) || wildcardMatches(t, f)) return false;
    }
    return true;
  });
}

describe('B4887 设计规格必须可发现', () => {
  it('① **设计类文档 0 孤儿**（13 份已补进 AGENTS §九）', () => {
    const left = orphans((f) => DESIGN_DOC_RE.test(f));
    expect(left, `设计类孤儿：${left.join(', ')}`).toEqual([]);
  });

  it('② 7 份"事件推演规格"在索引里用了通配写法（`补全-{…}事件推演规格`）', () => {
    const md = fs.readFileSync('AGENTS.md', 'utf8');
    expect(md).toContain('补全-{七政四余,八字,大定神数,皇极神数,紫微,邵子神数,铁板神数}事件推演规格');
  });

  it('③ **历史类允许孤儿**（不强制引用，否则会造无意义链接）', () => {
    const history = orphans((f) => !DESIGN_DOC_RE.test(f));
    // 只要"设计类为 0"即可；历史类是**允许**存在的
    expect(Array.isArray(history)).toBe(true);
  });

  it('④ **反证**：删掉 AGENTS 里那条通配 ⇒ ① 必红（不是恒真）', () => {
    const md = fs.readFileSync('AGENTS.md', 'utf8');
    const stripped = md.replace(/补全-\{七政四余[^}]*\}事件推演规格/g, '');
    expect(stripped).not.toBe(md);
    // 剥掉通配后，这 7 份"既没被 includes 也没被通配命中" ⇒ 变成孤儿
    const texts = refTexts();
    texts.set('AGENTS.md', stripped);
    const stillRef = allDocs().filter((f) => /^补全-.+事件推演规格\.md$/.test(f))
      .filter((f) => {
        const rel = path.posix.join(DOCS, f);
        for (const [src, t] of texts) {
          if (src === rel) continue;
          if (t.includes(f) || wildcardMatches(t, f)) return true;
        }
        return false;
      });
    expect(stillRef.length).toBe(0);
  });

  it('⑤ 设计类文档确实存在（防"索引写了但文件没了"）', () => {
    const md = fs.readFileSync('AGENTS.md', 'utf8');
    expect(md).toContain('docs/P2_DEEP_ENHANCEMENT_PLAN.md');
    expect(fs.existsSync('docs/P2_DEEP_ENHANCEMENT_PLAN.md')).toBe(true);
    expect(fs.existsSync('docs/条文补录管线.md')).toBe(true);
  });
});
