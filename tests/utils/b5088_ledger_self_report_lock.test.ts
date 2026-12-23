/**
 * B5088 —— **台账把仪器自己的输出抄进去 ⇒ 仪器再跑就报「发现待办」**
 *
 * 现场（2026-11-25）：
 * - B5070 的条目里贴了 `audit_ledger_todos` 的原始输出块，块里那行正是
 *   `**新发现（登记未修，需单独批次）** …`；
 * - 正文里又两次**引号引用**了「登记未修」（解释误判 + 锁的描述）。
 * ⇒ 那个条目写完的一瞬间，工具从 `actionable 0` 变成 `actionable 3`，
 *   而这 3 条**全是“关于这个误判的说明”**，一条真待办也没有。
 *   （同族：B4933 记录了 `b4862` 自己用模板串拼代码、被判据自己命中。）
 *
 * 判据（**结构**，不猜语义 —— 与 `stripComments` 同一条纪律）：
 * ① 围栏代码块（```…```）内的行不算（那是“贴出来的仪器输出/代码样例”）；
 * ② 关键词被 「」/『』/反引号/双引号 包住的是**引用**，先掩掉再匹配。
 * 真实待办是裸文本写的，掩不掉。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { classifyLedgerTodos } from '../../scripts/lib/ledger_todo_rules.mjs';

const NL = String.fromCharCode(10);

describe('B5088 台账分诊：引用与代码块不算待办', () => {
  it('锁1：围栏代码块里的「登记未修」不算 actionable', () => {
    const text = [
      '## 某条目',
      '正文一句。',
      '```',
      '[actionable]',
      '  L70221  **新发现（登记未修，需单独批次）**：开封平原得 `龙脉 0 条`',
      '```',
    ].join(NL);
    const r = classifyLedgerTodos(text);
    expect(r.actionable).toEqual([]);
  });

  it('锁2：引号/反引号里的「登记未修」不算 actionable（三种引号都算）', () => {
    const text = [
      '## 某条目',
      '分诊工具只认字面「登记未修」，把已闭环的条目当成了待办。',
      '锁 ⑤：该条目不得再含『登记未修』。',
      '注释里写着 `登记未修` 也不行。',
      '文案里写着“登记未修”。',
    ].join(NL);
    expect(classifyLedgerTodos(text).actionable).toEqual([]);
  });

  it('锁3（反证）：裸文本的「登记未修」仍必须被抓到', () => {
    const text = ['## 某条目', '**新发现（登记未修，需单独批次）**：这条路还没修。'].join(NL);
    const r = classifyLedgerTodos(text);
    expect(r.actionable).toHaveLength(1);
    expect(r.actionable[0].line).toBe(2);
    // 输出文本保留原文（不被掩码的 `#` 污染）
    expect(r.actionable[0].text).toContain('登记未修');
  });

  it('锁4：真实台账当前 actionable = 0（引用/代码块已排除后）', () => {
    const src = fs.readFileSync('docs/问题发现台账.md', 'utf8');
    const r = classifyLedgerTodos(src);
    expect(r.actionable, JSON.stringify(r.actionable.map((x: { line: number }) => x.line))).toEqual([]);
  });

  it('锁5（反证）：围栏切换是成对的 —— 未闭合的围栏之后所有行都不再计入', () => {
    const text = ['```', '## 某条目', '**新发现（登记未修）**：藏在未闭合围栏里'].join(NL);
    expect(classifyLedgerTodos(text).actionable).toEqual([]);
    // 闭合之后再出现裸文本，必须恢复计数
    const text2 = ['```', 'x', '```', '**新发现（登记未修）**：围栏外'].join(NL);
    expect(classifyLedgerTodos(text2).actionable).toHaveLength(1);
  });
});
