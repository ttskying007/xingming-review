/**
 * B5292 —— **可复跑的「大定接入」闸门**（B5291 的防复发）
 *
 * 为什么源码锁不够：`processor` 漏传 `dadingResult` 时，
 * 直接调 `calculateLifecycle(..., {dadingResult})` 的单测仍会绿（它自己传了参数）。
 * 只有**真实跑一次 compileFullReport**、再看生命周期逐年与 21 对交叉验证，才能抓到这类接线断裂。
 *
 * 闸门：`scripts/audit_lifecycle_dading_wiring.mjs`
 *  - 正：dadingYears ≥ 80、6 个「×大定」对全有 agreement；
 *  - 反证：`B5292_STRIP_DADING=1` 删掉逐年字段 ⇒ 必须 exit 1（nodata 6）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SRC = 'scripts/audit_lifecycle_dading_wiring.mjs';
const CLI = 'node_modules/tsx/dist/cli.mjs';
/** B5576：仓库内证据是**已跟踪文件**，测试跑闸门时不许改写它们（否则每次 test 都脏工作区）。 */
const TRACKED = [
  'docs/evidence/_tmp_b5292_lifecycle_dading_audit.json',
  'docs/evidence/_tmp_b5292_lifecycle_dading_strip.json',
];
const TMP_EVIDENCE = fs.mkdtempSync(path.join(os.tmpdir(), 'b5292-evidence-'));
/** 模块加载时的仓库内证据快照（拿不到就不校，不制造假红）。 */
const SNAPSHOT = new Map<string, string>();
for (const f of TRACKED) {
  if (fs.existsSync(f)) SNAPSHOT.set(f, fs.readFileSync(f, 'utf8'));
}

type Out = { dadingYears: number; dadingPairs: number; nodata: number; ok: boolean };

function run(extraEnv: Record<string, string> = {}): { code: number; json: Out } {
  let out = '';
  let code = 0;
  try {
    out = execFileSync(process.execPath, [CLI, 'scripts/audit_lifecycle_dading_wiring.mjs', '--json'], {
      encoding: 'utf8',
      timeout: 300_000,   // B5585：本机实测单跑 158s（tsx 全量编译）；整片并行时 180s 会假红
      env: { ...process.env, B5292_EVIDENCE_DIR: TMP_EVIDENCE, ...extraEnv },
    });
  } catch (e) {
    const err = e as { status?: number; stdout?: string };
    code = err.status ?? 1;
    out = String(err.stdout ?? '');
  }
  // 结构解析放在同一函数内（B5304：--json 出口覆盖判据要求 JSON.parse 在 exec 的 12 行窗内）
  const line = out.trim().split('\n').reverse().find((l) => l.trim().startsWith('{'));
  return { code, json: JSON.parse(line!) as Out };
}

describe('B5292 大定接入闸门', () => {
  it('① npm 入口 + 真实报告：84 年 dading、6 对全有数', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:lifecycle-dading']).toBe(`${CLI} ${SRC}`);
    const r = run();
    expect(r.code).toBe(0);
    const j = r.json;
    expect(j.dadingYears).toBeGreaterThanOrEqual(80);
    expect(j.dadingPairs).toBe(6);
    expect(j.nodata).toBe(0);
    expect(j.ok).toBe(true);
  }, 300_000);   // B5337→B5585：真实全量编译；本机单跑 158s，180s 在整片并行下会假红

  it('② 反证：删掉逐年 dadingScore ⇒ exit 1 且 nodata=6', () => {
    const r = run({ B5292_STRIP_DADING: '1' });
    expect(r.code).toBe(1);
    const j = r.json;
    expect(j.dadingYears).toBe(0);
    expect(j.nodata).toBe(6);
    expect(j.ok).toBe(false);
  }, 300_000);   // B5585：同上（反证也要跑一次全量编译，实测同量级）

  it('③ 闸门跑完不改写仓库内已跟踪证据（B5576）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    // 目录必须可覆盖（否则测试无法避免写仓库）：B5576 起统一走 `evidenceDir()` 解析器
    expect(src).toMatch(/evidenceDir\('B5292_EVIDENCE_DIR'\)|process\.env\.B5292_EVIDENCE_DIR/);
    expect(src).not.toContain("fs.mkdirSync('docs/evidence'");
    expect(src).not.toMatch(/fs\.writeFileSync\('docs\/evidence/);
    // 落盘确实进了临时目录
    const files = fs.readdirSync(TMP_EVIDENCE);
    expect(files).toContain('_tmp_b5292_lifecycle_dading_audit.json');
    expect(files).toContain('_tmp_b5292_lifecycle_dading_strip.json');
    // 仓库内两份证据内容未被本次运行改写（快照在模块加载时拍下，① ② 均已跑过一次）
    for (const f of TRACKED) {
      if (!SNAPSHOT.has(f)) continue;
      expect(fs.readFileSync(f, 'utf8')).toBe(SNAPSHOT.get(f));
    }
  }, 30_000);
});
