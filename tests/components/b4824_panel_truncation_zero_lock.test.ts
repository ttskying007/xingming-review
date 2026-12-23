import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { EXEMPT_MARKERS, findUnmarkedSlices } from '../../scripts/lib/truncation_visibility.mjs';

/**
 * B4824 —— **面板截断未标注清零**（31 → 0），棘轮变成硬门禁
 *
 * 六批累计：143（B4791 剔除字符串裁剪）→ 91（B4802）→ 82（B4815）→ 77（B4816）→ 62（B4817）
 *          → 53（B4822）→ 31（B4823）→ **0（B4824）**。
 *
 * 清零带来一个必须同时处理的**反证失效**（B4097 同族第 6 次）：
 * 旧反证是 `run('0').code).not.toBe(0)`（"基线 0 时还有未标注就该红"）——
 * 清零后这条恒假 ⇒ **反证变假绿**。现改两条：
 * ①`run('0')` 必须通过（硬门禁语义）；
 * ②新增 `PANEL_TRUNC_EXTRA_DIR`（额外扫描目录）作反证通道：塞一个未标注的 `.slice(0, 3)` ⇒ 必须 exit 1。
 */

const SCRIPT = 'scripts/audit_panel_truncation.mjs';

function runAudit(env: Record<string, string> = {}) {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, '--gate'], {
      encoding: 'utf8',
      env: { ...process.env, ...env },
    });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}

describe('B4824 面板截断清零（棘轮 → 硬门禁）', () => {
  it('① 未标注 = 0（清零里程碑）', () => {
    const out = execFileSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
    const m = out.match(/未标注列表截断\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(0);
  });

  it('② 硬门禁：基线默认 0 时正常通过（不再打印「棘轮基线」行）', () => {
    const ok = runAudit();
    expect(ok.code).toBe(0);
    expect(ok.out).not.toContain('棘轮基线');
  });

  it('③ **反证（B4097 口径）**：`PANEL_TRUNC_EXTRA_DIR` 塞坏样本 ⇒ 必须 exit 1 并点名', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b4824-'));
    try {
      fs.writeFileSync(
        path.join(tmp, 'bad_panel.tsx'),
        'export function B(){return <div>{list.slice(0, 3).map((x) => <span key={x}>{x}</span>)}</div>;}' + String.fromCharCode(10),
      );
      const bad = runAudit({ PANEL_TRUNC_BASELINE: '0', PANEL_TRUNC_EXTRA_DIR: tmp });
      expect(bad.code).toBe(1);
      expect(bad.out).toContain('bad_panel.tsx');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('④ 反证 2：宽基线（90）仍必须通过（防「只许降」变空话）', () => {
    expect(runAudit({ PANEL_TRUNC_BASELINE: '90' }).code).toBe(0);
  });

  it('⑤ 七处基线同步到 0（preflight + 6 个锁）', () => {
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain("PANEL_TRUNC_BASELINE: '0'");
    // b4791 的断言形式是 run('0')（不是 toBeLessThanOrEqual），单独核对
    expect(fs.readFileSync('tests/utils/b4791_truncation_precision_lock.test.ts', 'utf8')).toContain("run('0').code).toBe(0)");
    for (const f of [
      'tests/components/b4790_case_panel_truncation_lock.test.ts',
      'tests/components/b4815_truncation_marker_regex_lock.test.ts',
      'tests/components/b4816_panel_truncation_batch_lock.test.ts',
      'tests/components/b4817_panel_truncation_batch3_lock.test.ts',
      'tests/components/b4822_truncation_plus_n_marker_lock.test.ts',
      'tests/components/b4823_panel_truncation_batch5_lock.test.ts',
    ]) {
      expect(fs.readFileSync(f, 'utf8'), f).toContain('toBeLessThanOrEqual(0)');
    }
  });

  it('⑦ 判据修正：`audit_gate_evidence_durability` 不再把「基线同步断言」当脆弱反证', () => {
    // 现场：清零后 6 个锁写 expect(...).toContain("PANEL_TRUNC_BASELINE: '0'") ⇒ 闸门报 8 处 fragile
    // 修正：只有「把基线传给子进程」（env:/process.env）才算反证
    const out = execFileSync(process.execPath, ['scripts/audit_gate_evidence_durability.mjs'], { encoding: 'utf8' });
    const m = out.match(/fragile）(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(0);
  });

  it('⑥ 标记表仍在（清零靠的是"标注"而不是"放宽判据"）', () => {
    // 已标注写法 ⇒ 0 命中；同一列表没有标记 ⇒ 必须命中（说明 0 不是判据失效）
    const nl = String.fromCharCode(10);
    const annotated = '{list.slice(0, 3).map((x) => x)}' + nl + '<span>共 {list.length} 条</span>';
    expect(findUnmarkedSlices(annotated)).toHaveLength(0);
    const bare = '{list.slice(0, 3).map((x) => x)}' + nl + '<span>更多</span>';
    expect(findUnmarkedSlices(bare)).toHaveLength(1);
    // 标记表里必须仍有「共 」
    expect(EXEMPT_MARKERS.some((m) => typeof m === 'string' && m.includes('共'))).toBe(true);
  });
});
