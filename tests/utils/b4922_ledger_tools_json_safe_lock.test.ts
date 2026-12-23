import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { classifyLedgerTodos } from '../../scripts/lib/ledger_todo_rules.mjs';

/**
 * B4922 —— **`--json` 输出非法 JSON**（截断切断代理对）+ 负结论（无高频未实装）
 *
 * 现场：`node scripts/audit_ledger_todos.mjs --json | python -m json.tool`
 * ⇒ `JSONDecodeError: Expecting ',' delimiter: line 800 column 70`。
 *
 * 根因：`text: line.trim().slice(0, 200)` —— `slice` 按 **UTF-16 码元**切，
 * 遇到 **emoji / 生僻字（代理对）** 被切断，留下**孤立代理** ⇒ `JSON.stringify` 产出非法 JSON
 * （B4299 的 `safeSerialize` 同族：**序列化前要保证字符串是合法 Unicode**）。
 *
 * 修：`Array.from(line).slice(0, 200).join('')`（**按码点**截断）。
 */

describe('B4922 台账工具的 JSON 安全', () => {
  it('① 截断按**码点**（不切断代理对）', () => {
    const emoji = '😀';                       // U+1F600，2 个 UTF-16 码元
    const line = emoji.repeat(150) + '尾巴';
    const r = classifyLedgerTodos(line + ' 未实现');
    // 关键：输出能无损序列化（切坏代理时 JSON.parse(JSON.stringify(x)) 会失败或得到替换符）
    const text = r.context[0].text;
    // 判据：**不含孤立代理**（高代理后面必须紧跟低代理）
    expect(text).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    expect(text).not.toMatch(/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
    // 且能无损往返
    expect(JSON.parse(JSON.stringify(text))).toBe(text);
  });

  it('② **真跑**：`--json` 输出可被 `JSON.parse`（原 bug 的复现点）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_ledger_todos.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120_000,
    });
    expect(() => JSON.parse(out)).not.toThrow();
    const j = JSON.parse(out);
    expect(j.counts.actionable).toBeLessThanOrEqual(3);
  });

  it('③ **负结论**：`context` 档没有"高频未实装主语"（最多 ≤5 次，否则是系统性缺口）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_ledger_todos.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120_000,
    });
    const j = JSON.parse(out);
    const kws = new Map<string, number>();
    for (const x of j.context as Array<{ text: string }>) {
      const re = /([\u4e00-\u9fa5A-Za-z0-9_]{2,12})(?:未实装|未实现)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(x.text))) kws.set(m[1], (kws.get(m[1]) ?? 0) + 1);
    }
    const top = [...kws.values()].sort((a, b) => b - a)[0] ?? 0;
    expect(top, `最高频未实装主语出现 ${top} 次 ⇒ 可能是系统性缺口，需人工分诊`).toBeLessThanOrEqual(5);
  });
});
