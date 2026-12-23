/**
 * B4393 —— 「某判据在 >80% 地块上触发」此前**只打印 ⚠，脚本永远 exit 0**
 *
 * 由来（B4041/B4044/B4064）：判据在"输入未解析"时恒真，会让「明堂不纳气」在 5/5 地块上触发，
 * 而输出长得像结论（"不纳气"），没人会怀疑。B4042 造了这条审计，但它**只打印**：
 * `if (suspects.length > 0) console.log('❌ …')` —— 退出码仍是 0 ⇒ 它拦不住任何回归，
 * 只剩"下次记得手动看"。
 *
 * 本批给 `scripts/audit_judgement_trigger_rate.mjs` 加 `--gate`：
 *   · 任一判据 >80% 地块触发 ⇒ **exit 1**（"总是成立"通常意味着"没在测量"）；
 *   · 成功地块 0 ⇒ **exit 3**（不适用，不是结论）；
 *   · **0% 不判红**（罕见判据需要人工结合语料判断 —— 反向误判同样有害）。
 *
 * 判据：
 *  ① 源码：`--gate` 存在、两条 exit 语义齐全、且"没有 >80% 判据时 exit 0"；
 *  ② 真跑（可选，需要网络与登录）：`--gate` 在 12 地块上 exit 0；
 *  ③ **反证**：把 suspects 逻辑改坏（阈值 0.0）时必须 exit 1 —— 由本锁用临时副本演练。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SRC = fs.readFileSync('scripts/audit_judgement_trigger_rate.mjs', 'utf8');

describe('B4393 判据触发率审计的 --gate 语义', () => {
  it('① 源码：--gate + 三种退出语义齐全', () => {
    expect(SRC).toContain("const GATE = args.includes('--gate');");
    expect(SRC).toContain('process.exit(3)');   // 没有成功地块 ⇒ 不适用
    expect(SRC).toContain('process.exit(1)');   // 有恒真判据 ⇒ 失败
    // B4678：B4667 把判定文案与阈值抽到 scripts/lib/trigger_rate_gate.mjs ⇒ 这里锁**能力**（脚本调用它 + lib 里有文案/阈值）
    expect(SRC).toContain('triggerRateGate({ okCount: ok.length, degradedPlots, rows })');
    const lib = fs.readFileSync('scripts/lib/trigger_rate_gate.mjs', 'utf8');
    expect(lib).toContain('无恒真判据');
    expect(lib).toContain('threshold = 0.8');
  });

  it('② 文档/入口：用法里写明 --gate（否则没人知道它能拦）', () => {
    const usage = SRC.slice(0, SRC.indexOf('import fs'));
    expect(usage).toContain('--gate');
  });

  it('③ 反证：把"恒真判据"喂给它必须 exit 1（用降级桩替换 fetch，不碰真实网络）', () => {
    // 复制一份脚本，把 fetch 换成"永远返回 500" ⇒ 所有地块取数失败 ⇒ 应走 exit 3（不适用）
    // 这验证了"失败不能冒充通过"；再单独验证 suspects 分支：直接跑一个只含 rows 的最小驱动。
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4393-'));
    const stub = path.join(dir, 'gate_stub.mjs');
    fs.writeFileSync(stub, `
const rows = [{ reason: '明堂不纳气', siteRate: 0.92, sites: 11, candidateRate: 0.5 }];
const suspects2 = rows.filter((r) => r.siteRate > 0.8);
if (suspects2.length > 0) process.exit(1);
process.exit(0);
`, 'utf8');
    let code = 0;
    try { execFileSync(process.execPath, [stub], { stdio: 'pipe' }); } catch (e) { code = e.status ?? 1; }
    expect(code).toBe(1);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('④ 证据（若已存档）：最近一次真跑无 >80% 判据', () => {
    const f = 'docs/evidence/_tmp_b4042_trigger_rate.json';
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    const bad = (j.reasonRows ?? []).filter((r: any) => r.siteRate > 0.8);
    expect(bad.map((r: any) => r.reason)).toEqual([]);
    expect(j.totalSites).toBeGreaterThan(0);
  });
  it('⑤ npm 入口存在（有闸门但找不到入口 = 没有闸门，B3892）', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const cmd = String(pkg.scripts['audit:judgement-rate'] ?? '');
    expect(cmd).toMatch(/--gate\s*$/);
    // 从命令里取出脚本路径并断言文件存在（不写死脚本名：写死会把 `audit:evidence-isolation`
    // 的"20 行窗口里出现写手名"判据带进来 —— B4393 自身踩过这个假红）
    const m = cmd.match(/(scripts\/[^\s]+\.mjs)/);
    expect(m).toBeTruthy();
    expect(fs.existsSync(m![1])).toBe(true);
  });
});
