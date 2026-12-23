/**
 * B3583 锁：**会点「排盘」的 UI 探针 = 写操作**，必须自己带闸门
 *
 * 事故（我造成的）：B3582 收工后为了让「瘦身后的响应仍能渲染面板」有个证据，
 * 我直接对着 `PROBE_BASE` 默认值 `:3000`（= 生产）跑了 `probe_b3494_main_report_ui.mjs`。
 * 这个探针会点 `#calculate_btn`，前端 `useAnalysis` 会把结果存进服务端历史 →
 * 生产库随即多出一条 ≈11MB 的行 `mvl17atkh0727ycs`（已按 id 精确删除，库回到 22 行/187.4MB）。
 *
 * 教训与 B3575（通配杀进程误杀生产）同类：**探针的"写"是隐式的**——
 * 谁也不会想到"看一眼面板"会往生产库里写 11MB。
 * 因此闸门必须落在**探针自己身上**：非本机地址默认拒绝执行，除非显式 `PROBE_ALLOW_WRITE=1`。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PROBE = path.join(ROOT, 'scripts', 'probe_b3494_main_report_ui.mjs');
const SRC = fs.readFileSync(PROBE, 'utf8');

describe('B3583 UI 探针写保护闸门', () => {
  it('锁1：探针自带 IS_LOCAL + PROBE_ALLOW_WRITE 闸门（非本机默认拒绝）', () => {
    expect(SRC).toMatch(/const IS_LOCAL = \/127\\\.0\\\.0\\\.1\|localhost\//);
    expect(SRC).toContain("process.env.PROBE_ALLOW_WRITE !== '1'");
    expect(SRC).toContain('process.exit(2)');
    // 闸门必须出现在任何页面/网络动作之前
    const guardAt = SRC.indexOf('PROBE_ALLOW_WRITE');
    const firstNav = SRC.indexOf('page.goto');
    expect(guardAt).toBeGreaterThan(-1);
    if (firstNav > -1) expect(guardAt).toBeLessThan(firstNav);
  });

  it('锁2：真跑一次非本机地址 → 退出码 2 且给出拒绝原因（不发任何请求）', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, [PROBE], {
        cwd: ROOT,
        env: { ...process.env, PROBE_BASE: 'https://example.invalid', PROBE_ALLOW_WRITE: '' },
        timeout: 60_000,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e: any) {
      code = e.status ?? -1;
      out = `${e.stdout ?? ''}${e.stderr ?? ''}`;
    }
    expect(code).toBe(2);
    expect(out).toContain('PROBE_ALLOW_WRITE=1');
    expect(out).toContain('example.invalid');
  });

  it('锁3：同 body 复用必须原样发送（不许二次 JSON.stringify → 服务端 400「不是合法 JSON」）', () => {
    expect(SRC).toContain('body: calcBody,');
    expect(SRC).not.toContain('body: JSON.stringify(calcBody)');
  });

  it('锁4：判定要认 B3582 契约（默认无 ancientReadings + include=readings 可要回），不是老的"条数>0"', () => {
    expect(SRC).toContain('report.readingsPresent === false');
    expect(SRC).toContain('(report.readingsWithInclude ?? 0) > 0');
    // 老断言必须已消失（否则瘦身后永远假红）
    expect(SRC).not.toContain('report.readings > 0 && report.astroSlim');
  });
});
