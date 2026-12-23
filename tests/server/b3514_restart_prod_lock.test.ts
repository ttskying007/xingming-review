import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3514 — `npm run restart:prod`（一条命令优雅重启 + pid 文件）
 *
 * 为什么：B3504 揪出「只 build 不重启 = 新前端 + 旧后端」，而线上长期就是这个状态
 * （`uptime` 已 12 小时）。让用户去任务管理器找 PID 很容易再出错 → `start:prod` 写 pid，本脚本按 pid 精准重启。
 *
 * 实跑演练（端口 3125）：start:prod → pid=36444，首页 200；
 *   `restart_prod.mjs` → `SIGTERM 36444 → 旧进程已停止` → 新 pid=30124 → 首页仍 200。
 * 缺 pid 文件时：打印「当前进程不是用 start:prod 启动」+ 两条出路，退出码 1（不误杀别人的 node 进程）。
 */
const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('B3514 生产重启脚本', () => {
  it('锁1：package.json 暴露 restart:prod，脚本在库', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.scripts['restart:prod']).toBe('node scripts/restart_prod.mjs');
    expect(existsSync(resolve(root, 'scripts/restart_prod.mjs'))).toBe(true);
  });

  it('锁2：start:prod 写/清 pid 文件（供按 pid 精准重启）', () => {
    const s = read('scripts/start_prod.mjs');
    expect(s).toContain("const PID_FILE = process.env.PROD_PID_FILE || 'server/data/prod.pid'");
    expect(s).toContain('writeFileSync(PID_FILE, String(child.pid)');
    expect(s).toContain('cleanupPid');
  });

  it('锁3：restart 先 SIGTERM 优雅退出，超时才 SIGKILL；无 pid 文件拒绝盲杀', () => {
    const s = read('scripts/restart_prod.mjs');
    expect(s).toContain("process.kill(pid, 'SIGTERM')");
    expect(s).toContain("process.kill(pid, 'SIGKILL')");
    // B3599：等待窗口从 15s 放宽到 20s（服务端优雅停机默认等 12s，提前 SIGKILL 等于白做）——
    // 锁能力：窗口必须 ≥ 服务端停机超时，而不是锁某个字面数字
    const waits = [...s.matchAll(/(\d{4,6})/g)].map((m) => Number(m[1]));
    expect(waits.some((n) => n >= 15000)).toBe(true);
    expect(s).toContain('优雅');
    // 哨兵通道优先于 SIGTERM（Windows 上 SIGTERM 不可捕获）
    expect(s.indexOf('shutdown.request.json')).toBeGreaterThan(-1);
    expect(s.indexOf('shutdown.request.json')).toBeLessThan(s.indexOf("process.kill(pid, 'SIGTERM')"));
    expect(s).toContain('未找到');
    expect(s).toContain('process.exit(1)');
  });

  it('锁4：转交 start:prod（不绕过新鲜度闸门与端口预检）', () => {
    const s = read('scripts/restart_prod.mjs');
    expect(s).toContain("['scripts/start_prod.mjs']");
  });
});
