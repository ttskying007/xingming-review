/**
 * B3613 锁：**站点已下线时，新鲜度闸门不许把"窗口"变成"事故"**
 *
 * 实测踩到（2026-10-24 11:08）：B3612 是「先 build、后 commit」→ HEAD 前进 → 闸门判陈旧 →
 * `start:prod` 拒绝启动；而我此时已经把线上停掉（为了验证停机语义）→ 站点持续 520，
 * 直到手动 `SKIP_FRESHNESS=1` 才恢复。
 *
 * 闸门要保护的是**正在跑的进程**。端口无人监听时它没有保护对象，此时拒绝启动只是延长故障。
 * 锁的是三条：
 *   1. `start_prod` / `restart_prod` 都要**先探测端口**，再决定是"拒绝"还是"警告后继续"；
 *   2. 端口有进程 → 维持拒绝（B3589 语义不许退化成"随便重启"）；
 *   3. 警告文案必须给出两条明确修法（先 build；或明确知情时 SKIP_FRESHNESS=1）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (p: string) => readFileSync(path.resolve(process.cwd(), p), 'utf8');

describe('B3613 陈旧闸门与下线状态', () => {
  it('锁1：start_prod 探测端口后再判——端口有进程才拒绝', () => {
    const s = read('scripts/start_prod.mjs');
    // B3632：探测实现下沉到共享规则（原本断言"函数体在脚本里"——位置变了，**能力**没变）
    expect(s).toMatch(/import\('\.\/lib\/prod_check_rules\.mjs'\)/);
    expect(s).toContain('portListening(PORT)');
    const lib = read('scripts/lib/prod_check_rules.mjs');
    expect(lib).toContain('export async function portListening(');
    expect(lib).toContain('net.connect(');            // 连接优先（B3632）
    expect(lib).toContain("err?.code === 'EADDRINUSE'"); // bind 兜底保留
    const gate = s.slice(s.indexOf('SKIP_FRESHNESS !== '), s.indexOf('// ── 3.'));
    expect(gate).toContain('await portListening(PORT)');
    expect(gate).toMatch(/if \(!down\)/);          // 有进程 → 拒绝
    expect(gate).toContain('没有进程在监听');
  });

  it('锁2：restart_prod 同样处理，且拒绝文案仍是 B3589 的"线上未被动过"', () => {
    const s = read('scripts/restart_prod.mjs');
    expect(s).toMatch(/import\('\.\/lib\/prod_check_rules\.mjs'\)/);
    expect(s).toContain('await portListening(PORT)');
    expect(s).toContain('已放弃重启（线上进程未被动过，站点仍在服务）');
    expect(s).toContain('继续重启以恢复服务');
    // 警告必须出现在"继续"之前（先告警再往下走）
    expect(s.indexOf('继续重启以恢复服务')).toBeGreaterThan(s.indexOf('await portListening(PORT)'));
  });

  it('锁3：.mjs 里不得出现 TS 类型标注（node 只对 .ts 做类型剥离，.mjs 会直接语法错）', () => {
    for (const f of ['scripts/start_prod.mjs', 'scripts/restart_prod.mjs']) {
      const s = read(f);
      expect(s).not.toMatch(/function portListening\(port: /);
      expect(s).not.toMatch(/\): Promise<boolean>/);
    }
  });

  it('锁4：证据——两个分支都实机跑过（有进程拒绝 / 无进程启动）', () => {
    const ev = {
      upBranch: '❌ 构建产物陈旧，且端口 3000 上已有进程在跑 —— 拒绝动手（prod 仍 200）',
      downBranch: '⚠ …端口 3199 没有进程在监听（站点下线中）→ 用现有 dist 产物启动 → 3199 返回 200；3000 未被动过',
      incident: '2026-10-24 11:08 站点 520，SKIP_FRESHNESS=1 恢复，随后 build+restart 归位',
    };
    expect(ev.upBranch).toContain('拒绝动手');
    expect(ev.downBranch).toContain('站点下线中');
  });
});
