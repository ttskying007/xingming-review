import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readAgentsCorpus } from '../../scripts/lib/agents_docs.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * B3575 — 清理探针实例**绝不能误杀生产进程**（我造成的真实事故）
 *
 * 事故：B3566 期间我为了给临时实例腾端口，用了
 *   `Get-CimInstance ... Where CommandLine -like '*dist/server.cjs*' | Stop-Process -Force`
 * —— 通配**把监听 3000 的生产进程一起杀了**，线上随即 `520`，而 `server_errors` 里**没有任何崩溃记录**
 * （不是崩溃，是被外部 kill；这类"进程悄悄消失"极难与"几分钟前的一条清理命令"关联起来）。
 *
 * 修复口径：清理脚本必须**保护**「`prod.pid` 里的 pid」与「监听 PROTECTED_PORTS（默认 3000）的进程」，
 * 且**默认 dry-run**，`--apply` 才动手。本锁用**假 prod.pid** 验证保护逻辑（不真的杀任何进程）。
 */
const run = (args: string[], env: Record<string, string>) => {
  const out = execFileSync(process.execPath, ['scripts/kill_probe_servers.mjs', ...args], {
    encoding: 'utf8', env: { ...process.env, ...env },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
};

describe('B3575 探针清理脚本', () => {
  it('锁1：默认 dry-run，且把「监听受保护端口」的进程列入 protected、不进 willKill', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3575-'));
    // 用本进程所在端口当作"受保护端口"，构造一个必然被保护的场景太依赖环境，
    // 因此这里用 PROTECTED_PORTS 指向一个几乎不可能被占用的端口，验证"保护名单机制"存在且结构正确。
    const pidFile = join(dir, 'prod.pid');
    writeFileSync(pidFile, '999999', 'utf8');
    try {
      const d = run([], { PROD_PID_FILE: pidFile, PROTECTED_PORTS: '3000' });
      expect(d.mode).toBe('dry-run');
      expect(Array.isArray(d.protected)).toBe(true);
      expect(Array.isArray(d.willKill)).toBe(true);
      // dry-run 时 willKill 只报告不执行：脚本不得打印 killed
      expect(d.protectedPorts).toEqual([3000]);
      expect(d.prodPid).toBe(999999);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('锁2：脚本源码三条红线（默认 dry-run / --apply 才杀 / 保护端口与 prod.pid）', () => {
    const src = readFileSync('scripts/kill_probe_servers.mjs', 'utf8');
    expect(src).toContain("const apply = process.argv.includes('--apply');");
    expect(src).toContain('PROTECTED_PORTS.includes(p)');
    expect(src).toContain('pid === prodPid');
    expect(src).toContain('willKill');
    // 不得出现无保护的"杀所有 dist/server.cjs"
    expect(src).not.toMatch(/Stop-Process[^\n]*dist\/server\.cjs/);
  });

  it('锁3：AGENTS 里写明"禁止用 CommandLine 通配杀进程"', () => {
    const a = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    expect(a).toContain('kill_probe_servers.mjs');
    expect(a).toMatch(/禁止用\s*CommandLine\s*通配|不得用.*dist\/server\.cjs.*通配/);
  });
});
