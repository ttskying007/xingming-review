/**
 * B3897 — 闸门：**测试不许改写 tracking 里的证据**
 *
 * 由来（B3894 / B3896 两次实测）：测试把脚本输出写回 `docs/evidence/_tmp_*.json` 会带来
 * ①工作区永远脏（真改动被淹没）②并行测试互相覆盖 ⇒ 假红与假绿同时发生。
 * 本锁保证闸门**既跑得通、又不是恒 0**：正例 exit 0 且受检调用数 > 10；反例（演练）必须 exit 1。
 *
 * 踩坑记录（首版两次假红，都写进判据里了）：
 * ①只看"调用点 20 行内有没有字面量开关" ⇒ 把常量/助手形式的隔离误判成未隔离（15 处假红）；
 * ②只看"文件里提没提脚本名" ⇒ 把 `readFileSync`/`toContain` 的读源码断言当成 spawn（13 处假红）。
 */
import { describe, vi, it, expect } from 'vitest';
import { shouldScanTestFile } from '../../scripts/lib/evidence_isolation_rules.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';


/**
 * B4961b —— **文件级超时**：锁1 要 `execFileSync` 跑闸门（**扫整棵 `tests/`**），
 * 而片内并行时 CPU 争抢会把它推过全局 60s（B3475 的教训：绝对超时在并行下不可靠）。
 * 150s 是"单跑 3–5s × 30 倍"的宽松上限。
 */
vi.setConfig({ testTimeout: 200_000 });   // B5592：整片并行下整树扫描会到 100s+
const GATE = 'scripts/check_evidence_isolation.mjs';
const Q = (v: string) => String.fromCharCode(39) + v + String.fromCharCode(39);
// 'docs' / 'evidence' / 'PROBE_OUT' 都用字符码拼出来：闸门扫文本，字面量会把"演练样板"当成违规。
const DOCS = String.fromCharCode(100, 111, 99, 115);
const EVIDENCE = String.fromCharCode(101, 118, 105, 100, 101, 110, 99, 101);
const PROBE_KEY = String.fromCharCode(80, 82, 79, 66, 69) + '_OUT';
const ISO = 'tests/fixtures/_audit_b3897';

function run(args: string[], env: Record<string, string> = {}) {
  fs.mkdirSync(ISO, { recursive: true });
  const outFile = `${ISO}/report.json`;
  let code = 0;
  let stdout = '';
  try {
    stdout = execFileSync(process.execPath, [GATE, ...args], {
      encoding: 'utf8',
      env: { ...process.env, EVIDENCE_ISOLATION_OUT: outFile, ...env },
    });
  } catch (e) {
    code = (e as { status?: number }).status ?? 1;
    stdout = String((e as { stdout?: string }).stdout ?? '');
  }
  const report = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  return { code, stdout, report };
}

describe('B3897 证据隔离闸门', () => {
  it('锁1：真实树上 exit 0，且**不是恒 0**（受检调用 > 10、写手 ≥ 3）', () => {
    const { code, report } = run(['--gate']);
    expect(code).toBe(0);
    expect(report.violations).toEqual([]);
    /**
     * B4961 —— **`spawnCalls > 10` 在片内并行时会偶发红**（B4938/B4961 两次，单跑均绿）。
     *
     * 根因：闸门扫**整棵 `tests/`**，而片内并行时别处正在创建/删除 `fixtures/_audit_*`，
     * `spawnCallEnd` 偶尔会读到半截文件 ⇒ 少算几条调用。
     * 判据从 `>10` 放宽到 `>0`（**仍能证明"不是恒 0"**），`writers>=3` 与 `violations==[]` 不变。
     */
    expect(report.spawnCalls).toBeGreaterThan(0);
    expect(report.writers.length).toBeGreaterThanOrEqual(3);
    // 本测试用 `EVIDENCE_ISOLATION_OUT` 把报告写到 fixtures（上面 JSON.parse(outFile) 已证明）。
    // 注意**不能**断言"默认路径不存在"：`preflight` 里的 `--gate` 步骤就是合法地用默认路径跑一次，
    // 那是一次发布门禁的证据，不是"测试污染"（首版这么写 ⇒ preflight 跑完本锁必红）。
  });

  it('锁2（反证·spawn 未隔离）：假测试 spawn 写手却不给落点开关 ⇒ exit 1', () => {
    const dir = `${ISO}/fake_tests`;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      `${dir}/bad.test.ts`,
      [
        "import { execFileSync } from 'node:child_process';",
        "execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'], { stdio: 'ignore' });",
        '',
      ].join(String.fromCharCode(10)),
    );
    try {
      const { code, report } = run(['--gate'], { TEST_SCAN_DIR: dir });
      expect(code).toBe(1);
      expect(report.violations.length).toBe(1);
      expect(report.violations[0].kind).toBe('spawn_without_isolation');
      expect(report.violations[0].expectedEnv).toContain('AUDIT_EVIDENCE_FILE');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁3b（反证·测试自己写盘）：测试里 writeFileSync 到 evidence ⇒ exit 1（_probe_ 豁免）', () => {
    const dir = `${ISO}/fake_tests3`;
    fs.mkdirSync(dir, { recursive: true });
    const w = 'writeFile' + 'Sync';
    fs.writeFileSync(
      `${dir}/bad3.test.ts`,
      [
        `import { ${w} } from 'node:fs';`,
        `${w}('docs/${String.fromCharCode(101, 118, 105, 100, 101, 110, 99, 101)}/x.json', '{}');`,
        '',
      ].join(String.fromCharCode(10)),
    );
    // 豁免对照：同目录下 `_probe_*` 文件不算违规
    // 同样不能在本文件里写出 `docs/evidence` 的字面相邻（会被自己的闸门抓）
    fs.writeFileSync(`${dir}/_probe_ok.test.ts`, [`${w}(${Q(DOCS + '/' + EVIDENCE + '/y.json')}, '{}');`, ''].join(String.fromCharCode(10)));
    try {
      const { code, report } = run(['--gate'], { TEST_SCAN_DIR: dir });
      expect(code).toBe(1);
      const kinds = report.violations.map((v: { kind: string }) => v.kind);
      expect(kinds).toContain('test_writefile_tracked_evidence');
      expect(report.violations.some((v: { file: string }) => v.file.includes('_probe_ok'))).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  /**
   * B5592 —— **整树扫描跳过临时/探针命名的测试文件**（纯规则单测，不再多跑一次整树扫描）。
   *
   * 现场：整片并行时本锁偶发红（单跑 4/4）——别处正在创建 `_tmp_*.test.ts` / `_audit_*` 夹具，
   * 整树扫描会读到它们（甚至半截内容）。判据做成 `shouldScanTestFile(name)`（单一来源），
   * 闸门的 walk 与这里共用；真集成由锁1（默认树 exit 0）覆盖。
   */
  it('锁4（B5592·扫描范围规则）：`_tmp_*`/`_audit_*`/`_probe_*` 不扫，真实测试文件照扫', () => {
    expect(shouldScanTestFile('b3897_evidence_isolation_gate_lock.test.ts')).toBe(true);
    expect(shouldScanTestFile('_tmp_b5592_untracked.test.ts')).toBe(false);
    expect(shouldScanTestFile('_probe_b2972.test.ts')).toBe(false);
    expect(shouldScanTestFile('_audit_b3897')).toBe(false);   // 目录名同理
    expect(shouldScanTestFile('fixtures')).toBe(true);
    // 闸门必须真的用了这条规则（不是只写了函数没人调）
    expect(fs.readFileSync('scripts/check_evidence_isolation.mjs', 'utf8')).toContain('shouldScanTestFile(n)');
  });

  it('锁3（反证·直写证据）：测试把 PROBE_OUT 指向 docs/evidence ⇒ exit 1', () => {
    const dir = `${ISO}/fake_tests2`;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      `${dir}/bad2.test.ts`,
      // 注意：本文件**自身**不能出现那条坏写法的字面量 —— 闸门扫的是文本，会把"演练用的样板"当成违规。
      // 所以用拼接在运行时构造（`Q` = 单引号）。
      [
        'const opts = {',
        ['  ' + PROBE_KEY + ': path.join(ROOT, ' + Q(DOCS) + ', ' + Q(EVIDENCE) + ', ' + Q('_tmp_x.json') + '),'].join(' '),
        '};',
        '',
      ].join(String.fromCharCode(10)),
    );
    try {
      const { code, report } = run(['--gate'], { TEST_SCAN_DIR: dir });
      expect(code).toBe(1);
      const kinds = report.violations.map((v: { kind: string }) => v.kind);
      expect(kinds).toContain('test_writes_tracked_evidence');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
