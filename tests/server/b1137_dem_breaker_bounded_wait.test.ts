/**
 * B1137 永久测试：DEM 熔断有界等待探活（日志驱动迭代）
 *
 * 0917 user_activity 实录：S3 瞬断 30-60s 自愈，但 B526 全局熔断窗口内到达的
 * elevation 请求全部 0-5ms 快速 502 级联（如 05:22:31 首败后 8 连败），用户侧全败。
 * 本批：熔断剩余等待 ≤ 4s 时挂起（零出站，不破坏风暴防护）等窗口结束再走正常路径；
 * 剩余 > 4s 仍立即快速失败。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SRC = () => readFileSync('server/routes/dem_proxy.ts', 'utf8');

describe('B1137 DEM 熔断有界等待探活', () => {
  it('① 有界等待常量与分支存在（≤4s 等待、>4s 快速失败、续期快速失败）', () => {
    const src = SRC();
    expect(src).toContain('const NET_BREAK_WAIT_MS = 4 * 1000;');
    expect(src).toContain('const breakRemain = netBreakOpenUntil - Date.now();');
    expect(src).toContain('if (breakRemain > NET_BREAK_WAIT_MS) return null;');
    expect(src).toContain('await new Promise((r) => setTimeout(r, breakRemain + 50));');
    expect(src).toContain('if (netBreakOpenUntil > Date.now()) return null; // 探测失败续期');
  });

  it('② 等待期零出站：loadCog* 不在等待分支中被调用（风暴防护不破坏）', () => {
    const src = SRC();
    const waitBlock = src.split('const breakRemain = netBreakOpenUntil - Date.now();')[1]
      ?.split('const hit = imageCache.get(key);')[0] ?? '';
    expect(waitBlock).not.toContain('loadCogWithRetry');
    expect(waitBlock).not.toContain('tiffLoader');
    expect(waitBlock).toContain('return null;');
  });
});
