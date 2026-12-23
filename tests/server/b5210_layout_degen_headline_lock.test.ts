/**
 * B5210 —— **工具自己的输出里出现 `undefined`**：`已登记 undefined`
 *
 * 现场：`npm run audit:layout-degenerate` 首行打印
 * `5 组输入 ｜ 恒定 2 ｜ 已登记 undefined ｜ **未登记 0**` ——
 * `summary.knownCovered` **从未被赋值**（summary 只有 `knownGaps`）。
 * 这是"字段名与值不一致"（B5051/B5052 同族），只不过这次发生在**工具自己的输出**里。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const SRC = fs.readFileSync('scripts/audit_layout_degenerate.mjs', 'utf8');
// 反向断言必须剥注释（本文件的注释里就引用了旧字段名 —— 本会话第 6 次同型）
const SRC_CODE = String(stripComments(SRC));

describe('B5210 布局审计首行', () => {
  it('① 源码不再引用不存在的 knownCovered', () => {
    expect(SRC_CODE).not.toContain('summary.knownCovered');
    expect(SRC).toContain('summary.knownGaps');
    expect(SRC).toContain('summary.zeroVariance');
  });

  it('② 真跑：首行不含 undefined，且含"未登记 0"（闸门口径）', () => {
    let out = '';
    try {
      out = execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/audit_layout_degenerate.mjs'], {
        encoding: 'utf8', timeout: 300_000, stdio: ['ignore', 'pipe', 'pipe'],
        // B5576：证据落点进临时目录
        env: { ...process.env, XMSY_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5210-evidence-')) },
      });
    } catch (e) {
      const err = e as { stdout?: string; stderr?: string };
      out = `${err.stdout ?? ''}${err.stderr ?? ''}`;
    }
    const head = out.split(String.fromCharCode(10)).find((l) => l.includes('恒定字段审计')) ?? '';
    expect(head).toBeTruthy();
    expect(head).not.toContain('undefined');
    expect(head).toContain('未登记 0');
  });
});
