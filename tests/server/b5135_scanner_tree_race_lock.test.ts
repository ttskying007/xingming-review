/**
 * B5135 —— **扫描器必须容忍「扫描期间树会变」**（一次 ENOENT 把四条无关的锁判红）
 *
 * 现场：第一次跑 `npm run test:seg:server-utils`（3,740 用例并行，**这个分片此前从未被验证过全绿**）
 * 报 4 条失败，全部真凶都不在被判红的文件里：
 *
 * | 失败的锁 | 报错 | 真凶 |
 * |---|---|---|
 * | `b4923` ③ | `ENOENT: tests\_tmp_b3786_probe_broken.test.ts` | `b3786` 锁2 往 **仓库树**里写坏文件再删 |
 * | `b4829` ⑤ | `ENOENT: server\_tmp_b4025_probe.ts` | `b4025` 锁3 同上 |
 * | `b4356` ① | `expected undefined to be true` | 判据押在 **50ms 墙钟窗口**上（并行拖过即假红） |
 * | `b4884` ① | `Test timed out in 180000ms`（实跑 247s） | 整片争用，断言无误 |
 * | `b5113` ③ | 期望「红线 6」，实得「构建输入未提交」 | **脏构建闸先于**红线 6 闸退出 |
 *
 * 处置：
 * 1. **扫描器宽容**（类级修复）：`audit_unused_exports.mjs` / `audit_json_outlet_coverage.mjs`
 *    遇到扫描途中消失的文件**跳过而不崩**（`check_test_syntax.mjs` 一直是这么做的）；
 * 2. `b3786` 反证改用 `TEST_SYNTAX_ROOT` + 系统临时目录（不再污染仓库树）；
 * 3. `b4356` 把"探测窗口"从墙钟变成 **env 参数**（`600000` ⇒ 必命中负缓存；`0` ⇒ 必真出站，零 sleep）；
 * 4. `b4884` 文件级 `vi.setConfig({ testTimeout: 300_000 })`（B5097 同法）；
 * 5. `b5113` ③ 补 `ALLOW_DIRTY_BUILD: '1'`，让断言对准红线 6 而不是别的闸；
 * 6. 第三次同型（`b4877c` ④ 报 `ENOENT tests/server/.tmp_history_store.json.tmp`）⇒ 抽
 *    `scripts/lib/fs_scan.mjs`（`readOrNull` / `statOrNull` / `walkFiles`），三处扫描器统一走它。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('B5135 扫描器容忍树变化', () => {
  it('① `audit_unused_exports.mjs`：ENOENT 跳过（有 readOrNull）且不再裸 readFileSync', () => {
    const s = read('scripts/audit_unused_exports.mjs');
    expect(s).toContain('const readOrNull = ');
    expect(s).toContain("e.code === 'ENOENT'");
    // 反证：索引阶段不许再出现裸 readFileSync（否则下一次又会在同一处崩）
    expect(s).not.toContain("const testTexts = testFiles.map((f) => fs.readFileSync(f, 'utf8'));");
    expect(s).toContain('testFiles.map(readOrNull)');
  });

  it('② `audit_json_outlet_coverage.mjs`：walk 里 ENOENT 跳过', () => {
    const s = read('scripts/audit_json_outlet_coverage.mjs');
    expect(s).toContain("err.code !== 'ENOENT'");
    expect(s).toContain('if (text !== null) tests.push({ rel: p, text });');
  });

  it('③ `b3786` 反证不再写进仓库树，改用 TEST_SYNTAX_ROOT + 临时目录', () => {
    const s = read('tests/server/b3786_test_syntax_gate_lock.test.ts');
    expect(s).toContain('TEST_SYNTAX_ROOT');
    expect(s).toContain('mkdtempSync');
    expect(s).not.toContain("path.join(ROOT, 'tests', '_tmp_b3786_probe_broken.test.ts')");
    const gate = read('scripts/check_test_syntax.mjs');
    expect(gate).toContain('process.env.TEST_SYNTAX_ROOT');
  });

  it('④ `b4356` 判据不再押墙钟：探测窗口由 env 参数驱动（两处都不是 50ms 的 sleep）', () => {
    const s = read('tests/server/b4356_overpass_fail_halfopen_lock.test.ts');
    expect(s).toContain("process.env.OVERPASS_FAIL_PROBE_MS = '600000'");
    expect(s).toContain("process.env.OVERPASS_FAIL_PROBE_MS = '0'");
    // 反证：不许再靠 sleep 越过窗口
    expect(s).not.toMatch(/setTimeout\(r, 90\)/);
  });

  it('⑤ `b4884` 文件级超时 300s；`b5113` ③ 带 ALLOW_DIRTY_BUILD', () => {
    /**
     * B5144 续：不锁**具体毫秒值**（后来因为整片争用把它提到 600s），只锁"文件级超时必须足够宽"。
     * 判据 = 显式 `vi.setConfig({ testTimeout: N })` 且 N ≥ 300_000。
     */
    const b4884 = read('tests/server/b4884_baseline_numbers_dated_lock.test.ts');
    const m = /vi\.setConfig\(\{\s*testTimeout:\s*([\d_]+)\s*\}\)/.exec(b4884);
    expect(m, 'b4884 必须有文件级 testTimeout').toBeTruthy();
    expect(Number(String(m![1]).split('_').join(''))).toBeGreaterThanOrEqual(300_000);
    const g = read('tests/server/b5113_client_direct_geo_gate_lock.test.ts');
    expect(g).toContain("ALLOW_DIRTY_BUILD: '1'");
  });

  it('⑤b 第三处同型（`audit_gate_evidence`）也走统一助手：不再裸 statSync 遍历', () => {
    const s = read('scripts/audit_gate_evidence.mjs');
    expect(s).toContain("from './lib/fs_scan.mjs'");
    expect(s).toContain('walkFiles(');
    expect(s).not.toContain('const st = fs.statSync(p);');
    const lib = read('scripts/lib/fs_scan.mjs');
    expect(lib).toContain('export function readOrNull');
    expect(lib).toContain('export function statOrNull');
    expect(lib).toContain('export function walkFiles');
    // 反证：助手必须真的把 ENOENT 吃掉（否则等于没改）
    expect(lib).toContain("e.code === 'ENOENT'");
  });

  it('⑥ 口径：仓库树里不许有**遗留**的探针文件（那两个 `_tmp_*` 必须真被清掉）', () => {
    expect(fs.existsSync('tests/_tmp_b3786_probe_broken.test.ts')).toBe(false);
    expect(fs.existsSync('server/_tmp_b4025_probe.ts')).toBe(false);
  });
});
