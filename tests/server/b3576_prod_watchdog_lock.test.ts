import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { decideAction } from '../../scripts/prod_watchdog.mjs';

/**
 * B3576 — 生产看门狗：**判定逻辑必须可测，且永不盲杀**
 *
 * 由来（B3575 事故）：本部署**没有任何进程守护** —— 进程一停站点立刻 520，且没人知道。
 * 看门狗脚本已就绪但**未安装**（安装属主机层变更，需用户确认）。
 * 这里只锁"判定"与"安全边界"：不真的重启任何东西。
 */
describe('B3576 生产看门狗', () => {
  it('锁1：健康 → none；失败未达阈值 → wait', () => {
    expect(decideAction({ healthy: true, consecutiveFailures: 0, now: 1000, lastRestartAt: null })).toBe('none');
    expect(decideAction({ healthy: true, consecutiveFailures: 5, now: 1000, lastRestartAt: null })).toBe('none');
    expect(decideAction({ healthy: false, consecutiveFailures: 1, now: 1000, lastRestartAt: null, threshold: 3 })).toBe('wait');
    expect(decideAction({ healthy: false, consecutiveFailures: 2, now: 1000, lastRestartAt: null, threshold: 3 })).toBe('wait');
  });

  it('锁2：达阈值 → restart；但冷却期内 → cooldown（防重启风暴）', () => {
    expect(decideAction({ healthy: false, consecutiveFailures: 3, now: 10_000, lastRestartAt: null, threshold: 3 }))
      .toBe('restart');
    expect(decideAction({ healthy: false, consecutiveFailures: 3, now: 10_000, lastRestartAt: 9_000, threshold: 3, cooldownMs: 5_000 }))
      .toBe('cooldown');
    expect(decideAction({ healthy: false, consecutiveFailures: 3, now: 20_000, lastRestartAt: 9_000, threshold: 3, cooldownMs: 5_000 }))
      .toBe('restart');
  });

  it('锁3：脚本安全边界 —— 只调 restart:prod，不用通配杀进程；默认不装守护', () => {
    const src = readFileSync('scripts/prod_watchdog.mjs', 'utf8');
    expect(src).toContain("'restart:prod'");
    // 不得出现按命令行通配杀进程
    expect(src).not.toMatch(/Stop-Process|pkill|taskkill/);
    // 单次模式支持 dry-run（不真的重启）
    expect(src).toContain('--dry-run');
    // 健康判定要求"生产模式 + 不陈旧 + 有 buildId"，避免把旧进程当健康
    expect(src).toContain('staleBuild');
    expect(src).toContain('buildId');
  });
});
