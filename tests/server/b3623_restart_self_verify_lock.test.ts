/**
 * B3623 锁：`restart:prod` 完事要**自己验**，且验之前要**等它真的起来**
 *
 * 两个都是我今天踩出来的：
 *   ① "重启成功"只是我打印的成功 —— 今天三次以为部署好了其实没有（B3575/B3592b/B3613）；
 *   ② 自证跑得太早 → 必然假红：`start:prod` 说"已后台启动"时进程还没 bind 端口（实测 3–6s），
 *      首版直接在 spawn 后立刻 verify，得到 `TypeError: fetch failed` → "站点可能仍不可用"。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (p: string) => readFileSync(path.resolve(process.cwd(), p), 'utf8');

describe('B3623 restart 自动自证', () => {
  it('锁1：start 成功后要跑 verify:prod，并按其退出码决定成败', () => {
    const s = read('scripts/restart_prod.mjs');
    expect(s).toContain("spawn(process.execPath, ['scripts/verify_prod.mjs']");
    expect(s).toContain('重启完成且部署自证通过');
    expect(s).toContain('但部署自证未通过');
    expect(s).toContain('process.exit(vcode ?? 1)');
    // 可在明确知情时跳过
    expect(s).toContain("'--no-verify'");
    expect(s).toContain('VERIFY_AFTER_RESTART');
  });

  it('锁2：verify_prod 必须**等健康探针**（刚启动时还没 bind），而不是一次性 fetch', () => {
    const s = read('scripts/verify_prod.mjs');
    expect(s).toContain('async function waitForHealth');
    expect(s).toContain('VERIFY_HEALTH_WAIT_MS');
    expect(s).toContain('await waitForHealth(BASE, HEALTH_WAIT_MS)');
    // 反证：不得再出现"直接 fetch 一次就判死刑"的旧写法
    expect(s).not.toMatch(/record\('站点可达', false, `GET \$\{BASE\}\/api\/health 失败：\$\{String\(e\)/);
    // 失败信息要说明"等了多久"
    expect(s).toContain('已等待');
  });

  it('锁3：等待窗口有上限（不能无限等）', () => {
    const s = read('scripts/verify_prod.mjs');
    expect(s).toMatch(/HEALTH_WAIT_MS\s*=\s*Number\(process\.env\.VERIFY_HEALTH_WAIT_MS \|\| \d+\)/);
    expect(s).toContain('if (Date.now() >= deadline) return');
  });
});
