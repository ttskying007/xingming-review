/**
 * B5679 —— 事件回测 CLI：**没有独立标签样本必须 exit 3**（不许编指标）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 中文路径在 URL 里 percent-encoded ⇒ 必须 fileURLToPath（B5648 的坑）
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

function run(args: string[]): { code: number; out: string } {
  try {
    const out = execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/audit_event_validation.mjs', ...args], {
      cwd: ROOT, encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, out: String(err.stdout ?? '') + String(err.stderr ?? '') };
  }
}

describe('B5679 · 事件回测 CLI', () => {
  it('无 --file ⇒ exit 3 且说明需要独立样本', () => {
    const r = run([]);
    expect(r.code).toBe(3);
    expect(r.out).toContain('独立标签样本');
  });

  it('空 labels ⇒ exit 3（不编造）', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'b5679-'));
    try {
      const f = path.join(dir, 'empty.json');
      writeFileSync(f, JSON.stringify({ labels: [], predictions: [] }));
      const r = run(['--file', f]);
      expect(r.code).toBe(3);
      expect(r.out).toContain('没有 labels');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('有标签 ⇒ 输出 TP/FP/FN 与"无概率不展示可靠性"', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'b5679-'));
    try {
      const f = path.join(dir, 'sample.json');
      writeFileSync(f, JSON.stringify({
        labels: [{ personId: 'p', year: 2020, category: 'career', occurred: true }],
        predictions: [{ personId: 'p', year: 2020, category: 'career' }],
      }));
      const r = run(['--file', f]);
      expect(r.code).toBe(0);
      expect(r.out).toContain('TP 1');
      expect(r.out).toContain('Brier —');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
