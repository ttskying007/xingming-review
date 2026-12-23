/**
 * B5576 —— **闸门脚本不许把证据写进仓库**（每跑一次测试就脏一次工作区）
 *
 * 现象：`b5292` / `b3842` / `b3843` / `b4346` 四支闸门被 `npm test` **真执行**，
 * 它们把 `new Date().toISOString()` 写进 `docs/evidence/` 下**已跟踪**的文件
 * （`_tmp_b5292_lifecycle_dading_audit.json` 等）⇒ 跑完测试 `git status` 必脏 3–4 个文件，
 * "工作区保持干净"这条验收被静默破坏，人还容易误认为这些改动是自己做的。
 *
 * 修法：
 *  - 新增 `scripts/lib/evidence_path.mjs`（`evidenceDir/evidencePath`）作为唯一解析器；
 *  - 四支闸门 + 同族（`prune_retained_assets` / `prune_tmp_artifacts` / `verify_claims_b3513` /
 *    `audit_client_api_routes` / `audit_yin3d_element_accuracy` / `audit_domain_fallbacks` /
 *    `audit_duplicate_engine_functions`）全部改为可覆盖；
 *  - 对应测试把证据目录指到 `os.tmpdir()`；
 *  - 新闸门 `scripts/audit_evidence_write_scope.mjs --gate` 进 preflight 代码卫生（第 44 条）。
 *
 * 这里是**行为锁**：不只看源码有没有写对，还要证明闸门真会红（造一个违规脚本 ⇒ exit 1）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const GATE = 'scripts/audit_evidence_write_scope.mjs';
const LIB = 'scripts/lib/out_path.mjs';
/** 已修的四支"测试真跑 + 写墙钟"闸门。 */
const FIXED = [
  ['scripts/audit_lifecycle_dading_wiring.mjs', 'tests/engine/b5292_lifecycle_dading_audit_lock.test.ts'],
  ['scripts/audit_disk_usage.mjs', 'tests/server/b3842_disk_usage_audit_lock.test.ts'],
  ['scripts/audit_yang_details_consumption.mjs', 'tests/server/b3843_yang_details_audit_lock.test.ts'],
  ['scripts/audit_water_vs_imagery.mjs', 'tests/server/b4346_water_imagery_audit_lock.test.ts'],
];

function run(args: string[], env: Record<string, string> = {}) {
  let code = 0;
  let out = '';
  try {
    out = execFileSync(process.execPath, [GATE, ...args], {
      encoding: 'utf8',
      env: { ...process.env, ...env },
    });
  } catch (e) {
    code = (e as { status?: number }).status ?? 1;
    out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
  }
  return { code, out };
}

describe('B5576 证据写入范围闸门', () => {
  it('① 现状全绿：违规 0（白名单 23，失效 0）', () => {
    const { code, out } = run(['--gate']);
    expect(code).toBe(0);
    expect(out).toContain('违规 0');
    expect(out).toContain('白名单失效 0');
  });

  it('② 自证判据：违规样例必被抓、合规样例必放过（同一份 matcher）', () => {
    const { code, out } = run(['--selftest']);
    expect(code).toBe(0);
    expect(out).toContain('期望 ≥1');
    expect(out).toContain('期望 0');
  });

  it('③ 反证：造一个"写 docs 且无 env 覆盖"的脚本 ⇒ --gate exit 1', () => {
    const bad = 'scripts/audit__b5576_selftest__.mjs';
    try {
      fs.writeFileSync(
        bad,
        "import fs from 'node:fs';" + String.fromCharCode(10) +
          // 落点用 `docs/` 下**任意**路径即可（闸门管的是"写仓库"而非只认 evidence/）；
          // 不用 `docs/evidence/` 是为了不与 `check_evidence_isolation`（b3897）的测试侧判据互相误伤。
          "fs.writeFileSync('docs/_tmp_b5576_selftest.md', '{}');" + String.fromCharCode(10),
        'utf8',
      );
      const r = run(['--gate']);
      expect(r.code).toBe(1);
      expect(r.out).toContain('audit__b5576_selftest__.mjs');
    } finally {
      fs.rmSync(bad, { force: true });
    }
    // 删掉后恢复绿（证明红的是那个文件，不是环境）
    expect(run(['--gate']).code).toBe(0);
  });

  it('⑤ --json 出口结构稳定（有 JSON 出口就必须被 JSON.parse 验过）', () => {
    // 脚本名必须**字面**出现在 exec 那一行：`audit_json_outlet_coverage` 的 covered 判据按行匹配。
    const out = execFileSync(process.execPath, ['scripts/audit_evidence_write_scope.mjs', '--json'], { encoding: 'utf8' });
    const j = JSON.parse(out) as { scanned: number; violations: number; ok: boolean };
    expect(j.violations).toBe(0);
    expect(j.ok).toBe(true);
    expect(j.scanned).toBeGreaterThan(300);
  });

  it('④ 四支闸门与它们的测试都已改为可覆盖（脚本用解析器、测试指临时目录）', () => {
    expect(fs.readFileSync(LIB, 'utf8')).toContain('XMSY_EVIDENCE_DIR');
    for (const [script, test] of FIXED) {
      const s = fs.readFileSync(script, 'utf8');
      expect(s, `${script} 必须走 evidenceDir/evidencePath`).toMatch(/evidenceDir\(|evidencePath\(/);
      const t = fs.readFileSync(test, 'utf8');
      expect(t, `${test} 必须把证据指到临时目录`).toMatch(/XMSY_EVIDENCE_DIR|B5292_EVIDENCE_DIR/);
    }
    // B5576b：**全局安全网** —— 每个 worker 启动时注入 XMSY_EVIDENCE_DIR，
    // 这样"测试忘了传 env"也不会把墙钟写回仓库（实测有 7 个文件就是这么脏的）。
    const setup = fs.readFileSync('tests/global_setup_safe_ports.ts', 'utf8');
    expect(setup).toContain('XMSY_EVIDENCE_DIR');

    // 闸门本身也注册了 npm 入口 + 进了 preflight（否则"有人跑"变"没人跑"）
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:evidence-write-scope']).toBe(`node ${GATE}`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain('scripts/audit_evidence_write_scope.mjs');
  });
});
