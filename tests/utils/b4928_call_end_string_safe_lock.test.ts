import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { spawnCallEnd } from '../../scripts/lib/evidence_isolation_rules.mjs';

/**
 * B4928 —— `spawnCallEnd` **逐字符数括号会被字符串里的括号骗**
 *
 * B4927 刚把 `isSpawnLine` 加上了 `maskStringLiterals`，但 `spawnCallEnd` **没有** ——
 * 于是 `execFileSync(process.execPath, ['scripts/a).mjs'], {` 里的 `)` 被当成闭括号
 * ⇒ 该调用在**第 0 行就"结束"**（实测 `spawnCallEnd` 返回 0，正确是 1）⇒ 后面的 `--gate`/`env`
 * 全落在区间外 ⇒ 判据又漏。
 *
 * 修：**逐字符数括号前先 `maskStringLiterals`**。
 * 四类样本：开括号在字符串里 / **闭括号在字符串里** / 模板串含括号 / 正常多行 ⇒ **4/4 正确**。
 */

describe('B4928 调用区间解析的字符串安全', () => {
  it('① 闭括号在字符串里**不会**提前结束调用', () => {
    const lines = ["const r = execFileSync(process.execPath, ['scripts/a).mjs'], {", '});'];
    expect(spawnCallEnd(lines, 0)).toBe(1);
  });

  it('② 开括号在字符串里**不会**多算一层', () => {
    const lines = ["const r = execFileSync(process.execPath, ['scripts/a(.mjs'], {", "  encoding: 'utf8',", '});'];
    expect(spawnCallEnd(lines, 0)).toBe(2);
  });

  it('③ 模板串含括号仍正确', () => {
    const lines = ['const r = spawnSync(`node`, [`x(1).mjs`], {', '});'];
    expect(spawnCallEnd(lines, 0)).toBe(1);
  });

  it('④ 正常多行写法仍正确（不过度修正）', () => {
    const lines = ['const r = execFileSync(', '  process.execPath,', "  ['scripts/a.mjs'],", '});'];
    expect(spawnCallEnd(lines, 0)).toBe(3);
  });

  it('⑤ 源码：`spawnCallEnd` 里**真的**用了 `maskStringLiterals`（不是只写在注释里）', () => {
    const s = fs.readFileSync('scripts/lib/evidence_isolation_rules.mjs', 'utf8');
    const i = s.indexOf('export function spawnCallEnd');
    const body = s.slice(i, i + 900);
    // B4930 之后是 maskStringLiterals(stripComments(lines[i]))
    expect(body).toContain('maskStringLiterals(stripComments(lines[i]))');
  });
});
