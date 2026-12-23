/**
 * B4254 —— `批命/prompts.ts` 是**模板字符串**：裸反引号会截断模板（已两次踩坑）
 *
 * 事故记录：
 *   - B4246：在十干四化行插入 JSDoc 注释，注释里写了 `` `src/engine/...` `` ⇒ 模板提前结束，
 *     `b3590b` 以 "Expected '}' but found 'src'" 报错（语法层能抓到，但报错点在别处，绕了一圈）；
 *   - B4253：写「（`useAltMethod`）」⇒ 同一个坑，`b3590b` 立刻红。
 *
 * 判据：模板串**内部**若要用反引号，必须转义成 \`，否则它会被当成模板定界符。
 * 本锁把该判据实现为纯函数并**自带反证**（含裸反引号的样例必须被抓到）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const LINES = fs.readFileSync('批命/prompts.ts', 'utf8').split('\n');

/** 该行的反引号是否都处于"合法位置"：是键起始定界、是结束定界、或已转义 */
function bareBackticksIn(line: string): number {
  const t = line.trim();
  // 起始定界：  "PROMPT_XXX": `
  if (/^"PROMPT_[A-Z0-9_]+"\s*:\s*`$/.test(t)) return 0;
  // 结束定界： `,   或   `
  if (t === '`,' || t === '`') return 0;
  // 其余情况：每个反引号都必须带反斜杠转义
  let bad = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] !== '`') continue;
    if (i > 0 && line[i - 1] === String.fromCharCode(92)) continue; // 已转义（不用字面反斜杠，免得又被 heredoc 吃掉）
    bad++;
  }
  return bad;
}

describe('B4254 批命提示词模板结构（裸反引号闸门）', () => {
  it('① 全文件不允许出现"未转义且非定界"的反引号', () => {
    const offenders = LINES.map((l, i) => ({ i: i + 1, n: bareBackticksIn(l) })).filter((x) => x.n > 0);
    expect(offenders, `裸反引号会截断模板串：第 ${offenders.map((o) => o.i).join('、')} 行`).toEqual([]);
  });

  it('② 反引号总数必须是偶数（模板开闭成对）', () => {
    const total = LINES.reduce((n, l) => n + (l.match(/`/g) || []).length, 0);
    expect(total % 2).toBe(0);
  });

  it('③ 每个 PROMPT_* 键都有起始定界行（漏一个就会把下一段吞进去）', () => {
    const openers = LINES.filter((l) => /^"PROMPT_[A-Z0-9_]+"\s*:\s*`$/.test(l.trim()));
    expect(openers.length).toBeGreaterThanOrEqual(5);
    for (const k of ['PROMPT_ROLE', 'PROMPT_LOGIC_DETAILED', 'PROMPT_LOGIC_STEP_1', 'PROMPT_LOGIC_STEP_2', 'PROMPT_FORMAT']) {
      expect(openers.some((o) => o.includes(k)), `缺少 ${k} 的模板起始行`).toBe(true);
    }
  });

  it('④ 反证：含裸反引号的样例必须被判为 2 处、转义后的必须为 0（判据自身有效）', () => {
    const BS = String.fromCharCode(92); // 反斜杠（不让 heredoc/编辑器吃掉）
    const BT = String.fromCharCode(96); // 反引号
    expect(bareBackticksIn(`    开关（${BT}useAltMethod${BT}）为准；`)).toBe(2);
    expect(bareBackticksIn(`    已转义（${BS}${BT}useAltMethod${BS}${BT}）为准；`)).toBe(0);
    expect(bareBackticksIn(`  "PROMPT_ROLE": ${BT}`)).toBe(0);
    expect(bareBackticksIn(`${BT}`)).toBe(0);
  });
});
