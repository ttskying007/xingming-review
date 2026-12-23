import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  stripComments, stripCommentLines,
} from '../../scripts/lib/comment_strip.mjs';
import {
  findInlineCommentStrips, COMMENT_STRIP_EXEMPT,
} from '../../scripts/lib/comment_strip_usage_rules.mjs';

/**
 * B4880 —— 剥注释曾有 **7 处、3 种写法**，逐行版都漏掉行尾注释
 *
 * 三种写法：
 * 1. 逐行 `t.startsWith('*') || t.startsWith('//')` —— **漏 `code(); // 说明`**；
 * 2. 正则 `/^\s*(\*|\/\/|\/\*)/`；
 * 3. **状态机**（`export function stripComments`，不碰字符串内 —— 最完整）。
 *
 * 收敛到 `scripts/lib/comment_strip.mjs` 两个函数，**按用途选**：
 * | 场景 | 用哪个 |
 * |---|---|
 * | 扫全文找写法（路径/require/expect） | `stripComments`（状态机） |
 * | 报错要行号 | `stripCommentLines`（逐行置空，**行数不变**） |
 */

const NL = String.fromCharCode(10);

describe('B4880 剥注释单一真源', () => {
  it('① 两个函数分工正确：状态机剥行尾、逐行版保留行尾且行号不变', () => {
    const src = ['const a = 1; // 行尾注释', '/** 块注释 */', 'const b = "http://x";'].join(NL);
    const sm = stripComments(src);
    expect(sm).not.toContain('行尾注释');      // 状态机：行尾也剥
    expect(sm).toContain('http://x');          // 字符串里的 // 不碰
    const lines = stripCommentLines(src);
    expect(lines.split(NL)).toHaveLength(src.split(NL).length);   // 行号不变
    expect(lines).toContain('// 行尾注释');     // 逐行版：整行注释才剥
  });

  it('② **反证**：逐行版会漏掉行尾注释里的写法（这就是要收敛的原因）', () => {
    const src = 'const x = 1; // require("bad")';
    expect(stripCommentLines(src)).toContain('require(');   // 逐行版：仍含
    expect(stripComments(src)).not.toContain('require(');   // 状态机：已剥
  });

  it('③ 判据：内联实现被抓、豁免文件放过', () => {
    const fake = [{ file: 'x.mjs', src: "  if (t.startsWith('//')) return;" }];
    expect(findInlineCommentStrips(fake)).toHaveLength(1);
    expect(findInlineCommentStrips([{ file: 'comment_strip.mjs', src: "if (t.startsWith('//'))" }])).toHaveLength(0);
    expect(COMMENT_STRIP_EXEMPT).toContain('comment_strip_usage_rules.mjs');
  });

  it('④ 真仓库 0 处（7 处已全部收敛）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_comment_strip_usage.mjs'], {
      encoding: 'utf8', timeout: 240_000,
    });
    expect(out).toContain('内联实现 0 处');
  });

  it('⑤ **反证（真跑脚本）**：`--selftest-violation` 必 exit 1', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/audit_comment_strip_usage.mjs', '--selftest-violation'], {
        encoding: 'utf8', timeout: 240_000,
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    expect(code).toBe(1);
    expect(out).toMatch(/self-test/);
    expect(out).toMatch(/[1-9]\s*条/);
  });

  it('⑥ 已接代码卫生 + npm 入口', () => {
    const hygiene = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(hygiene).toContain('audit_comment_strip_usage.mjs');
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:comment-strip']).toContain('audit_comment_strip_usage.mjs');
    expect(fs.existsSync('scripts/lib/comment_strip.mjs')).toBe(true);
  });
});
