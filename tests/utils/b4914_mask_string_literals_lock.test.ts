import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { maskStringLiterals, stripComments } from '../../scripts/lib/comment_strip.mjs';

/**
 * B4914 —— **`stripComments` 只剥注释，字符串里的同形代码仍会误命中**
 *
 * 本仓栽过（B4913 是最新一次）：
 * - `expect(SMOKE).toContain("spawn(process.execPath, …")` 被扫成"真 spawn"（**两次修判据才干净**）；
 * - `b4878` 反证样板写在模板串里被抓；
 * - `b4861` 查 `FALLBACK_CMP_BASELINE || <数字>` 时命中模板串。
 *
 * 新增 `maskStringLiterals(src)`：把 `'…'` / `"…"` / `` `…` `` 的**内容**替换为 `__S__`（保留引号与换行）。
 * 与 `stripComments` 分工：一个处理注释，一个处理字符串；需要时组合使用。
 */

const SQ = String.fromCharCode(39);
const BT = String.fromCharCode(96);

describe('B4914 抹字符串字面量', () => {
  it('① 双引号内容被替换（**B4913 那个真实反例**）', () => {
    const src = 'expect(SMOKE).toContain("spawn(process.execPath, [\'' + 'scripts/probe_a\']")';
    const want = 'expect(SMOKE).toContain("__S__")';
    expect(maskStringLiterals(src)).toBe(want);
  });

  it('② 单引号 / 模板串同样处理', () => {
    expect(maskStringLiterals(`const a = ${SQ}x${SQ};`)).toBe(`const a = ${SQ}__S__${SQ};`);
    expect(maskStringLiterals(`const t = ${BT}a b${BT};`)).toBe(`const t = ${BT}__S__${BT};`);
  });

  it('③ 空串**保持空**（不写成 `__S__`）', () => {
    expect(maskStringLiterals(`const e = ${SQ}${SQ};`)).toBe(`const e = ${SQ}${SQ};`);
  });

  it('④ 转义不会提前闭合（`\'` 整体消费）', () => {
    const src = `const a = ${SQ}it${String.fromCharCode(92)}${SQ}s${SQ};`;
    expect(maskStringLiterals(src)).toBe(`const a = ${SQ}__S__${SQ};`);
  });

  it('⑤ 多行模板串**保留换行**（行号不漂移）', () => {
    const src = `const t = ${BT}l1\nl2${BT};`;
    const out = maskStringLiterals(src);
    expect(out.split('\n')).toHaveLength(2);
  });

  it('⑥ **与 `stripComments` 组合**：注释里的同形代码也看不见', () => {
    const src = [
      '// expect(x).toContain("spawn(process.execPath, …")',
      'const a = "spawn(process.execPath, x)";',
      'realCall();',
    ].join('\n');
    const cleaned = maskStringLiterals(stripComments(src));
    expect(cleaned).not.toContain('spawn(process.execPath');
    expect(cleaned).toContain('realCall();');
  });

  it('⑦ **反证**：真代码仍可见（不能把整份源码抹成空）', () => {
    const src = 'spawn(process.execPath, [\'' + 'scripts/probe_a\']);';
    expect(maskStringLiterals(src)).toContain('spawn(process.execPath');
  });

  it('⑧ **分工说明**：B4913 选择「剥注释 + 剔除断言行」，并写明为什么不用本函数', () => {
    const s = fs.readFileSync('tests/server/b4913_test_probe_spawn_safety_lock.test.ts', 'utf8');
    // b4913 必须**解释**为什么不用 maskStringLiterals（抹掉字符串会抹掉探针路径）
    expect(s).toContain('为什么这里**不用**');
    expect(s).toContain('stripComments');
    // 反证：不许静默混用两种口径（用了 mask 就必须有解释）
    if (s.includes('maskStringLiterals')) expect(s).toContain('为什么这里**不用**');
  });
});
