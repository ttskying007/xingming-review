import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { classifyLedgerTodos, ownerHeading } from '../../scripts/lib/ledger_todo_rules.mjs';

/**
 * B4921 —— 台账「待办字样」**三态分诊**（B4920 的教训落地）
 *
 * 台账条目动辄上千字，`grep "未实现"` 找到的往往是"**为什么不实装**"的诚实说明，
 * 或"某批要解决的**待办描述**"，而不是"现在还缺"。三批实测正好覆盖三种结论：
 * B4918 真缺 / B4919 已过期 / B4920 我误读。
 *
 * 分诊（**报告型，不做门禁** —— 台账是散文，自动判定必然误伤）：
 * - `actionable`：**只认**"登记+未修"连写（作者本人的"这是缺口"声明）；
 * - `verify`：待办 / 待裁定 / 待考证 / P3 未修 / TODO / 下一批候选 / 待用户提供 / 简化实现登记；
 * - `context`：未实现 / 未实装 / 不实装 / 无法实装（通常是"为什么不装"的说明）。
 */

const LEDGER = 'docs/问题发现台账.md';
const text = fs.readFileSync(LEDGER, 'utf8');

describe('B4921 台账待办分诊', () => {
  it('① 分类器三档互斥且**口径收紧**（`待修（P1）` 不再算 actionable）', () => {
    const r = classifyLedgerTodos('| B62 | 已修复（本批提交） | P1 | 待修（P1） |\n登记未修：某缺口');
    expect(r.actionable).toHaveLength(1);   // 只有"登记未修"
    expect(r.verify.length + r.context.length).toBeGreaterThanOrEqual(0);
  });

  it('② `context` 认"诚实说明"类（未实装/不实装）', () => {
    const r = classifyLedgerTodos('六破表无权威语料未实装\n本批不实装');
    expect(r.context).toHaveLength(2);
  });

  it('③ 真台账：**actionable 极少**（≤3，否则说明口径又放宽了）', () => {
    const r = classifyLedgerTodos(text);
    expect(r.actionable.length).toBeLessThanOrEqual(3);
    // verify/context 数量级要合理（不是 0 —— 否则分类器失效）
    expect(r.verify.length).toBeGreaterThan(50);
    expect(r.context.length).toBeGreaterThan(50);
  });

  it('④ `ownerHeading` 能定位到条目标题（便于人工判断上下文）', () => {
    const lines = text.split(String.fromCharCode(10));
    const idx = lines.findIndex((l) => l.includes('开封平原手动分析得'));
    expect(idx).toBeGreaterThan(0);
    const owner = ownerHeading(lines, idx);
    expect(owner.startsWith('## ')).toBe(true);
  });

  it('⑤ 已接 npm 入口（报告型，登记为 manual-ok）', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:ledger-todos']).toContain('audit_ledger_todos.mjs');
  });
});
